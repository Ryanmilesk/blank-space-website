"""Isolated local PostgreSQL fixtures only; no real accounts, MFA tokens or messages."""
exec(open('tests/ask-talia-postgres.py').read().split("s='ask_talia_fixture_20261228'")[0])
connection+=b" options='-c plpgsql.variable_conflict=error'"
s='control_fixture'
def ident(n):return '00000000-0000-4000-8000-'+str(n).zfill(12)
def claims(n,aal='aal2',age=0):
 return f"select set_config('cc.claims',jsonb_build_object('sub','{ident(n)}','aal','{aal}','session_id','{ident(100+n)}','amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',extract(epoch from now())-{age})))::text,false);"
def call(action,n=2,aal='aal2',**p):return sql(claims(n,aal)+f"set role authenticated;select {s}.control('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def assignment(action,n=1,aal='aal2'):return sql(claims(n,aal)+f"set role authenticated;select {s}.assignment('{action}','Fixture assignment reason')",True)
try:
 sql(f'''create schema {s};
 create table {s}.users(id uuid primary key,email_confirmed_at timestamptz);
 create table {s}.members(id uuid primary key,suspended boolean default false);
 create table {s}.admins(id uuid primary key,is_leader boolean);create table {s}.staff(member uuid);
 create table {s}.sessions(id uuid,user_id uuid,factor_id uuid,aal text,not_after timestamptz);
 create table {s}.mfa_factors(id uuid,user_id uuid,status text,factor_type text);
 create table {s}.mfa_amr_claims(session_id uuid,authentication_method text,updated_at timestamptz);
 create table {s}.features(kind text primary key,enabled boolean,reason text);
 create table {s}.spaces(name text,slug text primary key,intro text,accent text,position int);
 create table {s}.posts(id uuid primary key,author uuid,kind text,title text,body text,removed boolean default false,directed boolean default false,restricted boolean default false,parent_id uuid);
 create table {s}.reports(id uuid primary key,post_id uuid,reason text,created_at timestamptz default now(),resolved boolean default false);
 create table {s}.concerns(id uuid,kind text,reviewed timestamptz,submitted timestamptz);
 create table {s}.activity_reports(id uuid,resolved boolean,created_at timestamptz);
 create table {s}.voice_reports(id uuid,resolved boolean,created_at timestamptz);
 create table {s}.dm_reports(id uuid,created timestamptz);create table {s}.dm_reviews(report uuid);
 create table {s}.ask_talia_reports(post uuid,created timestamptz);create table {s}.ask_talia_posts(id uuid,state text);
 create table {s}.ask_talia_days(day date,provider_calls int,founder_provider_calls int,requests int,founder_requests int);
 create table {s}.audit(id bigserial,actor uuid,action text,target text,details jsonb,occurred_at timestamptz default now());
 create function {s}.jwt() returns jsonb language sql as $$select coalesce(nullif(current_setting('cc.claims',true),''),'{{}}')::jsonb$$;
 create function {s}.uid() returns uuid language sql as $$select ({s}.jwt()->>'sub')::uuid$$;
 create function {s}.verified() returns boolean language sql as $$select exists(select from {s}.users where id={s}.uid() and email_confirmed_at is not null)$$;
 create function {s}.active_member() returns boolean language sql as $$select {s}.verified() and exists(select from {s}.members where id={s}.uid() and not suspended)$$;
 create function {s}.is_leader() returns boolean language sql as $$select {s}.active_member() and exists(select from {s}.admins where id={s}.uid() and is_leader)$$;
 create function {s}.audit_event(op text,subject text,payload jsonb) returns void language sql as $$insert into {s}.audit(actor,action,target,details) values({s}.uid(),op,subject,payload)$$;
 create function {s}.rate_limit(op text,span text) returns void language sql as $$select$$;
 grant usage on schema {s} to anon,authenticated;
 ''')
 for n in range(1,5):
  sql(f"insert into {s}.users values('{ident(n)}',now());insert into {s}.members(id) values('{ident(n)}');insert into {s}.mfa_factors values('{ident(200+n)}','{ident(n)}','verified','totp');insert into {s}.sessions values('{ident(100+n)}','{ident(n)}','{ident(200+n)}','aal2',null);insert into {s}.mfa_amr_claims values('{ident(100+n)}','totp',now());")
 sql(f"insert into {s}.admins values('{ident(1)}',true),('{ident(4)}',false);insert into {s}.features values('learning',true,''),('voice_rooms',false,'');insert into {s}.spaces values('Code','code','Existing intro','#123456',1);")
 migration=Path('supabase/migrations/202612280005_control_center.sql').read_text().replace('bs_private.',s+'.').replace('auth.',s+'.').replace('public.bs_control_assignment',s+'.assignment').replace('public.bs_control',s+'.control').replace('public.bs_is_leader()',s+'.is_leader()').replace('public.bs_members',s+'.members').replace('public.bs_posts',s+'.posts').replace('public.bs_features',s+'.features').replace('public.bs_reports',s+'.reports')
 sql(migration)
 sql(f"insert into {s}.control_operator(member) values('{ident(2)}')")
 assert not call('overview')[0] # Pending means zero privilege, even with MFA.
 assert not assignment('activate',2)[0] # no self-promotion
 assert not assignment('activate',aal='aal1')[0]
 assert assignment('activate')[0]
 # Reproduce the exact production failures with a valid authenticated operator.
 for action,column in [('settings','patch'),('audit','action')]:
  broken=call(action);assert not broken[0] and f'column reference "{column}" is ambiguous' in broken[1],broken
 repair=Path('supabase/migrations/20261229063517_control_query_qualification.sql').read_text().replace('bs_private.',s+'.').replace('public.bs_control',s+'.control')
 sql(repair)
 # All four reads used by the actual page's Promise.all must succeed together.
 for action in ['overview','settings','moderation_index','audit']:
  valid=call(action);assert valid[0],valid
  for n,aal in [(3,'aal2'),(2,'aal1'),(1,'aal2')]:
   denied=call(action,n=n,aal=aal);assert not denied[0] and ('CC_DENIED' in denied[1] or 'CC_MFA_REQUIRED' in denied[1]),denied
 assert not call('overview',aal='aal1')[0]
 assert not call('overview',n=3)[0]
 assert not call('overview',n=1)[0] # Founder is not silently converted into an operator.
 assert json.loads(call('status',n=1,aal='aal1')[1])['founder']
 assert call('overview')[0]
 # A forged aal claim alone, stale factors, sessions and AMR timestamps fail closed.
 for table,change,restore in [('sessions',"aal='aal1'","aal='aal2'"),('mfa_factors',"status='unverified'","status='verified'"),('mfa_amr_claims',"updated_at=now()-interval '11 minutes'","updated_at=now()")]:
  where="user_id='"+ident(2)+"'" if table!='mfa_amr_claims' else "session_id='"+ident(102)+"'"
  sql(f'update {s}.{table} set {change} where {where}');assert not call('overview')[0];sql(f'update {s}.{table} set {restore} where {where}')
 assert not sql(claims(2,age=700)+f"select {s}.control('overview','{{}}')",True)[0]
 sql(f"update {s}.sessions set not_after=now()-interval '1 minute' where user_id='{ident(2)}'");assert not call('settings')[0];sql(f"update {s}.sessions set not_after=null")
 # Every privileged read/action denied in AAL1; unknown actions cannot escalate.
 for action in ['overview','settings','moderation_index','audit','case','preview','publish','resolve_report','remove_reported_post']:assert not call(action,aal='aal1')[0],action
 for action in ['promote','sql','read_dm','edit_member','set_key']:assert not call(action)[0]
 for role in ['anon','authenticated']:
  assert not sql(f'set role {role};select * from {s}.control_operator',True)[0]
 assert not sql(f"set role anon;select {s}.control('status','{{}}')",True)[0]
 # Preview is inert, publish versioned, duplicate publish denied, rollback creates new history.
 patch=dict(kind='space',slug='code',accent='#aabbcc',intro='Fixture public intro')
 draft=json.loads(call('preview',version=0,patch=patch,reason='Fixture preview reason')[1]);assert sql(f"select accent from {s}.spaces")[1]=='#123456'
 assert call('publish',draft=draft['draft'])[0];assert not call('publish',draft=draft['draft'])[0]
 assert sql(f'select count(*) from {s}.control_versions')[1]=='1'
 settings=json.loads(call('settings')[1]);assert settings['history'][0]['patch']==patch
 audit=json.loads(call('audit')[1]);assert any(row['action']=='control.publish' for row in audit)
 undo=json.loads(call('preview_rollback',version=1,reason='Fixture rollback reason')[1]);assert call('publish',draft=undo['draft'])[0];assert sql(f"select accent from {s}.spaces")[1]=='#123456'
 assert not call('preview',version=2,patch=dict(kind='feature',key='voice_rooms',enabled=True),reason='Fixture invalid scope')[0]
 assert not call('preview',version=2,patch={**patch,'accent':'url(script)'},reason='Fixture invalid color')[0]
 drafts=[json.loads(call('preview',version=2,patch={**patch,'intro':str(i)},reason='Fixture concurrency preview')[1])['draft'] for i in range(2)]
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda d:call('publish',draft=d),drafts))
 assert sum(ok for ok,_ in results)==1,results
 stale=json.loads(call('preview',version=3,patch=patch,reason='Fixture revoke draft')[1])['draft']
 assert assignment('revoke')[0];assert not call('moderation_index')[0];assert not call('publish',draft=stale)[0];assert assignment('activate')[0];assert not call('publish',draft=stale)[0]
 # Existing founder edits outside CC cannot be silently overwritten.
 d=json.loads(call('preview',version=3,patch=patch,reason='Fixture external edit')[1])['draft'];sql(f"update {s}.spaces set intro='Founder external edit'");assert not call('publish',draft=d)[0]
 # Report metadata contains no people, reasons or content; case read is narrow and audited.
 for n,author,private in [(1,3,False),(2,3,True),(3,1,False)]:
  sql(f"insert into {s}.posts(id,author,kind,title,body,directed) values('{ident(300+n)}','{ident(author)}','chat','','FIXTURE MESSAGE CONTENT',{str(private).lower()});insert into {s}.reports(id,post_id,reason) values('{ident(400+n)}','{ident(300+n)}','Fixture report reason')")
 sql(f"insert into {s}.dm_reports values('{ident(500)}',now());insert into {s}.concerns values('{ident(501)}','item',null,now())")
 index=json.loads(call('moderation_index')[1]);assert index['counts']['DM']==1;assert 'CONTENT' not in json.dumps(index);assert all(set(r)=={'reference','category','status','stamp','reviewable'} for r in index['references'])
 assert not call('case',id=ident(401))[0]
 assert call('case',id=ident(401),reason='Fixture specific case')[0]
 for n in [402,403,500]:assert not call('case',id=ident(n),reason='Fixture restricted case')[0]
 assert call('remove_reported_post',id=ident(401),reason='Fixture remove decision')[0]
 assert not call('remove_reported_post',id=ident(403),reason='Protected founder post')[0]
 assert sql(f"select count(*) from {s}.audit where action='control.case.read'")[1]=='1'
 assert sql(f"select {s}.is_leader()",True)[0] # No role implementation changed.
 assert sql(f'select count(*) from {s}.members')[1]=='4';assert sql(f'select count(*) from {s}.admins')[1]=='2'
 print('Local Control Center SQL passed: staged/anonymous/ordinary/AAL1 denial, fresh MFA server session+factor+AMR checks, founder preserved, no self-escalation/private tables, audited case-only content, all-category metadata, protected/private denial, preview/publish/rollback/conflict/concurrency and revocation/epoch invalidation.')
finally:
 sql(f'drop schema if exists {s} cascade')
