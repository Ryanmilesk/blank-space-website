// Exact studio + MFA return routes. Synthetic fixture media metadata only.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const fixture=vm.runInNewContext(fs.readFileSync('tests/control-studios-ui.cjs','utf8').split('(async()=>')[0]+';fixture',{require});
function setup(){
 role='founder';window.fresh=false;window.member=true;window.mfaCalls=0;
 assets=[{id:'00000000-0000-4000-8000-000000000101',kind:'shop',revision:2,status:'review',payload:{label:'Exact synthetic cosmetic'}},{id:'00000000-0000-4000-8000-000000000102',kind:'shop',revision:1,status:'review',payload:{label:'Unrelated synthetic cosmetic'}}];
 const rpc=db.rpc;db.rpc=async(name,args={})=>{
  if(name==='bs_quick_approvals')return {data:{enabled:false,items:[],pending:0}};
  if(name==='bs_control'){ccCalls.push([name,args.action,args.p]);return{data:{founder:member,assigned:false,active:false,fresh_mfa:fresh}}}
  if(name==='bs_control_studio_review'&&!fresh)return{error:{code:'P0001',message:'CC_MFA_REQUIRED'}};
  return rpc(name,args);
 };
 db.auth={getSession:async()=>({data:{session:{user:{id:'fixture-founder'}}}}),onAuthStateChange(){},mfa:{listFactors:async()=>({data:{totp:[{id:'fixture-factor',status:'verified'}]}}),challenge:async()=>({data:{id:'fixture-challenge'}}),verify:async()=>{mfaCalls++;fresh=true;return{data:{}}}}};
 window.supabase={createClient:()=>db};
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 for(const width of [360,390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<721,reducedMotion:'reduce'});await context.addInitScript(fixture);await context.addInitScript(setup);
  await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const f=path.resolve('.'+u.pathname);return fs.existsSync(f)&&f.startsWith(process.cwd()+'/')?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7000);
  await p.goto('http://localhost/control-center.html?return=dashboard.html%23alerts#studio/00000000-0000-4000-8000-000000000101/2');await p.getByRole('button',{name:'Set up or verify authenticator',exact:true}).waitFor();assert.equal(await p.getByRole('link',{name:'Return to approval',exact:true}).getAttribute('href'),'dashboard.html#alerts');assert(!(await p.evaluate(()=>ccCalls)).some(c=>c[0]==='bs_control_studio_review'));
  await p.getByRole('button',{name:'Set up or verify authenticator',exact:true}).click();await p.getByLabel('Authenticator code',{exact:true}).fill('000000');await p.getByRole('button',{name:'Verify MFA',exact:true}).click();const panel=p.getByRole('group').filter({has:p.getByText('Review exact operator draft',{exact:true})});await panel.getByRole('button',{name:'Open draft for review',exact:true}).waitFor();assert.equal(await panel.locator('details').count(),1);
  const open=panel.getByRole('button',{name:'Open draft for review',exact:true}).locator('..');await open.getByLabel('Review reason · 8–200 characters',{exact:true}).fill('Synthetic exact review purpose');await open.getByRole('button',{name:'Open draft for review',exact:true}).click();await panel.getByText(/Exact synthetic cosmetic/).waitFor();assert.equal(await panel.getByText(/Unrelated synthetic cosmetic/).count(),0);
  const approve=panel.getByRole('button',{name:'Approve this revision',exact:true}).locator('..');await approve.getByLabel('Review reason · 8–200 characters',{exact:true}).fill('Synthetic rights and age check');await approve.getByRole('button',{name:'Approve this revision',exact:true}).click();assert.equal(await p.evaluate(()=>assets[0].status),'review');
  await approve.getByLabel('I independently verified ownership/license and distribution/streaming permission',{exact:true}).check();await approve.getByLabel('I checked age suitability and absence of identifying content',{exact:true}).check();await approve.getByRole('button',{name:'Approve this revision',exact:true}).click();await panel.getByText('Approved. Operator must still explicitly publish this revision.',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>assets[0].status),'approved');assert.equal(await p.evaluate(()=>assets[1].status),'review');
  await p.evaluate(()=>location.hash='studio/00000000-0000-4000-8000-000000000101/99');await p.getByText('This exact draft is no longer pending or its revision changed. No decision was made.',{exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'Approve this revision',exact:true}).count(),0);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await context.close();
 }
 console.log('Exact review UI fixtures passed 360/390/1440: founder MFA before studio index, safe return link, single exact revision, reason/rights/age checks, unrelated draft untouched, stale deep link denied and no overflow. No real MFA/media/decisions.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
