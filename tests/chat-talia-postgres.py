"""Actual SQL/RLS with local synthetic chat requests. No live posts/providers."""
from pathlib import Path
exec(Path('tests/code-approval-postgres.py').read_text().split('try:\n')[0].replace('code_approval_fixture','chat_talia_fixture'))
base_rewrite2=rewrite
def rewrite(t):return base_rewrite2(t).replace('public.bs_chat_talia_gate',s+'.chat_gate').replace('public.bs_chat_talia',s+'.chat_api')
def chat(action,n=9,channel='general',pid=None,**p):return sql(user(n)+f"select {s}.chat_api('{action}','"+json.dumps({'channel':channel,**({'project':pid} if pid else {}),**p}).replace("'","''")+"')",True)
def edge(action,n=9,channel='general',pid=None,**p):return sql(f"set role service_role;select {s}.chat_gate('{action}','"+json.dumps({'member':ident(n),'channel':channel,**({'project':pid} if pid else {}),**p}).replace("'","''")+"')",True)
def listing(n=9,channel='general',pid=None):return ok(chat('list',n,channel,pid))
def prepare(n=101,channel='general',pid=None):return ok(chat('prepare',channel=channel,pid=pid,id=ident(n),body='@Talia Explain my own fixture loop',policy='general-ai-v1' if channel=='general' else 'stormbound-ai-v1'))
def begin(n=101,channel='general',pid=None):
 sql(f"update {s}.ask_talia_users set last_at=now()-interval '1 hour'")
 return ok(edge('begin',channel=channel,pid=pid,id=ident(n),question='Explain my own fixture loop',consent='general-ai-v1' if channel=='general' else 'stormbound-ai-v1',units=3))['run']
def stage(action,n,run,channel='general',pid=None,**p):return edge(action,channel=channel,pid=pid,id=ident(n),run=run,policy='public13-v2',decision='allow',**p)
def complete(n=101,channel='general',pid=None):
 run=begin(n,channel,pid)
 for a in ['attempt','input','attempt','attempt']:ok(stage(a,n,run,channel,pid))
 ok(stage('complete',n,run,channel,pid,answer='Fixture guidance only.'))
try:
 sql(f"create table {s}.features(kind text primary key,enabled boolean);insert into {s}.features values('project',true),('workspaces',true),('chat',true);create function {s}.enabled(k text) returns boolean language sql as $$select exists(select from {s}.features where kind=k and enabled)$$;create table {s}.control_operator(member uuid,active boolean);")
 sql(rewrite(Path('supabase/migrations/20261229183000_ai_code_approval.sql').read_text()))
 # Same committed navigation v2 patch; no production DDL/test fixtures.
 prior=Path('supabase/migrations/20261229193000_quick_approvals.sql').read_text();sql(rewrite(prior[prior.index('do $catalog$'):]))
 sql(rewrite(Path('supabase/migrations/20261229210000_chat_talia_mentions.sql').read_text()))
 sql(rewrite(Path('supabase/migrations/20261230071500_chat_talia_cleanup.sql').read_text()))
 simplify=Path('supabase/migrations/20261230151436_simplify_project_talia_approvals.sql').read_text();sql(rewrite(simplify.split('-- Preserve the original')[0]));sql(rewrite(simplify[simplify.index('-- Only correct'):]))
 for table in ['chat_ai_messages','chat_ai_settings','chat_ai_reports']:
  assert sql(f"select relrowsecurity from pg_class where oid='{s}.{table}'::regclass")[1]=='t'
  for role in ['anon','authenticated','service_role']:deny(sql(f'set role {role};select * from {s}.{table}',True))
 for role in ['anon','authenticated']:deny(sql(f"set role {role};select {s}.chat_gate('status','{{}}')",True))
 for role in ['anon','service_role']:deny(sql(f"set role {role};select {s}.chat_api('list','{{\"channel\":\"general\"}}')",True))
 for n in [1,2,3,4,8,10]:
  status=chat('status',n);assert not status[0] or not ok(status)['eligible'];deny(chat('prepare',n,id=ident(101),body='@Talia Test',policy='general-ai-v1'))
 for channel,pid in [('dm',None),('project',other),('general',project),('project',None)]:deny(chat('list',channel=channel,pid=pid))
 deny(chat('prepare',id=ident(101),body='@Talia Test',policy='general-ai-v1'));ok(chat('accept',policy='general-ai-v1'))
 for body in ['hi @Talia Test','@talia Test','`@Talia Test`','@TaliaAI Test','@Talia ']:deny(chat('prepare',id=ident(101),body=body,policy='general-ai-v1'))
 prepare();assert len(listing())==1 and listing(4)==[] # only original author sees un-screened pending text
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:assert all(x['id']==ident(101) for x in pool.map(lambda _:prepare(),range(3)))
 deny(chat('prepare',id=ident(101),body='@Talia Different payload',policy='general-ai-v1'))
 deny(edge('begin',n=4,id=ident(101),question='Explain my own fixture loop',consent='general-ai-v1',units=3));deny(edge('begin',channel='project',pid=project,id=ident(101),question='Explain my own fixture loop',consent='stormbound-ai-v1',units=3))
 run=begin();deny(edge('begin',id=ident(101),question='Explain my own fixture loop',consent='general-ai-v1',units=3));ok(stage('attempt',101,run));ok(stage('input',101,run));assert len(listing(4))==1 and listing(4)[0]['answer'] is None
 ok(stage('attempt',101,run));ok(stage('attempt',101,run));ok(stage('complete',101,run,answer='Screened fixture answer.'));assert listing(2)[0]['answer']=='Screened fixture answer.' # 13+ reader, adult-only writer
 deny(stage('complete',101,run,answer='duplicate'));assert sql(f"select count(*) from {s}.chat_ai_messages")[1]=='1'
 assert sql(user(9)+f"select {s}.public_api_v2('list','{{}}')")[1]=='[]';assert sql(user(9)+f"select {s}.public_api_v2('mine','{{}}')")[1]=='[]'
 # Scoped consent revocation and deletion cancel in-flight publication/leases.
 prepare(102);run=begin(102);ok(stage('attempt',102,run));ok(chat('revoke',policy='general-ai-v1'));deny(stage('input',102,run));ok(edge('fail',id=ident(102),run=run));assert not any(x['id']==ident(102) for x in listing(4));ok(chat('accept',policy='general-ai-v1'))
 prepare(103);run=begin(103);ok(chat('delete',id=ident(103)));deny(stage('complete',103,run,answer='late'));assert not any(x['id']==ident(103) for x in listing())
 prepare(108);run=begin(108);sql(f"update {s}.ask_talia_posts set state='failed',started=now()-interval '2 minutes' where id='{ident(108)}';update {s}.ask_talia_users set lease_until=now()-interval '1 minute'");ok(chat('delete',id=ident(108)));assert not any(x['id']==ident(108) for x in listing())
 # Guidance requires joined founder/adult access, not the code-admin grant.
 assert ok(chat('status',channel='project',pid=project))['eligible'];assert sql(f"select {s}.stormbound_manager('{project}','{ident(9)}')")[1]=='f'
 ok(chat('accept',channel='project',pid=project,policy='stormbound-ai-v1'));prepare(104,'project',project);complete(104,'project',project)
 assert len(listing(4,'project',project))==1;deny(chat('list',n=5,channel='project',pid=project));deny(chat('list',n=2,channel='project',pid=project));assert not any(x['id']==ident(104) for x in listing(4))
 deny(chat('delete',n=4,channel='project',pid=project,id=ident(104)));deny(chat('delete',channel='general',id=ident(104)))
 ok(rpc('access','grant',fresh=True));prepare(105,'project',project);run=begin(105,'project',project);ok(rpc('access','revoke',fresh=True));ok(stage('attempt',105,run,'project',project));ok(stage('input',105,run,'project',project));ok(stage('attempt',105,run,'project',project));ok(stage('attempt',105,run,'project',project));ok(stage('complete',105,run,'project',project,answer='Guidance still works without write rights.'))
 prepare(106,'project',project);run=begin(106,'project',project);ok(chat('revoke',channel='project',pid=project,policy='stormbound-ai-v1'));deny(stage('attempt',106,run,'project',project));ok(edge('fail',channel='project',pid=project,id=ident(106),run=run));ok(chat('accept',channel='project',pid=project,policy='stormbound-ai-v1'))
 prepare(107,'project',project);run=begin(107,'project',project);sql(f"update {s}.team set status='Removed' where project='{project}' and member='{ident(9)}'");deny(stage('complete',107,run,'project',project,answer='late'));deny(chat('list',channel='project',pid=project));ok(edge('fail',channel='project',pid=project,id=ident(107),run=run));sql(f"update {s}.team set status='Joined' where project='{project}' and member='{ident(9)}'")
 # Normal report, private reason, removal and owner deletion; no public/private cross-scope content.
 ok(chat('report',n=4,id=ident(101),reason='Fixture safety concern'));assert listing(4)[0]['state']=='removed';assert sql(f"select reason from {s}.chat_ai_reports where post='{ident(101)}'")[1]=='Fixture safety concern';ok(chat('delete',id=ident(101)))
 assert not any(x['id']==ident(101) for x in listing());assert sql(f"select count(*) from {s}.project_code_versions")[1]=='0';assert sql(f"select count(*) from {s}.work")[1]=='0'
 assert ok(help_for(9))['version']=='navigation-v4-guidance-20261230';assert sql(f"select error_code from {s}.ask_talia_posts where id='{ident(101)}'")[1]=='chat_report'
 sql(f"update {s}.age_band set band='teen' where id='{ident(9)}'");r=chat('status',channel='project',pid=project);assert not r[0] or not ok(r)['eligible'];deny(chat('prepare',channel='project',pid=project,id=ident(198),body='@Talia Own question',policy='stormbound-ai-v1'));sql(f"delete from {s}.age_band where id='{ident(9)}'");r=chat('status',channel='project',pid=project);assert not r[0] or not ok(r)['eligible'];sql(f"insert into {s}.age_band values('{ident(9)}','adult');update {s}.members set verified=false where id='{ident(9)}'");deny(chat('status',channel='project',pid=project));sql(f"update {s}.members set verified=true where id='{ident(9)}'")
 deny(chat('grant'));deny(chat('prepare',id=ident(199),body='@Talia Own question',policy='general-ai-v1',member=ident(4)))
 print('Chat mention SQL fixtures passed: exact General/Stormbound scopes, RLS/member/role/age/consent checks, guidance without write grant, membership/consent revocation, one idempotent pair, input/output boundaries, no public feed/mine leak, deletion cancels late output, private reports, no code/task writes. No real posts/provider calls.')
finally:
 sql(f'drop schema if exists {s} cascade');connection=original_connection;sql('drop database chat_talia_fixture')
