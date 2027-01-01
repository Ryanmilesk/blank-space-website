// Render actual routes using the existing synthetic member transport; stub all external traffic.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const api=vm.runInNewContext(fs.readFileSync('tests/mobile-navigation.cjs','utf8').split('(async()=>')[0]+';api',{require}).replace('"workspaces":true','"play":true,"workspaces":true').replace('"role":"founder"','"role":null').replace('assigned:false,founder:true','assigned:false,founder:false');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 for(const width of [360,390,1440]){
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<861,reducedMotion:'reduce'});p.setDefaultTimeout(8000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:api});if(u.hostname!=='localhost')return r.fulfill({body:''});if(u.pathname==='/supabase-config.js')return r.fulfill({contentType:'text/javascript',body:"window.blankSpaceSupabase={url:'https://fixture.invalid',publishableKey:'TEST_ONLY'}"});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  for(const route of ['dashboard.html#home','dashboard.html#community_hub','community.html#chat','dashboard.html#my_projects','dashboard.html#play']){
   await p.goto('http://localhost/'+route);if(route.startsWith('dashboard'))await p.locator('main>.scene-loader').waitFor({state:'detached'});else await p.locator('.community.ready').waitFor();assert.equal(await p.getByText('Page unavailable.',{exact:true}).count(),0,route);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow');
   const bar=p.locator('#mobile-destinations');assert.equal(await bar.isVisible(),width<861);if(width<861){assert.deepEqual(await bar.locator('a').allTextContents(),['Home','Community','My Projects','blank.play','More']);const r=await bar.boundingBox();assert(Math.abs(r.y+r.height-844)<1)}
   if(route==='dashboard.html#community_hub'){for(const label of ['General chat','Voice rooms','Messages'])assert(await p.locator('.community-shortcuts').getByRole('link',{name:label,exact:true}).isVisible())}
   if(route==='dashboard.html#my_projects')assert(await p.getByText('Fixture project',{exact:false}).count());
   if(route==='community.html#chat'){await p.getByPlaceholder('Message #general',{exact:true}).fill('Unsent fixture draft');const r=await p.locator('#send').boundingBox();assert(r.width>=44&&r.height>=44);assert(await p.locator('#send').evaluate(n=>{const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));}
   assert(!(await p.evaluate(()=>fixtureCalls)).some(([n,a])=>n==='ask-talia'&&a.body?.action==='submit'||n==='bs_lounge'&&a.action!=='list'));
  }
  // Public catalogue fails safely on an unavailable synthetic backend, with no private rows.
  await p.goto('http://localhost/index.html#guest');await p.getByRole('link',{name:'Explore as Guest',exact:false}).waitFor();await p.locator('#guest-load-status').filter({hasText:'temporarily unavailable'}).waitFor();await p.getByRole('button',{name:'Retry public previews',exact:true}).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Guest overflow');
  if(width<861)await p.getByRole('button',{name:'Menu',exact:true}).click();
  await p.getByRole('button',{name:'Install blank.space',exact:true}).click();await p.locator('#install-help').waitFor({state:'visible'});assert((await p.locator('#install-help').textContent()).includes('Add to Home Screen'));await p.keyboard.press('Escape');if(width<861)await p.keyboard.press('Escape');
  await p.locator('[data-guest-action]').first().click();await p.locator('#guest-prompt').waitFor({state:'visible'});assert((await p.locator('#guest-prompt').textContent()).includes('account'));await p.keyboard.press('Escape');
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('Actual route fixtures passed 360/390/1440: guest/install/gated action, Home, Community/General, joined projects, blank.play, nav and composers accessible/no overflow; no sends/calls or remote writes.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
