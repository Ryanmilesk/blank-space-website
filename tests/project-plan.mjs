import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
const db=new PGlite(),id=n=>'00000000-0000-4000-8000-00000000000'+n;
const q=async(s,p=[])=>(await db.query(s,p)).rows;
const as=n=>db.exec("reset role;select set_config('test.uid','"+id(n)+"',false);set role authenticated");
const rpc=async(name,action,p={})=>(await q('select bs_'+name+'($1,$2) x',[action,p]))[0].x;
const cool=()=>db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour';set role authenticated");
try{
 await db.exec(readFileSync('tests/fixture.sql','utf8'));
 // Create an older fixture task before adding plan_phase, to verify metadata-only defaults.
 const migrations=readdirSync('supabase/migrations').sort();
 for(const f of migrations.filter(f=>!f.endsWith('_project_plan.sql')))await db.exec(readFileSync('supabase/migrations/'+f,'utf8'));
 for(let n=1;n<=4;n++){
  await db.exec('reset role');await q('insert into auth.users values($1,now(),$2)',[id(n),{age_band:'adult'}]);
  await as(n);await q("select bs_save_profile($1,'Member','Bio','Art','cat','dusk',array['Gaming'],'Gaming',true,true)",['plan'+n]);
 }
 await db.exec("reset role;insert into bs_private.admins values('"+id(1)+"',true),('"+id(3)+"',false)");
 await as(1);await q("select bs_toggle('workspaces',true,'fixture')");
 const project=await rpc('collab','propose',{name:'Fixture plan',summary:'Fixture only',department:'Gaming',needs:'Tester',commitment:'Flexible',recruitment:'Open'});
 const collab=(a,p={})=>rpc('collab',a,{project,...p});const plan=(a,p={})=>rpc('project_plan',a,{project,...p});
 await collab('phase',{status:'Team formation'});
 await as(2);await collab('join');await as(3);await collab('join');await as(1);
 await collab('add',{kind:'Task',title:'Existing assigned task',body:'Original history',member:id(2)});
 const before=(await collab('open')).work.find(w=>w.title==='Existing assigned task'),task=before.id;
 await db.exec('reset role');await db.exec(readFileSync('supabase/migrations/202612210010_project_plan.sql','utf8'));await as(1);
 const after=(await collab('open')).work.find(w=>w.id===task);assert.equal(after.plan_phase,1);delete after.plan_phase;assert.deepEqual(after,before);
 assert.deepEqual((await plan('get')).phases,[{number:1,name:'Phase 1',position:1}]);
 await plan('phase',{name:'Build',position:2});await plan('place',{id:task,number:2});
 assert.equal((await collab('open')).work.find(w=>w.id===task).plan_phase,2);
 await as(2);assert.equal((await plan('get')).can_manage,false);await assert.rejects(plan('phase',{name:'Denied'}));await assert.rejects(plan('assign',{id:task,member:id(2)}));
 await as(3);assert.equal((await plan('get')).can_manage,true);await plan('phase',{number:2,name:'Create',position:3});await plan('assign',{id:task,member:id(3)});
 const assigned=(await q('select bs_dashboard() x'))[0].x.notices;assert(assigned.some(n=>n.message==='You have a task assignment'));
 await plan('assign',{id:task,member:''});assert.equal((await collab('open')).work.find(w=>w.id===task).assigned,null);
 await assert.rejects(plan('assign',{id:task,member:id(4)}));
 await as(2);await cool();await plan('poll',{question:'Which approach?',options:['Small prototype','Documentation first']});
 let poll=(await plan('get')).polls[0];assert.equal(poll.question,'Which approach?');
 await plan('vote',{id:poll.id,choice:1});await plan('vote',{id:poll.id,choice:1});await cool();await plan('vote',{id:poll.id,choice:2});
 assert.deepEqual((await plan('get')).polls[0].counts,[0,1]);
 await as(3);await plan('vote',{id:poll.id,choice:1});assert.deepEqual((await plan('get')).polls[0].counts,[1,1]);
 await assert.rejects(plan('vote',{id:poll.id,choice:3}));
 await as(4);await assert.rejects(plan('get'));await assert.rejects(plan('vote',{id:poll.id,choice:1}));await assert.rejects(q('select * from bs_private.plan_votes'));
 await as(1);await collab('remove',{member:id(2)});assert.deepEqual((await plan('get')).polls[0].counts,[1,0]);
 await as(2);await assert.rejects(plan('get'));await assert.rejects(plan('vote',{id:poll.id,choice:1}));
 await as(1);await collab('phase',{status:'Archived'});assert.equal((await plan('get')).readonly,true);
 for(const [a,p] of [['phase',{name:'Denied'}],['place',{id:task,number:1}],['assign',{id:task,member:id(1)}],['poll',{question:'No',options:['A','B']}],['vote',{id:poll.id,choice:1}]])await assert.rejects(plan(a,p));
 await db.exec('reset role;set role anon');await assert.rejects(plan('get'),/permission/);
 console.log('Project plan fixtures passed: pre-migration task/assignment/history preservation, Phase 1 default, phase editing/order, joined admin assignment with alerts, unassigned read, member/nonmember/removed permissions, one vote/member, private results and archived read-only.');
}catch(e){console.error(e.message,e.params||'');process.exitCode=1}finally{await db.close()}
