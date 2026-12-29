"""Reuse tested core then add isolated studio/report fixtures. No production DDL or media."""
from pathlib import Path
source=Path('tests/control-center-postgres.py').read_text();source=source[:source.rfind('finally:')]+"finally:\n pass\n"
exec(source)
import base64,struct,zlib
# A real, original 512-square transparent test PNG (not an artwork placeholder in production).
def chunk(t,data):return struct.pack('>I',len(data))+t+data+struct.pack('>I',zlib.crc32(t+data)&0xffffffff)
png=base64.b64encode(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',512,512,8,6,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+b'\0'*2048)*512))+chunk(b'IEND',b'')).decode()
def studio(action,n=2,aal='aal2',**p):
 p.setdefault('epoch',epoch)
 return sql(claims(n,aal)+f"set role authenticated;select {s}.studio('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def review(action,n=1,aal='aal2',**p):return sql(claims(n,aal)+f"set role authenticated;select {s}.studio_review('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def reports(action,n=2,aal='aal2',**p):return sql(claims(n,aal)+f"set role authenticated;select {s}.report_cases('{action}','"+json.dumps(p).replace("'","''")+"')",True)
def migrate(name):
 text=Path('supabase/migrations/'+name).read_text().replace('bs_private.',s+'.').replace('auth.',s+'.').replace('storage.objects',s+'.objects').replace('public.bs_members',s+'.members').replace('public.bs_posts',s+'.posts').replace('public.bs_features',s+'.features').replace('public.bs_reports',s+'.reports').replace('public.bs_art',s+'.art').replace('public.bs_is_leader()',s+'.is_leader()').replace('public.bs_control_studio_review',s+'.studio_review').replace('public.bs_control_studio',s+'.studio').replace('public.bs_control_reports',s+'.report_cases').replace('public.bs_control',s+'.control').replace('public.bs_project_chat_report',s+'.project_report').replace('public.bs_project_chat',s+'.project_chat')
 sql(text)
try:
 sql(f'''create table {s}.objects(bucket_id text,name text unique,metadata jsonb);alter table {s}.objects enable row level security;grant insert,select on {s}.objects to authenticated;
 create table {s}.shop(id uuid primary key default gen_random_uuid(),label text,slot text,design text,rarity text,price int check(price between 1 and 100000),description text,opens timestamptz,closes timestamptz);
 create table {s}.art(id uuid default gen_random_uuid(),slot text,png text,active boolean);
 create table {s}.tracks(id uuid primary key default gen_random_uuid(),title text,artist text,path text,starts timestamptz,beats_license text,beats_seconds float,beats_bytes bigint);
 create table {s}.beats_limits(singleton boolean,quota_mib int);insert into {s}.beats_limits values(true,40);
 create table {s}.voice_room_drafts(id uuid primary key,title text,archived boolean);insert into {s}.voice_room_drafts values('{ident(600)}','Lo-fi fixture',false);
 create table {s}.beats_lounges(room uuid primary key,enabled boolean,epoch timestamptz);insert into {s}.beats_lounges values('{ident(600)}',false,now());
 create table {s}.beats_queue(room uuid,track uuid,position int,primary key(room,track));''')
 migrate('202612280006_control_studios.sql')
 epoch=int(sql(f'select epoch from {s}.control_operator')[1])
 assert studio('index')[0];assert review('index')[0]
 for action in ['index','reserve_audio','save','publish','open','submit_review']:
  assert not studio(action,aal='aal1')[0];assert not studio(action,n=3)[0]
 assert not review('index',n=2)[0];assert not review('index',aal='aal1')[0]
 payload=dict(label='Fixture portrait',slot='portrait',rarity='Rare',price=25,description='Fixture',rights='original',source='Local fixture creator',permission='Original fixture permission',age_ok=True)
 for bad in [{**payload,'age_ok':False},{**payload,'price':0},{**payload,'slot':'admin'},{**payload,'permission':''}]:assert not studio('save',kind='shop',payload=bad,png=png)[0]
 assert not studio('save',kind='shop',payload=payload,png='not png')[0]
 result=studio('save',kind='shop',payload=payload,png=png);assert result[0],result;aid=json.loads(result[1])
 assert sql(f'select count(*) from {s}.shop')[1]=='0';assert not studio('publish',id=aid,revision=1)[0]
 assert studio('submit_review',id=aid,revision=1)[0]
 assert not review('approve',id=aid,revision=1,reason='Fixture approval reason',rights_confirmed=True,age_confirmed=True)[0]
 assert review('open',id=aid,revision=1,reason='Fixture review purpose')[0]
 assert not review('approve',id=aid,revision=1,reason='Fixture approval reason',rights_confirmed=False,age_confirmed=True)[0]
 assert review('approve',id=aid,revision=1,reason='Fixture approval reason',rights_confirmed=True,age_confirmed=True)[0]
 assert studio('save',id=aid,revision=1,kind='shop',payload=payload,png=png)[0]
 assert not studio('publish',id=aid,revision=2)[0] # Edited revision loses approval.
 assert studio('submit_review',id=aid,revision=2)[0];assert not review('approve',id=aid,revision=2,reason='Stale review cannot approve',rights_confirmed=True,age_confirmed=True)[0];assert review('open',id=aid,revision=2,reason='Fixture rereview purpose')[0];assert review('approve',id=aid,revision=2,reason='Fixture approval reason',rights_confirmed=True,age_confirmed=True)[0]
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda _:studio('publish',id=aid,revision=2),range(2)))
 assert sum(ok for ok,_ in results)==1,results;assert not studio('publish',id=aid,revision=2)[0]
 assert sql(f'select count(*) from {s}.shop')[1]=='1';assert sql(f'select count(*) from {s}.art where active')[1]=='1'
 # Tickets reserve the full 20 MiB; third ticket cannot overbook 40 MiB.
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:reservations=list(pool.map(lambda _:studio('reserve_audio',bytes=1000),range(3)))
 assert sum(ok for ok,_ in reservations)==2,reservations
 t1,t2=[json.loads(value) for ok,value in reservations if ok];assert not studio('reserve_audio',bytes=1)[0]
 assert not sql(claims(2,'aal1')+f"set role authenticated;insert into {s}.objects values('bs-radio','{t1['path']}','{{}}')",True)[0]
 assert not sql(claims(3)+f"set role authenticated;insert into {s}.objects values('bs-radio','{t1['path']}','{{}}')",True)[0]
 assert sql(claims(2)+f"set role authenticated;insert into {s}.objects values('bs-radio','{t1['path']}','{{\"size\":1000,\"mimetype\":\"audio/mpeg\"}}')")[0]
 assert sql(claims(2)+f"set role authenticated;select count(*) from {s}.objects")[1]=='0' # No SELECT policy: cannot mint unrestricted signed URLs.
 music=dict(title='Silent fixture',artist='Fixture author',seconds=2,path=t1['path'],rights='original',source='Local silent fixture',permission='Fixture shared streaming permission',age_ok=True)
 saved=studio('save',kind='track',payload=music);assert saved[0],saved;tid=json.loads(saved[1]);assert not studio('discard_audio',ticket=t1['ticket'])[0]
 assert studio('submit_review',id=tid,revision=1)[0];assert review('open',id=tid,revision=1,reason='Fixture audio rights review')[0];assert review('audio_preview',id=tid,revision=1,reason='Fixture audio rights review')[0];assert review('approve',id=tid,revision=1,reason='Fixture approved audio',rights_confirmed=True,age_confirmed=True)[0];published=studio('publish',id=tid,revision=1);assert published[0],published;track=json.loads(published[1])['published_id']
 assert sql(f"select starts='infinity' from {s}.tracks")[1]=='t' # Not a public radio URL.
 pl=dict(room=ident(600),queue=[track],enabled=True);pid=json.loads(studio('save',kind='playlist',payload=pl)[1]);assert studio('submit_review',id=pid,revision=1)[0];assert review('open',id=pid,revision=1,reason='Fixture playlist review')[0];assert review('approve',id=pid,revision=1,reason='Fixture approved queue',rights_confirmed=True,age_confirmed=True)[0];assert studio('publish',id=pid,revision=1)[0];assert sql(f'select count(*) from {s}.beats_queue')[1]=='1'
 assert not studio('save',kind='playlist',payload={**pl,'room':ident(999)})[0];assert not studio('save',kind='playlist',payload={**pl,'queue':[track,track]})[0]
 assert studio('discard_audio',ticket=t2['ticket'])[0];assert sql(claims(2)+f"select {s}.control_upload_allowed('{t2['path']}')")[1]=='f';assert studio('discard_finish',ticket=t2['ticket'])[0]
 assert assignment('revoke')[0];assert not studio('index')[0];assert not sql(claims(2)+f"select {s}.control_upload_allowed('{t1['path']}')")[1]=='t';assert assignment('activate')[0];assert not studio('publish',id=pid,revision=1)[0];epoch=int(sql(f'select epoch from {s}.control_operator')[1])
 # Add real original project-chat authorization for provenance/report tests.
 sql(f'''alter table {s}.members add column username text default 'fixture',add column display_name text default 'Fixture',add column bio text default 'Public bio',add column discoverable boolean default true;
 alter table {s}.reports alter column id set default gen_random_uuid();alter table {s}.reports add column reporter uuid default '{ident(3)}',add column member_id uuid;
 alter table {s}.concerns add column category text default 'Safety',add column details text default 'Fixture report details',add column reporter uuid default '{ident(3)}',add column response text;
 alter table {s}.activity_reports add column reporter uuid default '{ident(3)}',add column reason text default 'Fixture report';alter table {s}.voice_reports add column reporter uuid default '{ident(3)}',add column reason text default 'Fixture report';
 alter table {s}.ask_talia_posts add column question text,add column answer text,add column author uuid;
 create table {s}.projects(id uuid primary key,lead uuid,phase text);create table {s}.team(project uuid,member uuid,status text,primary key(project,member));
 alter table {s}.reports add unique(reporter,member_id),add check(num_nonnulls(post_id,member_id)=1);
 create function {s}.allowed(who uuid) returns boolean language sql as $$select true$$;create function {s}.builder_ok(who uuid) returns boolean language sql as $$select exists(select from {s}.members where id=who and not suspended)$$;
 create function {s}.team_clear(pid uuid,who uuid) returns boolean language sql as $$select true$$;create function {s}.require_feature(k text) returns void language sql as $$select$$;''')
 source=Path('supabase/migrations/202612210006_project_chat.sql').read_text().split('create or replace function public.bs_my_projects')[0].replace('bs_private.',s+'.').replace('auth.',s+'.').replace('public.bs_members',s+'.members').replace('public.bs_project_chat',s+'.project_chat')
 sql(source)
 migrate('202612280007_control_report_cases.sql')
 assert reports('index')[0]
 for action in ['overview','settings','moderation_index','audit']:assert call(action)[0]
 sql(f"insert into {s}.projects values('{ident(700)}','{ident(1)}','Planning');insert into {s}.team values('{ident(700)}','{ident(2)}','Joined');insert into {s}.project_messages(project,author,nonce,body) values('{ident(700)}','{ident(3)}','{ident(701)}','PRIVATE PROJECT FIXTURE')")
 def project_report(n=2):return sql(claims(n)+f"select {s}.project_report('{{\"project\":\"{ident(700)}\",\"message\":\"1\",\"reason\":\"Fixture project reason\"}}')",True)
 assert not project_report(3)[0];r=project_report();assert r[0],r;assert project_report()[1]==r[1]
 sql(f"insert into {s}.project_messages(project,author,nonce,body) values('{ident(700)}','{ident(3)}','{ident(702)}','SECOND PRIVATE FIXTURE')");second=sql(claims(2)+f"select {s}.project_report('{{\"project\":\"{ident(700)}\",\"message\":\"2\",\"reason\":\"Second fixture reason\"}}')",True);assert second[0],second;assert second[1]==r[1];assert sql(f'select count(*) from {s}.control_report_links')[1]=='2'
 sql(f"update {s}.team set status='Removed' where member='{ident(2)}'");assert not project_report()[0]
 index=json.loads(call('moderation_index')[1]);assert index['counts']['Projects']==1;assert 'PRIVATE PROJECT' not in json.dumps(index)
 private=reports('open',category='Projects',reference=json.loads(r[1]),reason='Fixture private metadata');assert private[0],private;assert 'PRIVATE PROJECT' not in private[1];assert not reports('respond',category='Projects',reference=json.loads(r[1]),reason='Fixture no private action')[0]
 assert reports('escalate',category='Projects',reference=json.loads(r[1]),reason='Founder/project member review required')[0]
 for cat,ref in [('DM',ident(500)),('Shop',ident(501)),('Posts',ident(401))]:assert reports('open',category=cat,reference=ref,reason='Fixture case read purpose')[0]
 assert not reports('respond',category='DM',reference=ident(500),reason='No private transcript authority')[0]
 assert reports('respond',category='Shop',reference=ident(501),reason='Fixture shop response',response='Reviewed fixture concern')[0]

 # Every report category is routed without borrowing another category's authority.
 sql(f"insert into {s}.concerns(id,kind,submitted) values('{ident(510)}','image',now()),('{ident(511)}','game',now());insert into {s}.activity_reports(id,resolved,created_at) values('{ident(512)}',false,now());insert into {s}.voice_reports(id,resolved,created_at) values('{ident(513)}',false,now());insert into {s}.ask_talia_posts(id,state,question,answer,author) values('{ident(514)}','published','Safe public fixture','Safe public reply','{ident(3)}');insert into {s}.ask_talia_reports values('{ident(514)}',now());insert into {s}.reports(id,member_id,reason) values('{ident(515)}','{ident(3)}','Fixture public profile report')")
 assert not reports('open',category='Profiles',reference=ident(401),reason='Wrong category fixture')[0]
 for cat,ref in [('Media',510),('Games',511),('Games',512),('Voice',513),('AI',514),('Profiles',515)]:
  assert reports('open',category=cat,reference=ident(ref),reason='Fixture authorized category')[0]
  assert reports('respond',category=cat,reference=ident(ref),reason='Fixture category resolution',response='Reviewed safe fixture')[0]
 sql(f"update {s}.members set discoverable=false where id='{ident(3)}';insert into {s}.reports(id,member_id,reporter,reason) values('{ident(516)}','{ident(3)}','{ident(4)}','Fixture private profile report')")
 hidden=reports('open',category='Profiles',reference=ident(516),reason='Fixture private reference');assert hidden[0],hidden;assert json.loads(hidden[1])['restricted'] and not json.loads(hidden[1])['can_respond'];assert 'Public bio' not in hidden[1];assert not reports('respond',category='Profiles',reference=ident(516),reason='Private resolution denied')[0]
 for cat,ref in [('DM',500),('Media',510),('Voice',513),('AI',514)]:
  assert not reports('open',n=3,category=cat,reference=ident(ref),reason='Nonoperator read denied')[0];assert not reports('open',aal='aal1',category=cat,reference=ident(ref),reason='AAL1 read denied')[0]
 assert assignment('revoke')[0];assert not reports('open',category='DM',reference=ident(500),reason='Revoked access denied')[0];assert not reports('escalate',category='DM',reference=ident(500),reason='Revoked case action denied')[0]
 print('Studios/report SQL fixtures passed: independent reviewed revisions, real shop/art publication, private audio ticket RLS/quota, track/playlist publication, no arbitrary rooms/files, revocation, membership-protected project provenance, private-case denial and concern response. No real uploads/data used.')
finally:
 sql(f'drop schema if exists {s} cascade')
