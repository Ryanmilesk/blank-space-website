"""Local fixture PostgreSQL only. No production data or provider calls."""
exec(open('tests/ask-talia-postgres.py').read().split("s='ask_talia_fixture_20261228'")[0])
s='ask_talia_consent_fixture'
def ident(n): return '00000000-0000-4000-8000-'+str(n).zfill(12)
def rpc(action,member=9,**p):
 return sql(f"set ask_talia.fixture_uid='{ident(member)}';select {s}.consent('{action}','"+json.dumps(p)+"')",True)
def gate(action,**p):
 return sql(f"select {s}.gate_v2('{action}','"+json.dumps(dict(member=ident(9),**p))+"')",True)
try:
 setup=subprocess.check_output(['node','tests/ask-talia-sql.mjs','setup'],text=True).replace('ask_talia_fixture_20261228',s)
 sql(setup)
 sql(f"create function {s}.guest_catalogue() returns jsonb language sql as $$select '{{\"posts\":[]}}'::jsonb$$")
 for filename in ['202612280002_ask_talia_automatic.sql','202612280003_ask_talia_founder_only_pilot.sql','202612280004_ask_talia_remembered_consent.sql']:
  migration=Path('supabase/migrations/'+filename).read_text()
  migration=migration.replace('alter function public.bs_ask_talia_gate_v2(text,jsonb) set schema bs_private;','alter function public.bs_ask_talia_gate_v2(text,jsonb) rename to core_gate_v2;')
  migration=migration.replace('bs_private.bs_ask_talia_gate_v2',s+'.core_gate_v2').replace('bs_private.',s+'.').replace('public.bs_members',s+'.members').replace('public.bs_ask_talia_consent',s+'.consent').replace('public.bs_ask_talia_gate',s+'.gate').replace('public.bs_ask_talia_public',s+'.public_api').replace('public.bs_ask_talia_manage',s+'.manage').replace('public.bs_guest_catalogue()',s+'.guest_catalogue()').replace('auth.uid()',s+'.uid()')
  sql(migration)
 assert json.loads(rpc('status')[1])==dict(policy='ask-talia-public-v2',scope='public',accepted=False)
 begin=dict(id=ident(100),question='Public fixture loop question',consent='ask-talia-public-v2',units=3)
 assert 'AI_CONSENT' in gate('begin',**begin)[1]
 for member in [1,2,3,8,10]:assert not rpc('accept',member,policy='ask-talia-public-v2',scope='public')[0]
 for policy,scope in [('old-version','public'),('ask-talia-public-v2','project/1'),('ask-talia-public-v2','dm')]:assert not rpc('accept',policy=policy,scope=scope)[0]
 assert rpc('accept',policy='ask-talia-public-v2',scope='public',member_id=ident(1))[0]
 assert json.loads(rpc('status')[1])['accepted']
 result=gate('begin',**begin);assert result[0],result;run=json.loads(result[1])['run']
 assert gate('attempt',id=ident(100),run=run)[0]
 assert rpc('revoke')[0];assert not json.loads(rpc('status')[1])['accepted']
 assert 'AI_CONSENT' in gate('attempt',id=ident(100),run=run)[1]
 assert 'AI_CONSENT' in gate('complete',id=ident(100),run=run,answer='Fixture answer',policy='public13-v2',decision='allow')[1]
 assert gate('fail',id=ident(100),run=run)[0]
 # Persisted for the exact account/version; users cannot select another member.
 assert rpc('accept',policy='ask-talia-public-v2',scope='public')[0]
 assert sql(f"select count(*) from {s}.ask_talia_consents where member='{ident(9)}'")[1]=='1'
 for role in ['anon','authenticated','service_role']:
  assert sql(f"select has_function_privilege('{role}','{s}.core_gate_v2(text,jsonb)','execute')")[1]=='f'
 for role in ['anon','authenticated']:
  assert not sql(f'set role {role};select * from {s}.ask_talia_consents',True)[0]
  assert sql(f"select has_function_privilege('{role}','{s}.gate_v2(text,jsonb)','execute')")[1]=='f'
 print('Local SQL fixtures passed: founder/age/account eligibility, account/policy/scope persistence, no spoofing, revocation blocks in-flight completion, core gate inaccessible, RLS/private grants retained.')
finally:
 sql(f'drop schema if exists {s} cascade')
