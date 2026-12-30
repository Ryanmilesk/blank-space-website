// Actual public → private Ask Talia entry with synthetic transport only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function fixture({owner,mode}){
 localStorage.setItem('bs-display',JSON.stringify({theme:mode,motion:true}));window.calls=[];window.privateAccepted=false;window.privatePosts=[{id:'own-fixture-1',question:'Previous own fixture question',answer:'Use **safe code**.\n```python\n    print("fixture")\n```\n<script>window.unsafe=true</script>',created:'2026-12-29T10:00:00Z'}];window.privateEpoch=0;window.holdPrivate=false;
 const db={auth:{getSession:async()=>({data:{session:{user:{id:owner?'fixture-founder':'fixture-operator'}}}}),onAuthStateChange(fn){window.changePrivateSession=fn}},rpc:async(name,{action,p}={})=>{
  calls.push([name,{action,p}]);
  if(name==='bs_founder_ai'){
   if(!owner)return{error:{code:'P0001',message:'PRIVATE_AI_DENIED'}};
   if(action==='status')return{data:{owner:true,accepted:privateAccepted,policy:'founder-private-ai-v2'}};
   if(action==='accept')privateAccepted=true;if(action==='revoke'){privateAccepted=false;privateEpoch++}
   if(action==='delete'){privatePosts=privatePosts.filter(x=>x.id!==p.id);privateEpoch++}if(action==='clear'){privatePosts=[];privateEpoch++}
   return{data:action==='list'?{accepted:privateAccepted,policy:'founder-private-ai-v2',posts:privatePosts}:true};
  }
  if(name==='bs_ask_talia_consent')return {data:{accepted:true,scope:'public',policy:'ask-talia-public-v2'}};
  return{data:action==='list'?[{id:'public-fixture',alias:'Public fixture alias',question:'Separate public fixture',answer:'Public fixture reply',published:'2026-12-29T10:00:00Z'}]:action==='mine'||action==='sources'?[]:true};
 },functions:{invoke:async(name,{body})=>{
  calls.push([name,body]);if(body.action==='status')return{data:{enabled:true}};
  const epoch=privateEpoch;
  const complete=()=>{if(epoch===privateEpoch)privatePosts.push({id:body.id,question:body.question,answer:'A private fixture reply.',created:'2026-12-29T11:00:00Z'});return{data:{status:'published'}}};
  if(holdPrivate)return new Promise(resolve=>{window.releasePrivate=()=>resolve(complete())});return complete();
 }}};window.supabase={createClient:()=>db};
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});fs.mkdirSync('/workspace/private-ai-review',{recursive:true});try{
 for(const width of (process.env.BS_WIDTHS?process.env.BS_WIDTHS.split(',').map(Number):[360,390,1440]))for(const owner of [true,false]){
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:width<861,reducedMotion:'reduce'});page.setDefaultTimeout(7000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(fixture,{owner,mode:width===390?'light':'dark'});
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  await page.goto('http://localhost/ask-talia.html');await page.locator('#summary').waitFor();await page.getByLabel('Chat settings',{exact:true}).click();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const entry=page.getByRole('link',{name:'My private Talia AI',exact:true});
  if(!owner){assert.equal(await entry.count(),0);await page.goto('http://localhost/ask-talia.html?private=1');await page.getByText('Private AI is available only to the verified adult founder.',{exact:false}).waitFor();assert.equal(await page.locator('#ask-feed').textContent(),'');assert.equal(await page.locator('#ask-compose textarea').count(),0);assert(!(await page.evaluate(()=>calls)).some(([n,p])=>n==='ask-talia'&&p.scope==='founder-private'));await page.close();continue}
  await entry.click();await page.waitForURL(/ask-talia\.html\?private=1$/);const input=page.getByLabel('Your private AI message',{exact:true}),send=page.getByRole('button',{name:'Send privately',exact:true});await input.waitFor();
  assert(await page.getByText('Private AI chat — only you',{exact:true}).isVisible());assert.equal(await page.getByText('Separate public fixture',{exact:true}).count(),0);assert.equal(await page.locator('.ask-ai-text script').count(),0);assert.equal(await page.evaluate(()=>window.unsafe),undefined);assert((await page.locator('.ask-ai-text pre').textContent()).includes('    print("fixture")'));assert.equal(await page.getByRole('link',{name:'Back to public Ask Talia'}).getAttribute('href'),'ask-talia.html');
  await input.fill('Own private fixture message');await send.click();const consent=page.getByRole('dialog',{name:'Private AI provider consent'});await consent.waitFor();assert(!(await page.evaluate(()=>calls)).some(([n,p])=>n==='ask-talia'&&p.action==='submit'));await consent.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await input.inputValue(),'Own private fixture message');
  await send.click();await page.getByRole('button',{name:'Agree and send privately',exact:true}).click();await page.getByText('A private fixture reply.',{exact:true}).waitFor();assert(await page.evaluate(()=>privateAccepted));
  await input.fill('Second own fixture');await send.click();await page.waitForFunction(()=>privatePosts.length===3);assert.equal(await page.locator('dialog[open]').count(),0);
  const sent=(await page.evaluate(()=>calls)).filter(([n,p])=>n==='ask-talia'&&p.action==='submit');assert.equal(sent.length,2);assert(sent.every(([,p])=>p.scope==='founder-private'&&p.consent==='founder-private-ai-v2'&&Object.keys(p).sort().join(',')==='action,consent,id,question,scope'));assert(!(await page.evaluate(()=>calls)).some(([n])=>n==='bs_project_talia'||n==='bs_collab'));
  await page.getByLabel('Private exchange actions',{exact:true}).first().click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete private exchange',exact:true}).first().click();await page.waitForFunction(()=>privatePosts.length===2);assert.equal(await page.getByText('Previous own fixture question',{exact:true}).count(),0);
  await page.screenshot({path:'/workspace/private-ai-review/conversation-'+width+'.png'});
  await input.fill('Pending fixture request');await page.evaluate(()=>holdPrivate=true);await send.click();await page.waitForFunction(()=>typeof releasePrivate==='function');await page.getByLabel('Chat settings',{exact:true}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Clear private chat',exact:true}).click();await page.getByText('Your private conversation starts here.',{exact:false}).waitFor();await page.evaluate(()=>releasePrivate());assert.equal(await page.locator('.ask-pair').count(),0);assert.equal(await input.inputValue(),'');
  if(!await page.locator('#ask-info').evaluate(n=>n.open))await page.getByLabel('Chat settings',{exact:true}).click();await page.getByText('Private AI privacy & consent',{exact:true}).click();await page.getByRole('button',{name:'Revoke private AI consent',exact:true}).click();assert.equal(await page.evaluate(()=>privateAccepted),false);
  await page.keyboard.press('Escape');await input.fill('Fixture draft, never sent');await page.keyboard.press('Tab');await send.focus();assert.equal(await send.evaluate(n=>getComputedStyle(n).outlineStyle),'solid');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(width<861){const a=await page.locator('#ask-compose').boundingBox(),b=await page.locator('#mobile-destinations').boundingBox();assert(a.y+a.height<=b.y+1,'Private composer under nav');await page.setViewportSize({width,height:560});await page.waitForFunction(()=>document.querySelector('#ask-compose').getBoundingClientRect().bottom<=innerHeight);await page.setViewportSize({width,height:844})}
  await page.screenshot({path:'/workspace/private-ai-review/chat-'+width+'.png'});
  await page.evaluate(()=>changePrivateSession('SIGNED_OUT',null));assert.equal(await page.locator('#ask-feed').textContent(),'');assert.equal(await page.locator('#ask-compose textarea').count(),0);assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Private AI UI fixtures passed '+(process.env.BS_WIDTHS||'360/390/1440')+' dark/light: real public entry/return link, owner-only routing, consent cancel/persistence/revoke, safe bubbles/code, exact request scope/no imported history, delete/clear including stale pending response, session-change removal, keyboard/nav/resize/overflow. No real accounts/provider calls.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
