"""Executable SQL on local synthetic fixtures only; strict PL/pgSQL ambiguity errors."""
from pathlib import Path
source=Path('tests/control-center-postgres.py').read_text();source=source[:source.rfind('finally:')]+"finally:\n pass\n"
exec(source)
def ok(r):assert r[0],r;return json.loads(r[1]) if r[1] else None
def denied(r):assert not r[0],r
migration='20270101201330_control_showcase_cases.sql'
def case(action,n=2,aal='aal2',**p):return sql(claims(n,aal)+f"set role authenticated;select {s}.showcase_case('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def context(ref=1001,revision='1'):return dict(reference=ident(ref),revision=revision,reason='Synthetic exact case review')
def opening(ref=1001,n=2):return case('open',n,reference=ident(ref),reason='Synthetic exact case review')
try:
 sql(f'''alter table {s}.members add column username text default 'synthetic',add column display_name text default 'Synthetic member',add column avatar text default 'robot',add column discoverable boolean default true;
 create table {s}.blocks(owner uuid,target uuid);create function {s}.allowed(who uuid) returns boolean language sql as $$select not exists(select from {s}.blocks where (owner={s}.uid() and target=who) or (target={s}.uid() and owner=who))$$;
 create function {s}.enabled(kind text) returns boolean language sql as $$select true$$;
 create function {s}.can_publish() returns boolean language sql as $$select {s}.active_member()$$;
 create function {s}.is_admin() returns boolean language sql as $$select exists(select from {s}.admins where id={s}.uid()) and {s}.active_member()$$;
 create table {s}.control_case_leases(actor uuid,session_id uuid,category text,reference text,epoch bigint,expires timestamptz,primary key(actor,session_id,category,reference));alter table {s}.control_case_leases enable row level security;
 ''')
 def rewrite(text):return text.replace('bs_private.',s+'.').replace('auth.',s+'.').replace('public.bs_is_leader()',s+'.is_leader()').replace('public.bs_is_admin()',s+'.is_admin()').replace('public.bs_members',s+'.members').replace('public.bs_code_showcase',s+'.showcase').replace('public.bs_control_showcase',s+'.showcase_case')
 sql(rewrite(Path('supabase/migrations/20261230201136_code_showcase.sql').read_text()))
 sql(rewrite(Path('supabase/migrations/'+migration).read_text()))
 for n in [1001,1002]:
  author=3 if n==1001 else 1
  sql(f"insert into {s}.code_showcase_entries(id,author,title,language,description,code) values('{ident(n)}','{ident(author)}','Synthetic title','Python','Deliberate member code','def sample():\n    return 42\n');insert into {s}.code_showcase_reports(id,post,reporter,reason) values('{ident(n)}','{ident(n)}','{ident(4)}','Synthetic report reason')")
 before_members=sql(f'select count(*) from {s}.members')[1]
 for action in ['index','open','resolve','remove']:
  for n,aal in [(3,'aal2'),(4,'aal2'),(2,'aal1'),(1,'aal1')]:denied(case(action,n,aal,**({} if action=='index' else context())))
 for role in ['anon','service_role']:
  denied(sql(f"set role {role};select {s}.showcase_case('index','{{}}')",True))
  denied(sql(f'set role {role};select * from {s}.code_showcase_reports',True))
 index=ok(case('index'));assert index['counts']=={'Code Showcase':2};assert len(index['references'])==2
 assert all(set(r)=={'reference','category','status','stamp','reviewable'} for r in index['references']);assert 'def sample' not in json.dumps(index).lower()
 assert ok(case('index',1))['counts']==index['counts'] # Existing founder, not an operator assignment.
 denied(case('index',actor=ident(1)));denied(case('open',reference=ident(1001),reason='short'));denied(opening(9999))
 denied(case('remove',**context()));denied(case('resolve',**context())) # No reviewed lease.
 record=ok(opening());assert record['code']=='def sample():\n    return 42\n' and record['can_remove'];assert 'reporter' not in record
 assert sql(f"select count(*) from {s}.audit where action='control.showcase.read'")[1]=='1'
 # Snapshot cannot be forged after a concurrent edit; neither old nor guessed current rev is leased.
 sql(f"update {s}.code_showcase_entries set revision=2 where id='{ident(1001)}'")
 denied(case('remove',**context()));denied(case('remove',**context(revision='2')))
 ok(opening());sql(f"insert into {s}.code_showcase_features(day,post,post_revision,version) select day,id,revision,1 from {s}.code_showcase_entries where id='{ident(1001)}'")
 ok(case('remove',**context(revision='2')));denied(case('remove',**context(revision='2')))
 assert sql(f"select removed::text||'/'||revision::text from {s}.code_showcase_entries where id='{ident(1001)}'")[1]=='true/3'
 assert sql(f'select count(*) from {s}.code_showcase_features where post is not null')[1]=='0';assert ok(case('index'))['counts']['Code Showcase']==2
 # Removal and resolution are separate; exact reopen required. Two racing resolutions save one audit.
 denied(case('resolve',**context(revision='3')));ok(opening())
 import concurrent.futures
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda _:case('resolve',**context(revision='3')),range(2)))
 assert sum(r[0] for r in results)==1,results
 assert sql(f"select count(*) from {s}.audit where action='control.showcase.resolve'")[1]=='1';assert ok(case('index'))['counts']['Code Showcase']==1
 # Protected case: reference only, no content/identity or delegated decision, including founder adapter.
 for n in [1,2]:
  hidden=ok(opening(1002,n));assert hidden['restricted'] and hidden['code'] is None and hidden['title'] is None and not hidden['can_remove'];denied(case('remove',n,**context(1002)))
 # Reopen a separate ordinary fixture: block, stale/forged MFA, changed session, epoch/revocation and author deletion.
 sql(f"insert into {s}.code_showcase_entries(id,author,title,language,description,code) values('{ident(1003)}','{ident(3)}','Third','Python','','x=1');insert into {s}.code_showcase_reports(id,post,reporter,reason) values('{ident(1003)}','{ident(1003)}','{ident(4)}','Synthetic report')")
 ok(opening(1003));sql(f"insert into {s}.blocks values('{ident(2)}','{ident(3)}')");assert ok(opening(1003))['restricted'];denied(case('remove',**context(1003)));sql(f'delete from {s}.blocks')
 for table,change,restore,where in [('mfa_factors',"status='unverified'","status='verified'",f"user_id='{ident(2)}'"),('mfa_amr_claims',"updated_at=now()-interval '11 minutes'","updated_at=now()",f"session_id='{ident(102)}'")]:
  sql(f'update {s}.{table} set {change} where {where}');denied(case('index'));denied(case('remove',**context(1003)));sql(f'update {s}.{table} set {restore} where {where}')
 ok(opening(1003));assert assignment('revoke')[0];denied(case('index'));assert assignment('activate')[0];denied(case('remove',**context(1003)))
 ok(opening(1003));sql(f"update {s}.code_showcase_entries set deleted=true,code=null,revision=2 where id='{ident(1003)}'");denied(case('remove',**context(1003)));deleted=ok(opening(1003));assert deleted['deleted'] and deleted['code'] is None and deleted['can_resolve'];ok(case('resolve',**context(1003,revision='2')))
 # Founder can resolve a deliberately reviewed ordinary report without changing global roles.
 sql(f"update {s}.code_showcase_reports set resolved=false where id='{ident(1001)}'");ok(opening(1001,1));ok(case('resolve',1,**context(revision='3')))
 sql(f"insert into {s}.code_showcase_entries(id,author,title,language,description,code) select gen_random_uuid(),'{ident(3)}','Bounded fixture','Python','','x=1' from generate_series(1,52);insert into {s}.code_showcase_reports(post,reporter,reason) select id,'{ident(4)}','Synthetic bounded report' from {s}.code_showcase_entries where title='Bounded fixture'")
 bounded=ok(case('index'));assert bounded['counts']['Code Showcase']==53 and len(bounded['references'])==50
 assert sql(f'select count(*) from {s}.members')[1]==before_members;assert sql(f'select count(*) from {s}.admins')[1]=='2'
 assert 'return 42' not in sql(f"select string_agg(details::text,'') from {s}.audit")[1]
 print('Control Showcase SQL passed: exact count/bounded metadata, founder/operator fresh MFA only, ordinary/admin/anon/service denial, private/protected/block boundaries, reason/audit, exact revision lease, stale/replay/concurrent decisions, highlight withdrawal, separate resolve, revocation, deletion and no global role/data changes. Local synthetic fixtures only.')
finally:sql(f'drop schema if exists {s} cascade')
