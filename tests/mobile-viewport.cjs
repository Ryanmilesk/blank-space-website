// Actual route fixtures + real Chromium fixed layout. Synthetic toolbar/keyboard metrics,
// not physical Android/Chrome-custom-tab reproduction. Reuse the existing fixture transport.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
let setup=fs.readFileSync('tests/mobile-navigation.cjs','utf8').split('(async()=>')[0];
setup=setup.replace('const api=',"spaces.push({name:'Robotics',slug:'robotics',accent:'#65e4b6'});member.spaces.push('Robotics');const api=");
const api=vm.runInNewContext(setup+';api',{require});
const routes=['dashboard.html#home','dashboard.html#departments','dashboard.html#my_projects','dashboard.html#workspaces/joined/board','community.html#chat'];
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 for(const width of [360,390]){
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,reducedMotion:'reduce'});page.setDefaultTimeout(7000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:api});if(u.hostname!=='localhost')return r.fulfill({body:''});if(u.pathname==='/supabase-config.js')return r.fulfill({contentType:'text/javascript',body:"window.blankSpaceSupabase={url:'https://fixture.invalid',publishableKey:'TEST_ONLY'}"});const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})});
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const flush=async label=>{await settle();const m=await page.locator('#mobile-destinations').evaluate(n=>{const r=n.getBoundingClientRect(),v=visualViewport;return {bottom:r.bottom,top:r.top,width:r.width,edge:(v?.offsetTop||0)+(v?.height||innerHeight),gap:((v?.offsetTop||0)+(v?.height||innerHeight))-r.bottom}});assert(Math.abs(m.gap)<=1,label+' bottom gap '+m.gap+'px');assert.equal(m.width,width);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' overflow')};
  for(const route of routes){
   await page.goto('http://localhost/'+route);const bar=page.locator('#mobile-destinations');await bar.locator('a').last().waitFor();if(route.startsWith('dashboard'))await page.locator('main>.scene-loader').waitFor({state:'detached'});else await page.locator('.community.ready').waitFor();
   assert(await bar.evaluate(n=>n.parentElement===document.body));assert(await bar.evaluate(n=>{for(let p=n.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(s.transform!=='none'||s.filter!=='none'||s.perspective!=='none'||/transform|filter|perspective/.test(s.willChange)||/layout|paint|strict|content/.test(s.contain))return false}return true}),'Unexpected fixed containing block');
   for(const height of [844,780,844]){await page.setViewportSize({width,height});await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await flush(route+' down '+height);await page.evaluate(()=>scrollTo(0,0));await flush(route+' restored '+height)}
   // Native fixed paint follows the visible viewport, but innerHeight is stale by 60px.
   // The old unconditional "keyboard" subtraction lifted the bar by exactly 60px.
   await page.setViewportSize({width,height:784});await page.evaluate(()=>{window.fixtureHeight=Object.getOwnPropertyDescriptor(window,'innerHeight');Object.defineProperty(window,'innerHeight',{configurable:true,get:()=>844});dispatchEvent(new Event('resize'))});
   await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await flush(route+' custom-tab toolbar mismatch');await page.evaluate(()=>{scrollTo(0,0);dispatchEvent(new Event('scroll'))});await flush(route+' toolbar restored');
   await page.evaluate(()=>{Object.defineProperty(window,'innerHeight',fixtureHeight);dispatchEvent(new Event('resize'))});await page.setViewportSize({width,height:844});
   // Layout stays tall while the keyboard shrinks/pans only the visual viewport.
   await page.evaluate(()=>{window.fixtureViewport=Object.getOwnPropertyDescriptor(window,'visualViewport');const v=new EventTarget();Object.assign(v,{height:460,width:innerWidth,offsetTop:0,offsetLeft:0});Object.defineProperty(window,'visualViewport',{configurable:true,value:v});dispatchEvent(new Event('resize'))});await flush(route+' keyboard');
   if(route.startsWith('community')){const s=await page.locator('#send').boundingBox(),n=await bar.boundingBox();assert(s.y+s.height<=n.y+1,'Send behind navigation');assert(await page.locator('#send').evaluate(n=>{const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),'Composer clipped or untappable')}
   else{await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));const n=await bar.boundingBox(),last=await page.locator('main').boundingBox();assert(last.y+last.height<=n.y+1,'End of content unreachable above keyboard nav')}
   await page.evaluate(()=>{visualViewport.height=380;visualViewport.offsetTop=80;dispatchEvent(new Event('resize'))});await flush(route+' keyboard pan');
   await page.evaluate(()=>{Object.defineProperty(window,'visualViewport',fixtureViewport);dispatchEvent(new Event('resize'))});await flush(route+' keyboard dismissed');
   // Real emulated browser safe-area env(), not a device-specific production offset.
   const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,left:0,right:0,bottom:24}});await page.evaluate(()=>dispatchEvent(new Event('resize')));await flush(route+' safe area');assert.equal(Math.round((await bar.boundingBox()).height),88);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,left:0,right:0,bottom:0}});await cdp.detach();
  }
  await page.setViewportSize({width:1440,height:900});assert.equal(await page.locator('#mobile-destinations').isVisible(),false);assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Mobile viewport fixtures passed 360/390: Home/Spaces/projects/workspace/General actual entry points, direct-body fixed containing block, down/up + native resize, stale innerHeight 60px toolbar mismatch, keyboard/pan/dismiss, real emulated safe area, reachable final content/composer, no overflow and desktop unchanged. No physical Android reproduction or live writes.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
