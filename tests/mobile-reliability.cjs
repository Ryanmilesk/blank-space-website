// Synthetic account/provider transport; no remote data, providers or persistent drafts.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const fixture=vm.runInNewContext(fs.readFileSync('tests/founder-ai-ui.cjs','utf8').split('(async()=>')[0]+';fixture',{require});
function failures(){
 privateAccepted=true;window.networkMode='hold';window.submitCalls=[];
 const create=supabase.createClient;
 supabase.createClient=(...args)=>{const db=create(...args),invoke=db.functions.invoke;
  db.functions.invoke=async(name,args)=>{
   if(args.body.action==='status')return window.statusFailure?{error:{message:'Synthetic status network error'}}:invoke(name,args);
   submitCalls.push(args.body);
   if(networkMode==='hold')return new Promise(resolve=>{window.finishRequest=()=>{privatePosts.push({id:args.body.id,question:args.body.question,answer:'Recovered synthetic reply',created:'2026-12-30T08:00:00Z'});resolve({data:{status:'published'}})}});
   if(networkMode==='uncertain')return{error:{message:'Synthetic lost response'}};
   if(networkMode==='landed') {privatePosts.push({id:args.body.id,question:args.body.question,answer:'Saved despite lost response',created:'2026-12-30T08:00:00Z'});return{error:{message:'Synthetic lost response'}}}
   return invoke(name,args);
  };return db};
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 for(const width of [360,390,1440]){
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<861,reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7000);
  await p.addInitScript(fixture,{owner:true,mode:width===390?'light':'dark'});await p.addInitScript(failures);
  await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  await p.goto('http://localhost/ask-talia.html?private=1');const input=p.getByLabel('Your private AI message',{exact:true}),send=p.getByRole('button',{name:'Send privately',exact:true});await input.waitFor();
  await input.fill('Pending own fixture code\n    print(1)');await send.click();await p.waitForFunction(()=>typeof finishRequest==='function');
  await p.getByLabel('Chat settings',{exact:true}).click();await p.getByRole('button',{name:'Refresh private history',exact:true}).click();await p.keyboard.press('Escape');await p.evaluate(()=>finishRequest());
  await p.waitForFunction(()=>!document.querySelector('#ask-compose textarea')?.disabled).catch(()=>{throw Error('History refresh during pending reply leaves Send locked')});
  await p.getByText('Recovered synthetic reply',{exact:true}).waitFor();assert.equal(await input.inputValue(),'');assert.equal(await p.evaluate(()=>submitCalls.length),1);
  // Simulate an offline signal without severing fixture page resources.
  await p.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,value:false});dispatchEvent(new Event('offline'))});await input.fill('Unsent offline fixture');await send.click();
  assert.equal(await p.evaluate(()=>submitCalls.length),1,'Offline submission must not call provider');assert.equal(await input.inputValue(),'Unsent offline fixture');await p.locator('#ask-status').filter({hasText:/offline/i}).waitFor();assert.equal(await input.isDisabled(),false,'Offline drafting remains usable');
  await p.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,value:true});dispatchEvent(new Event('online'));networkMode='uncertain'});await send.click();await p.locator('#ask-status').filter({hasText:/check.*reply|refresh.*history/i}).waitFor();assert.equal(await input.inputValue(),'Unsent offline fixture');const id=await p.evaluate(()=>submitCalls.at(-1).id);
  await send.click();await p.waitForFunction(()=>submitCalls.length===3);assert.equal(await p.evaluate(()=>submitCalls.at(-1).id),id,'Uncertain retry reuses exact id');
  await p.getByLabel('Chat settings',{exact:true}).click();await p.getByRole('button',{name:'Refresh private history',exact:true}).click();await p.keyboard.press('Escape');assert.equal(await input.inputValue(),'Unsent offline fixture','Read refresh retains unsent draft');
  await p.evaluate(()=>networkMode='landed');await send.click();await p.waitForFunction(()=>submitCalls.length===4);await p.locator('#ask-status').filter({hasText:/check.*reply|refresh.*history/i}).waitFor();
  await p.getByRole('button',{name:'Check private reply',exact:true}).click();await p.getByText('Saved despite lost response',{exact:true}).waitFor();assert.equal(await input.inputValue(),'');assert.equal(await p.evaluate(()=>submitCalls.length),4,'History reconciliation does not resend');
  await input.fill('Retained unsent page-only draft');
  await p.evaluate(()=>statusFailure=true);await p.getByLabel('Chat settings',{exact:true}).click();await p.getByRole('button',{name:'Refresh private history',exact:true}).click();await p.keyboard.press('Escape');await p.getByRole('button',{name:'Check connection',exact:true}).waitFor();assert.equal(await input.isDisabled(),false);assert.equal(await send.isDisabled(),true);assert.equal(await input.inputValue(),'Retained unsent page-only draft');
  await p.evaluate(()=>statusFailure=false);await p.getByRole('button',{name:'Check connection',exact:true}).click();await p.waitForFunction(()=>!document.querySelector('.ask-send').disabled);assert.equal(await input.inputValue(),'Retained unsent page-only draft');
  if(width<861){
   for(const height of [780,844,560,844]){await p.setViewportSize({width,height});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const a=await send.boundingBox(),b=await p.locator('#mobile-destinations').boundingBox();assert(a.y+a.height<=b.y+1);assert(Math.abs(b.y+b.height-height)<=1)}
   await p.evaluate(()=>{const v=new EventTarget();Object.assign(v,{height:390,width:innerWidth,offsetTop:70,offsetLeft:0});Object.defineProperty(window,'visualViewport',{configurable:true,value:v});dispatchEvent(new Event('resize'))});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const a=await send.boundingBox(),b=await p.locator('#mobile-destinations').boundingBox();assert(a.y+a.height<=b.y+1);assert(b.y+b.height<=461);assert(await send.evaluate(n=>{const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>Object.keys(localStorage).some(k=>/draft|private|message|recap/.test(k))),false);
  await p.evaluate(()=>changePrivateSession('SIGNED_OUT',null));assert.equal(await p.locator('#ask-compose textarea').count(),0);await p.close();
 }
 console.log('Private reliability fixtures passed 360/390/1440: pending refresh race, offline draft/no send, lost response same-id retry/history reconciliation, no auto resend/persistent draft, session cleanup, toolbar/keyboard/nav hit targets and no overflow.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
