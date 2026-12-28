"""Local fixture DB only; no production DDL, keys, member/project/DM records."""
exec(open('tests/ask-talia-postgres.py').read().split("s='ask_talia_fixture_20261228'")[0])
s='ask_talia_fixture_20261228'
def ident(n):return '00000000-0000-4000-8000-'+str(n).zfill(12)
def call(action,member=1,**p):return f"select {s}.gate_v2('{action}','"+json.dumps(dict(member=ident(member),**p)).replace("'","''")+"'::jsonb)"
def begin(member,n,**p):return call('begin',member,id=ident(n),question='Public fixture loop question',consent='ask-talia-public-v2',units=3,**p)
def reset(cap=60,user=8):sql(f"truncate {s}.ask_talia_posts cascade;truncate {s}.ask_talia_days,{s}.ask_talia_users;update {s}.ask_talia_config set enabled=true,moderation_ready=true,automatic_enabled=true,global_daily={cap},user_daily={user}")
def attempt(member,n,run):return sql(call('attempt',member,id=ident(n),run=run))
def publish(member,n,run):
 attempt(member,n,run);sql(call('input',member,id=ident(n),run=run,policy='public13-v2',decision='allow'))
 attempt(member,n,run);attempt(member,n,run)
 return sql(call('complete',member,id=ident(n),run=run,answer='Public fixture answer',policy='public13-v2',decision='allow'))
try:
 sql("do $$begin if not exists(select from pg_roles where rolname='anon') then create role anon;create role authenticated;create role service_role;end if;end$$;")
 setup=subprocess.check_output(['node','tests/ask-talia-sql.mjs','setup'],text=True)
 sql('begin;'+setup+'commit;')
 # Existing manual publication survives and remains readable, without reclassification.
 sql(f"insert into {s}.ask_talia_posts(id,author,alias,question,answer,state,consent,input_reviewer,output_reviewer,published) values('{ident(99)}','{ident(1)}','Legacy alias','Legacy public question','Legacy public reply','published','ask-talia-public-v1','{ident(9)}','{ident(9)}',now())")
 migration=Path('supabase/migrations/202612280002_ask_talia_automatic.sql').read_text()
 migration=migration.replace('bs_private.',s+'.').replace('public.bs_ask_talia_gate',s+'.gate').replace('public.bs_ask_talia_public',s+'.public_api').replace('public.bs_ask_talia_manage',s+'.manage').replace('public.bs_guest_catalogue()',s+'.guest_catalogue()').replace('auth.uid()',s+'.uid()')
 sql(f"create function {s}.guest_catalogue() returns jsonb language sql as $$select '{{\"posts\":[{{\"kind\":\"project\",\"title\":\"Public fixture\",\"summary\":\"Public description\"}},{{\"kind\":\"announcement\",\"title\":\"Not a project\"}}]}}'::jsonb$$;")
 sql('begin;'+migration+'commit;')
 assert json.loads(sql(f"select {s}.public_api_v2('list','{{}}')")[1])[0]['question']=='Legacy public question'
 assert json.loads(sql(f"select {s}.public_api_v2('sources','{{}}')")[1])==[dict(title='Public fixture',description='Public description')]
 assert json.loads(sql(call('status'))[1])['enabled']==False
 assert not sql(begin(1,100),True)[0]
 # RPC roles and private tables: clients cannot call service gate, old gate, or old manual publish.
 for role in ['anon','authenticated']:
  assert sql(f"select has_function_privilege('{role}','{s}.gate_v2(text,jsonb)','execute')")[1]=='f'
 for role in ['anon','authenticated']:
  assert not sql(f"set role {role};select * from {s}.ask_talia_posts",True)[0]
  assert not sql(f"set role {role};select {s}.gate_v2('status','{{}}')",True)[0]
 assert sql(f"select has_function_privilege('authenticated','{s}.manage(text,jsonb)','execute')")[1]=='f'
 assert sql(f"select has_function_privilege('service_role','{s}.gate(text,jsonb)','execute')")[1]=='f'
 assert sql(f"select bool_and(relrowsecurity) from pg_class where relnamespace='{s}'::regnamespace and relkind='r' and relname like 'ask_talia_%'")[1]=='t'
 reset()
 for member in [2,3,10]:assert not sql(begin(member,100+member),True)[0]
 assert not sql(call('begin',id=ident(111),question='Public fixture',consent='ask-talia-public-v1',units=3),True)[0]
 for units in [None,0,1,2,5]:assert not sql(call('begin',id=ident(112),question='Public fixture',consent='ask-talia-public-v2',units=units),True)[0]
 r=json.loads(sql(begin(1,120))[1]);run=r['run']
 assert sql(f"select {s}.public_api_v2('list','{{}}')")[1]=='[]'
 assert not sql(call('complete',id=ident(120),run=run,answer='Unscreened fixture',policy='public13-v2',decision='allow'),True)[0]
 assert not sql(call('input',id=ident(120),run=run,policy='public13-v2',decision='allow'),True)[0]
 attempt(1,120,run)
 assert not sql(call('input',id=ident(120),run=run,policy='public13-v2',decision='deny'),True)[0]
 sql(call('input',id=ident(120),run=run,policy='public13-v2',decision='allow'))
 attempt(1,120,run);attempt(1,120,run)
 assert not sql(call('attempt',id=ident(120),run=run),True)[0]
 assert not sql(call('complete',member=5,id=ident(120),run=run,answer='Not author',policy='public13-v2',decision='allow'),True)[0]
 sql(call('complete',id=ident(120),run=run,answer='Approved fixture answer',policy='public13-v2',decision='allow'))
 post=json.loads(sql(f"select {s}.public_api_v2('list','{{}}')")[1])[0]
 assert set(post)=={'id','alias','question','answer','published'}
 assert sql(f"select requests::text||'/'||provider_calls::text from {s}.ask_talia_days")[1]=='3/3'
 assert not sql(call('complete',id=ident(120),run=run,answer='Late result',policy='public13-v2',decision='allow'),True)[0]
 # Reports are deduplicated; only author deletion, moderator removal with audit. No manual publishing.
 sql(f"select set_config('ask_talia.fixture_uid','{ident(5)}',false)") # each connection reset; use single statements below
 for n in range(2):sql(f"select set_config('ask_talia.fixture_uid','{ident(5)}',false);select {s}.public_api_v2('report','{{\"id\":\"{ident(120)}\",\"reason\":\"Fixture public report\"}}')")
 assert sql(f'select count(*) from {s}.ask_talia_reports')[1]=='1'
 for action in ['publish','approve_input','queue']:
  assert not sql(f"select set_config('ask_talia.fixture_uid','{ident(5)}',false);select {s}.manage_v2('{action}','{{}}')",True)[0]
 for action in ['publish','approve_input']:
  assert not sql(f"select set_config('ask_talia.fixture_uid','{ident(9)}',false);select {s}.manage_v2('{action}','{{\"id\":\"{ident(120)}\",\"reviewed\":true}}')",True)[0]
 sql(f"select set_config('ask_talia.fixture_uid','{ident(9)}',false);select {s}.manage_v2('remove','{{\"id\":\"{ident(120)}\",\"reason\":\"Fixture removal only\"}}')")
 assert sql(f'select count(*) from {s}.audit')[1]!='0'
 # Global/member caps, founder exempt only from site daily caps; ordinary admin remains capped.
 reset(cap=3)
 run=json.loads(sql(begin(1,200))[1])['run'];publish(1,200,run)
 assert not sql(begin(8,208),True)[0]
 for n in [209,210,211]:
  sql(f"update {s}.ask_talia_users set last_at=now()-interval '1 hour' where member='{ident(9)}'")
  run=json.loads(sql(begin(9,n))[1])['run'];publish(9,n,run)
 assert sql(f"select requests::text||'/'||founder_requests::text||'/'||provider_calls::text||'/'||founder_provider_calls::text from {s}.ask_talia_days")[1]=='3/9/3/9'
 assert not sql(begin(5,205),True)[0]
 assert not sql(begin(9,212),True)[0] # Founder still rate limited.
 reset(cap=60,user=3)
 run=json.loads(sql(begin(1,220))[1])['run'];publish(1,220,run)
 sql(f"update {s}.ask_talia_users set last_at=now()-interval '1 hour'")
 assert not sql(begin(1,221),True)[0]
 # Six isolated DB connections: enforce two global slots and one author single-flight atomically.
 reset()
 with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:results=list(pool.map(lambda n:sql(begin(n,300+n),True),[1,4,5,6,7,8]))
 assert sum(ok for ok,_ in results)==2,results
 assert sql(f'select requests from {s}.ask_talia_days')[1]=='6'
 reset()
 with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:results=list(pool.map(lambda n:sql(begin(9,400+n),True),range(6)))
 assert sum(ok for ok,_ in results)==1,results
 # Deletion/age/flag changes and stale runs cannot publish; no retry bypass.
 reset();run=json.loads(sql(begin(1,500))[1])['run']
 sql(f"select set_config('ask_talia.fixture_uid','{ident(5)}',false);")
 assert not sql(f"select set_config('ask_talia.fixture_uid','{ident(5)}',false);select {s}.public_api_v2('delete','{{\"id\":\"{ident(500)}\"}}')",True)[0]
 sql(f"select set_config('ask_talia.fixture_uid','{ident(1)}',false);select {s}.public_api_v2('delete','{{\"id\":\"{ident(500)}\"}}')")
 assert not sql(call('attempt',id=ident(500),run=run),True)[0]
 reset();run=json.loads(sql(begin(1,501))[1])['run'];sql(f"update {s}.ask_talia_posts set started=now()-interval '91 seconds';update {s}.ask_talia_users set lease_until=now()-interval '1 second',last_at=now()-interval '1 hour'")
 assert not sql(call('attempt',id=ident(501),run=run),True)[0]
 sql(begin(1,502));assert sql(f"select state from {s}.ask_talia_posts where id='{ident(501)}'")[1]=='failed'
 reset();run=json.loads(sql(begin(1,503))[1])['run'];sql(f"update {s}.age_band set band='teen' where id='{ident(1)}'")
 assert not sql(call('attempt',id=ident(503),run=run),True)[0]
 sql(call('fail',id=ident(503),run=run,safety=True));assert sql(f"select question is null and answer is null from {s}.ask_talia_posts where id='{ident(503)}'")[1]=='t'
 sql(f"update {s}.age_band set band='adult' where id='{ident(1)}'")
 reset();run=json.loads(sql(begin(1,504))[1])['run'];sql(f'update {s}.ask_talia_config set automatic_enabled=false')
 assert not sql(call('attempt',id=ident(504),run=run),True)[0]
 sql(call('fail',id=ident(504),run=run,safety=False))
 print('Local PostgreSQL automatic fixtures passed: additive/legacy preservation, RLS/grants, public-only sources, author/age/consent, 3-call budgets and actual counts, founder-only exemption, independent concurrency/caps, both checks before publish, report/remove/audit, deleted/stale/disabled fail-closed.')
finally:
 sql(f'drop schema if exists {s} cascade;')
