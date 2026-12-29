"""Executable private-scope SQL tests on local synthetic fixtures, never live content."""
exec(open('tests/ask-talia-postgres.py').read().split("s='ask_talia_fixture_20261228'")[0])
connection+=b" options='-c plpgsql.variable_conflict=error'"
s='founder_ai_fixture';policy='founder-private-ai-v1'
def ident(n):return '00000000-0000-4000-8000-'+str(n).zfill(12)
def rewrite(t):
 for a,b in [('bs_private.bs_ask_talia_gate_v2',s+'.core_gate_v2'),('bs_private.',s+'.'),('public.bs_members',s+'.members'),('public.bs_founder_ai_gate',s+'.private_gate'),('public.bs_founder_ai',s+'.private_api'),('public.bs_ask_talia_consent',s+'.consent'),('public.bs_ask_talia_gate',s+'.gate'),('public.bs_ask_talia_public',s+'.public_api'),('public.bs_ask_talia_manage',s+'.manage'),('public.bs_guest_catalogue()',s+'.guest_catalogue()'),('auth.uid()',s+'.uid()'),('24388da0-736c-4bbd-887c-d19c1ddace07',ident(9))]:t=t.replace(a,b)
 return t

def api(action,n=9,**p):return sql(f"set ask_talia.fixture_uid='{ident(n)}';set role authenticated;select {s}.private_api('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def gate(action,n=9,**p):return sql(f"set role service_role;select {s}.private_gate('{action}','"+json.dumps({'member':ident(n),**p}).replace("'","''")+"')",True)
def ok(r):assert r[0],r;return json.loads(r[1]) if r[1] else None
def denied(r):assert not r[0],r
try:
 setup=subprocess.check_output(['node','tests/ask-talia-sql.mjs','setup'],text=True).replace('ask_talia_fixture_20261228',s);sql(setup)
 sql(f"grant usage on schema {s} to service_role;create function {s}.guest_catalogue() returns jsonb language sql as $$select '{{\"posts\":[]}}'::jsonb$$")
 for filename in ['202612280002_ask_talia_automatic.sql','202612280003_ask_talia_founder_only_pilot.sql','202612280004_ask_talia_remembered_consent.sql']:
  t=Path('supabase/migrations/'+filename).read_text().replace('alter function public.bs_ask_talia_gate_v2(text,jsonb) set schema bs_private;','alter function public.bs_ask_talia_gate_v2(text,jsonb) rename to core_gate_v2;');sql(rewrite(t))
 sql(rewrite(Path('supabase/migrations/20261229113700_founder_private_ai.sql').read_text()))
 # RLS/private storage and role-only service gate.
 for table in ['founder_ai_settings','founder_ai_posts']:
  assert sql(f"select relrowsecurity from pg_class where oid='{s}.{table}'::regclass")[1]=='t'
  for role in ['anon','authenticated','service_role']:denied(sql(f'set role {role};select * from {s}.{table}',True))
 for role in ['anon','authenticated']:denied(sql(f"set role {role};select {s}.private_gate('status','{{}}')",True))
 for n in [1,2,3,4,8,10]:
  for action in ['status','list','accept','clear','delete']:denied(api(action,n=n,member=ident(9),policy=policy,id=ident(100)))
  denied(gate('status',n=n));denied(gate('begin',n=n,id=ident(100+n),question='Fixture',consent=policy,units=3))
 denied(sql(f"set role anon;select {s}.private_api('list','{{}}')",True))
 for p in [dict(project=ident(51)),dict(member=ident(1)),dict(scope='public')]:denied(api('list',**p))
 denied(api('accept',policy='ask-talia-public-v2'));denied(gate('begin',id=ident(100),question='Own fixture question',consent=policy,units=3));ok(api('accept',policy=policy));assert ok(api('status'))['accepted']
 denied(api('delete',id=ident(590)))
 sql(f"insert into {s}.ask_talia_posts(id,author,alias,question,answer,state,consent,input_reviewer,output_reviewer,published) values('{ident(590)}','{ident(9)}','Public fixture alias','Separate public fixture','Separate public answer','published','ask-talia-public-v1','{ident(9)}','{ident(9)}',now())")
 # Separate consent: public gate still requires its own policy/account record.
 denied(sql(f"select {s}.gate_v2('begin','"+json.dumps(dict(member=ident(9),id=ident(101),question='Public fixture',consent='ask-talia-public-v2',units=3))+"')",True))
 def begin(n):
  sql(f"update {s}.ask_talia_users set last_at=now()-interval '1 hour'")
  return ok(gate('begin',id=ident(n),question='Private fixture '+str(n),consent=policy,units=3))
 def finish(n,run):
  for action in ['attempt','input','attempt','attempt','complete']:ok(gate(action,id=ident(n),run=run,answer='A safe fixture explanation.',policy='public13-v2',decision='allow'))
 first=begin(110);assert first['context']==[]
 denied(gate('complete',id=ident(110),run=first['run'],answer='Unscreened',policy='public13-v2',decision='allow'))
 assert sql(f"select question is null and answer is null from {s}.ask_talia_posts where id='{ident(110)}'")[1]=='t'
 assert json.loads(sql(f"set ask_talia.fixture_uid='{ident(9)}';select {s}.public_api_v2('mine','{{}}')")[1])[0]['id']==ident(590)
 finish(110,first['run']);assert len(ok(api('list'))['posts'])==1
 assert [x['id'] for x in json.loads(sql(f"select {s}.public_api_v2('list','{{}}')")[1])]==[ident(590)]
 second=begin(111);assert second['context']==[dict(role='user',content='Private fixture 110'),dict(role='assistant',content='A safe fixture explanation.')]
 denied(gate('begin',id=ident(112),question='Other scope',consent=policy,units=3,project=ident(51)))
 denied(gate('begin',id=ident(112),question='Injected history',consent=policy,units=3,context=[]))
 # Deleting a context source cancels the in-flight response and releases only this private lease.
 ok(api('delete',id=ident(110)));denied(gate('attempt',id=ident(111),run=second['run']));denied(gate('complete',id=ident(111),run=second['run'],answer='Stale',policy='public13-v2',decision='allow'));assert ok(api('list'))['posts']==[]
 third=begin(112);assert third['context']==[];finish(112,third['run']);fourth=begin(113)
 ok(api('clear'));assert ok(api('list'))['posts']==[];assert sql(f'select bool_and(question is null and answer is null) from {s}.founder_ai_posts')[1]=='t';denied(gate('complete',id=ident(113),run=fourth['run'],answer='After clear',policy='public13-v2',decision='allow'))
 fifth=begin(114);assert fifth['context']==[];ok(api('revoke',policy=policy));denied(gate('attempt',id=ident(114),run=fifth['run']));denied(gate('begin',id=ident(115),question='No consent',consent=policy,units=3));ok(api('accept',policy=policy))
 # Malicious account claims do not replace the owner; revoking the actual founder role denies read/history too.
 denied(api('list',n=8));sql(f"update {s}.admins set is_leader=false where id='{ident(9)}'");denied(api('list'));denied(gate('status'));sql(f"update {s}.admins set is_leader=true where id='{ident(9)}'")
 assert sql(f"select requests::text||'/'||founder_requests::text from {s}.ask_talia_days")[1]=='0/15'
 assert sql(f"select count(*) from {s}.ask_talia_posts where id<>'{ident(590)}' and (question is not null or answer is not null or state<>'deleted')")[1]=='0'
 assert not any(word in sql(f'select string_agg(op,\',\') from {s}.audit')[1] for word in ['Private fixture','safe fixture'])
 print('Private AI SQL fixtures passed: exact founder/adult/role ownership, anon/member/operator/spoof/cross-scope denial, RLS/direct-table denial, separate consent, bounded same-chat context, zero public transcripts or submissions IDs, deletion/clear cancels pending context and releases private lease, revoke and stale-result denial, founder quota accounting and content-free audit.')
finally:sql(f'drop schema if exists {s} cascade')
