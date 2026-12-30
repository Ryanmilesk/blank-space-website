"""Real local PostgreSQL contracts; synthetic users/text only, no provider or live data."""
from pathlib import Path
exec(Path('tests/chat-talia-postgres.py').read_text().split('try:\n')[0].replace('chat_talia_fixture','tutor_continuity_fixture'))
prior_rewrite=rewrite
def rewrite(t):
 return prior_rewrite(t).replace('public.bs_founder_ai_gate',s+'.private_gate').replace('public.bs_founder_ai',s+'.private_api').replace('public.bs_ai_provider_consent',s+'.provider_api').replace('public.bs_ai_provider_route',s+'.route_api')
def api(action,n=9,**p):return sql(user(n)+f"select {s}.private_api('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def private(action,n=9,**p):return sql(f"set role service_role;select {s}.private_gate('{action}','"+json.dumps({'member':ident(n),**p}).replace("'","''")+"')",True)
def consent(action,scope='founder-private',n=9):return sql(user(n)+f"select {s}.provider_api('{action}','"+json.dumps({'scope':scope,'policy':'openrouter-free-v1'})+"')",True)
def route(action,rid=None,run=None,scope='founder-private',**p):return sql(f"set role service_role;select {s}.route_api('{action}','"+json.dumps({'member':ident(9),'scope':scope,**({'id':rid,'run':run} if rid else {}),**p}).replace("'","''")+"')",True)
def start(n,policy='founder-private-ai-v2',units=3):
 sql(f"update {s}.ask_talia_users set last_at=now()-interval '1 hour'")
 return ok(private('begin',id=ident(n),question='Own fixture Python loop question',consent=policy,units=units))
def finish(n,started,provider='Groq'):
 run=started['run'];model='openai/gpt-oss-20b' if provider=='Groq' else 'openai/gpt-oss-20b:free'
 for stage in ['input','generation','output']:
  ok(private('attempt',id=ident(n),run=run))
  if started.get('record'):ok(route('mark',ident(n),run,provider=provider,model=model,stage=stage))
  if stage=='input':ok(private('input',id=ident(n),run=run,policy='public13-v2',decision='allow'))
 ok(private('complete',id=ident(n),run=run,policy='public13-v2',decision='allow',answer='Own safe fixture answer.'))
try:
 sql(f"create table {s}.features(kind text primary key,enabled boolean);insert into {s}.features values('project',true),('workspaces',true),('chat',true);create function {s}.enabled(k text) returns boolean language sql as $$select exists(select from {s}.features where kind=k and enabled)$$;create table {s}.control_operator(member uuid,active boolean);")
 sql(rewrite(Path('supabase/migrations/20261229183000_ai_code_approval.sql').read_text()))
 prior=Path('supabase/migrations/20261229193000_quick_approvals.sql').read_text();sql(rewrite(prior[prior.index('do $catalog$'):]))
 sql(rewrite(Path('supabase/migrations/20261229210000_chat_talia_mentions.sql').read_text()))
 sql(rewrite(Path('supabase/migrations/20261229113700_founder_private_ai.sql').read_text()))
 ok(api('accept',policy='founder-private-ai-v1'));old=start(201,'founder-private-ai-v1');finish(201,old)
 sql(f"update {s}.founder_ai_posts set created=now()-interval '40 days';update {s}.ask_talia_posts set created=now()-interval '40 days'")
 sql(rewrite(Path('supabase/migrations/20261230110000_private_tutor_continuity.sql').read_text()))
 assert ok(api('list'))['posts'][0]['id']==ident(201);assert not ok(api('status'))['accepted'];deny(private('begin',id=ident(202),question='Own fixture',consent='founder-private-ai-v1',units=3))
 for table in ['ai_provider_consents','ai_provider_runs']:
  assert sql(f"select relrowsecurity from pg_class where oid='{s}.{table}'::regclass")[1]=='t'
  for role in ['anon','authenticated','service_role']:deny(sql(f'set role {role};select * from {s}.{table}',True))
 for n in [1,2,3,4,8,10]:deny(api('settings',n=n));deny(api('save_learning',n=n));deny(consent('accept',n=n))
 for role in ['anon','authenticated']:deny(sql(f"set role {role};select {s}.route_api('status','{{}}')",True))
 ok(api('accept',policy='founder-private-ai-v2'))
 config=dict(tutor=True,profile='I am learning Python loops.',recap='I practiced printing a value.',use_profile=True,use_recap=True,context_enabled=True,expected_version=0)
 ok(api('save_learning',**config));deny(api('save_learning',**config));assert ok(api('settings'))['version']==1
 snapshot=start(202);assert snapshot['learning']['tutor'];assert snapshot['learning']['profile']==config['profile'];assert len(snapshot['context'])==2;finish(202,{**snapshot,'record':True})
 assert sql(f"select count(*) from {s}.founder_ai_posts where id='{ident(201)}' and question is not null")[1]=='1' # no 30d private cascade
 for n in [203,204,205]:finish(n,start(n))
 preview=ok(api('context_preview'));assert len(preview['context'])==6;assert all(len(x['content'])<=(600 if x['role']=='user' else 900) for x in preview['context'])
 assert ident(201) not in json.dumps(preview) and 'Dot' not in json.dumps(preview)
 data=ok(api('list'));assert next(x for x in data['posts'] if x['id']==ident(202))['providers']['generation']=='Groq'
 # Deleted chat context must not return through older answers or enabled recap/profile.
 pending=start(206);ok(api('delete',id=ident(204)));deny(private('complete',id=ident(206),run=pending['run'],policy='public13-v2',decision='allow',answer='Late reply'))
 fresh=ok(api('context_preview'));assert fresh['context']==[] and fresh['learning']['profile']=='' and fresh['learning']['recap']==''
 settings=ok(api('settings'));assert settings['profile']==config['profile'] and not settings['use_profile'] # retained independently, disabled
 finish(207,start(207));count=len(ok(api('list'))['posts']);ok(api('clear_context'));assert len(ok(api('list'))['posts'])==count;assert ok(api('context_preview'))['context']==[]
 settings=ok(api('settings'));config['expected_version']=settings['version'];ok(api('save_learning',**config));active=start(208);ok(api('delete_profile'));deny(private('input',id=ident(208),run=active['run'],policy='public13-v2',decision='allow'));assert ok(api('settings'))['profile']=='';assert ok(api('context_preview'))['learning']['recap']==''
 # Independent consent, pinned model, per-stage provenance and revocation before publish.
 assert not ok(consent('status'))['accepted'];ok(consent('accept',scope='public'));run=start(209,units=6)
 ok(private('attempt',id=ident(209),run=run['run']));deny(route('mark',ident(209),run['run'],provider='OpenRouter',stage='input',model='openai/gpt-oss-20b:free'))
 ok(consent('accept'));ok(route('mark',ident(209),run['run'],provider='OpenRouter',stage='input',model='openai/gpt-oss-20b:free'));ok(private('input',id=ident(209),run=run['run'],policy='public13-v2',decision='allow'))
 deny(route('mark',ident(209),run['run'],scope='public',provider='OpenRouter',stage='generation',model='openai/gpt-oss-20b:free'))
 deny(route('mark',ident(209),run['run'],provider='OpenRouter',stage='generation',model='some/paid-model'))
 for stage in ['generation','output']:ok(private('attempt',id=ident(209),run=run['run']));ok(route('mark',ident(209),run['run'],provider='OpenRouter',stage=stage,model='openai/gpt-oss-20b:free'))
 ok(consent('revoke'));deny(private('complete',id=ident(209),run=run['run'],policy='public13-v2',decision='allow',answer='Must not publish after provider consent revocation.'));ok(private('fail',id=ident(209),run=run['run'],safety=False));ok(consent('accept'))
 complete=start(210,units=6);finish(210,{**complete,'record':True},'OpenRouter');assert ok(api('list'))['posts'][-1]['providers']['generation']=='OpenRouter'
 # The unchanged project/merge pipeline remains Groq-only and cannot use public/private routing consent.
 ok(rpc('access','grant',fresh=True));ok(rpc('project_api','accept',policy='stormbound-ai-v1'));sql(f"update {s}.ask_talia_users set last_at=now()-interval '1 hour'")
 project_run=ok(gate('begin',id=ident(500),question='Own scoped fixture code hint',consent='stormbound-ai-v1',units=3))['run']
 deny(route('mark',ident(500),project_run,scope='public',provider='OpenRouter',model='openai/gpt-oss-20b:free',stage='input'))
 for a in ['attempt','input','attempt','attempt']:ok(gate(a,id=ident(500),run=project_run,policy='public13-v2',decision='allow'))
 ok(gate('complete',id=ident(500),run=project_run,policy='public13-v2',decision='allow',answer='Guidance only; no changes applied.'))
 # Export is explicitly capped; old private history is retained, never silently purged.
 sql(f"insert into {s}.ask_talia_posts(id,author,alias,question,state,consent) select ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'{ident(9)}','Fixture','Own historical fixture','deleted','ask-talia-public-v2' from generate_series(1000,1065)n;insert into {s}.founder_ai_posts(id,member,question,answer,complete,epoch,created) select id,author,'Own history','Own reply',true,0,now()-interval '45 days' from {s}.ask_talia_posts where alias='Fixture';")
 exported=ok(api('export'));assert len(exported['posts'])==60 and exported['truncated'];ok(api('clear'));assert ok(api('list'))['posts']==[];assert ok(api('context_preview'))['context']==[];assert ok(api('settings'))['recap']==config['recap'];ok(api('delete_recap'));assert ok(api('settings'))['recap']==''
 assert sql(user(9)+f"select {s}.public_api_v2('list','{{}}')")[1]=='[]';assert sql(f"select count(*) from {s}.work")[1]=='0';assert sql(f"select count(*) from {s}.project_code_versions")[1]=='0'
 assert ok(help_for(9))['version']=='navigation-v4-20261230'
 print('Tutor SQL passed: immutable owner/age/role/RLS, deliberate profile/recap + optimistic save, v2 consent, three bounded same-chat exchanges, no 30d private cascade, deletion/clear/revoke cancels old context, notes retained disabled, export cap, exact provider scopes/provenance/epoch/no paid model, unchanged project/code data. Fixtures only.')
finally:
 sql(f'drop schema if exists {s} cascade');connection=original_connection;sql('drop database tutor_continuity_fixture')
