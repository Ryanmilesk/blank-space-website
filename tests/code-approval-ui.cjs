// Actual Notes & files/code deep link, synthetic founder/member/MFA/revisions only.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=vm.runInNewContext(fs.readFileSync('tests/stormbound-ui.cjs','utf8').split('(async()=>')[0]+';api',{require});
const PROJECT='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a';
function enhance({founder}){
 fixtureGrant=founder;fixtureConsent=true;window.mfa=true;window.codeRev=1;window.baseCode='first = 1\nprint("old")\n# <script>window.bad=true</script>\n';window.codeText=baseCode;window.candidates={};window.seq=100;
 const create=supabase.createClient;
 supabase.createClient=(...args)=>{const db=create(...args),rpc=db.rpc;db.rpc=async(name,args={})=>{
  if(name==='bs_code_candidate'){
   fixtureCalls.push([name,args]);const p=args.p||{},fail=message=>({error:{code:'P0001',message}});
   if(!founder||!fixtureGrant)return fail('AI_CODE_DENIED');
   const c=candidates[p.id];
   if(args.action==='status')return{data:{consented:fixtureConsent,fresh_mfa:mfa,filename:'main.py'}};
   if(args.action==='list')return{data:Object.values(candidates).map(x=>({id:x.id,filename:'main.py',base_revision:x.rev,state:x.state}))};
   if(args.action==='prepare'){
    if(!mfa)return fail('CC_MFA_REQUIRED');if(p.revision!==codeRev)return fail('AI_CODE_STALE');
    const id='00000000-0000-4000-8000-'+String(++seq).padStart(12,'0'),selected=codeText.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g).slice(p.first_line-1,p.last_line).join('');
    candidates[id]={id,rev:codeRev,before:codeText,state:'prepared',request:JSON.stringify({instruction:p.instruction,selected_python:selected})};return{data:{id,filename:'main.py',revision:codeRev,request:candidates[id].request}};
   }
   if(!c)return fail('AI_CODE_DENIED');
   if(args.action==='get')return{data:{id:c.id,filename:'main.py',base_revision:c.rev,current_revision:codeRev,state:c.state,before:c.before,after:c.after,can_approve:c.state==='ready'&&c.rev===codeRev,merged_revision:c.merged,rollback_revision:c.rollback}};
   if(args.action==='reject'){c.state='rejected';return{data:true}}
   if(!mfa)return fail('CC_MFA_REQUIRED');if(!p.approved)return fail('AI_CODE_APPROVAL_REQUIRED');
   if(args.action==='approve'){if(c.state!=='ready')return fail('AI_CODE_DUPLICATE');if(codeRev!==c.rev)return fail('AI_CODE_STALE');codeText=c.after;c.state='merged';c.merged=++codeRev;return{data:{revision:codeRev}}}
   if(args.action==='rollback'){if(c.merged!==codeRev||c.rollback)return fail('AI_CODE_STALE');codeText=c.before;c.rollback=++codeRev;return{data:{revision:codeRev}}}
  }
  if(name==='bs_project_code'){fixtureCalls.push([name,args]);return{data:{body:codeText,revision:codeRev,current_revision:codeRev,history:[{revision:codeRev,author_name:'Fixture human'}],can_edit:founder&&fixtureGrant,can_manage:false}}}
  if(name==='bs_ai_help'){fixtureCalls.push([name,args]);return{data:{version:'navigation-v1-20261229',entries:[{title:'Stormbound code & AI review',href:'dashboard.html#workspaces/d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a/code',steps:'Explicit approval; scoped role and fresh MFA required.'},{title:'Founder guide',href:'guidelines.html#ai-navigation',steps:'Guide links to ADMIN_GUIDE.'}]}}}
  return rpc(name,args);
 };db.functions.invoke=async(name,{body})=>{fixtureCalls.push([name,body]);const c=candidates[body.id];if(!c)throw Error('Missing fixture candidate');c.after=c.before.replace('print("old")','print(2)');c.state='ready';return{data:{status:'published'}}};return db};
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});fs.mkdirSync('/workspace/code-approval-review',{recursive:true});try{
 for(const width of [360,390])for(const founder of [true,false]){
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,reducedMotion:'reduce'});page.setDefaultTimeout(7000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const options={founder,mode:width===390?'light':'dark'};await page.addInitScript({content:'('+base.toString()+')('+JSON.stringify(options)+');('+enhance.toString()+')('+JSON.stringify(options)+')'});
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  await page.goto('http://localhost/dashboard.html#workspaces/'+PROJECT+'/code');await page.getByRole('heading',{name:'Shared code file',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Notes & files',exact:true}).getAttribute('aria-pressed'),'true');
  const panel=page.locator('.ai-code-changes');
  if(!founder){assert.equal(await panel.count(),0);assert(await page.getByLabel('Shared Python source',{exact:true}).isVisible());await page.close();continue}
  await panel.locator('summary').first().click();await panel.getByLabel('First line',{exact:false}).waitFor();await panel.getByLabel('First line',{exact:false}).fill('2');await panel.getByLabel('Last line',{exact:false}).fill('2');await panel.getByLabel('Requested change · no secrets',{exact:true}).fill('Fix this print');
  await panel.getByText('Navigation help · where to find things',{exact:true}).click();assert.equal(await panel.getByRole('link',{name:'Stormbound code & AI review',exact:true}).getAttribute('href'),'dashboard.html#workspaces/'+PROJECT+'/code');assert.equal(await panel.getByRole('link',{name:'Founder guide',exact:true}).getAttribute('href'),'guidelines.html#ai-navigation');
  const prepare=panel.getByRole('button',{name:'Prepare exact provider preview'});await prepare.click();assert(!(await page.evaluate(()=>fixtureCalls)).some(([n,p])=>n==='bs_code_candidate'&&p.action==='prepare'));
  await panel.getByLabel('These selected lines are my own non-sensitive code',{exact:true}).check();await prepare.click();const send=panel.getByRole('button',{name:'Send previewed selection to Talia AI'});await send.waitFor();
  await panel.getByLabel('Requested change · no secrets',{exact:true}).fill('Fix the print safely');assert(!await send.isVisible());await prepare.click();await send.click();await panel.getByRole('heading',{name:'Review main.py',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>codeRev),1);const provider=(await page.evaluate(()=>fixtureCalls)).filter(([n])=>n==='ask-talia').at(-1)[1];assert.equal(provider.action,'propose');assert.equal(provider.project,PROJECT);await page.evaluate(id=>{location.hash='workspaces/d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a/code/'+id},provider.id);await panel.getByRole('heading',{name:'Review main.py',exact:true}).waitFor();assert((await panel.getByRole('link',{name:'Verify founder MFA',exact:true}).getAttribute('href')).includes(encodeURIComponent('/code/'+provider.id)));await page.evaluate(()=>history.replaceState(null,'','#workspaces/d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a/code'));assert(!provider.question.includes('first =')&&!provider.question.includes('<script>'));assert(provider.question.includes('print'));
  assert((await panel.getByLabel('Exact before main.py',{exact:true}).textContent()).includes('print("old")'));assert((await panel.getByLabel('Exact proposed main.py',{exact:true}).textContent()).includes('print(2)'));assert.equal(await page.evaluate(()=>window.bad),undefined);
  await panel.getByRole('button',{name:'Approve & merge',exact:true}).click();assert.equal(await page.evaluate(()=>codeRev),1);
  await panel.getByLabel('I reviewed this exact main.py before/after candidate',{exact:true}).check();await page.evaluate(()=>mfa=false);await panel.getByRole('button',{name:'Approve & merge',exact:true}).click();await panel.getByText('Verify your founder MFA in Control Center, then retry within 10 minutes.',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>codeRev),1);
  await page.evaluate(()=>{mfa=true;fixtureGrant=false});await panel.getByRole('button',{name:'Approve & merge',exact:true}).click();assert.equal(await page.evaluate(()=>codeRev),1);await page.evaluate(()=>fixtureGrant=true);
  await page.keyboard.press('Tab');await panel.getByRole('button',{name:'Approve & merge',exact:true}).focus();assert.equal(await panel.getByRole('button',{name:'Approve & merge',exact:true}).evaluate(n=>getComputedStyle(n).outlineStyle),'solid');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'/workspace/code-approval-review/approval-'+width+'.png',fullPage:true});
  await panel.getByRole('button',{name:'Approve & merge',exact:true}).click();await page.waitForFunction(()=>codeRev===2);await page.getByText('Revision 2',{exact:false}).first().waitFor();
  await page.locator('.ai-code-changes>summary').click();await page.getByRole('button',{name:'main.py · base r1 · prepared',exact:true}).click();await page.getByRole('button',{name:'Reject candidate',exact:true}).click();assert.equal(await page.evaluate(()=>codeRev),2);
  await page.getByRole('button',{name:'main.py · base r1 · merged',exact:true}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Restore before as a new revision',exact:true}).click();await page.waitForFunction(()=>codeRev===3);assert.equal(await page.evaluate(()=>codeText),await page.evaluate(()=>baseCode));
  const calls=await page.evaluate(()=>fixtureCalls);assert(!calls.some(([n,p])=>n==='bs_collab'&&['add','move','assign'].includes(p.action)));assert(calls.filter(([n,p])=>n==='bs_code_candidate'&&p.action==='approve').every(([,p])=>!('body' in p.p)&&p.p.approved===true));assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Code approval UI fixtures passed 360/390 dark/light: actual code deep link, member read-only, explicit own selection/preview, no write before approval, inert exact before/after, MFA/grant denial, approved revision and rejection/restore via existing file history, no page overflow or task changes. All transport mocked.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
