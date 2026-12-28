const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 for(const width of [360,390,1440])for(const mode of ['light','dark','contrast'])for(const artwork of [false,true]){
  const page=await browser.newPage({viewport:{width,height:800}});page.setDefaultTimeout(5000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname==='/fixture.html')return r.fulfill({contentType:'text/html',body:`<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="dashboard.css"><link rel="stylesheet" href="messages-layout.css"><style>#rail{display:flex!important;bottom:75px;transform:none!important;width:min(85vw,260px)}#identity{margin-top:auto}</style><body class="dashboard-app"><aside id="rail"><details id="account-tools"><summary>Account</summary><a href="#settings">Settings</a></details><div id="identity"></div></aside><div id="status"></div></body>`});
   const f=path.resolve('.'+u.pathname);return u.hostname==='localhost'&&f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({body:''});});
  await page.goto('http://localhost/fixture.html');await page.evaluate(async({mode,artwork})=>{
   document.documentElement.dataset.mode=mode==='light'?'light':'dark';document.documentElement.classList.toggle('contrast',mode==='contrast');
   const {accountStrip}=await import('./account-strip.js'),{link,el}=await import('./ui.js');
   const identity=link('','profile.html','account-profile'),avatar=new Image(34,34);avatar.src='images/avatars/cat.png';avatar.alt='';avatar.className='avatar';const name=el('span','','account-name');name.append(el('strong','Fixture member'),el('small','@fixture'));identity.append(avatar,name);
   const bell=link('','dashboard.html#alerts','btn');bell.setAttribute('aria-label','2 unread notifications');bell.textContent='♧';
   window.toggles=0;const tools=document.querySelector('#account-tools');document.querySelector('#identity').append(accountStrip(identity,bell,artwork?'images/avatars/robot.png':null,()=>{toggles++;tools.open=!tools.open;return tools.open}));
  },{mode,artwork});
  assert.equal(await page.locator('.account-strip-banner').count(),artwork?1:0);if(artwork)assert.equal(await page.locator('.account-strip-banner').getAttribute('src'),'images/avatars/robot.png');
  assert.equal(await page.getByRole('link',{name:'2 unread notifications',exact:true}).getAttribute('href'),'dashboard.html#alerts');assert.equal(await page.locator('.account-profile').getAttribute('href'),'profile.html');
  await page.getByRole('button',{name:'Account menu',exact:true}).focus();await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>toggles),1);assert.equal(await page.locator('#account-tools').evaluate(n=>n.open),true);assert.equal(await page.getByRole('button',{name:'Account menu',exact:true}).getAttribute('aria-expanded'),'true');
  const r=await page.locator('.account-strip').boundingBox();assert(r.x>=0&&r.x+r.width<=width&&r.y+r.height<=725,'Account strip outside safe menu space');
  assert.equal(await page.locator('.account-strip').getByText(/online|Spotify/i).count(),0);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Account strip fixtures passed 360/390/1440 light/dark/high contrast, with/without equipped art: preserved sources, profile/bell links, keyboard account action, no invented status, safe menu bounds.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
