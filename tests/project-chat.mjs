import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
const db=new PGlite(),id=n=>'00000000-0000-4000-8000-00000000000'+n;
const q=async(s,p=[])=>(await db.query(s,p)).rows;
const as=n=>db.exec("reset role;select set_config('test.uid','"+id(n)+"',false);set role authenticated");
const call=async(a,p={})=>(await q('select bs_collab($1,$2) x',[a,p]))[0].x;
const nonce=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
try{
 await db.exec(readFileSync('tests/fixture.sql','utf8'));
 for(const f of readdirSync('supabase/migrations').sort())await db.exec(readFileSync('supabase/migrations/'+f,'utf8'));
 for(let n=1;n<=4;n++){
  await db.exec('reset role');await q('insert into auth.users values($1,now(),$2)',[id(n),{age_band:n===4?'teen':'adult'}]);
  await as(n);await q("select bs_save_profile($1,'Member','Bio','Art','cat','dusk',array['Gaming'],'Gaming',true,true)",['chat'+n]);
 }
 await db.exec("reset role;insert into bs_private.admins values('"+id(1)+"',true)");
 await as(1);await q("select bs_toggle('workspaces',true,'test only')");
 const project=await call('propose',{name:'Private team',summary:'Private summary',department:'Gaming',needs:'Tester',commitment:'Flexible',recruitment:'Open'});
 await call('phase',{project,status:'Team formation'});
 const chat=async(action,p={})=>(await q('select bs_project_chat($1,$2) x',[action,{project,...p}]))[0].x;
 const mine=async()=>(await q('select bs_my_projects() x'))[0].x;
 await as(3);await assert.rejects(chat('list'));await assert.rejects(chat('send',{body:'No',nonce:nonce(1)}));
 await as(4);await assert.rejects(chat('list'));
 await as(2);await call('join',{project});
 await as(1);
 const first=await chat('send',{body:'<script>private</script>',nonce:nonce(1)});
 assert.equal(await chat('send',{body:'<script>private</script>',nonce:nonce(1)}),first);
 await assert.rejects(chat('send',{body:'Different',nonce:nonce(1)}));
 assert.equal((await mine())[0].unread,false);
 await as(2);assert.equal((await mine())[0].unread,true);
 const rows=(await chat('list')).messages;assert.equal(rows.length,1);assert.equal(rows[0].body,'<script>private</script>');
 await assert.rejects(chat('seen',{cursor:'999999'}));
 await chat('seen',{cursor:first});assert.equal((await mine())[0].unread,false);
 await chat('send',{body:'Reply',nonce:nonce(2)});
 await as(1);assert.equal((await mine())[0].unread,true);
 // More than twelve messages must remain numeric across the 9→10 boundary.
 for(let n=3;n<=13;n++){
  await db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated");
  assert.equal(await chat('send',{body:'Fixture message '+n,nonce:nonce(n)}),String(n));
 }
 const ordered=(await chat('list')).messages;
 assert.deepEqual(ordered.map(m=>m.id),Array.from({length:13},(_,i)=>String(i+1)));
 assert(ordered.every(m=>typeof m.id==='string'));
 assert.deepEqual((await chat('list',{before:'10'})).messages.map(m=>m.id),Array.from({length:9},(_,i)=>String(i+1)));
 assert.deepEqual((await chat('list',{before:'13'})).messages.map(m=>m.id),Array.from({length:12},(_,i)=>String(i+1)));
 await as(2);assert.equal((await mine())[0].unread,true);
 await chat('seen',{cursor:'9'});assert.equal((await mine())[0].unread,true);
 await chat('seen',{cursor:'13'});assert.equal((await mine())[0].unread,false);
 await chat('seen',{cursor:'9'});assert.equal((await mine())[0].unread,false);
 await as(1);
 await call('remove',{project,member:id(2)});
 await as(2);await assert.rejects(chat('list'));await assert.rejects(chat('send',{body:'Denied',nonce:nonce(3)}));await assert.rejects(chat('seen',{cursor:first}));
 assert.deepEqual(await mine(),[]);
 await assert.rejects(q('select * from bs_private.project_messages'));
 await as(1);await q("select bs_toggle('chat',false,'test shutdown')");await assert.rejects(chat('list'));
 await q("select bs_toggle('chat',true,'resume test')");
 await db.exec("reset role;set role anon");
 await assert.rejects(chat('list'),/permission/);
 console.log('Project Chat numeric ordering of 13 messages across 9→10, string IDs/pagination, monotonic unread clearing, membership, removed/nonmember/teen denial, message privacy, idempotent sends, unread clearing and feature controls passed.');
}finally{await db.close()}
