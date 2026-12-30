const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const general=vm.runInNewContext(fs.readFileSync('tests/mobile-navigation.cjs','utf8').split('(async()=>')[0]+';api',{require});
const projectBase=vm.runInNewContext(fs.readFileSync('tests/stormbound-ui.cjs','utf8').split('(async()=>')[0]+';api',{require});
const PROJECT='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a';
function overlay({founder,inactive=false}){
 window.aiEligible=founder&&!inactive;window.firstStatusFailure=!inactive;window.chatJobs=[];window.aiConsents={general:false,project:false};window.chatCalls=[];window.normalPosts=[];window.holdAI=true;window.failAI=false;window.aiRuns=[];
 const create=supabase.createClient;
 supabase.createClient=(...args)=>{const db=create(...args),rpc=db.rpc,from=db.from;
  db.from=table=>{if(table!=='bs_posts')return from(table);let inserting=false;const chain={select(){return this},eq(){return this},is(){return this},order(){return this},limit(){return this},insert(p){inserting=true;normalPosts.push({...p,id:crypto.randomUUID(),author:'fixture-user',created_at:new Date().toISOString(),removed:false});return this},then(ok){return Promise.resolve({data:inserting?null:normalPosts}).then(ok)}};return chain};
  db.rpc=async(name,args={})=>{
   if(name==='bs_is_admin'||name==='bs_is_leader')return {data:founder};
   if(name==='bs_quick_approvals')return{data:{enabled:false,items:[],pending:0}};
   if(name==='bs_project_chat'){
    chatCalls.push([name,args]);if(args.action==='send'){normalPosts.push({id:String(normalPosts.length+1),body:args.p.body,author:'fixture-self',name:'Fixture member',stamp:new Date().toISOString()})}
    return{data:args.action==='list'?{messages:normalPosts,readonly:false}:true};
   }
   if(name!=='bs_chat_talia')return rpc(name,args);chatCalls.push([name,args]);const p=args.p,key=p.channel,job=chatJobs.find(x=>x.id===p.id),error=message=>({error:{code:'P0001',message}});
   if(args.action==='status'&&firstStatusFailure){firstStatusFailure=false;return error('Fixture status unavailable')}
   if(args.action==='status')return{data:{eligible:aiEligible,pilot_owner:founder,consented:aiConsents[key],policy:key==='general'?'general-ai-v1':'stormbound-ai-v1'}};
   if(args.action==='list')return{data:chatJobs.filter(x=>x.channel===key&&x.project===p.project&&x.state!=='deleted')};
   if(['accept','revoke'].includes(args.action)){aiConsents[key]=args.action==='accept';return{data:true}}
   if(!aiEligible&&args.action==='prepare')return error('CHAT_AI_DENIED');
   if(args.action==='prepare'){if(!aiConsents[key])return error('AI_CONSENT');if(!job)chatJobs.push({id:p.id,author:'fixture-self',name:'Fixture member',mine:true,channel:key,project:p.project,question:p.body.slice(7),created:new Date().toISOString(),state:'queued',answer:null});return{data:{id:p.id,state:job?.state||'queued'}}}
   if(args.action==='delete'){job.state='deleted';job.question=null;job.answer=null;return{data:true}}
   if(args.action==='report'){job.state='removed';job.answer=null;return{data:true}}
   return error('Denied fixture');
  };
  db.functions.invoke=async(name,{body})=>{aiRuns.push(body);const job=chatJobs.find(x=>x.id===body.id);if(!job)throw Error('No bound request');job.state='generating';
   if(failAI){job.state='failed';return{data:{error:'capacity_unavailable'}}}
   if(holdAI)await new Promise(resolve=>window.finishAI=resolve);
   job.state='published';job.answer='**Check** `bounds`.\n```python\n    print(3)\n```\n@Talia must not start another request.\n<img onerror=window.bad=true>';
   return{data:{status:'published'}};
  };return db;
 };
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});fs.mkdirSync('/workspace/chat-talia-review',{recursive:true});try{
 for(const width of [360,390])for(const scope of ['general','project']){
  const p=await browser.newPage({viewport:{width,height:900},hasTouch:true,reducedMotion:'reduce'});p.setDefaultTimeout(9000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  if(scope==='general')await p.addInitScript({content:general});else await p.addInitScript(projectBase,{founder:true,mode:width===360?'dark':'light'});await p.addInitScript(overlay,{founder:true,inactive:scope==='project'});
  await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  await p.goto('http://localhost/'+(scope==='general'?'community.html#chat':'dashboard.html#workspaces/'+PROJECT+'/chat'));
  const input=scope==='general'?p.locator('#body'):p.getByLabel('Message your project team',{exact:true});const send=scope==='general'?p.locator('#send'):p.getByRole('button',{name:'Send',exact:true});await input.waitFor();if(scope==='general'){await input.fill('@Talia Check availability');await send.click();const probe=p.getByRole('dialog',{name:'Preview question for Talia AI',exact:true});await probe.waitFor();await probe.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await p.evaluate(()=>normalPosts.length),0)}await p.getByRole('button',{name:'Ask built-in Talia AI · preview before sending',exact:true}).waitFor();
  if(scope==='project'){await p.getByText('Stormbound needs your active scoped grant. Open Board → Ryan’s project permissions after founder MFA.',{exact:true}).waitFor();await input.fill('@Talia Test unavailable grant');await send.click();assert.equal(await p.evaluate(()=>normalPosts.length),0);assert.equal(await p.evaluate(()=>aiRuns.length),0);await p.evaluate(()=>aiEligible=true)}
  // Literal/incidental mentions keep the ordinary send path, no provider or AI prepare.
  await input.fill('I mentioned @Talia in a sentence');await send.click();await p.waitForFunction(()=>normalPosts.length===1);assert.equal(await p.evaluate(()=>aiRuns.length),0);
  await input.fill('@Talia Explain my own loop:\n    print(3)');await send.click();const sheet=p.getByRole('dialog',{name:'Preview question for Talia AI',exact:true});await sheet.waitFor();assert.equal(await sheet.locator('pre').textContent(),'Explain my own loop:\n    print(3)');assert.equal(await p.evaluate(()=>chatJobs.length),0);await sheet.getByRole('button',{name:'Cancel',exact:true}).click();assert((await input.inputValue()).startsWith('@Talia '));assert.equal(await p.evaluate(()=>aiRuns.length),0);
  await send.click();await sheet.getByRole('button',{name:'Send & ask Talia AI',exact:true}).click();assert.equal(await p.evaluate(()=>chatJobs.length),0);await sheet.getByRole('checkbox').check();await sheet.getByRole('button',{name:'Send & ask Talia AI',exact:true}).focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>aiRuns.length===1);assert.equal(await p.evaluate(()=>normalPosts.length),1);assert.equal(await input.inputValue(),'');
  await p.screenshot({path:'/workspace/chat-talia-review/'+scope+'-'+width+'-pending.png'});
  assert.deepEqual(await p.evaluate(()=>aiRuns[0]),{action:'mention',channel:scope,...(scope==='project'?{project:PROJECT}:{}),id:await p.evaluate(()=>chatJobs[0].id),question:'Explain my own loop:\n    print(3)',consent:scope==='general'?'general-ai-v1':'stormbound-ai-v1'});
  if(scope==='general'){
   // Switching to Code Space during generation cannot display or publish there.
   await p.locator('#back').click();await p.locator('.channels button[data-key=code]').click();await p.evaluate(()=>finishAI());await p.getByRole('button',{name:'Ask built-in Talia AI · preview before sending',exact:true}).waitFor({state:'hidden'});assert.equal(await p.locator('.chat-ai-thread').count(),0);await p.locator('#back').click();await p.locator('.channels button[data-key=chat]').click();
  }else await p.evaluate(()=>finishAI());
  const reply=p.locator('.chat-ai-thread').first();await reply.getByText('Talia AI · guidance only',{exact:true}).waitFor();await reply.locator('strong').filter({hasText:'Check'}).waitFor();assert.equal(await p.evaluate(()=>window.bad),undefined);assert.equal(await reply.locator('img').count(),0);assert((await reply.locator('pre').last().textContent()).includes('    print(3)'));assert.equal(await p.evaluate(()=>aiRuns.length),1);
  // Returning consent is remembered; each question still has an exact preview.
  await input.fill('@Talia Second own question');await send.click();await sheet.waitFor();assert.equal(await sheet.getByRole('checkbox').count(),0);await sheet.getByRole('button',{name:'Cancel',exact:true}).click();
  await p.evaluate(()=>{aiEligible=false});await send.click();assert.equal(await p.evaluate(()=>aiRuns.length),1);assert.equal(await p.evaluate(()=>chatJobs.length),1);assert((await input.inputValue()).includes('Second'));
  await p.evaluate(()=>{aiEligible=true;holdAI=false;failAI=true});await send.click();await sheet.getByRole('button',{name:'Send & ask Talia AI',exact:true}).click();await p.waitForFunction(()=>aiRuns.length===2);await p.getByText('AI reply unavailable. No automatic retry was sent.',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>normalPosts.length),1);
  // Report hides only the exact AI reply; owner delete preserves other requests.
  p.once('dialog',d=>d.accept('Fixture report reason'));await reply.getByRole('button',{name:'Report AI reply',exact:true}).click();await p.getByText('Reply removed after a report.',{exact:true}).waitFor();p.once('dialog',d=>d.accept());await reply.getByRole('button',{name:'Delete question & AI reply',exact:true}).click();await p.waitForFunction(()=>chatJobs[0].state==='deleted');assert.equal(await p.evaluate(()=>chatJobs[1].state),'failed');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await p.locator('#mobile-destinations a').count(),5);assert.deepEqual(errors,[]);await p.close();
 }
 console.log('Chat AI actual General/Stormbound UI passed 360/390: ordinary/incidental sends unchanged, exact preview/cancel/consent persistence, pending/error/safe labeled replies, scope switch isolation, revoked eligibility, no loops, report/delete, nav and overflow. Transport/provider fully mocked.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
