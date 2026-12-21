import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
const db=new PGlite(),id=n=>'00000000-0000-4000-8000-00000000000'+n;
const q=async(s,p=[])=>(await db.query(s,p)).rows;
const as=n=>db.exec("reset role;select set_config('test.uid','"+id(n)+"',false);set role authenticated");
const dm=async(a,p={})=>(await q('select bs_dm($1,$2) x',[a,p]))[0].x;
const review=async(a,p={})=>(await q('select bs_dm_review($1,$2) x',[a,p]))[0].x;
const cool=()=>db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated");
const notices=async()=>(await q('select bs_dashboard() x'))[0].x.notices||[];
try{
 await db.exec(readFileSync('tests/fixture.sql','utf8'));
 for(const f of readdirSync('supabase/migrations').sort())await db.exec(readFileSync('supabase/migrations/'+f,'utf8'));
 for(let n=1;n<=6;n++){
  await db.exec('reset role');await q('insert into auth.users values($1,now(),$2)',[id(n),{age_band:n===6?'teen':'adult'}]);
  await as(n);await q("select bs_save_profile($1,'Member','Bio','Art','cat','dusk',array['Gaming'],'Gaming',$2,true)",['inbox'+n,n!==3]);
 }
 await db.exec("reset role;insert into bs_private.admins values('"+id(1)+"',true),('"+id(5)+"',false);insert into bs_private.staff values('"+id(4)+"','moderator','')");
 await as(1);await assert.rejects(dm('inbox'),/unavailable/);
 await q("select bs_toggle('direct_messages',true,'fixture only')");
 await assert.rejects(dm('preferences',{enabled:true}),/acknowledge/);
 for(const n of [1,2,3,4,5]){await as(n);await dm('preferences',{enabled:true,acknowledged:true})}
 await as(6);await assert.rejects(dm('inbox'));await assert.rejects(dm('preferences',{enabled:true,acknowledged:true}));
 await as(2);assert.deepEqual(await dm('find',{query:'inbox3'}),[]);
 await assert.rejects(dm('request',{member:id(3)}));
 await as(1);await assert.rejects(q('select bs_member_card($1)',[id(3)]));const candidates=await dm('find',{query:'inbox3'});
 assert.deepEqual(Object.keys(candidates[0]).sort(),['display_name','id','username']);
 const outreach=await dm('request',{member:id(3)});assert.equal(await dm('request',{member:id(3)}),outreach);
 await assert.rejects(dm('send',{thread:outreach,body:'Too soon',nonce:id(1)}));
 await assert.rejects(dm('accept',{thread:outreach}));
 await as(3);assert.equal((await notices()).filter(n=>n.href==='#messages/'+outreach).length,1);
 await dm('decline',{thread:outreach});assert.equal((await notices()).filter(n=>n.href==='#messages/'+outreach).length,0);
 await as(1);await assert.rejects(dm('request',{member:id(3)}));
 await cool();const otherThread=await dm('request',{member:id(5)});
 await as(5);await dm('accept',{thread:otherThread});
 await as(4);await assert.rejects(dm('read',{thread:otherThread}));
 await as(2);const thread=await dm('request',{member:id(3)}).catch(()=>null);assert.equal(thread,null); // Still private.
 const actual=await dm('request',{member:id(4)});
 await as(4);await dm('accept',{thread:actual});
 await as(2);const message=await dm('send',{thread:actual,body:'<script>private fixture</script>',nonce:id(1)});
 assert.equal(await dm('send',{thread:actual,body:'<script>private fixture</script>',nonce:id(1)}),message);
 await cool();await dm('send',{thread:actual,body:'Second fixture message',nonce:id(2)});
 for(const n of [1,3,5]){await as(n);await assert.rejects(dm('read',{thread:actual}));assert(!(await notices()).some(n=>n.href==='#messages/'+actual))}
 await as(4);let bell=(await notices()).filter(n=>n.href==='#messages/'+actual);
 assert.equal(bell.length,1);assert(!JSON.stringify(bell).includes('private fixture'));
 const last=(await dm('read',{thread:actual})).messages.at(-1).id;
 await dm('seen',{thread:actual,cursor:last});assert.equal((await notices()).filter(n=>n.href==='#messages/'+actual).length,0);
 await dm('preferences',{enabled:false});
 await as(2);await assert.rejects(dm('send',{thread:actual,body:'Opt-out denial',nonce:id(3)}));
 await as(4);await dm('preferences',{enabled:true,acknowledged:true});
 await dm('report',{thread:actual,message,reason:'Fixture safety concern'});
 await cool();await dm('report',{thread:actual,message,reason:'Fixture repeated report'});
 for(const n of [2,4,5]){await as(n);await assert.rejects(review('reports'));await assert.rejects(review('read',{message,reason:'Unauthorized reader'}))}
 await as(1);const reports=await review('reports');assert.equal(reports.length,1);
 assert.deepEqual(Object.keys(reports[0]).sort(),['created','id']);
 await assert.rejects(review('read',{report:reports[0].id}),/reason/);
 const inspected=await review('read',{report:reports[0].id,reason:'Investigate fixture report'});
 assert.equal(inspected.body,'<script>private fixture</script>');
 await as(2);assert.equal((await dm('inbox')).safety.length,1);
 await q("select bs_safety('block',$1)",[{id:id(4)}]);
 await assert.rejects(dm('read',{thread:actual}));await assert.rejects(dm('send',{thread:actual,body:'Blocked',nonce:id(2)}));
 assert.equal((await dm('inbox')).safety.length,1); // Transparency survives blocking.
 assert(!(await notices()).some(n=>n.message==='Unread direct messages'));
 await as(1);
 const investigation=await review('investigate',{thread:actual,reference:'CASE-FIXTURE-1',reason:'Specific fixture investigation only',starts:new Date(Date.now()-3600000).toISOString(),ends:new Date(Date.now()+3600000).toISOString()});
 await cool();
 await assert.rejects(review('read',{investigation,message:'99999',reason:'Specific scoped review'}));
 await cool();await review('read',{investigation,message,reason:'Specific scoped review'});
 await review('close',{investigation,reason:'Close completed fixture case'});
 await cool();await assert.rejects(review('read',{investigation,message,reason:'Attempt after closure'}));
 await db.exec('reset role');
 assert.equal((await q('select count(*)::int n from bs_private.dm_reviews'))[0].n,2);
 assert.equal((await q("select count(*)::int n from bs_private.audit where action='dm safety read'"))[0].n,2);
 await as(3);await assert.rejects(q('select * from bs_private.dm_messages'));await assert.rejects(q('delete from bs_private.dm_reviews'));
 await as(1);await q("select bs_toggle('direct_messages',false,'fixture shutdown')");await assert.rejects(dm('inbox'));await assert.rejects(review('reports'));
 await db.exec('reset role;set role anon');await assert.rejects(dm('inbox'),/permission/);
 console.log('DM opt-in, founder/private recipient rules, requests, participant privacy, teen exclusion, blocks, grouped recipient alerts, safety scope/transparency and audit protections passed.');
}finally{await db.close()}
