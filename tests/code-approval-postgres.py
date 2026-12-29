"""Local PostgreSQL approval + help fixtures. No live code, messages or providers."""
# Reuse the existing isolated Stormbound fixture setup and its real legacy RPC contracts.
exec(open('tests/ask-talia-postgres.py').read().split("s='ask_talia_fixture_20261228'")[0])
original_connection=connection
assert b'host=/workspace/talia-review/pgsocket' in connection
sql("create database code_approval_fixture template template0 encoding 'UTF8' lc_collate 'C' lc_ctype 'C'")
connection=connection.replace(b'dbname=postgres',b'dbname=code_approval_fixture')
setup=Path('tests/stormbound-postgres.py').read_text()
setup='\n'.join(line for line in setup.split(' for table in ')[0].splitlines() if not line.startswith("exec(open('tests/ask-talia-postgres.py')"))
exec(setup+'\nfinally:pass\n')
base_rewrite=rewrite
def rewrite(t):return base_rewrite(t).replace('public.bs_code_candidate_gate',s+'.candidate_gate').replace('public.bs_code_candidate',s+'.candidate').replace('public.bs_ai_navigation',s+'.navigation_service').replace('public.bs_ai_help',s+'.help')
def candidate(action,n=9,fresh=False,**p):return rpc('candidate',action,n=n,fresh=fresh,**p)
def candidate_gate(action,n=9,**p):return sql(f"set role service_role;select {s}.candidate_gate('{action}','"+json.dumps({'project':project,'member':ident(n),**p}).replace("'","''")+"')",True)
def help_for(n,scope='public',**p):return sql(user(n)+f"select {s}.help('"+json.dumps({'scope':scope,**p})+"')",True)
try:
 sql(f"create table {s}.features(kind text primary key,enabled boolean);insert into {s}.features values('project',true),('workspaces',true),('chat',true),('voice_rooms',true),('direct_messages',true);create function {s}.enabled(k text) returns boolean language sql as $$select exists(select from {s}.features where kind=k and enabled)$$;create table {s}.control_operator(member uuid,active boolean);insert into {s}.control_operator values('{ident(8)}',true);")
 sql(rewrite(Path('supabase/migrations/20261229183000_ai_code_approval.sql').read_text()))
 for role in ['anon','authenticated','service_role']:deny(sql(f'set role {role};select * from {s}.code_candidates',True))
 for role in ['anon','authenticated']:deny(sql(f"set role {role};select {s}.candidate_gate('status','{{}}')",True));deny(sql(f"set role {role};select {s}.navigation_service('{{}}')",True))
 for n in [1,2,3,4,8,10]:deny(candidate('status',n=n));deny(candidate('approve',n=n,id=ident(501),approved=True))
 deny(candidate('status'));ok(rpc('access','grant',fresh=True));ok(rpc('project_api','accept',policy='stormbound-ai-v1'))
 code='before = 1\r\nprint("old")\n# café after\n';ok(rpc('code','save',body=code,expected_revision=0))
 args=dict(filename='main.py',revision=1,first_line=2,last_line=2,instruction='Explain and fix this own print line',own_code=True)
 deny(candidate('prepare',**args));deny(candidate('prepare',fresh=True,**{**args,'filename':'other.py'}));deny(candidate('prepare',fresh=True,**{**args,'own_code':False}));deny(candidate('prepare',fresh=True,**{**args,'revision':0}))
 c=ok(candidate('prepare',fresh=True,**args));cid=c['id'];assert 'before = ' not in c['request'] and '# café' not in c['request'];assert 'print' in c['request']
 deny(candidate('approve',fresh=True,id=cid,approved=True));deny(candidate_gate('begin',id=cid,question='Tampered',consent='stormbound-ai-v1',units=3))
 def generate(c,replacement='print("new")\n'):
  sql(f"update {s}.ask_talia_users set last_at=now()-interval '1 hour'")
  run=ok(candidate_gate('begin',id=c['id'],question=c['request'],consent='stormbound-ai-v1',units=3))['run']
  for action in ['attempt','input','attempt','attempt']:ok(candidate_gate(action,id=c['id'],run=run,policy='public13-v2',decision='allow'))
  answer=json.dumps(dict(replacement=replacement,summary='Proposed print fix only.'))
  ok(candidate_gate('complete',id=c['id'],run=run,answer=answer,policy='public13-v2',decision='allow'))
 generate(c);view=ok(candidate('get',id=cid));assert view['before']==code;assert view['after']=='before = 1\r\nprint("new")\n# café after\n';assert view['current_revision']==1
 deny(candidate('approve',fresh=True,id=cid));deny(candidate('approve',id=cid,approved=True));deny(candidate('approve',fresh=True,id=cid,approved=True,body='Changed by client'))
 assert ok(rpc('code','get'))['revision']==1
 result=ok(candidate('approve',fresh=True,id=cid,approved=True));assert result['revision']==2
 saved=ok(rpc('code','get'));assert saved['body']==view['after'] and saved['author']==ident(9) and len(saved['history'])==2
 deny(candidate('approve',fresh=True,id=cid,approved=True));assert ok(rpc('code','get'))['revision']==2
 deny(candidate('rollback',id=cid,approved=True));assert ok(candidate('rollback',fresh=True,id=cid,approved=True))['revision']==3;assert ok(rpc('code','get'))['body']==code
 deny(candidate('rollback',fresh=True,id=cid,approved=True))
 # Two approved candidates for the same base: only the first merge succeeds.
 args['revision']=3;c2=ok(candidate('prepare',fresh=True,**args));generate(c2,'print("A")\n');c3=ok(candidate('prepare',fresh=True,**args));generate(c3,'print("B")\n')
 ok(candidate('approve',fresh=True,id=c2['id'],approved=True));deny(candidate('approve',fresh=True,id=c3['id'],approved=True));assert not ok(candidate('get',id=c3['id']))['can_approve']
 ok(candidate('reject',id=c3['id']));deny(candidate('approve',fresh=True,id=c3['id'],approved=True))
 # Concurrent duplicate approval writes exactly once under the existing project/file lock.
 args['revision']=4;c4=ok(candidate('prepare',fresh=True,**args));generate(c4,'print("C")\n')
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:results=list(pool.map(lambda _:candidate('approve',fresh=True,id=c4['id'],approved=True),range(4)))
 assert sum(r[0] for r in results)==1,results;assert ok(rpc('code','get'))['revision']==5
 args['revision']=5;c5=ok(candidate('prepare',fresh=True,**args));generate(c5,'print("D")\n');ok(rpc('project_api','delete',id=c5['id']));deny(candidate('approve',fresh=True,id=c5['id'],approved=True))
 c6=ok(candidate('prepare',fresh=True,**args));generate(c6,'print("E")\n');ok(rpc('project_api','revoke',policy='stormbound-ai-v1'));deny(candidate('approve',fresh=True,id=c6['id'],approved=True));ok(rpc('project_api','accept',policy='stormbound-ai-v1'))
 ok(rpc('access','revoke',fresh=True));deny(candidate('approve',fresh=True,id=c6['id'],approved=True));deny(candidate('get',id=c6['id']));ok(rpc('access','grant',fresh=True))
 deny(candidate('get',project=other,id=c6['id']));deny(candidate('approve',project=other,fresh=True,id=c6['id'],approved=True))
 # Archive/removal denies code proposal/merges, without changing any unrelated project or task.
 sql(f"update {s}.projects set phase='Archived' where id='{project}'");deny(candidate('approve',fresh=True,id=c6['id'],approved=True));sql(f"update {s}.projects set phase='Planning' where id='{project}'")
 assert sql(f'select count(*) from {s}.work')[1]=='0';assert sql(f"select lead from {s}.projects where id='{project}'")[1]==ident(1)
 # Scope/role-aware static navigation only. No private content in the catalogue.
 public=ok(help_for(9));private=ok(help_for(9,'private'));scoped=ok(help_for(9,'project',project=project));ordinary=ok(help_for(4));operator=ok(help_for(8));
 urls=lambda data:[x['href'] for x in data['entries']]
 assert public['version']=='navigation-v1-20261229';assert not any(project in x for x in urls(public))
 assert 'control-center.html' in urls(public) and 'ask-talia.html?private=1' in urls(public)
 assert 'control-center.html' not in urls(ordinary) and 'ask-talia.html?private=1' not in urls(ordinary)
 assert 'control-center.html' in urls(operator) and 'ask-talia.html?private=1' not in urls(operator)
 assert 'dashboard.html#workspaces/'+project+'/code' in urls(scoped) and 'dashboard.html#workspaces/'+project+'/code' in urls(private)
 assert all('print(' not in json.dumps(x) and '# café' not in json.dumps(x) for x in [public,private,scoped])
 deny(help_for(4,'private'));deny(help_for(5,'project',project=project));deny(help_for(9,'project',project=other))
 sql(f"update {s}.features set enabled=false where kind='voice_rooms'");assert 'community.html#rooms' not in urls(ok(help_for(9)))
 assert sql(f"select count(*) from {s}.audit where op='AI code approve'")[1]=='3'
 print('Code approval SQL fixtures passed: grant/verified owner/MFA and RLS, unapproved/tampered/nonmember/operator/other-project denial, exact UTF-8 before/after, one atomic revision + human attribution, rollback, stale/duplicate/concurrent/revoked/deleted/archived denial; unchanged tasks/lead. Help roles/scopes/features/routes/version verified without private contents. No live data/provider calls.')
finally:
 sql(f'drop schema if exists {s} cascade');connection=original_connection;sql('drop database code_approval_fixture')
