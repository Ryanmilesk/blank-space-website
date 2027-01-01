const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function fixture({role,logged}){
 if(!sessionStorage.getItem('entry-fixture')){sessionStorage.setItem('entry-fixture','1');sessionStorage.setItem('logged',String(logged));sessionStorage.setItem('calls','[]')}
 window.record=(name,p)=>{const calls=JSON.parse(sessionStorage.getItem('calls'));calls.push([name,p]);sessionStorage.setItem('calls',JSON.stringify(calls))};
 const founder=role==='founder',assigned=role.startsWith('operator'),fresh=role==='operator-ready';
 const member={id:'fixture-member',username:assigned?'not-a-role-name':'talia',display_name:'Fixture member',avatar:'cat',cover:'midnight',bio:'Fixture bio',interests:'Code',primary_space:'Code Space',spaces:['Code Space'],discoverable:false};
 const state={member,adult:true,role:founder?'founder':role==='administrator'?'administrator':null,features:{workspaces:false,project:false,chat:false,voice_rooms:false,direct_messages:false,learning:false,event:false,announcement:false,missions:false,shop:false,radio:false,mentions:false,media:false,talia:false,activity_feed:false,idea:false},preferences:{tutorial:5,home:'home',difficulty:1,seen:'-infinity',alerts:true},wallet:{balance:12,earned:20,claimed:true},ranks:[{slot:'origin',level:1,label:'Origin'},{slot:'explorer',level:10,label:'Explorer'}],rewards:{streak:20,daily:5,mission:10},streak:1,mission:{progress:1,claimed:true},awards:{},games:{played:0,wins:0,losses:0,draws:0},shop:[],courses:[],notices:[]};
 const session=()=>sessionStorage.getItem('logged')==='true'?{user:{id:member.id}}:null;
 window.signoutError=false;window.db={auth:{getSession:async()=>({data:{session:session()}}),onAuthStateChange(fn){queueMicrotask(()=>fn('INITIAL_SESSION',session()));return {data:{subscription:{unsubscribe(){}}}}},signInWithPassword:async()=>{record('sign_in',{});sessionStorage.setItem('logged','true');return {data:{session:session()}}},signOut:async p=>{record('sign_out',p);if(signoutError)return {error:{message:'Fixture error'}};sessionStorage.setItem('logged','false');return {error:null}}},from(table){record('table',table);return {select(){return this},eq(){return this},in(){return this},is(){return this},order(){return this},limit(){return this},maybeSingle:async()=>({data:member}),then(ok){return Promise.resolve({data:[]}).then(ok)}}},rpc:async(name,args={})=>{
  record(name,args);let data=[];
  if(name==='bs_control'){
   if(!session())return {error:{code:'P0001',message:'CC_DENIED'}};
   if(args.action==='status')return {data:{assigned,founder,active:assigned&&role!=='operator-pending',fresh_mfa:fresh,operator_active:false}};
   if(!assigned||!fresh)return {error:{code:'P0001',message:'CC_DENIED'}};
   if(args.action==='overview')data={members:8,public_posts:12,database_reachable:true,server_time:'2026-12-29T00:00:00Z'};
   if(args.action==='settings')data={version:0,features:[],spaces:[],history:[]};
   if(args.action==='moderation_index')data={counts:{},references:[]};
  }
  if(name==='bs_dashboard')data=state;
  if(name==='bs_spaces')data=[{name:'Code Space',slug:'code',accent:'#67baff',intro:'Fixture Space'}];
  if(name==='bs_control_showcase'){if(!assigned||!fresh)return {error:{message:'CC_DENIED'}};return {data:{counts:{'Code Showcase':0},references:[]}};}
  if(name==='bs_is_admin')data=founder;
  if(name==='bs_brand')data=null;
  if(name==='bs_beats')return {error:{code:'P0001',message:'Fixture unavailable'}};
  if(name==='bs_manage'&&args.action==='overview')data={stats:{},members:[],items:[],scheduled:[],ledger:[],audit:[]};
  return {data};
 },functions:{invoke:async()=>({error:{message:'Provider calls forbidden in this fixture'}})}};
 window.supabase={createClient:()=>db};
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 fs.mkdirSync('/workspace/control-entry-review',{recursive:true});
 for(const width of [360,390,1440])for(const role of ['ordinary','administrator','founder','operator-pending','operator-mfa','operator-ready']){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<861,reducedMotion:'reduce'}),errors=[];page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(fixture,{role,logged:true});
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:''});if(u.hostname!=='localhost')return r.fulfill({body:''});if(u.pathname==='/supabase-config.js')return r.fulfill({contentType:'text/javascript',body:"window.blankSpaceSupabase={url:'https://fixture.invalid',publishableKey:'TEST_ONLY',publicRegistration:true}"});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''});});
  const calls=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('calls'))),operator=role.startsWith('operator');
  // Test the real dashboard entry/deep link before any member data can load.
  await page.goto('http://localhost/dashboard.html#home');
  if(operator){
   await page.waitForURL('**/control-center.html');await page.getByRole('heading',{name:'Designated operator',exact:true}).waitFor();
   assert(!(await calls()).some(([n])=>n==='bs_dashboard'||n==='table'||n==='bs_lounge'||n==='bs_my_projects'));
   assert.equal(await page.getByRole('link',{name:'Back to site',exact:true}).isVisible(),false);assert.equal(await page.locator('#control-brand').getAttribute('href'),'control-center.html');
   assert.equal(await page.locator('#mobile-destinations,#navigation,#talia-launch').count(),0);
   if(role==='operator-ready'){for(const name of ['Overview','Member Moderation · 0','Settings Studio','Shop Studio','Lo-fi Studio'])assert(await page.getByRole('button',{name,exact:true}).isVisible())}
   else{assert.equal(await page.locator('#panels').textContent(),'');assert(!(await calls()).some(([n,p])=>n==='bs_control'&&p.action!=='status'));if(role==='operator-pending')await page.getByRole('heading',{name:'Operator setup',exact:true}).waitFor();await page.getByRole('button',{name:'Set up or verify authenticator',exact:true}).waitFor()}
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'/workspace/control-entry-review/'+role+'-'+width+'.png'});
   await page.goto('http://localhost/dashboard.html#workspaces/fixture-project/chat');await page.waitForURL('**/control-center.html');
  }else{
   await page.locator('main .home-hero').waitFor().catch(async e=>{throw Error(role+' '+width+' '+JSON.stringify(errors)+' '+await page.locator('body').innerText()+' '+JSON.stringify(await calls())+' '+e.message)});assert(new URL(page.url()).pathname.endsWith('dashboard.html'));
   const account=page.locator('#account-tools');if(width>=861)await account.locator('summary').click();assert.equal(await account.locator('a[href="control-center.html"]').count(),role==='founder'?1:0);
   if(role==='founder'){
    if(width<861){await page.getByRole('link',{name:'More',exact:true}).tap();await page.locator('#mobile-more').getByRole('link',{name:'Control Center',exact:true}).tap()}
    else await account.getByRole('link',{name:'Control Center',exact:true}).click();
    await page.waitForURL('**/control-center.html');await page.getByRole('heading',{name:'Founder authorization',exact:true}).waitFor();await page.getByRole('link',{name:'Back to site',exact:true}).click();await page.locator('main .home-hero').waitFor();assert(!(await calls()).some(([n])=>n==='sign_out'));
    await page.goto('http://localhost/dashboard.html#admin');await page.locator('main').getByRole('link',{name:'Control Center',exact:true}).waitFor();
   }
  }
  // Real public sign-in form: no live account or password is used.
  await page.evaluate(()=>sessionStorage.setItem('logged','false'));await page.goto('http://localhost/index.html#join');await page.locator('#account-mode').click();await page.locator('#account-email').fill('fixture@example.invalid');await page.locator('#account-password').fill('local-fixture-only');await page.locator('#account-submit').click();
  await page.waitForURL(operator?'**/control-center.html':'**/dashboard.html?start');
  if(operator){
   await page.getByRole('heading',{name:'Designated operator',exact:true}).waitFor();await page.evaluate(()=>signoutError=true);await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByText('Could not sign out. Please retry.',{exact:true}).waitFor();assert(new URL(page.url()).pathname.endsWith('control-center.html'));
   await page.evaluate(()=>signoutError=false);await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL('**/index.html#join');const signs=(await calls()).filter(([n])=>n==='sign_out');assert(signs.every(([,p])=>p.scope==='local'));assert.equal(await page.evaluate(()=>sessionStorage.getItem('logged')),'false');
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 // Server-confirmed assignment only; failures never infer an operator from names/client flags.
 const page=await browser.newPage();await page.route('**/*',r=>{const u=new URL(r.request().url());return u.pathname==='/operator-entry.js'?r.fulfill({path:path.resolve('operator-entry.js')}):r.fulfill({contentType:'text/html',body:'<!doctype html>'})});await page.goto('http://localhost/fixture.html');
 const outcomes=await page.evaluate(async()=>{const {signedInDestination}=await import('./operator-entry.js');const result=[];for(const reply of [{data:{assigned:true,founder:true}},{data:{assigned:false,founder:false}},{error:{code:'P0001',message:'CC_DENIED'}},{error:{code:'PGRST202'}},{error:{code:'NETWORK'}},{data:[]}]){try{result.push(await signedInDestination({rpc:async()=>reply}))}catch{result.push('blocked')}}return result});assert.deepEqual(outcomes,['dashboard.html?start','dashboard.html?start','dashboard.html?start','dashboard.html?start','blocked','blocked']);await page.close();
 console.log('Control entry fixtures passed 360/390/1440: actual public sign-in, dashboard/deep-link operator routing before member reads, inactive/MFA locks, active scoped modules, founder Account/mobile More/Administration and return without sign-out, ordinary/admin unchanged, local sign-out failure/success, malformed/network closed. No live sessions, MFA or provider calls.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
