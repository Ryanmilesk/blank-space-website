"""Actual Showcase SQL, local isolated database; no live members/posts/roles."""
exec(open('tests/ask-talia-postgres.py').read().split("s='ask_talia_fixture_20261228'")[0])
import concurrent.futures
original_connection=connection
assert b'host=/workspace/talia-review/pgsocket' in connection
sql("create database code_showcase_fixture template template0 encoding 'UTF8' lc_collate 'C' lc_ctype 'C'")
connection=connection.replace(b'dbname=postgres',b'dbname=code_showcase_fixture')+b" options='-c plpgsql.variable_conflict=error'"
s='readiness_fixture'
def ident(n):return '00000000-0000-4000-8000-'+str(n).zfill(12)
def user(n=1):return f"set readiness.uid='{ident(n)}';set role authenticated;"
def rewrite(t):return t.replace('bs_private.',s+'.').replace('public.bs_members',s+'.members').replace('public.bs_is_admin',s+'.is_admin').replace('public.bs_code_showcase',s+'.showcase').replace('auth.uid()',s+'.uid()')
def rpc(action,n=1,**p):return sql(user(n)+f"select {s}.showcase('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def ok(r):assert r[0],r;return json.loads(r[1]) if r[1] else None
def deny(r,code=None):assert not r[0],r;assert not code or code in r[1],r
payload={'title':'Exact fixture','language':'Python','description':'Original fixture only','code':'\tdef sample():\n    return "café <script>not executed</script>"\n\n','rights':True}
def submit(n=101,who=1,**p):return rpc('publish',who,id=ident(n),**(payload|p))
def listing(who=1,**p):return ok(rpc('list',who,**p))
def reset_rate():sql(f'delete from {s}.cooldowns')
try:
 base=Path('tests/readiness-auth.sql').read_text();sql(base[:base.index('CREATE OR REPLACE FUNCTION readiness_fixture.voice_eligible')])
 sql(f"alter table {s}.members add column avatar text default 'robot';create function {s}.can_publish() returns boolean language sql stable security definer set search_path='' as $$select {s}.active_member() and not exists(select from {s}.cases where member={s}.uid() and kind='mute' and not closed and until_at>now())$$;insert into {s}.features(kind,enabled) values('chat',true)")
 sql(f"insert into {s}.users(id,email_confirmed_at) values('{ident(1)}',now()),('{ident(2)}',now()),('{ident(8)}',now()),('{ident(9)}',now()),('{ident(10)}',null);insert into {s}.members(id,suspended,username,display_name) select id,false,'fixture'||right(id::text,2),'Fixture member' from {s}.users;insert into {s}.admins values('{ident(8)}',false),('{ident(9)}',true)")
 source=Path('supabase/migrations/20261230201136_code_showcase.sql').read_text();sql(rewrite(source))
 for table in ['code_showcase_entries','code_showcase_features','code_showcase_reports']:
  assert sql(f"select relrowsecurity from pg_class where oid='{s}.{table}'::regclass")[1]=='t'
  for role in ['anon','authenticated','service_role']:deny(sql(f'set role {role};select * from {s}.{table}',True))
 for role in ['anon','service_role']:deny(sql(f"set role {role};select {s}.showcase('list','{{}}')",True))
 for who in [3,10]:deny(rpc('list',who))
 deny(submit(rights=False));deny(submit(code='\t \n'));deny(submit(code='x'*12001));deny(submit(author=ident(2)))
 for code in ['gsk_'+'A'*24,'-----BEGIN PRIVATE KEY-----','api_key = "'+'A'*24+'"']:
  deny(submit(code=code),'CODE_SECRET')
 a=ok(submit());assert a['revision']==1;assert listing()['featured'] is None
 assert ok(submit())['duplicate'];assert sql(f'select count(*) from {s}.code_showcase_entries')[1]=='1'
 deny(submit(code='changed'),'CODE_CONFLICT');assert ok(rpc('get',id=ident(101)))['code']==payload['code']
 reset_rate();b=ok(submit(102,2,language='JavaScript',code='const x = "<img src=x onerror=alert(1)>";\n'))
 day=a['day'];assert listing()['timezone']=='UTC';assert len(listing()['entries'])==2
 sql(f"update {s}.members set discoverable=false where id='{ident(2)}'");hidden=ok(rpc('get',id=ident(102)))['author'];assert hidden['name']=='Community member' and hidden['username'] is None and hidden['avatar'] is None
 deny(rpc('feature',id=ident(101),day=day,revision=1,feature_version=0,reviewed=True));deny(rpc('reports'));deny(rpc('moderate',id=ident(102),revision=1,removed=True,reason='Fixture reason'))
 def feature(pid=101,rev=1,version=0,who=8,**p):return rpc('feature',who,id=ident(pid),day=day,revision=rev,feature_version=version,reviewed=True,**p)
 deny(rpc('feature',8,id=ident(101),day=day,revision=1,feature_version=0,reviewed=False))
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:r=list(pool.map(lambda _:feature(),range(3)))
 assert sum(x[0] for x in r)==1,r
 assert listing()['featured']['id']==ident(101);assert listing(8)['feature_version']==1
 deny(feature(),'CODE_STALE');deny(feature(102,version=0),'CODE_STALE');deny(rpc('feature',8,id=ident(101),day='2099-01-01',revision=1,feature_version=0,reviewed=True))
 deny(rpc('edit',2,id=ident(101),revision=1,**payload));deny(rpc('delete',2,id=ident(101),revision=1))
 changed=ok(rpc('edit',id=ident(101),revision=1,**(payload|{'code':'    print("edited")\n'})));assert changed['revision']==2;assert listing()['featured'] is None;assert listing(8)['feature_version']==2
 deny(rpc('edit',id=ident(101),revision=1,**payload),'CODE_STALE');ok(feature(rev=2,version=2));assert listing(8)['feature_version']==3
 ok(rpc('moderate',8,id=ident(101),revision=2,removed=True,reason='Fixture public code review'));assert listing()['featured'] is None;deny(feature(rev=3,version=4),'CODE_STALE')
 assert len(listing(2)['entries'])==1;assert ok(rpc('get',id=ident(101)))['removed'];deny(rpc('edit',id=ident(101),revision=3,**payload))
 ok(rpc('moderate',8,id=ident(101),revision=3,removed=False,reason='Fixture issue resolved'));assert listing()['featured'] is None
 reset_rate();ok(rpc('report',id=ident(102),reason='Fixture safety concern'));ok(rpc('report',id=ident(102),reason='Duplicate report ignored'));assert len(ok(rpc('reports',8)))==1
 report=ok(rpc('reports',8))[0];assert report['post']==ident(102);deny(rpc('resolve',report=report['id']));ok(rpc('resolve',8,report=report['id']));ok(rpc('resolve',8,report=report['id']));assert ok(rpc('reports',8))==[]
 sql(f"insert into {s}.blocks values('{ident(1)}','{ident(2)}')");deny(rpc('get',id=ident(102)));deny(rpc('report',id=ident(102),reason='Blocked context'));assert len(listing()['entries'])==1;assert len(listing(2)['entries'])==1;sql(f'delete from {s}.blocks')
 ok(feature(102,rev=1,version=4));sql(f"insert into {s}.blocks values('{ident(1)}','{ident(2)}')");assert listing()['featured'] is None;sql(f'delete from {s}.blocks')
 ok(rpc('delete',2,id=ident(102),revision=1));assert listing()['featured'] is None;deny(rpc('get',id=ident(102)));assert ok(rpc('get',8,id=ident(102)))['code'] is None;assert listing(8)['feature_version']==6
 ok(feature(101,rev=4,version=6));ok(rpc('feature',8,day=day,feature_version=7,reviewed=True));assert listing()['featured'] is None;assert listing(8)['feature_version']==8
 deny(rpc('feature',8,day=day,feature_version=7,reviewed=True),'CODE_STALE');deny(rpc('feature',8,feature_version=8,reviewed=True),'CODE_INVALID')
 sql(f"insert into {s}.cases values('{ident(1)}','mute',false,now()+interval '1 hour')");deny(submit(103));assert not listing()['can_publish'];sql(f'delete from {s}.cases')
 sql(f"update {s}.members set suspended=true where id='{ident(1)}'");deny(rpc('list'));sql(f"update {s}.members set suspended=false where id='{ident(1)}'")
 sql(f"update {s}.features set enabled=false");deny(rpc('list'));sql(f"update {s}.features set enabled=true;delete from {s}.admins where id='{ident(8)}'");deny(feature(101,rev=4,version=6));deny(rpc('reports',8))
 # Exact date selection; no featured item can cross UTC dates.
 sql(f"update {s}.code_showcase_entries set created=created-interval '1 day',day=day-1 where id='{ident(101)}'")
 deny(feature(101,rev=4,version=8,who=9),'CODE_STALE');assert len(listing()['entries'])==0
 yesterday=sql(f"select (now() at time zone 'UTC')::date-1")[1]
 ok(rpc('feature',9,id=ident(101),day=yesterday,revision=4,feature_version=0,reviewed=True));sql(f"delete from {s}.members where id='{ident(1)}'")
 assert listing(9,day=yesterday)['featured'] is None;assert listing(9,day=yesterday)['feature_version']==2
 assert 'café <script>' not in sql(f"select coalesce(string_agg(details::text,''),'') from {s}.audit")[1].lower()
 print('Showcase actual SQL passed: guest/unverified/suspended/muted/blocked gates, private identity fallback, exact whitespace, secret rejection, author/staff permissions, UTC day, one concurrent feature, stale/duplicate rejection, edit/remove/delete withdraw, report/resolve, no legacy post or role changes. Local synthetic DB only.')
finally:
 sql(f'drop schema if exists {s} cascade');connection=original_connection;sql('drop database code_showcase_fixture')
