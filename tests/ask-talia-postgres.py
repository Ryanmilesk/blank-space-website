"""Fixture-only PostgreSQL tests. Uses stdlib libpq against a local Unix socket.
No member accounts, external database, provider, project or DM data is used.
"""
import ctypes as C,concurrent.futures,json,subprocess
from pathlib import Path
pq=C.CDLL('libpq.so.5')
for name,args,result in [('PQconnectdb',[C.c_char_p],C.c_void_p),('PQstatus',[C.c_void_p],C.c_int),('PQexec',[C.c_void_p,C.c_char_p],C.c_void_p),('PQresultStatus',[C.c_void_p],C.c_int),('PQresultErrorMessage',[C.c_void_p],C.c_char_p),('PQgetvalue',[C.c_void_p,C.c_int,C.c_int],C.c_char_p),('PQclear',[C.c_void_p],None),('PQfinish',[C.c_void_p],None)]:
 f=getattr(pq,name);f.argtypes=args;f.restype=result
connection=b'host=/workspace/talia-review/pgsocket port=55432 dbname=postgres user=talia_fixture'
def sql(query,allow=False):
 c=pq.PQconnectdb(connection)
 if pq.PQstatus(c):raise RuntimeError('Local PostgreSQL fixture server unavailable')
 r=None
 try:
  r=pq.PQexec(c,query.encode());status=pq.PQresultStatus(r)
  if status not in [1,2]:
   error=pq.PQresultErrorMessage(r).decode()
   if allow:return False,error
   raise RuntimeError(error)
  return True,pq.PQgetvalue(r,0,0).decode() if status==2 else ''
 finally:
  if r:pq.PQclear(r)
  pq.PQfinish(c)
s='ask_talia_fixture_20261228'
def ident(n):return '00000000-0000-4000-8000-'+str(n).zfill(12)
def submit(n,r):return f"select {s}.gate('submit','"+json.dumps(dict(member=ident(n),id=ident(r),question='Fixture public question only',consent='ask-talia-public-v1'))+"'::jsonb)"
def start(n):return f"select {s}.gate('start','"+json.dumps(dict(member=ident(9),id=ident(n)))+"'::jsonb)"
try:
 sql("do $$begin if not exists(select from pg_roles where rolname='anon') then create role anon;create role authenticated;create role service_role;end if;end$$;")
 setup=subprocess.check_output(['node','tests/ask-talia-sql.mjs','setup'],text=True);sql('begin;'+setup+'commit;')
 sql(subprocess.check_output(['node','tests/ask-talia-sql.mjs','test'],text=True))
 # Global submission cap: six independent connections, two admitted.
 with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:results=list(pool.map(lambda n:sql(submit(n,200+n),True),[1,4,5,6,7,8]))
 assert sum(ok for ok,_ in results)==2,results
 assert sql(f'select submissions from {s}.ask_talia_days')[1]=='2'
 # One member racing separate IDs: only the first passes the atomic 10s rate.
 sql(f'truncate {s}.ask_talia_posts cascade;truncate {s}.ask_talia_days,{s}.ask_talia_users;update {s}.ask_talia_config set global_daily=60')
 with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:results=list(pool.map(lambda n:sql(submit(1,300+n),True),range(6)))
 assert sum(ok for ok,_ in results)==1,results
 sql(f'update {s}.ask_talia_users set last_at=now()-interval \'1 hour\';update {s}.ask_talia_config set user_daily=2')
 assert sql(submit(1,350))[0]
 assert not sql(submit(1,351),True)[0]
 # Generation cap and duplicate generation with independent connections.
 sql(f'truncate {s}.ask_talia_posts cascade;truncate {s}.ask_talia_days,{s}.ask_talia_users;update {s}.ask_talia_config set user_daily=8,global_daily=2')
 for n in [1,5,6]:sql(f"insert into {s}.ask_talia_posts(id,author,alias,question,state,consent,input_reviewer) values('{ident(400+n)}','{ident(n)}','Fixture alias','Reviewed fixture question','ready','ask-talia-public-v1','{ident(9)}')")
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:results=list(pool.map(lambda n:sql(start(400+n),True),[1,5,6]))
 assert sum(ok for ok,_ in results)==2,results
 assert sql(f'select requests from {s}.ask_talia_days')[1]=='2'
 assert sql(f"select count(*) from {s}.ask_talia_posts where state='published'")[1]=='0'
 sql(f'truncate {s}.ask_talia_posts cascade;truncate {s}.ask_talia_days,{s}.ask_talia_users;update {s}.ask_talia_config set global_daily=60')
 sql(f"insert into {s}.ask_talia_posts(id,author,alias,question,state,consent,input_reviewer) values('{ident(500)}','{ident(1)}','Fixture alias','Reviewed fixture question','ready','ask-talia-public-v1','{ident(9)}')")
 with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:results=list(pool.map(lambda _:sql(start(500),True),range(5)))
 assert sum(ok for ok,_ in results)==1,results
 assert sql(f'select requests from {s}.ask_talia_days')[1]=='1'
 # Author deletion during generation prevents stale completion/publication.
 token=json.loads(next(value for ok,value in results if ok))['run']
 old_token=token
 sql(f"begin;update {s}.ask_talia_posts set started=now()-interval '61 seconds';update {s}.ask_talia_users set lease_until=now()-interval '1 second',last_generation=now()-interval '1 hour';select set_config('ask_talia.fixture_uid','{ident(9)}',false);select {s}.manage('queue','{{}}');commit;")
 token=json.loads(sql(start(500))[1])['run']
 assert token!=old_token
 assert not sql(f"select {s}.gate('complete','"+json.dumps(dict(member=ident(9),id=ident(500),run=old_token,answer='Stale answer'))+"'::jsonb)",True)[0]

 sql(f"begin;select set_config('ask_talia.fixture_uid','{ident(1)}',false);select {s}.public_api('delete','{{\"id\":\"{ident(500)}\"}}');commit;")
 sql(f"select {s}.gate('complete','"+json.dumps(dict(member=ident(9),id=ident(500),run=token,answer='Late fixture answer'))+"'::jsonb)")
 assert sql(f"select count(*) from {s}.ask_talia_posts where state='published' or answer is not null")[1]=='0'
 # Optional fallback reserves both attempts before any external call.
 sql(f'truncate {s}.ask_talia_posts cascade;truncate {s}.ask_talia_days,{s}.ask_talia_users;update {s}.ask_talia_config set global_daily=2')
 sql(f"insert into {s}.ask_talia_posts(id,author,alias,question,state,consent,input_reviewer) values('{ident(600)}','{ident(1)}','Fixture alias','Reviewed fixture question','ready','ask-talia-public-v1','{ident(9)}')")
 request=json.dumps(dict(member=ident(9),id=ident(600),units=2))
 assert sql(f"select {s}.gate('start','"+request+"'::jsonb)")[0]
 assert sql(f'select requests from {s}.ask_talia_days')[1]=='2'

 # Founder exemptions use only admins.is_leader and the request author.
 sql(f'truncate {s}.ask_talia_posts cascade;truncate {s}.ask_talia_days,{s}.ask_talia_users;update {s}.ask_talia_config set user_daily=2,global_daily=2')
 assert sql(submit(1,701))[0] and sql(submit(5,705))[0]
 with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:results=list(pool.map(lambda n:sql(submit(9,710+n),True),range(5)))
 assert sum(ok for ok,_ in results)==1,results  # Exempt founder still rate-limited.
 for n in [720,721]:
  sql(f"update {s}.ask_talia_users set last_at=now()-interval '1 hour' where member='{ident(9)}'")
  assert sql(submit(9,n))[0]
 assert sql(f"select submissions::text||'/'||founder_submissions::text from {s}.ask_talia_days")[1]=='2/3'
 assert sql(f"select submissions from {s}.ask_talia_users where member='{ident(9)}'")[1]=='3'
 assert not sql(submit(6,730),True)[0]  # Founder use never resets/unblocks member aggregate.
 admin=json.dumps(dict(member=ident(8),id=ident(731),question='Fixture admin claim',consent='ask-talia-public-v1',is_founder=True))
 assert not sql(f"select {s}.gate('submit','"+admin+"'::jsonb)",True)[0]  # Not all admins; ignore claims.
 assert not sql(f"select {s}.gate('start','"+json.dumps(dict(member=ident(9),id=ident(721)))+"'::jsonb)",True)[0]  # Input review still mandatory.
 sql(f'update {s}.ask_talia_days set requests=2')
 for n in [1,8,9]:
  sql(f"insert into {s}.ask_talia_posts(id,author,alias,question,state,consent,input_reviewer) values('{ident(800+n)}','{ident(n)}','Fixture alias','Reviewed fixture question','ready','ask-talia-public-v1','{ident(9)}')")
 assert not sql(start(801),True)[0]  # Founder moderating a member's post does not exempt that member.
 assert not sql(start(808),True)[0]  # Ordinary admin remains capped.
 for n in [809,810,811]:
  if n!=809:sql(f"insert into {s}.ask_talia_posts(id,author,alias,question,state,consent,input_reviewer) values('{ident(n)}','{ident(9)}','Fixture alias','Reviewed fixture question','ready','ask-talia-public-v1','{ident(9)}')")
  sql(f"update {s}.ask_talia_users set last_generation=now()-interval '1 hour',lease_until=null where member='{ident(9)}'")
  payload=json.dumps(dict(member=ident(9),id=ident(n),units=2));r=json.loads(sql(f"select {s}.gate('start','"+payload+"'::jsonb)")[1])
  sql(f"select {s}.gate('finish','"+json.dumps(dict(member=ident(9),id=ident(n),run=r['run']))+"'::jsonb)")
 assert sql(f"select requests::text||'/'||founder_requests::text from {s}.ask_talia_days")[1]=='2/6'
 assert sql(f"select requests from {s}.ask_talia_users where member='{ident(9)}'")[1]=='6'
 # Daily-exempt founder still has one in-flight generation across different posts.
 for n in [820,821,822]:sql(f"insert into {s}.ask_talia_posts(id,author,alias,question,state,consent,input_reviewer) values('{ident(n)}','{ident(9)}','Fixture alias','Reviewed fixture question','ready','ask-talia-public-v1','{ident(9)}')")
 sql(f"update {s}.ask_talia_users set last_generation=now()-interval '1 hour',lease_until=null where member='{ident(9)}'")
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:results=list(pool.map(lambda n:sql(start(n),True),[820,821,822]))
 assert sum(ok for ok,_ in results)==1,results
 assert sql(f"select requests::text||'/'||founder_requests::text from {s}.ask_talia_days")[1]=='2/7'
 # Revocation, age, consent, moderation and disable guards still apply to founder.
 sql(f"update {s}.admins set is_leader=false where id='{ident(9)}'")
 assert not sql(submit(9,830),True)[0]
 sql(f"update {s}.admins set is_leader=true where id='{ident(9)}';update {s}.age_band set band='teen' where id='{ident(9)}'")
 assert not sql(submit(9,831),True)[0]
 sql(f"delete from {s}.age_band where id='{ident(9)}'")
 assert not sql(submit(9,832),True)[0]
 sql(f"insert into {s}.age_band values('{ident(9)}','adult');update {s}.ask_talia_users set last_at=now()-interval '1 hour' where member='{ident(9)}'")
 bad=json.dumps(dict(member=ident(9),id=ident(833),question='Fixture consent denial'))
 assert not sql(f"select {s}.gate('submit','"+bad+"'::jsonb)",True)[0]
 sql(f'update {s}.ask_talia_config set moderation_ready=false')
 assert not sql(submit(9,834),True)[0]
 sql(f'update {s}.ask_talia_config set moderation_ready=true,enabled=false')
 assert not sql(submit(9,835),True)[0]
 print('Founder fixture checks passed: only server-owned leader flag, author-based exemption, distinct counted aggregates, no member unblocking, ordinary-admin/claim denial, concurrent/rate guards, revocation and age/consent/review/disable guards.')
 print('Local PostgreSQL 17 fixtures passed: age/unknown/unverified, consent, disabled/moderation gates, moderator/ordinary/guest access, dual approval, public field allowlist, reports/audit/delete, per-user/global quotas, real concurrent submissions/generations and stale completion denial.')
finally:
 sql('drop schema if exists '+s+' cascade;')
