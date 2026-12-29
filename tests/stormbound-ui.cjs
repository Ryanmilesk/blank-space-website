// Real dashboard/workspace entry, fixture-only transport; no real members/provider calls.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const PROJECT='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a';
function api({founder,mode}){
 localStorage.setItem('bs-display',JSON.stringify({theme:mode,contrast:false,lightweight:'off',motion:true}));
 window.fixtureCalls=[];window.fixturePosts=[];window.fixtureConsent=false;window.fixtureGrant=false;
 const member={id:'fixture-self',username:'fixture',display_name:'Fixture member',avatar:'cat',cover:'midnight',spaces:['Code Space'],primary_space:'Code Space'};
 const project={id:'d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a',name:'Stormbound · fixture',department:'Code Space',phase:'Planning',status:'Joined',owner:false,board_admin:false};
 window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'fixture-self'}}}}),onAuthStateChange(){}},from(){return{select(){return this},eq(){return this},in(){return this},then(ok){return Promise.resolve({data:[]}).then(ok)},maybeSingle:async()=>({data:member})}},functions:{invoke:async(name,{body})=>{fixtureCalls.push([name,body]);fixturePosts=[{id:body.id,question:body.question,answer:'Proposed patch only:\n    return values[-1]\nReview and merge manually.',created:'2026-12-29T11:00:00Z',mine:true}];return {data:{status:'published'}}}},rpc:async(name,args={})=>{fixtureCalls.push([name,args]);let data=[];
 if(name==='bs_control')data={assigned:false,founder};
 if(name==='bs_dashboard')data={member,adult:true,role:founder?'founder':null,features:{chat:true,project:true,workspaces:true},preferences:{tutorial:5,home:'home'},wallet:{balance:0,earned:0},ranks:[{slot:'origin',level:1,label:'Origin'},{slot:'explorer',level:10,label:'Explorer'}],awards:{},rewards:{daily:5,streak:20,mission:10},streak:1,shop:[],courses:[],notices:[]};
 if(name==='bs_spaces')data=[{name:'Code Space',slug:'code',accent:'#65c8ff'}];
 if(name==='bs_my_projects')data=[{id:project.id,name:project.name,unread:false}];
 if(name==='bs_workspace_revision')data='1';
 if(name==='bs_collab')data=args.action==='directory'?{projects:[{...project,board_admin:fixtureGrant}],me:member.id,admin:founder,eligible:true,preferences:{}}:{team:[{member:member.id,name:'Fixture member',status:'Joined',job:'Member'}],work:[],repo:null};
 if(name==='bs_project_plan')data={can_manage:founder,readonly:false,phases:[{number:1,name:'Phase 1',position:1}],polls:[]};
 if(name==='bs_project_talia'){
  if(args.action==='accept')fixtureConsent=true;if(args.action==='revoke')fixtureConsent=false;if(args.action==='delete')fixturePosts=[];
  data={requester:founder,consented:fixtureConsent,posts:fixturePosts};
 }
 if(name==='bs_stormbound_access'){if(args.action==='grant')return {error:{message:'CC_MFA_REQUIRED',code:'P0001'}};data={board_admin:fixtureGrant,code_admin:fixtureGrant}}
 if(name==='bs_project_code')data={body:'print("Fixture")',revision:1,current_revision:1,history:[],can_edit:fixtureGrant,can_manage:false};
 return{data};}})};
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});fs.mkdirSync('/workspace/storm-review',{recursive:true});try{
 for(const width of [360,390,1440])for(const founder of [true,false]){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<721,reducedMotion:'reduce'});page.setDefaultTimeout(7000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(api,{founder,mode:width===390?'light':'dark'});
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  await page.goto('http://localhost/dashboard.html#workspaces/'+PROJECT+'/board');const panel=page.locator('.project-assistant');try{await panel.locator('summary').first().waitFor()}catch(e){console.error('Fixture page errors:',errors,'Content:',(await page.locator('main').textContent()).slice(-1800));throw e}await panel.locator('summary').first().click();await panel.getByText('Project-only replies',{exact:false}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await page.getByRole('button',{name:'Board',exact:true}).isVisible());assert(await page.getByRole('button',{name:'Chat',exact:true}).isVisible());
  if(founder){
   await panel.getByRole('button',{name:'I agree to project AI processing and sharing',exact:true}).click();const input=panel.getByLabel('Your question or own sanitized code · up to 2,000 characters');await input.waitFor();await input.fill('My own fixture loop:\n    print(3)');assert.equal(await panel.getByRole('button',{name:'Confirm & ask Talia AI'}).isVisible(),false);
   await panel.getByRole('button',{name:'Preview text to send',exact:true}).click();assert((await panel.locator('pre').textContent()).includes('    print(3)'));await page.keyboard.press('Tab');await panel.getByRole('button',{name:'Confirm & ask Talia AI'}).focus();assert.equal(await panel.getByRole('button',{name:'Confirm & ask Talia AI'}).evaluate(n=>getComputedStyle(n).outlineStyle),'solid');await panel.getByRole('button',{name:'Confirm & ask Talia AI'}).click();await panel.getByRole('heading',{name:'Talia AI · proposed guidance',exact:true}).waitFor();
   const calls=await page.evaluate(()=>fixtureCalls),sent=calls.filter(([n])=>n==='ask-talia');assert.equal(sent.length,1);assert.equal(sent[0][1].question,'My own fixture loop:\n    print(3)');assert.equal(sent[0][1].project,PROJECT);assert.equal(sent[0][1].consent,'stormbound-ai-v1');assert(!calls.some(([n,p])=>n==='bs_collab'&&['add','assign','move'].includes(p.action)||n==='bs_project_code'&&p.action==='save'));
   await panel.getByText('Ryan’s project permissions',{exact:true}).click();await panel.getByRole('button',{name:'Enable my Stormbound board/code rights'}).click();await panel.getByText('Verify your founder MFA',{exact:false}).waitFor();assert(await panel.getByRole('link',{name:'Open Control Center for MFA'}).isVisible());
   await panel.getByRole('button',{name:'Open Notes & files for a manual merge'}).click();await page.getByRole('heading',{name:'Shared code file',exact:true}).waitFor();await page.getByRole('button',{name:'Board',exact:true}).click();
   await page.screenshot({path:'/workspace/storm-review/pilot-'+width+'.png',fullPage:true});
   await panel.getByRole('button',{name:'Delete submission & reply'}).click();assert.equal(await panel.getByRole('heading',{name:'Talia AI · proposed guidance'}).count(),0);
   await panel.getByText('Project AI consent & privacy',{exact:true}).click();await panel.getByRole('button',{name:'Revoke project AI consent'}).click();assert.equal(await panel.getByLabel('Your question or own sanitized code · up to 2,000 characters').count(),0);
   await page.evaluate(()=>fixtureGrant=true);await page.getByRole('button',{name:'Refresh',exact:true}).click();await page.getByText('Add task, discussion, note or meeting',{exact:true}).click();assert.equal(await page.getByLabel(/^Assign to/).count(),1);assert.equal(await page.getByRole('button',{name:'Save settings',exact:true}).count(),0);
   await page.getByRole('button',{name:'Notes & files',exact:true}).click();await page.getByRole('button',{name:'Save new revision',exact:true}).waitFor();

  }else{assert(await panel.getByText('Only Ryan can request assistance during this pilot.').isVisible());assert.equal(await panel.locator('textarea').count(),0);assert(!(await page.evaluate(()=>fixtureCalls)).some(([n])=>n==='ask-talia'||n==='bs_stormbound_access'))}
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Stormbound actual workspace UI fixtures passed 360/390/1440 dark/light: Board/Chat entry, AI identity, separate explicit consent, exact-text preview/send, human-only proposals, MFA-required role action/link, report/delete controls, revoke, ordinary-member read-only pilot and no overflow. All transport simulated.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
