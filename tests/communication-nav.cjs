const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 for(const width of [360,390,1440]){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<721});page.setDefaultTimeout(6000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:`window.fixtureCalls=[];window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'fixture'}}}}),onAuthStateChange(){}},from(table){let result=table==='bs_features'?[{kind:'chat',enabled:true},{kind:'voice_rooms',enabled:true},{kind:'shop',enabled:false},{kind:'mentions',enabled:false}]:[];return {select(){return this},eq(){return this},in(){return this},is(){return this},order(){return this},limit(){return this},maybeSingle:async()=>({data:{id:'fixture',username:'fixture',display_name:'Fixture member',avatar:'cat'}}),then(ok){return Promise.resolve({data:result}).then(ok)}}},rpc:async(name,p)=>{fixtureCalls.push([name,p]);return {data:name==='bs_is_admin'?false:name==='bs_spaces'?Array.from({length:12},(_,i)=>({slug:'space'+i,name:'Space '+i})):name==='bs_lounge'?[{id:'room-fixture',title:'General Hangout',count:0,capacity:4,locked:false,people:[]}]:[]}}})};`});
   if(u.hostname!=='localhost')return r.fulfill({body:''});if(u.pathname==='/supabase-config.js')return r.fulfill({contentType:'text/javascript',body:"window.blankSpaceSupabase={url:'https://fixture.invalid',publishableKey:'TEST_ONLY'}"});
   if(u.pathname==='/dashboard.html')return r.fulfill({body:'<a href="community.html#chat">General chat</a><a href="community.html#rooms">Voice rooms</a>'});
   const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''});});
  await page.goto('http://localhost/dashboard.html');await page.getByRole('link',{name:'General chat',exact:true}).click();
  await page.getByRole('heading',{name:'# general',exact:false}).waitFor();assert.equal(await page.locator('#workspace').evaluate(n=>n.classList.contains('inside')),true);
  await page.getByPlaceholder('Message #general',{exact:true}).waitFor();
  // Same-page navigation must work too, without creating a call or activating a microphone.
  await page.evaluate(()=>location.hash='rooms');await page.getByRole('button',{name:'Join · General Hangout  00/04',exact:true}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('#workspace').classList.contains('inside'));
  assert(await page.locator('.voice-category').isVisible());assert.equal(await page.locator('.voice-category').evaluate(n=>n.open),true);
  await page.evaluate(()=>location.hash='chat');await page.waitForFunction(()=>document.querySelector('#workspace').classList.contains('inside'));
  await page.goto('http://localhost/community.html#rooms');await page.getByRole('button',{name:'Join · General Hangout  00/04',exact:true}).waitFor();assert.equal(await page.locator('#workspace').evaluate(n=>n.classList.contains('inside')),false);
  if(width<721){
   assert.equal(await page.locator('.space-rail').isVisible(),false);
   assert.deepEqual(await page.locator('.mobile-destinations a').allTextContents(),['Home','Community','My Projects','blank.play','More']);
   await page.locator('.mobile-destinations [data-mobile-more]').tap();
   await page.getByRole('dialog',{name:'More & Spaces'}).waitFor();
   assert.equal(await page.locator('#mobile-more').getByRole('link',{name:'Messages',exact:true}).count(),0);
   await page.locator('#mobile-more').getByRole('button',{name:'Space 11 Space',exact:true}).click();
   await page.getByRole('heading',{name:'# Space 11',exact:false}).waitFor();
   assert.equal(await page.locator('#mobile-more').isVisible(),false);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }else assert(await page.locator('.space-rail').isVisible());
  assert(!(await page.evaluate(()=>fixtureCalls)).some(([name,p])=>name==='bs_lounge'&&p.action!=='list'));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.goto('http://localhost/profile.html');await page.locator('.member-rail').waitFor({state:width>860?'visible':'attached'});
  assert.equal(await page.locator('.member-rail a').filter({hasText:'General chat'}).getAttribute('href'),'community.html#chat');
  assert.equal(await page.locator('.member-rail a').filter({hasText:'Voice rooms'}).getAttribute('href'),'community.html#rooms');
  assert.equal(await page.locator('.site-footer').isVisible(),false);
  if(width<861){await page.getByRole('button',{name:'Navigation',exact:true}).click();assert(await page.locator('.member-rail.open').isVisible());await page.keyboard.press('Escape');assert.equal(await page.locator('.member-rail.open').count(),0);assert.equal(await page.locator('#member-rail').isVisible(),false);assert.equal(await page.locator('.mobile-destinations a').filter({hasText:'Community'}).getAttribute('href'),'dashboard.html#community_hub')}
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Actual Community runtime fixtures passed at 360/390/1440: direct General, voice list deep link/same-page switch, no join/media, profile app rail/mobile links and overflow.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
