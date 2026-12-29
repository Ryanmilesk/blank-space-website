// Real dashboard/review entry points; all data and decisions synthetic.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=vm.runInNewContext(fs.readFileSync('tests/stormbound-ui.cjs','utf8').split('(async()=>')[0]+';api',{require});
const PROJECT='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a';
function overlay({founder}){
 const create=supabase.createClient;window.quickCalls=[];
 supabase.createClient=(...v)=>{const db=create(...v),rpc=db.rpc;db.rpc=async(name,args={})=>{
  if(name==='bs_quick_approvals'){quickCalls.push([name,args]);return qaTransport({action:args.action,p:args.p,founder})}
  if(name==='bs_collab'&&args.action==='phase'){quickCalls.push([name,args]);return qaTransport({action:'decision',p:args.p,founder})}
  const result=await rpc(name,args);
  if(name==='bs_collab'&&args.action==='directory'){
   const state=await qaTransport({action:'state'});result.data.projects[0].phase=state.phase;
  }
  return result;
 };return db};
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});fs.mkdirSync('/workspace/quick-approvals-review',{recursive:true});try{
 for(const width of [360,390,1440])for(const mode of ['dark','light']){
  let phase='Review',sequence=1,fail=false,unavailable=false,staleClaim=false,enabled=true,claims=new Set(),decisions=[];
  const item=()=>({key:String(sequence).padStart(32,'0'),type:'Project proposal',requester:'Fixture requester',title:'Stormbound · fixture review',effect:'Approve team formation or decline this proposal.',href:'dashboard.html#workspaces/'+PROJECT+'/review',stamp:'2026-12-29T12:00:00Z'});
  let pending=true;
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<721,reducedMotion:'reduce'});
  await context.exposeFunction('qaTransport',async({action,p={},founder})=>{
   if(action==='state')return{phase};
   if(!founder)return{error:{message:'QA_DENIED'}};
   if(action==='decision'){decisions.push(p);if(fail){fail=false;return{error:{code:'P0001',message:'Fixture decision failed. Retry.'}}}if(!pending||phase!=='Review'||p.project!==PROJECT||!['Team formation','Declined'].includes(p.status))return{error:{code:'P0001',message:'Stale request'}};pending=false;phase=p.status;return{data:true}}
   if(unavailable)return{error:{message:'Fixture connection unavailable'}};
   if(action==='claim'){if(staleClaim){pending=false;return{error:{message:'QA_STALE'}}}if(!pending||p.key!==item().key)return{error:{message:'QA_STALE'}};const claimed=!claims.has(p.key);claims.add(p.key);return{data:{claimed}}}
   return{data:{enabled,pending:enabled&&pending?1:0,mfa_required:false,items:enabled&&pending?[{...item(),presented:claims.has(item().key)}]:[]}};
  });
  await context.addInitScript(base,{founder:true,mode});await context.addInitScript(overlay,{founder:true});
  await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto('http://localhost/dashboard.html#home');const toast=page.locator('.quick-approvals-toast');await toast.getByRole('button',{name:'Review request',exact:true}).waitFor();assert.equal(claims.size,1);assert(await page.evaluate(()=>{const t=document.querySelector('#talia-launch');if(!t||!t.getBoundingClientRect().height)return true;const r=t.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#talia-launch')===t}));assert.equal(await page.evaluate(()=>document.activeElement.tagName),'BODY');
  await page.locator('#quick .quick-approval-count').waitFor();assert(await toast.getByText('From Fixture requester',{exact:true}).isVisible());
  // Input is never covered while editing and keeps focus/text. No focus stealing.
  const input=page.locator('#search input');await input.fill('Fixture draft');await input.focus();assert(await toast.isHidden());await page.evaluate(()=>document.activeElement.blur());await toast.waitFor({state:'visible'});assert.equal(await input.inputValue(),'Fixture draft');
  await toast.getByRole('button',{name:'Later',exact:true}).click();assert(await toast.isHidden());assert.equal(pending,true);assert.equal(await page.locator('#quick .quick-approval-count').textContent(),'1');
  await page.reload();await page.waitForFunction(()=>window.bsQuickApprovals);await page.evaluate(()=>bsQuickApprovals.poll());assert(await toast.isHidden());assert.equal(claims.size,1);
  // New event shows a new alert. Review uses exact route and original approval controls.
  sequence++;await page.evaluate(()=>bsQuickApprovals.poll());await toast.getByRole('button',{name:'Review request',exact:true}).click();const sheet=page.getByRole('dialog',{name:'Review approval request'});await sheet.getByRole('link',{name:'Open exact review',exact:true}).focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'Approve proposal',exact:true}).waitFor();assert.equal(await page.locator('dialog[open].quick-approvals-sheet').count(),0);assert(page.url().endsWith('/review'));
  fail=true;await page.getByRole('button',{name:'Approve proposal',exact:true}).click();assert.equal(pending,true);await page.getByRole('button',{name:'Approve proposal',exact:true}).click();await page.getByText('Team formation',{exact:true}).first().waitFor();await page.evaluate(()=>bsQuickApprovals.poll());assert(await page.locator('.quick-approvals').isHidden());assert.equal(decisions.length,2);assert.deepEqual(decisions.map(x=>x.project),[PROJECT,PROJECT]);
  // Decline uses the same exact review, not a generic new endpoint.
  phase='Review';pending=true;sequence++;await page.evaluate(()=>bsQuickApprovals.poll());await toast.getByRole('button',{name:'Review request',exact:true}).click();await page.getByRole('dialog',{name:'Review approval request'}).getByRole('link',{name:'Open exact review',exact:true}).click();await page.getByRole('button',{name:'Decline proposal',exact:true}).click();await page.getByText('Declined',{exact:true}).first().waitFor();assert.equal(pending,false);assert.equal(decisions.at(-1).status,'Declined');
  // Resolved/stale cards are removed, failed status never grants approval.
  phase='Review';pending=true;sequence++;await page.evaluate(()=>bsQuickApprovals.poll());await toast.getByRole('button',{name:'Review request',exact:true}).click();pending=false;await page.evaluate(()=>bsQuickApprovals.poll());assert.equal(await page.locator('dialog[open].quick-approvals-sheet').count(),0);
  pending=true;sequence++;staleClaim=true;await page.evaluate(()=>bsQuickApprovals.poll());assert(await toast.isHidden());staleClaim=false;
  pending=true;sequence++;unavailable=true;await page.evaluate(()=>bsQuickApprovals.poll());assert(await toast.isHidden());unavailable=false;await page.evaluate(()=>bsQuickApprovals.poll());await toast.waitFor({state:'visible'});
  enabled=false;await page.evaluate(()=>bsQuickApprovals.poll());assert(await page.locator('.quick-approvals').isHidden());enabled=true;
  // Two tabs / refresh: server receipt allows a single presentation.
  sequence++;const other=await context.newPage();await other.goto('http://localhost/dashboard.html#home');await Promise.all([page.evaluate(()=>bsQuickApprovals.poll()),other.waitForFunction(()=>window.bsQuickApprovals).then(()=>other.evaluate(()=>bsQuickApprovals.poll()))]);
  const shown=Number(await toast.isVisible())+Number(await other.locator('.quick-approvals-toast').isVisible());assert.equal(shown,1);await other.close();
  await page.evaluate(()=>bsQuickApprovals.poll());if(await toast.isVisible()){await toast.getByRole('button',{name:'Later',exact:true}).click()}
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await page.locator('#mobile-destinations a').count(),5);
  if(width<721){const nav=await page.locator('#mobile-destinations').boundingBox();assert(nav&&nav.y+nav.height<=901)}
  await page.screenshot({path:'/workspace/quick-approvals-review/'+width+'-'+mode+'.png'});assert.deepEqual(errors,[]);await context.close();
 }
 // Ordinary sessions never see founder data; direct server denial stops polling.
 const context=await browser.newContext({viewport:{width:390,height:844}});let calls=0;await context.exposeFunction('qaTransport',({action})=>{if(action==='state')return{phase:'Planning'};calls++;return{error:{message:'QA_DENIED'}}});await context.addInitScript(base,{founder:false,mode:'dark'});await context.addInitScript(overlay,{founder:false});await context.route('**/*',r=>{const u=new URL(r.request().url()),f=path.resolve('.'+u.pathname);return u.hostname==='localhost'&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({body:''})});const p=await context.newPage();await p.goto('http://localhost/dashboard.html#home');await p.waitForFunction(()=>window.bsQuickApprovals);await p.evaluate(()=>bsQuickApprovals.poll());assert.equal(await p.locator('.quick-approvals').count(),0);assert(calls<=1);await context.close();
 console.log('Quick Approvals actual-page fixtures passed 360/390/1440 dark/light: incoming alerts, Later + bell, refresh/two-tab de-duplication, exact keyboard review and original approve/decline calls, failure/stale/resolution, preferences, ordinary denial, text focus, nav clearance and overflow. All data/decisions mocked; no real approvals.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
