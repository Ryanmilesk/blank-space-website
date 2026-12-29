"""Actual PostgreSQL RPC/role fixtures. Local socket only; no live data/provider."""
exec(open('tests/ask-talia-postgres.py').read().split("s='ask_talia_fixture_20261228'")[0])
connection+=b" options='-c plpgsql.variable_conflict=error'"
s='storm_fixture';project='00000000-0000-4000-8000-000000000051';other='00000000-0000-4000-8000-000000000052'
def ident(n):return '00000000-0000-4000-8000-'+str(n).zfill(12)
def rewrite(t):
 for a,b in [('bs_private.bs_ask_talia_gate_v2',s+'.core_gate_v2'),('bs_private.',s+'.'),('public.bs_project_talia_gate',s+'.project_gate'),('public.bs_project_talia',s+'.project_api'),('public.bs_stormbound_access',s+'.access'),('public.bs_collab',s+'.collab'),('public.bs_project_code',s+'.code'),('public.bs_project_plan',s+'.plan'),('public.bs_ask_talia_consent',s+'.consent'),('public.bs_ask_talia_gate',s+'.gate'),('public.bs_ask_talia_public',s+'.public_api'),('public.bs_ask_talia_manage',s+'.manage'),('public.bs_guest_catalogue()',s+'.guest_catalogue()'),('public.bs_members',s+'.members'),('public.bs_posts',s+'.posts'),('public.bs_is_admin()',s+'.is_admin()'),('public.bs_is_leader()',s+'.is_leader()'),('auth.uid()',s+'.uid()'),('auth.jwt()',s+'.jwt()'),('24388da0-736c-4bbd-887c-d19c1ddace07',ident(9)),('d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a',project)]:t=t.replace(a,b)
 return t

def user(n=9,fresh=False):return f"set ask_talia.fixture_uid='{ident(n)}';set storm.mfa='{'yes' if fresh else 'no'}';set role authenticated;"
def rpc(fn,action,n=9,fresh=False,**p):return sql(user(n,fresh)+f"select {s}.{fn}('{action}','"+json.dumps({'project':project,**p}).replace("'","''")+"')",True)
def gate(action,n=9,**p):return sql(f"set role service_role;select {s}.project_gate('{action}','"+json.dumps({'project':project,'member':ident(n),**p}).replace("'","''")+"')",True)
def ok(r):assert r[0],r;return json.loads(r[1]) if r[1] else None
def deny(r):assert not r[0],r
try:
 setup=subprocess.check_output(['node','tests/ask-talia-sql.mjs','setup'],text=True).replace('ask_talia_fixture_20261228',s);sql(setup)
 sql(f"create function {s}.guest_catalogue() returns jsonb language sql as $$select '{{\"posts\":[]}}'::jsonb$$")
 for filename in ['202612280002_ask_talia_automatic.sql','202612280003_ask_talia_founder_only_pilot.sql','202612280004_ask_talia_remembered_consent.sql']:
  t=Path('supabase/migrations/'+filename).read_text().replace('alter function public.bs_ask_talia_gate_v2(text,jsonb) set schema bs_private;','alter function public.bs_ask_talia_gate_v2(text,jsonb) rename to core_gate_v2;');sql(rewrite(t))
 sql(f'''
 alter table {s}.members add column username text,add column display_name text,add column discoverable boolean default true,add column primary_space text,add column spaces text[];
 create table {s}.blocks(owner uuid,target uuid);
 create table {s}.projects(id uuid primary key,idea uuid,lead uuid,name text,summary text,department text,needs text,commitment text,beginner boolean default false,recruitment text default 'Open',phase text default 'Planning',public_summary text,cover text,published_at timestamptz,repo text,created timestamptz default now(),revision bigint default 0);
 create table {s}.team(project uuid references {s}.projects,member uuid references {s}.members,status text,job text,primary key(project,member));
 create table {s}.work(id uuid primary key default gen_random_uuid(),project uuid,author uuid,kind text,title text,body text,due date,priority text,assigned uuid,state text default 'To do',completed timestamptz,reviewer uuid,created timestamptz default now());
 create table {s}.builders(member uuid,approved boolean,listed boolean,skills text,learning text,availability text);
 create table {s}.posts(id uuid,kind text,parent_id uuid,removed boolean,restricted boolean,author uuid,body text,directed boolean);
 create function {s}.touch_workspace() returns trigger language plpgsql as $$begin return null;end$$;
 create function {s}.require_feature(kind text) returns void language sql as $$select$$;
 create function {s}.active_member() returns boolean language sql as $$select {s}.activity_eligible({s}.uid(),false)$$;
 create function {s}.can_publish() returns boolean language sql as $$select false$$;
 create function {s}.is_admin() returns boolean language sql as $$select exists(select from {s}.admins where id={s}.uid())$$;
 create function {s}.is_leader() returns boolean language sql as $$select exists(select from {s}.admins where id={s}.uid() and is_leader)$$;
 -- Authentication envelope fixture; the live fresh-MFA predicate is unchanged by this release.
 create function {s}.control_fresh_mfa() returns boolean language sql as $$select current_setting('storm.mfa',true)='yes'$$;
 ''')
 sql(rewrite(Path('tests/stormbound-auth-contract.sql').read_text()))
 sql(rewrite(Path('tests/stormbound-collab-contract.sql').read_text()))
 sql(rewrite(Path('supabase/migrations/202612210008_shared_project_code.sql').read_text()))
 sql(rewrite(Path('supabase/migrations/202612210010_project_plan.sql').read_text()))
 sql(f"insert into {s}.projects(id,lead,name,summary,department) values('{project}','{ident(1)}','Fixture Storm','Fixture only','Code'),('{other}','{ident(1)}','Unrelated fixture','Fixture only','Code');insert into {s}.team values('{project}','{ident(1)}','Joined','Original lead',false),('{project}','{ident(9)}','Joined','Founder',false),('{project}','{ident(4)}','Joined','Member',false),('{project}','{ident(2)}','Joined','Minor',false),('{other}','{ident(9)}','Joined','Member',false);update {s}.members set username='fixture'||left(id::text,2);update {s}.ask_talia_config set enabled=true,moderation_ready=true,automatic_enabled=true;")
 migration=Path('supabase/migrations/20261229103000_stormbound_assistant.sql').read_text();sql(rewrite(migration));sql(f'grant usage on schema {s} to service_role')
 for table in ['stormbound_access','project_ai_consent','project_ai_posts','project_ai_reports']:
  assert sql(f"select relrowsecurity from pg_class where oid='{s}.{table}'::regclass")[1]=='t'
  for role in ['anon','authenticated','service_role']:deny(sql(f'set role {role};select * from {s}.{table}',True))
 for role in ['anon','authenticated']:deny(sql(f"set role {role};select {s}.project_gate('status','{{}}')",True))
 for role in ['anon','service_role']:deny(sql(f"set role {role};select {s}.access('grant','{{}}')",True))
 # Explicit authenticated founder grant + fresh MFA, scoped to one existing joined project.
 assert not ok(rpc('access','status'))['board_admin'];deny(rpc('access','grant'));deny(rpc('access','grant',n=4,fresh=True));deny(rpc('access','grant',fresh=True,project=other));ok(rpc('access','grant',fresh=True));ok(rpc('access','grant',fresh=True))
 assert ok(rpc('access','status'))==dict(board_admin=True,code_admin=True)
 assert sql(f"select lead from {s}.projects where id='{project}'")[1]==ident(1)
 assert not sql(f"select {s}.stormbound_manager('{other}','{ident(9)}')")[1]=='t'
 task=ok(rpc('collab','add',kind='Task',title='Human approved fixture task',body='',member=ident(4))) # API returns true; read fixture ID separately.
 tid=sql(f"select id from {s}.work where project='{project}'")[1]
 assert sql(f"select assigned from {s}.work where id='{tid}'")[1]==ident(4)
 ok(rpc('collab','move',id=tid,status='In progress'));ok(rpc('plan','assign',id=tid,member=ident(9)))
 deny(rpc('collab','assign',project=other,id=tid,member=ident(4)))
 deny(rpc('collab','remove',member=ident(1)));deny(rpc('collab','settings',recruitment='Closed'))
 ok(rpc('code','save',body='print("Human reviewed")\n',expected_revision=0));assert ok(rpc('code','get'))['body'].startswith('print(')
 deny(rpc('code','save',n=4,body='no',expected_revision=1));deny(rpc('code','get',n=5));deny(rpc('code','save',project=other,body='no',expected_revision=0))
 deny(rpc('project_api','grant',member=ident(9)));deny(rpc('access','grant',n=4,fresh=True,member=ident(9)))
 # Scope, age, founder identity and consent checked before any quota/provider stage.
 for n in [1,2,3,4,5,8,10]:deny(gate('status',n=n));deny(gate('begin',n=n,id=ident(100+n),question='Fixture own code',consent='stormbound-ai-v1',units=3))
 deny(gate('status',project=other));deny(rpc('project_api','list',n=5));deny(rpc('project_api','list',n=2));deny(rpc('project_api','accept',n=4,policy='stormbound-ai-v1'))
 deny(gate('begin',id=ident(101),question='Fixture own code',consent='stormbound-ai-v1',units=3));ok(rpc('project_api','accept',policy='stormbound-ai-v1'))
 def begin(n):
  sql(f"update {s}.ask_talia_users set last_at=now()-interval '1 hour',lease_until=null")
  return ok(gate('begin',id=ident(n),question='Own fixture loop code',consent='stormbound-ai-v1',units=3))['run']
 run=begin(110);deny(gate('begin',id=ident(110),question='Own fixture loop code',consent='stormbound-ai-v1',units=3));deny(gate('complete',id=ident(110),run=run,answer='Unscreened',policy='public13-v2',decision='allow'))
 assert sql(f"select bool_and(question is null and answer is null) from {s}.ask_talia_posts where id='{ident(110)}'")[1]=='t'
 ok(gate('attempt',id=ident(110),run=run));ok(gate('input',id=ident(110),run=run,policy='public13-v2',decision='allow'));ok(rpc('project_api','revoke',policy='stormbound-ai-v1'));deny(gate('attempt',id=ident(110),run=run));deny(gate('complete',id=ident(110),run=run,answer='Late',policy='public13-v2',decision='allow'));ok(gate('fail',id=ident(110),run=run,safety=False));ok(rpc('project_api','accept',policy='stormbound-ai-v1'))
 run=begin(111)
 for stage in ['attempt','input','attempt','attempt','complete']:
  ok(gate(stage,id=ident(111),run=run,answer='Proposed patch: review it manually.',policy='public13-v2',decision='allow'))
 assert len(ok(rpc('project_api','list',n=4))['posts'])==1
 assert json.loads(sql(f"select {s}.public_api_v2('list','{{}}')")[1])==[]
 assert sql(f"select question is null and answer is null and state='deleted' from {s}.ask_talia_posts where id='{ident(111)}'")[1]=='t'
 assert sql(f'select count(*) from {s}.work')[1]=='1' # AI has created no tasks or code revisions.
 assert sql(f'select count(*) from {s}.project_code_versions')[1]=='1';assert sql(f"select requests::text||'/'||founder_requests::text||'/'||founder_provider_calls::text from {s}.ask_talia_days")[1]=='0/6/4'
 ok(rpc('project_api','report',n=4,id=ident(111),reason='Fixture report no private text'));ok(rpc('project_api','report',n=4,id=ident(111),reason='Fixture report no private text'));assert sql(f'select count(*) from {s}.ask_talia_reports')[1]=='1';assert sql(f'select count(*) from {s}.project_ai_reports')[1]=='1';assert 'Fixture report' not in sql(f'select reason from {s}.ask_talia_reports')[1]
 deny(rpc('project_api','delete',n=4,id=ident(111)));ok(rpc('project_api','delete',id=ident(111)));assert ok(rpc('project_api','list',n=4))['posts']==[]
 # Blocking/removal/archives immediately invalidate access; unrelated role/lead unchanged.
 sql(f"insert into {s}.blocks values('{ident(9)}','{ident(4)}')");deny(gate('status'));deny(rpc('project_api','list'));sql(f'delete from {s}.blocks')
 sql(f"update {s}.projects set phase='Archived' where id='{project}'");deny(gate('status'));deny(rpc('code','save',body='no',expected_revision=1));deny(rpc('collab','assign',id=tid,member=ident(4)));sql(f"update {s}.projects set phase='Planning' where id='{project}'")
 ok(rpc('access','revoke',fresh=True));assert not ok(rpc('access','status'))['board_admin'];assert not ok(rpc('code','get'))['can_edit'];deny(rpc('collab','assign',id=tid,member=ident(4)))
 ok(rpc('access','grant',fresh=True));sql(f"update {s}.team set status='Removed' where project='{project}' and member='{ident(9)}'");deny(gate('status'));deny(rpc('project_api','list'));assert sql(f'select active from {s}.stormbound_access')[1]=='f'
 assert sql(f"select count(*) from {s}.admins where is_leader")[1]=='1'
 print('Stormbound actual PostgreSQL fixtures passed: restricted grants/RLS, founder+MFA consent/admin grant, lead preserved, real task assignment/phase and shared-code paths, other project/member/anon/minor/blocked/removed denial, scoped publication with zero public Q/A, duplicate/revoked/unscreened denial, reports/deletion/audit and human-only writes. MFA auth envelope simulated; production fresh-MFA predicate unchanged.')
finally:sql(f'drop schema if exists {s} cascade')
