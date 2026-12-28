const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 for(const width of [360,1280])for(const mode of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:850}});page.setDefaultTimeout(6000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});
   if(u.pathname==='/fixture.html')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="dashboard.css"><body class="ask-talia-page"><main><div id="ask-status"></div><div id="ask-feed"></div><div id="ask-compose"></div></main><div id="status"></div>'});
   if(u.pathname==='/ask-talia.html')return r.fulfill({body:'<h1>Public AI destination</h1>'});
   const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''});});
  await page.goto('http://localhost/fixture.html');
  await page.evaluate(async mode=>{
   document.documentElement.dataset.mode=mode;window.calls=[];window.enabled=false;window.signed=false;
   window.db={auth:{getSession:async()=>({data:{session:signed?{user:{id:'fixture'}}:null}})},rpc:async(name,p)=>{calls.push([name,p]);return {data:p.action==='list'?[{id:'fixture-post',alias:'Member 1234',question:'Public approved fixture',answer:'<script>window.bad=true</script>\n    code hint',published:new Date().toISOString()}]:[]}},functions:{invoke:async(name,p)=>{calls.push([name,p.body]);return {data:p.body.action==='status'?{enabled}: {status:'input_review'}}}}};
   const module=await import('./ask-talia.js');window.mount=module.mountPublicAI;await mount(db);
  },mode);
  await page.getByRole('heading',{name:'Public approved fixture',exact:true}).waitFor();await page.getByText('Ordinary members have site daily caps. Only the server-owned founder role is exempt from those daily caps; provider free-tier limits, rate/concurrency limits and all safety/moderation rules still apply.',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Submit for review'}).count(),0);assert.equal(await page.evaluate(()=>window.bad),undefined);
  await page.evaluate(async()=>{window.goodRpc=db.rpc;db.rpc=async()=>({error:{code:'PGRST202'}});await mount(db)});
  await page.getByText('Ask Talia is not activated yet. Public AI chat setup is incomplete; requests are disabled.',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Submit for review'}).count(),0);
  await page.evaluate(async()=>{db.rpc=goodRpc;signed=true;await mount(db)});
  assert.equal(await page.getByRole('button',{name:'Submit for review'}).isEnabled(),false);
  assert(!(await page.evaluate(()=>calls)).some(c=>c[0]==='ask-talia'&&c[1].action!=='status'));
  await page.evaluate(async()=>{enabled=true;await mount(db)});
  await page.getByLabel('Your own non-sensitive summary · public after approval',{exact:true}).fill('My own public summary');
  await page.getByRole('button',{name:'Submit for review',exact:true}).click();assert(!(await page.evaluate(()=>calls)).some(c=>c[1]?.action==='submit'));
  await page.getByText('Preview exactly what will be submitted',{exact:true}).click();await page.getByText('My own public summary',{exact:true}).last().waitFor();
  await page.getByLabel('I understand this is public posting, consent to the named providers processing approved text, and confirm this summary contains no private or sensitive data.',{exact:true}).check();
  await page.getByRole('button',{name:'Submit for review',exact:true}).click();
  await page.waitForFunction(()=>calls.some(c=>c[1]?.action==='submit'));
  const sent=(await page.evaluate(()=>calls)).find(c=>c[1]?.action==='submit')[1];assert.deepEqual(Object.keys(sent).sort(),['action','consent','id','question']);assert.equal(sent.question,'My own public summary');assert.equal(sent.consent,'ask-talia-public-v1');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Public AI phone overflow');
  await page.evaluate(async()=>{
   window.modstate='input_review';const {publicAIModeration}=await import('./talia.js');
   const db={functions:{invoke:async(name,p)=>{calls.push([name,p.body]);modstate='output_review';return {data:{status:'output_review'}}}}};
   const ctx={db,call:async(name,action,p)=>{calls.push([name,{action,...p}]);if(action==='queue')return modstate==='published'?[]:[{id:'fixture-post',alias:'Member fixture',question:'Reviewed <script>question</script>',answer:modstate==='output_review'?'AI code hint\n    indented text':'',state:modstate,reports:0}];if(action==='approve_input')modstate='ready';if(action==='publish')modstate='published';return true}};
   document.querySelector('main').replaceChildren(await publicAIModeration(ctx));
  });
  await page.getByText('Ask Talia public-chat moderation',{exact:true}).click();await page.getByRole('button',{name:'Load review queue',exact:true}).click();
  await page.getByRole('button',{name:'Approve input',exact:true}).click();assert(!(await page.evaluate(()=>calls)).some(c=>c[1]?.action==='approve_input'));
  await page.getByLabel('I reviewed this question for a public 13+ audience, including privacy and safety.',{exact:true}).check();await page.getByRole('button',{name:'Approve input',exact:true}).click();
  await page.getByRole('button',{name:'Generate reviewed question',exact:true}).click();await page.getByRole('button',{name:'Publish reviewed pair',exact:true}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Moderator phone overflow');
  await page.getByRole('button',{name:'Publish reviewed pair',exact:true}).click();assert(!(await page.evaluate(()=>calls)).some(c=>c[1]?.action==='publish'));
  await page.getByLabel('I reviewed this question AND AI reply for a public 13+ audience.',{exact:true}).check();await page.getByRole('button',{name:'Publish reviewed pair',exact:true}).click();await page.getByText('No submissions awaiting review.',{exact:true}).waitFor();
  // Existing task UI never copies task text or identifiers into the public destination.
  await page.evaluate(async()=>{
   const {directory}=await import('./collaboration.js');const ctx={state:{adult:true,member:{id:'fixture'},spaces:[{name:'Code Space',slug:'code'}],features:{chat:false,talia:false}},rpc:async()=> '1',render:async()=>{},report:()=>{},call:async(name,action)=>name==='project_plan'?{can_manage:false,phases:[{number:1,name:'Phase 1',position:1}],polls:[]}:action==='directory'?{projects:[{id:'private-project',name:'Fixture team',phase:'Planning',status:'Joined',department:'Code Space',owner:false}],me:'fixture',admin:false,eligible:false,preferences:{}}:{team:[{member:'fixture',name:'Fixture member',status:'Joined'}],work:[{id:'task',kind:'Task',title:'PRIVATE TASK FIXTURE',body:'PRIVATE PROJECT DESCRIPTION',state:'To do',plan_phase:1}],repo:null}};
   document.querySelector('main').replaceChildren(await directory(ctx,'private-project'));
  });
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Ask AI for help',exact:true}).click();await page.waitForURL('**/ask-talia.html#summary');assert(!page.url().includes('private-project'));
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Ask Talia UI fixtures passed at 360/1280px in light/dark: guest approved-only feed, inert output, disabled state, explicit public consent/preview, safe submission shape and task navigation with no copied private data.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
