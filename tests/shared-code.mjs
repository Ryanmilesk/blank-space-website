import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
const db=new PGlite(),id=n=>'00000000-0000-4000-8000-00000000000'+n;
const q=async(s,p=[])=>(await db.query(s,p)).rows;
const as=n=>db.exec("reset role;select set_config('test.uid','"+id(n)+"',false);set role authenticated");
const collab=async(a,p={})=>(await q('select bs_collab($1,$2) x',[a,p]))[0].x;
try{
 await db.exec(readFileSync('tests/fixture.sql','utf8'));
 for(const f of readdirSync('supabase/migrations').sort())await db.exec(readFileSync('supabase/migrations/'+f,'utf8'));
 for(let n=1;n<=4;n++){
  await db.exec('reset role');await q('insert into auth.users values($1,now(),$2)',[id(n),{age_band:'adult'}]);
  await as(n);await q("select bs_save_profile($1,'Member','Bio','Art','cat','dusk',array['Gaming'],'Gaming',true,true)",['code'+n]);
 }
 await db.exec("reset role;insert into bs_private.admins values('"+id(1)+"',true)");
 await as(1);await q("select bs_toggle('workspaces',true,'fixture')");
 const project=await collab('propose',{name:'Fixture shared code',summary:'Fixture only',department:'Gaming',needs:'Tester',commitment:'Flexible',recruitment:'Open'});
 await collab('phase',{project,status:'Team formation'});
 const code=async(action,p={})=>(await q('select bs_project_code($1,$2) x',[action,{project,...p}]))[0].x;
 const source='# UTF-8 café 🐍\nif True:\n\tprint("<script>inert</script>")\n    # four spaces\n';
 assert.equal((await code('get')).revision,0);
 await code('save',{body:source,expected_revision:0});
 const saved=await code('get');assert.equal(saved.body,source);assert.equal(saved.revision,1);assert.equal(saved.history[0].author,id(1));assert(saved.created);
 await assert.rejects(code('save',{body:'stale',expected_revision:0}),/file changed/);
 await as(3);await assert.rejects(code('get'));await assert.rejects(code('save',{body:'no',expected_revision:1}));
 await as(2);await collab('join',{project});
 assert.equal((await code('get')).body,source);assert.equal((await code('get')).can_edit,false);
 await assert.rejects(code('save',{body:'no',expected_revision:1}));await assert.rejects(code('editor',{member:id(2),enabled:true}));
 await assert.rejects(q('select * from bs_private.project_code_versions'));
 await assert.rejects(q('update bs_private.project_code_versions set body=\'tampered\''));
 await as(1);await assert.rejects(code('editor',{member:id(2)}));
 await code('editor',{member:id(2),enabled:true});
 await as(2);assert.equal((await code('get')).can_edit,true);
 await code('save',{body:source+'# revision two\n',expected_revision:1});
 assert.equal((await code('get',{revision:1})).body,source);
 assert.equal((await code('get')).history.length,2);
 await as(1);await collab('remove',{project,member:id(2)});
 await as(2);await assert.rejects(code('get'));await assert.rejects(code('get',{revision:1}));await assert.rejects(code('save',{body:'no',expected_revision:2}));
 await db.exec('reset role');await q("update bs_private.team set status='Joined' where project=$1 and member=$2",[project,id(2)]);await as(2);assert.equal((await code('get')).can_edit,false);
 // Founder access is not a global bypass: remove own fixture membership directly as test owner.
 await db.exec('reset role');await q("update bs_private.team set status='Removed' where project=$1 and member=$2",[project,id(1)]);
 await as(1);await assert.rejects(code('get'));await assert.rejects(code('save',{body:'no',expected_revision:2}));
 await db.exec('reset role');await q("update bs_private.team set status='Joined' where project=$1 and member=$2",[project,id(1)]);
 // A founder who is a joined member, but neither lead nor code admin, is read-only.
 await q('update bs_private.projects set lead=$2 where id=$1',[project,id(2)]);
 await as(1);assert.equal((await code('get')).can_edit,false);await assert.rejects(code('save',{body:'no',expected_revision:2}));
 await as(2);await code('editor',{member:id(1),enabled:true});
 await as(1);assert.equal((await code('get')).can_edit,true);
 await db.exec("reset role;update bs_private.cooldowns set touched=now()-interval '1 hour'");await as(1);
 await code('save',{body:source,expected_revision:2});
 await collab('phase',{project,status:'Archived'});
 assert.equal((await code('get')).can_edit,false);assert.equal((await code('get')).body,source);
 await assert.rejects(code('save',{body:'no',expected_revision:3}));
 await as(2);await assert.rejects(code('editor',{member:id(1),enabled:false}));
 await as(1);await q("select bs_toggle('workspaces',false,'fixture')");await assert.rejects(code('get'));
 await db.exec('reset role;set role anon');await assert.rejects(code('get'),/permission/);
 console.log('Shared code fixtures passed: UTF-8/indentation, revisions, conflict rejection, editor grants, member read-only, nonmember/removed denial, founder without bypass, archived read-only, private table/anonymous denial and feature shutdown.');
}catch(e){console.error(e.message,e.params||'');process.exitCode=1}finally{await db.close()}
