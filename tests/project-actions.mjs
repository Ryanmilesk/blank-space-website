import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
const db=new PGlite(),id=n=>'00000000-0000-4000-8000-00000000000'+n;
const q=async(s,p=[])=>(await db.query(s,p)).rows;
const as=n=>db.exec("reset role;select set_config('test.uid','"+id(n)+"',false);set role authenticated");
const call=async(action,p={})=>(await q('select bs_collab($1,$2) value',[action,p]))[0].value;
const notices=async()=>(await q('select bs_dashboard() value'))[0].value.notices||[];
const mine=async()=>(await q('select bs_my_projects() value'))[0].value;
const count=async(text)=>(await notices()).filter(n=>n.message===text).length;
const cool=()=>db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated");
try{
 await db.exec(readFileSync('tests/fixture.sql','utf8'));
 for(const f of readdirSync('supabase/migrations').sort())await db.exec(readFileSync('supabase/migrations/'+f,'utf8'));
 for(let n=1;n<=6;n++){
  await db.exec('reset role');await q('insert into auth.users values($1,now(),$2)',[id(n),{age_band:n===6?'teen':'adult'}]);
  await as(n);await q("select bs_save_profile($1,'Member','Bio','Art','cat','dusk',array['Gaming'],'Gaming',true,true)",['actor'+n]);
 }
 await db.exec("reset role;insert into bs_private.admins values('"+id(1)+"',true),('"+id(5)+"',false)");
 await as(1);await q("select bs_toggle('workspaces',true,'test only')");
 await call('clearance',{username:'actor2',approved:true});
 await as(2);
 const project=await call('propose',{name:'Team fixture',summary:'Private proposal details',department:'Gaming',needs:'Tester',commitment:'Flexible',recruitment:'Apply'});
 const act=(a,p={})=>call(a,{project,...p});
 for(const n of [1,5]){await as(n);assert.equal(await count('Project proposal ready for review'),1);assert.equal((await mine()).length,0)}
 for(const n of [3,4,6]){await as(n);assert.deepEqual(await notices(),[]);assert.deepEqual(await mine(),[]);await assert.rejects(act('open'))}
 await as(1);await act('phase',{status:'Team formation'});
 await as(3);await act('join');
 await as(2);let notice=(await notices()).find(n=>n.message==='Project application awaiting review');
 assert.equal(notice.href,'#workspaces/'+project+'/team/'+id(3));
 await act('approve',{member:id(3)});assert.equal(await count('Project application awaiting review'),0);
 await as(3);assert.equal(await count('You joined a project team'),1);assert.equal((await mine())[0].id,project);
 await as(2);await act('invite',{username:'actor4'});
 await as(4);assert.equal(await count('You have a project invitation'),1);assert.deepEqual(await mine(),[]);
 await assert.rejects(act('open'));await act('join');
 assert.equal(await count('You have a project invitation'),0);assert.equal(await count('You joined a project team'),1);
 await as(2);await act('add',{kind:'Task',title:'Test assignment',member:id(3)});
 const task=(await act('open')).work[0].id;
 await as(3);assert.equal(await count('You have a task assignment'),1);
 assert.equal((await notices()).find(n=>n.message==='You have a task assignment').href,'#workspaces/'+project+'/task/'+task);
 await as(2);await act('assign',{id:task,member:id(3)});
 await as(3);assert.equal(await count('You have a task assignment'),1);
 await as(2);await act('assign',{id:task,member:id(4)});
 await as(3);assert.equal(await count('You have a task assignment'),0);assert.equal(await count('A task assignment changed'),1);
 await as(4);assert.equal(await count('You have a task assignment'),1);
 await act('move',{id:task,status:'Done'});
 await as(2);assert.equal(await count('Completed task awaiting verification'),1);
 await act('verify',{id:task});assert.equal(await count('Completed task awaiting verification'),0);
 for(const status of ['Planning','Development','Testing','Launch review'])await act('phase',{status});
 for(const n of [1,5]){await as(n);assert.equal(await count('Project launch ready for review'),1)}
 await as(3);assert.equal(await count('Project launch ready for review'),0);
 await as(1);await act('phase',{status:'Published'});assert.equal(await count('Project launch ready for review'),0);
 await as(2);await act('remove',{member:id(4)});
 await as(4);assert.deepEqual(await notices(),[]);assert.deepEqual(await mine(),[]);await assert.rejects(act('open'));
 await assert.rejects(q('select * from bs_private.proposal_alerts'));
 await as(1);await q("select bs_toggle('workspaces',false,'test shutdown')");
 await as(3);assert.deepEqual(await notices(),[]);assert.deepEqual(await mine(),[]);
 console.log('Founder/admin review, applications, invitations, team joins, assignments, reassignment, deduplication, revocation, flags and nonmember access passed.');
}finally{await db.close()}
