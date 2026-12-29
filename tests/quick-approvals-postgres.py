"""Executable local SQL contracts only; no live approvals/data/provider calls."""
from pathlib import Path
exec(Path('tests/code-approval-postgres.py').read_text().split('try:\n')[0].replace('code_approval_fixture','quick_approval_fixture'))
def qa(action='list',n=9,fresh=False,**p):return sql(user(n,fresh)+f"select {s}.quick('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def queue(n=9,fresh=False):return ok(qa(n=n,fresh=fresh))
try:
 sql(f"create table {s}.features(kind text primary key,enabled boolean);insert into {s}.features values('project',true),('workspaces',true),('chat',true);create function {s}.enabled(k text) returns boolean language sql as $$select exists(select from {s}.features where kind=k and enabled)$$;create table {s}.control_operator(member uuid,active boolean,epoch bigint);insert into {s}.control_operator values('{ident(8)}',true,1);")
 sql(rewrite(Path('supabase/migrations/20261229183000_ai_code_approval.sql').read_text()))
 sql(f'''create function {s}.verified() returns boolean language sql as $$select exists(select from {s}.members where id={s}.uid() and verified)$$;
 create function {s}.jwt() returns jsonb language sql as $$select jsonb_build_object('session_id','{ident(109)}')$$;
 create table {s}.preferences(id uuid primary key,alerts boolean);insert into {s}.preferences select id,true from {s}.members;
 create table {s}.proposal_alerts(recipient uuid,project uuid,kind text,event_key text,task uuid,member uuid,stamp timestamptz default now());
 create table {s}.control_assets(id uuid primary key,owner uuid,epoch bigint,kind text,revision int,status text,payload jsonb,png text,reviewer uuid,reviewed_revision int,changed timestamptz default now());
 create table {s}.control_review_leases(actor uuid,session_id uuid,asset uuid,revision int,epoch bigint,expires timestamptz,primary key(actor,session_id,asset));
 update {s}.members set display_name='Fixture',discoverable=true;
 ''')
 studio=Path('supabase/migrations/202612280006_control_studios.sql').read_text();studio=studio[studio.index('create function public.bs_control_studio_review'):studio.index('revoke all on function bs_private.control_png')]
 sql(rewrite(studio).replace('public.bs_control_studio_review',s+'.studio_review'))
 sql(f'revoke all on function {s}.studio_review(text,jsonb) from public,anon,service_role;grant execute on function {s}.studio_review(text,jsonb) to authenticated;')
 migration=rewrite(Path('supabase/migrations/20261229193000_quick_approvals.sql').read_text()).replace('public.bs_quick_approvals',s+'.quick');sql(migration)
 assert sql(f"select relrowsecurity from pg_class where oid='{s}.quick_approval_receipts'::regclass")[1]=='t'
 for role in ['anon','authenticated','service_role']:deny(sql(f'set role {role};select * from {s}.quick_approval_receipts',True))
 for role in ['anon','service_role']:deny(sql(f"set role {role};select {s}.quick('list','{{}}')",True))
 for n in [1,2,3,4,8,10]:deny(qa(n=n));deny(qa('claim',n=n,key='a'*32))
 assert queue()['items']==[];assert ok(help_for(9))['version']=='navigation-v2-20261229'
 proposal,team,invite,launch=[ident(n) for n in [61,62,63,64]];task=ident(71);asset=ident(81)
 sql(f'''insert into {s}.projects(id,lead,name,department,phase,recruitment) values
 ('{proposal}','{ident(4)}','Proposal fixture','Code','Review','Open'),('{team}','{ident(9)}','Team fixture','Code','Planning','Apply'),
 ('{invite}','{ident(4)}','Invite fixture','Code','Planning','Invitation only'),('{launch}','{ident(4)}','Launch fixture','Code','Launch review','Open');
 insert into {s}.team(project,member,status) values('{team}','{ident(9)}','Joined'),('{team}','{ident(4)}','Applied'),('{invite}','{ident(9)}','Invited');
 insert into {s}.work(id,project,author,kind,title,body,assigned,state) values('{task}','{team}','{ident(4)}','Task','Task fixture','PRIVATE BODY NEVER IN QUEUE','{ident(4)}','Done');
 insert into {s}.proposal_alerts(recipient,project,kind,event_key,task,member) values
 ('{ident(9)}','{proposal}','proposal','p',null,null),('{ident(9)}','{team}','application','a',null,'{ident(4)}'),
 ('{ident(9)}','{invite}','invite','i',null,'{ident(9)}'),('{ident(9)}','{launch}','launch','l',null,null),
 ('{ident(9)}','{team}','task_review','t','{task}',null),('{ident(9)}','{team}','assignment','fyi','{task}',null),
 ('{ident(4)}','{other}','proposal','other-recipient',null,null);
 insert into {s}.control_assets(id,owner,epoch,kind,revision,status,payload) values('{asset}','{ident(8)}',1,'shop',2,'review','{{"label":"Private operator draft","rights":"licensed"}}');''')
 base=queue();assert base['pending']==5 and 'Private operator draft' not in json.dumps(base) and 'PRIVATE BODY' not in json.dumps(base)
 assert not any('assignment' in x['type'].lower() for x in base['items']);assert queue(fresh=True)['pending']==6;assert 'Private operator draft' not in json.dumps(queue(fresh=True))
 # Claims are current-state checked and exactly once across concurrent tabs, survive refresh.
 key=base['items'][0]['key']
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:results=list(pool.map(lambda _:ok(qa('claim',key=key)),range(4)))
 assert sum(x['claimed'] for x in results)==1,results
 assert next(x for x in queue()['items'] if x['key']==key)['presented'];assert queue()['pending']==5
 deny(qa('approve',key=key));deny(qa('claim',key='b'*32));deny(qa('claim',key=key,member=ident(4)))
 sql(f"update {s}.preferences set alerts=false where id='{ident(9)}'");assert queue()['enabled']==False;deny(qa('claim',key=key));sql(f"update {s}.preferences set alerts=true where id='{ident(9)}'")
 # Existing exact decision APIs only: founder review, member denial, stale replay.
 deny(rpc('collab','phase',n=4,project=proposal,status='Team formation'))
 ok(rpc('collab','phase',project=proposal,status='Team formation'));deny(rpc('collab','phase',project=proposal,status='Team formation'))
 assert not any(x['title']=='Proposal fixture' for x in queue()['items'])
 sql(f"update {s}.projects set phase='Review' where id='{proposal}'");ok(rpc('collab','phase',project=proposal,status='Declined'))
 ok(rpc('collab','phase',project=launch,status='Testing'));assert not any(x['title']=='Launch fixture' for x in queue()['items'])
 ok(rpc('collab','approve',project=team,member=ident(4)));deny(rpc('collab','approve',project=team,member=ident(4)))
 assert not any(x['type']=='Team application' for x in queue()['items'])
 sql(f"update {s}.team set status='Applied' where project='{team}' and member='{ident(4)}'");ok(rpc('collab','remove',project=team,member=ident(4)))
 ok(rpc('collab','join',project=invite));deny(rpc('collab','join',project=invite));assert not any(x['type']=='Team invitation' for x in queue()['items'])
 # Task verification has no generic decline; existing board status controls remain available.
 ok(rpc('collab','verify',project=team,id=task));deny(rpc('collab','verify',project=team,id=task));assert not any(x['type']=='Task verification' for x in queue()['items'])
 def review(action,fresh=True,**p):return rpc('studio_review',action,fresh=fresh,**p)
 params=dict(id=asset,revision=2,reason='Fixture independent review')
 deny(review('open',fresh=False,**params));deny(review('approve',**params,rights_confirmed=True,age_confirmed=True))
 ok(review('open',**params));deny(review('approve',**params,rights_confirmed=False,age_confirmed=True))
 ok(review('approve',**params,rights_confirmed=True,age_confirmed=True));deny(review('approve',**params,rights_confirmed=True,age_confirmed=True));assert queue(fresh=True)['pending']==0
 sql(f"update {s}.control_assets set status='review',revision=3 where id='{asset}'");deny(review('open',**params));params['revision']=3;ok(review('open',**params));ok(review('reject',**params));assert queue(fresh=True)['pending']==0
 # Existing screened code gate, without any external provider. Only ready exact candidate appears.
 ok(rpc('access','grant',fresh=True));ok(rpc('project_api','accept',policy='stormbound-ai-v1'));ok(rpc('code','save',expected_revision=0,body='print(1)\n'))
 c=ok(candidate('prepare',fresh=True,filename='main.py',revision=1,first_line=1,last_line=1,instruction='Change own fixture number',own_code=True))
 assert queue()['pending']==0
 run=ok(candidate_gate('begin',id=c['id'],question=c['request'],consent='stormbound-ai-v1',units=3))['run']
 for a in ['attempt','input','attempt','attempt']:ok(candidate_gate(a,id=c['id'],run=run,policy='public13-v2',decision='allow'))
 ok(candidate_gate('complete',id=c['id'],run=run,answer=json.dumps(dict(replacement='print(2)\n',summary='Fixture change')),policy='public13-v2',decision='allow'))
 row=queue()['items'][0];assert row['type']=='Stormbound AI code candidate' and row['href'].endswith('/code/'+c['id']) and 'print(' not in json.dumps(queue())
 deny(candidate('approve',id=c['id'],approved=True));ok(candidate('approve',fresh=True,id=c['id'],approved=True));assert queue()['pending']==0;deny(qa('claim',key=row['key']))
 assert ok(rpc('code','get'))['revision']==2
 ok(rpc('access','revoke',fresh=True));assert queue()['pending']==0
 # Feature/block/membership/role changes remove pending references; no global bypass.
 sql(f"update {s}.projects set phase='Review' where id='{proposal}';insert into {s}.blocks values('{ident(9)}','{ident(4)}')")
 assert queue()['pending']==0
 sql(f"delete from {s}.blocks;update {s}.features set enabled=false where kind='project'");assert queue()['pending']==0
 sql(f"update {s}.admins set is_leader=false where id='{ident(9)}'");deny(qa())
 print('Quick Approvals executable SQL passed: recipient/founder/verified/RLS/MFA/preferences/feature/block boundaries; FYI excluded; 4-tab single claim, refresh and stale protection; actual proposal/launch/team/invite/task/studio/code decision APIs, duplicate and revoked denial; no live approvals/provider calls.')
finally:
 sql(f'drop schema if exists {s} cascade');connection=original_connection;sql('drop database quick_approval_fixture')
