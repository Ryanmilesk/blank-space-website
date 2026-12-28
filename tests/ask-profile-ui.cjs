const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const out='/workspace/ask-profile-review';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 for(const width of (process.env.BS_UI_WIDTHS?process.env.BS_UI_WIDTHS.split(',').map(Number):[360,390,1440]))for(const mode of ['dark','light','contrast']){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',hasTouch:width<861});page.setDefaultTimeout(6000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(mode=>localStorage.setItem('bs-display',JSON.stringify({theme:mode==='light'?'light':'dark',contrast:mode==='contrast',motion:true})),mode);
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());if(u.pathname.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:`window.calls=[];window.member={id:'fixture',username:'fixture',display_name:'Fixture member',bio:'Building something with friends.',interests:'Code',avatar:'cat',cover:'midnight',primary_space:'Code Space',spaces:['Code Space'],discoverable:false};window.worn=false;window.aiEnabled=false;window.aiConsent=false;window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'fixture'}}}}),onAuthStateChange(fn){queueMicrotask(()=>fn('INITIAL_SESSION',{user:{id:'fixture',email:'fixture@example.invalid'}}))},signOut:async p=>{calls.push(['signOut',p]);return {error:{message:'Fixture stayed signed in'}}}},from(table){return {select(){return this},eq(){return this},in(){return this},then(ok){return Promise.resolve({data:[]}).then(ok)},maybeSingle:async()=>({data:table==='bs_members'?member:{enabled:false}})}},rpc:async(name,p)=>{calls.push([name,p]);if(name==='bs_ask_talia_consent'){if(p.action==='accept')aiConsent=true;if(p.action==='revoke')aiConsent=false;return {data:{policy:'ask-talia-public-v2',scope:'public',accepted:aiConsent}}}if(name==='bs_spaces')return {data:[{name:'Code Space'}]};if(name==='bs_dashboard')return {data:{role:null,features:{},wallet:{earned:0},ranks:[{label:'Origin',level:1}],shop:worn?[{id:'a',slot:'portrait',design:'ice',equipped:true},{id:'b',slot:'banner',design:'orchid',equipped:true},{id:'c',slot:'border',design:'ice',equipped:true}]:[]}};if(name==='bs_save_profile'){member={...member,username:p.handle.trim().toLowerCase(),display_name:p.nickname.trim(),bio:p.about.trim(),interests:p.topics.trim(),avatar:p.icon,cover:p.banner,primary_space:p.favourite,spaces:p.joined,discoverable:p.visible};return {data:true}};return {data:p.action==='list'?Array.from({length:12},(_,i)=>({id:'public-'+i,alias:'Member '+i,question:'Public fixture question '+i,answer:'A safe code hint.\\n    Keep indentation.',published:new Date(2026,11,28,12,i).toISOString()})).reverse():[]}},functions:{invoke:async(name,p)=>{calls.push([name,p.body]);return {data:{enabled:aiEnabled,readiness:{state:aiEnabled?'ready':'configuration_required',issues:aiEnabled?[]:['enable_flag']}}}}}})};`});
   if(u.hostname!=='localhost')return r.fulfill({body:''});
   if(u.pathname==='/supabase-config.js')return r.fulfill({contentType:'text/javascript',body:"window.blankSpaceSupabase={url:'https://fixture.invalid',publishableKey:'TEST_ONLY'}"});
   if(u.pathname==='/dashboard.html')return r.fulfill({contentType:'text/html',body:'<a href="ask-talia.html">Ask Talia</a>'});
   const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''});
  });
  await page.goto('http://localhost/dashboard.html#settings');await page.getByRole('link',{name:'Ask Talia',exact:true}).click();
  await page.getByText('Setup needed · ASK_TALIA_ENABLED must be true. Requests stay off until fixed.',{exact:true}).waitFor();
  assert.equal(await page.getByText('Public chat — everyone can read',{exact:true}).isVisible(),true);
  assert.equal(await page.locator('#ask-info').evaluate(n=>n.open),false);
  assert.equal(await page.getByRole('button',{name:'Ask publicly',exact:true}).isEnabled(),false);assert.equal(await page.getByLabel('Your own non-sensitive public summary',{exact:true}).isEnabled(),false);
  const stamps=await page.locator('.ask-reply time').evaluateAll(nodes=>nodes.map(n=>n.dateTime));assert.deepEqual(stamps,[...stamps].sort());
  assert.equal(await page.locator('.ask-question').count(),12);assert.equal(await page.locator('.ask-reply time').count(),12);
  assert(await page.locator('#ask-back').isVisible());assert((await page.locator('#ask-back').getAttribute('href')).endsWith('dashboard.html#settings'));
  const safe=await page.evaluate(async()=>{const {safeReturn}=await import('./ask-talia.js?v=chat3');return [safeReturn('https://evil.invalid/dashboard.html'),safeReturn('http://localhost/other/dashboard.html'),safeReturn('javascript:alert(1)'),safeReturn('http://localhost/profile.html?access_token=private#name')]});assert.deepEqual(safe.slice(0,3),[null,null,null]);assert.equal(safe[3],'http://localhost/profile.html#name');
  await page.locator('#ask-feed').focus();await page.keyboard.press('Home');await page.keyboard.press('PageDown');
  assert(await page.locator('#ask-feed').evaluate(n=>n.scrollHeight>n.clientHeight));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(async()=>{aiEnabled=true;const {mountPublicAI}=await import('./ask-talia.js?v=chat3');await mountPublicAI(supabase.createClient())});
  await page.getByLabel('Your own non-sensitive public summary',{exact:true}).fill('A public fixture question');
  const consent=page.getByLabel('I consent to public posting and Groq/free OpenRouter processing. I authored or selected public, non-sensitive content.',{exact:true});if(width<861)await consent.tap();else await consent.check();assert(await consent.isChecked());assert(await page.getByRole('button',{name:'Ask publicly',exact:true}).isEnabled());await consent.uncheck();
  await page.setViewportSize({width,height:560});
  await page.waitForFunction(()=>{const r=document.querySelector('#ask-compose').getBoundingClientRect();return r.bottom<=innerHeight+1});const rect=await page.locator('#ask-compose').boundingBox();assert(rect.y+rect.height<=561,'Composer stays in resized viewport');assert(await page.locator('#ask-back').isVisible());
  await page.setViewportSize({width,height:900});if(mode==='dark'){await page.evaluate(()=>document.activeElement.blur());await page.screenshot({path:`${out}/ask-${width}.png`})}
  assert(!(await page.evaluate(()=>calls)).some(c=>c[0]==='ask-talia'&&c[1].action!=='status'));
  await page.getByRole('link',{name:'Back to blank.space',exact:true}).focus();await page.keyboard.press('Enter');await page.waitForURL('**/dashboard.html#settings');
  await page.goto('http://localhost/profile.html');await page.locator('#profile-summary:not([hidden])').waitFor();
  assert.equal(await page.getByRole('heading',{name:'Fixture member',exact:true}).isVisible(),true);
  assert.equal(await page.locator('#profile-edit').evaluate(n=>n.open),false);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const avatar=await page.locator('#profile-portrait').boundingBox(),cover=await page.locator('#profile-cover').boundingBox();assert(avatar.y<cover.y+cover.height&&avatar.y+avatar.height>cover.y+cover.height,'Avatar overlaps cover');
  if(mode==='dark')await page.screenshot({path:`${out}/profile-default-${width}.png`});
  await page.locator('#profile-edit>summary').click();await page.getByLabel('Display name',{exact:true}).fill('Updated fixture');
  await page.getByRole('link',{name:'Open community',exact:true}).click();await page.locator('#unsaved-profile[open]').waitFor();await page.getByRole('button',{name:'Continue editing',exact:true}).click();
  await page.getByRole('button',{name:'Save changes',exact:true}).first().click();await page.locator('#save-feedback').filter({hasText:'Profile updated successfully.'}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Updated fixture',exact:true}).isVisible(),true);
  await page.getByRole('button',{name:'Sign out',exact:true}).click();assert((await page.evaluate(()=>calls)).some(c=>c[0]==='signOut'&&c[1].scope==='local'));
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Sign out everywhere',exact:true}).click();assert((await page.evaluate(()=>calls)).some(c=>c[0]==='signOut'&&c[1].scope==='global'));
  await page.locator('.profile-customize>summary').click();assert(await page.locator('#avatar-options').isVisible());assert(await page.locator('#cover-options').isVisible());
  // Actual artwork integration uses existing renderer; no new stock artwork or member data.
  await page.evaluate(()=>{wearable={portrait:'images/avatars/robot.png',banner:'images/avatars/cat.png',decoration:'images/avatars/knight.png',effect:'images/avatars/ghost.png',companion:'images/avatars/robot.png'};updatePreview()});
  assert((await page.locator('#profile-cover').evaluate(n=>n.style.backgroundImage)).includes('cat.png'));if(mode!=='contrast')assert((await page.locator('#profile-cover').evaluate(n=>getComputedStyle(n).backgroundImage)).includes('cat.png'));
  assert((await page.locator('#profile-portrait img').getAttribute('src')).includes('robot.png'));assert.equal(await page.locator('.profile-cosmetic-decoration').count(),1);assert.equal(await page.locator('.profile-cosmetic-effect').count(),1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('#profile-edit>summary').click();await page.evaluate(()=>{document.querySelector('#profile-status').textContent='';document.querySelector('.bs-feedback')?.remove();scrollTo(0,0)});if(mode==='dark')await page.screenshot({path:`${out}/profile-cosmetics-${width}.png`});
  assert.deepEqual(errors,[]);await page.close();
 }
 // Fresh entry must have a dashboard fallback, not an external or sign-in destination.
 const fresh=await browser.newPage();await fresh.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({body:''})});await fresh.goto('http://localhost/ask-talia.html');assert((await fresh.locator('#ask-back').getAttribute('href')).endsWith('dashboard.html#home'));await fresh.close();
 console.log('Ask/profile fixtures passed 360/390/1440 dark/light/contrast: safe dashboard back/fallback, feed/keyboard/resize/overflow, disabled/no-provider UI; real profile preview, save/readback, unsaved guard, local/global sign-out mocks, cosmetics preserved.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
