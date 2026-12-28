const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 for(const width of [360,390,1440])for(const mode of ['dark','light','contrast']){
  const page=await browser.newPage({viewport:{width,height:800},hasTouch:true});page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname==='/fixture.html')return r.fulfill({contentType:'text/html',body:`<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="navigation.css"><style>body{margin:0}#compose{position:fixed;bottom:70px;left:0;right:0;height:120px;background:#333}</style><body class="${mode}">${width>860?'<aside id="rail" style="position:fixed;left:0;top:0;width:160px;height:100vh">Navigation</aside>':''}<a id="talia-launch" href="ask-talia.html">Ask Talia · AI</a><form id="compose"><textarea aria-label="Message"></textarea></form><nav class="mobile-destinations"><a href="#" data-mobile-more aria-haspopup="dialog">More</a></nav><div class="account-tools"><a href="dashboard.html#admin">Founder controls</a></div><div class="space-rail"><button aria-label="Robotics Space">Hexagon</button></div><script type="module">import{mobileTools,movableTalia}from'./mobile-tools.js';mobileTools();movableTalia(document.querySelector('#talia-launch'));</script>`});
   if(u.pathname==='/ask-talia.html')return r.fulfill({body:'<h1>Ask Talia public AI destination</h1>'});
   const f=path.resolve('.'+u.pathname);return u.hostname==='localhost'&&f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''});});
  await page.goto('http://localhost/fixture.html');const ai=page.locator('#talia-launch');await page.waitForFunction(()=>document.querySelector('#talia-launch').dataset.movable);
  await ai.focus();await page.keyboard.press('ArrowLeft');const initial=await ai.boundingBox();
  // Real browser touch input with movement; drag must not navigate.
  const cdp=await page.context().newCDPSession(page),point={x:initial.x+initial.width/2,y:initial.y+initial.height/2};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:30,y:650}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert(page.url().includes('fixture.html'));
  const r=await ai.boundingBox(),composer=await page.locator('#compose').boundingBox();assert(r.x>=0&&r.x+r.width<=width);if(width>860)assert(r.x>=168,'Shortcut covers desktop rail');assert(r.y+r.height<=composer.y-5,'Shortcut covers composer');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('bs-talia-position-v1')));assert(saved);await page.reload();await page.waitForFunction(()=>document.querySelector('#talia-launch').dataset.movable);assert(Math.abs((await ai.boundingBox()).x-saved.x)<2);
  await page.locator('[data-mobile-more]').evaluate(n=>n.click());assert(await page.getByRole('dialog',{name:'More & Spaces'}).isVisible());assert(await page.locator('#mobile-more').getByRole('link',{name:'Founder controls',exact:true}).isVisible());assert(await page.locator('#mobile-more').getByRole('button',{name:'Robotics Space',exact:true}).isVisible());
  assert.equal(await ai.isVisible(),false);await page.keyboard.press('Escape');assert.equal(await page.locator('#mobile-more').isVisible(),false);await ai.focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');await page.getByRole('heading',{name:'Ask Talia public AI destination'}).waitFor();assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Mobile tools passed at 360/390/1440 dark/light/contrast: touch drag, saved/clamped bounds, composer avoidance, keyboard move/open, drawer/Escape, founder link and Space destinations preserved.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
