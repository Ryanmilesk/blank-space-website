// Existing private chat entry, synthetic persistence/provider only.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=vm.runInNewContext(fs.readFileSync('tests/founder-ai-ui.cjs','utf8').split('(async()=>')[0]+';fixture',{require});
function extra(){
 const create=supabase.createClient;window.dotFixture='OTHER CHAT MUST NOT BE IMPORTED';
 supabase.createClient=(...v)=>{const db=create(...v),rpc=db.rpc;db.rpc=async(name,args={})=>{
  if(name==='bs_ai_provider_consent')return learningServer('provider',args);
  if(name==='bs_founder_ai'){
   const {action,p={}}=args;
   if(['settings','save_learning','clear_context','delete_profile','delete_recap'].includes(action))return learningServer(action,p);
   if(action==='context_preview'){const r=await learningServer('settings');return{data:{context:[],learning:{tutor:r.data.tutor,profile:r.data.use_profile?r.data.profile:'',recap:r.data.use_recap?r.data.recap:''}}}}
   if(action==='export'){const r=await rpc(name,{action:'list',p:{}}),m=await learningServer('settings');return{data:{...r.data,learning:m.data,truncated:false}}}
   const result=await rpc(name,args);
   if(['delete','clear'].includes(action))await learningServer('clear_context');
   if(action==='list'){const m=await learningServer('settings');result.data.learning=m.data}
   return result;
  }
  return rpc(name,args);
 };return db};
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});fs.mkdirSync('/workspace/tutor-ui-review',{recursive:true});try{
 for(const width of [360,390]){
  let memory={tutor:false,profile:'',recap:'',use_profile:false,use_recap:false,context_enabled:true,version:0},provider={public:false,'founder-private':false};
  const context=await browser.newContext({viewport:{width,height:844},hasTouch:true,acceptDownloads:true,reducedMotion:'reduce'});
  await context.exposeFunction('learningServer',async(action,p={})=>{
   if(action==='provider'){const scope=p.p.scope;if(p.action!=='status')provider[scope]=p.action==='accept';return{data:{accepted:provider[scope],scope,policy:'openrouter-free-v1'}}}
   if(action==='save_learning'){if(p.expected_version!==memory.version)return{error:{code:'P0001',message:'MEMORY_CONFLICT'}};const {expected_version,...values}=p;memory={...values,version:memory.version+1};return{data:true}}
   if(['clear_context','delete_profile','delete_recap'].includes(action)){memory={...memory,use_profile:false,use_recap:false,version:memory.version+1};if(action==='delete_profile')memory.profile='';if(action==='delete_recap')memory.recap='';return{data:true}}
   return{data:memory};
  });
  await context.addInitScript(base,{owner:true,mode:width===360?'dark':'light'});await context.addInitScript(extra);
  await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  const p=await context.newPage(),errors=[];p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost/ask-talia.html?private=1');await p.getByLabel('Your private AI message',{exact:true}).waitFor();await p.getByLabel('Chat settings',{exact:true}).click();await p.getByText('Python tutor & continuity',{exact:true}).click();
  const panel=p.getByRole('group').filter({has:p.getByText('Python tutor & continuity',{exact:true})}).last();
  assert.equal(await panel.getByLabel('My optional learning profile · own non-sensitive text',{exact:true}).inputValue(),'');
  await panel.getByLabel('Python tutor · simple English, one fact/question at a time',{exact:true}).check();await panel.getByLabel('My optional learning profile · own non-sensitive text',{exact:true}).fill('I am learning Python loops.');await panel.getByLabel('Include my reviewed learning profile in requests',{exact:true}).check();await panel.getByLabel('My optional concise recap · manually written/reviewed',{exact:true}).fill('I tried:\n    print(3)');await panel.getByLabel('Include my reviewed recap in requests',{exact:true}).check();
  await panel.getByRole('button',{name:'Review & save learning settings',exact:true}).click();const sheet=p.getByRole('dialog',{name:'Review private learning settings',exact:true});await sheet.waitFor();assert.equal(memory.profile,'');assert((await sheet.locator('pre').textContent()).includes('I am learning Python'));await sheet.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(memory.profile,'');
  await panel.getByRole('button',{name:'Review & save learning settings',exact:true}).click();await sheet.getByRole('button',{name:'Save reviewed settings',exact:true}).click();await p.waitForFunction(()=>document.querySelectorAll('dialog[open]').length===0);assert.equal(memory.profile,'I am learning Python loops.');assert(memory.tutor&&memory.use_recap);
  await p.reload();await p.getByLabel('Your private AI message',{exact:true}).waitFor();await p.getByLabel('Chat settings',{exact:true}).click();await p.getByText('Python tutor & continuity',{exact:true}).click();assert(await p.getByText('Private AI chat — only you · Python tutor',{exact:true}).isVisible());assert.equal(await panel.getByLabel('My optional concise recap · manually written/reviewed',{exact:true}).inputValue(),'I tried:\n    print(3)');
  await panel.getByRole('button',{name:'Review next request context',exact:true}).click();assert((await panel.locator('pre').textContent()).includes('I am learning Python loops.'));assert(!(await panel.textContent()).includes('OTHER CHAT'));
  await panel.getByLabel('My optional learning profile · own non-sensitive text',{exact:true}).fill('Unsaved fixture edit');await panel.getByRole('button',{name:'Review & save learning settings',exact:true}).click();memory.version++;await sheet.getByRole('button',{name:'Save reviewed settings',exact:true}).click();await sheet.getByText('Learning settings changed in another tab. Your edits were not saved. Refresh before retrying.',{exact:true}).waitFor();assert.equal(memory.profile,'I am learning Python loops.');await sheet.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await panel.getByLabel('My optional learning profile · own non-sensitive text',{exact:true}).inputValue(),'Unsaved fixture edit');
  const downloading=p.waitForEvent('download');await panel.getByRole('button',{name:'Export settings + latest 60 exchanges',exact:true}).click();const download=await downloading;const out='/workspace/tutor-ui-review/export-'+width+'.json';await download.saveAs(out);const data=JSON.parse(fs.readFileSync(out,'utf8'));assert.equal(data.learning.profile,'I am learning Python loops.');assert.equal(data.posts.length,1);assert(data.learning.recap.includes('    print(3)'));
  p.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'Start fresh future context',exact:true}).click();await p.getByLabel('Your private AI message',{exact:true}).waitFor();assert.equal(memory.profile,'I am learning Python loops.');assert(!memory.use_profile&&!memory.use_recap);
  if(!await p.locator('#ask-info').evaluate(n=>n.open))await p.getByLabel('Chat settings',{exact:true}).click();await p.getByText('Optional free provider fallback',{exact:true}).click();p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Review OpenRouter consent',exact:true}).click();await p.getByText('Consent remembered for this scope. You can revoke it below.',{exact:true}).waitFor();assert(provider['founder-private']&&!provider.public);await p.getByRole('button',{name:'Revoke OpenRouter consent',exact:true}).click();assert(!provider['founder-private']);
  if(!await panel.evaluate(n=>n.open))await p.getByText('Python tutor & continuity',{exact:true}).click();p.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'Delete saved learning profile',exact:true}).click();assert.equal(memory.profile,'');assert.equal(memory.recap,'I tried:\n    print(3)');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await p.screenshot({path:'/workspace/tutor-ui-review/continuity-'+width+'.png'});await context.close();
 }
 console.log('Tutor UI passed 360/390 dark/light: actual private entry, deliberate preview/save/cancel, tutor/profile/recap flags, reload persistence, optimistic conflict preserves draft, context reset retains disabled notes, UTF-8 JSON export, per-scope provider consent/revoke, deletion and no overflow. Fixtures only.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
