"""Actual read-only facts SQL with existing real eligibility/consent helpers. Local only."""
from pathlib import Path
base=Path('tests/chat-talia-postgres.py').read_text()
exec(base[:base.index(' for table in ')]+'\nfinally:pass\n')
def facts(scope='public',query='public_count',n=9,**p):
 return sql(user(n)+f"select {s}.facts('"+json.dumps({'scope':scope,'query':query,**p}).replace("'","''")+"')",True)
try:
 source=Path('supabase/migrations/20261230161321_talia_read_only_facts.sql').read_text()
 private=Path('supabase/migrations/20261229113700_founder_private_ai.sql').read_text()
 start=private.index('create function bs_private.founder_ai_owner');end=private.index('-- Caller already')
 sql(rewrite(private[start:end]));sql(f"create table {s}.founder_ai_settings(member uuid,accepted boolean,policy text)")
 # Actual guest visibility view and actual catalogue's bounded posts expression.
 guest=Path('supabase/migrations/202612190010_guest_preview.sql').read_text()
 sql(f"alter table {s}.posts add column title text,add column starts_at timestamptz,add column publish_at timestamptz default now(),add column expires_at timestamptz,add column featured boolean default true,add column guest_exhibition boolean default false;insert into {s}.features values('project',true) on conflict(kind) do update set enabled=true")
 sql(rewrite(guest[guest.index('create view bs_private.guest_posts'):guest.index('create or replace function public.bs_showcase')]))
 a=guest.index("'posts',coalesce");b=guest.index("'shop',coalesce",a)
 sql(rewrite("create or replace function public.bs_guest_catalogue() returns jsonb language sql stable security definer set search_path='' as $$select jsonb_build_object("+guest[a:b].rstrip().rstrip(',')+")$$;"))
 sql(rewrite(source).replace('public.bs_talia_facts',s+'.facts'))
 for role in ['anon','service_role']:deny(sql(f"set role {role};select {s}.facts('{{}}')",True))
 for n in [1,2,3,4,8,10]:deny(facts(n=n))
 deny(facts());ok(chat('accept',policy='general-ai-v1'));ok(sql(user()+f"select {s}.consent('accept','{{\"policy\":\"ask-talia-public-v2\",\"scope\":\"public\"}}')",True))
 assert ok(facts())['count']==0
 for i in range(20):sql(f"insert into {s}.posts(id,kind,title,author,removed,restricted,directed) values('{ident(500+i)}','project','Public fixture {i}','{ident(1)}',false,false,false)")
 assert ok(facts())['count']==12 # exact visible catalogue, not all 20 records
 sql(f"update {s}.posts set guest_exhibition=true");assert ok(facts())['count']==0;sql(f"update {s}.posts set guest_exhibition=false")
 for col in ['restricted','removed','directed']:
  sql(f"update {s}.posts set {col}=true");assert ok(facts())['count']==0;sql(f"update {s}.posts set {col}=false")
 for condition,restore in [("featured=false","featured=true"),("publish_at=now()+interval '1 day'","publish_at=now()"),("expires_at=now()-interval '1 day'","expires_at=null")]:
  sql(f"update {s}.posts set {condition}");assert ok(facts())['count']==0;sql(f"update {s}.posts set {restore}")
 sql(f"update {s}.members set suspended=true where id='{ident(1)}'");assert ok(facts())['count']==0;sql(f"update {s}.members set suspended=false where id='{ident(1)}'")
 deny(facts(query='joined_count'));deny(facts(scope='general',query='joined_count'));deny(facts(scope='general',query='project_status',project=project))
 deny(facts(scope='private',query='joined_count'));sql(f"insert into {s}.founder_ai_settings values('{ident(9)}',true,'founder-private-ai-v2')")
 assert ok(facts(scope='private',query='joined_count'))['count']==2
 sql(f"update {s}.projects set phase='Archived' where id='{other}'");assert ok(facts(scope='private',query='joined_count'))['count']==1
 deny(facts(scope='project',query='project_status',project=project));ok(chat('accept',channel='project',pid=project,policy='stormbound-ai-v1'))
 r=ok(facts(scope='project',query='project_status',project=project));assert r['total']==r['completed']==0 and r['project']==project
 sql(f"insert into {s}.work(project,author,kind,title,state) values('{project}','{ident(9)}','Task','Not returned','Done'),('{project}','{ident(9)}','Task','Also private','To do')")
 r=ok(facts(scope='project',query='project_status',project=project));assert r['total']==2 and r['completed']==1 and 'Not returned' not in json.dumps(r)
 deny(facts(scope='project',query='public_count',project=project));deny(facts(scope='project',query='project_status',project=other));deny(facts(query='public_count',project=project));deny(facts(member=ident(4)))
 sql(f"update {s}.team set status='Removed' where project='{project}' and member='{ident(9)}'");deny(facts(scope='project',query='project_status',project=project));assert ok(facts(scope='private',query='joined_count'))['count']==0;sql(f"update {s}.team set status='Joined' where project='{project}' and member='{ident(9)}'")
 ok(chat('revoke',channel='project',pid=project,policy='stormbound-ai-v1'));deny(facts(scope='project',query='navigation',project=project))
 r=ok(facts(query='navigation'));assert r['guide']['entries'] and r['as_of']
 sql(f"create or replace function {s}.guest_catalogue() returns jsonb language sql as $$select '{{}}'::jsonb$$")
 r=facts();deny(r);assert 'FACTS_UNKNOWN' in r[1]
 sql(f"update {s}.ask_talia_config set enabled=false");deny(facts(scope='general'));sql(f"update {s}.ask_talia_config set enabled=true")
 sql(f"update {s}.ask_talia_consents set revoked_at=now()");deny(facts())
 sql(f"update {s}.founder_ai_settings set accepted=false");deny(facts(scope='private',query='joined_count'))
 sql(f"update {s}.age_band set band='teen' where id='{ident(9)}'");deny(facts(scope='general'));sql(f"delete from {s}.age_band where id='{ident(9)}'");deny(facts(scope='general'))
 assert sql(f"select count(*) from {s}.ask_talia_posts")[1]=='0';assert sql(f"select count(*) from {s}.chat_ai_messages")[1]=='0';assert sql(f"select count(*) from {s}.project_code_versions")[1]=='0'
 print('Read-only facts SQL passed: real guest visibility + bounded catalogue, zero vs failure, founder/adult/consent/role/member/revocation gates, private joined-only count, exact project progress, cross-scope/no private fields, no posts/code/provider writes. Local synthetic data only.')
finally:
 sql(f'drop schema if exists {s} cascade');connection=original_connection;sql('drop database chat_talia_fixture')
