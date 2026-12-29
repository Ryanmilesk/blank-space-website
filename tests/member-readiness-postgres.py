"""Executable local DM/privacy/read-cursor regression; no production records."""
exec(open('tests/ask-talia-postgres.py').read().split("s='ask_talia_fixture_20261228'")[0])
connection+=b" options='-c plpgsql.variable_conflict=error'"
s='readiness_fixture'
def ident(n):return '00000000-0000-4000-8000-'+str(n).zfill(12)
def as_member(n):return f"select set_config('readiness.uid','{ident(n)}',false);set role authenticated;"
def rpc(action,n=2,**p):return sql(as_member(n)+f"select {s}.dm('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def notices(n):return sql(as_member(n)+f"select {s}.notice_inbox()",True)
def cool():sql(f"update {s}.cooldowns set touched=now()-interval '1 hour'")
def denied(result,text):assert not result[0] and text in result[1],result
try:
 sql(Path('tests/readiness-auth.sql').read_text())
 source=Path('supabase/migrations/202612210007_direct_messages.sql').read_text().split('do $migration$')[0]
 source=source.replace('bs_private.',s+'.').replace('auth.',s+'.').replace('public.bs_features',s+'.features').replace('public.bs_members',s+'.members').replace('public.bs_is_leader',s+'.is_leader').replace('public.bs_dm_review',s+'.dm_review').replace('public.bs_dm',s+'.dm')
 sql(source)
 sql(f"create function {s}.notice_inbox() returns jsonb language sql security definer set search_path='' as $$select {s}.dm_notices()$$;revoke all on function {s}.notice_inbox() from public,anon;grant execute on function {s}.notice_inbox() to authenticated")
 for n in range(1,8):
  sql(f"insert into {s}.users values('{ident(n)}',"+('null' if n==7 else 'now()')+f");insert into {s}.members(id,username,display_name,discoverable) values('{ident(n)}','fixture{n}','Fixture {n}',{str(n!=3).lower()});insert into {s}.preferences values('{ident(n)}',true)")
  if n!=6:sql(f"insert into {s}.age_band values('{ident(n)}','"+('teen' if n==5 else 'adult')+"')")
 sql(f"insert into {s}.admins values('{ident(1)}',true);update {s}.features set enabled=true where kind='direct_messages'")
 for n in [5,6,7]:denied(rpc('inbox',n=n),'eligible verified adults')
 denied(rpc('preferences',enabled=True),'acknowledge')
 for n in [1,2,3,4]:assert rpc('preferences',n=n,enabled=True,acknowledged=True)[0]
 denied(rpc('request',member=ident(3)),'Member unavailable') # hidden profiles stay hidden to ordinary members
 thread=json.loads(rpc('request',member=ident(1))[1]);assert rpc('request',member=ident(1))[1]==json.dumps(thread)
 denied(rpc('send',thread=thread,body='No pre-accept message',nonce=ident(500)),'Action unavailable')
 assert any(x['href']=='#messages/'+thread for x in json.loads(notices(1)[1]))
 assert not json.loads(notices(3)[1])
 assert rpc('accept',n=1,thread=thread)[0]
 for number in range(1,21):
  cool();r=rpc('send',thread=thread,body='Fixture message '+str(number),nonce=ident(500+number));assert r[0],r
 before=json.loads(rpc('read',n=1,thread=thread)[1])['messages'];assert [int(m['id']) for m in before]!=list(range(1,21))
 assert rpc('seen',n=1,thread=thread,cursor=before[-1]['id'])[0];assert json.loads(rpc('inbox',n=1)[1])['threads'][0]['unread']
 migration=next(Path('supabase/migrations').glob('*_dm_numeric_history.sql'))
 sql(migration.read_text().replace('public.bs_dm',s+'.dm'))
 after=json.loads(rpc('read',n=1,thread=thread)[1]);assert [int(m['id']) for m in after['messages']]==list(range(1,21));assert all(isinstance(m['id'],str) for m in after['messages'])
 assert rpc('seen',n=1,thread=thread,cursor=after['messages'][-1]['id'])[0];assert not json.loads(rpc('inbox',n=1)[1])['threads'][0]['unread'];assert not json.loads(notices(1)[1])
 for number in range(21,66):
  cool();assert rpc('send',thread=thread,body='Fixture message '+str(number),nonce=ident(500+number))[0]
 page=json.loads(rpc('read',n=1,thread=thread)[1])['messages'];assert [int(m['id']) for m in page]==list(range(16,66))
 older=json.loads(rpc('read',n=1,thread=thread,before=page[0]['id'])[1])['messages'];assert [int(m['id']) for m in older]==list(range(1,16))
 assert rpc('send',thread=thread,body='Fixture message 65',nonce=ident(565))[1]==json.dumps('65')
 for n in [3,4]:denied(rpc('read',n=n,thread=thread),'Conversation unavailable')
 denied(sql(f"set role anon;select {s}.dm('inbox','{{}}')",True),'permission denied')
 denied(sql(as_member(2)+f"select * from {s}.dm_messages",True),'permission denied')
 denied(sql(as_member(4)+f"select {s}.dm_review('read','{{}}')",True),'Founder access required')
 denied(sql(as_member(1)+f"select {s}.dm_review('read','{{}}')",True),'specific review reason')
 sql(f"insert into {s}.blocks values('{ident(1)}','{ident(2)}')")
 denied(rpc('read',n=1,thread=thread),'Conversation unavailable');denied(rpc('send',thread=thread,body='Blocked',nonce=ident(900)),'Conversation unavailable');assert not json.loads(notices(1)[1])
 sql(f"delete from {s}.blocks;update {s}.members set suspended=true where id='{ident(2)}'")
 denied(rpc('inbox'),'eligible verified adults');sql(f"update {s}.members set suspended=false")
 assert rpc('preferences',enabled=False)[0];assert not json.loads(rpc('read',n=1,thread=thread)[1])['can_send']
 denied(rpc('send',thread=thread,body='Opted out',nonce=ident(901)),'Action unavailable')
 assert json.loads(rpc('read',n=1,thread=thread)[1])['messages'][-1]['body']=='Fixture message 65'
 print('Member PostgreSQL readiness passed: reproduced text-ID/read-cursor failure; numeric 1–65 history and paging, string IDs, grouped notifications clear, accepted requests/idempotence, hidden-profile eligibility, age/unknown/unverified/suspension, opt-out, blocks, nonparticipants/anonymous/direct-table and unaudited review denial. Local fixture users only.')
finally:
 sql(f'drop schema if exists {s} cascade')
