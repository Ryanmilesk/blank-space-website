// Synthetic presentation fixtures, actual entry documents/styles, no accounts/provider/backend.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const before=process.env.BS_SITE_BEFORE==='1',output='/workspace/site-visual-review';fs.mkdirSync(output,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});try{
 const widths=before?[360,1440]:[360,390,1440],modes=before?['dark']:['dark','light','contrast','light-contrast','orchid'];
 for(const width of widths)for(const mode of modes){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});page.setDefaultTimeout(5000);
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.fulfill({body:''});const file=path.resolve('.'+u.pathname);if(!file.startsWith(process.cwd()+'/')||!fs.existsSync(file))return r.fulfill({status:404,body:''});
   if(u.pathname.endsWith('.html')){let html=fs.readFileSync(file,'utf8').replace(/<script\b[\s\S]*?<\/script>/gi,'');if(before)html=html.replace(/<link[^>]+vivid-site.css[^>]*>/g,'');return r.fulfill({contentType:'text/html',body:html})}
   return r.fulfill({path:file});});
  // Actual shells and descendant elements, hydrated only with explicit fixture content.
  for(const route of ['workspaces','learning','shop','play','settings','admin','alerts','messages','community','directory','profile','public','ask','wallet','policies']){
   const file=['community','directory'].includes(route)?'community.html':route==='profile'?'profile.html':route==='public'?'index.html':route==='ask'?'ask-talia.html':route==='wallet'?'centre.html':route==='policies'?'guidelines.html':'dashboard.html';
   await page.goto('http://localhost/'+file);
   await page.evaluate(async({route,mode,width})=>{
    document.documentElement.dataset.mode=mode==='contrast'?'dark':mode==='light-contrast'?'light':mode;document.documentElement.classList.toggle('contrast',mode.includes('contrast'));document.documentElement.classList.add('quiet');
    document.querySelector('.page-loader')?.remove();document.querySelectorAll('video').forEach(n=>n.remove());
    const {el,card,stack,line,h,txt,label,link,btn,field,progress}=await import('./ui.js');
    const {primary,mobile,navLink}=await import('./navigation.js');
    if(document.querySelector('#shell')){document.querySelector('#navigation').replaceChildren(...primary.map(p=>navLink(...p)));document.querySelector('#mobile-destinations').replaceChildren(...mobile.map(p=>navLink(...p)))}
    const text='A small, thoughtful update for our community. Read, learn and build together.';
    const example=()=>card(label('FIXTURE CONTENT'),h('A place to make progress'),txt(text),progress(2,5,'Fixture progress'),link('Open workspace','#workspaces/fixture/board','btn primary'));
    window.fixtureClicks=0;
    if(['community','directory'].includes(route)){
     const root=document.querySelector('.community'),workspace=document.querySelector('#workspace');root.classList.add('ready');document.querySelector('#notice').replaceChildren();document.querySelector('#title-label').hidden=true;document.querySelector('#date-label').hidden=true;workspace.hidden=false;workspace.classList.add('inside','chat');
     document.querySelector('.channels').replaceChildren(btn('General',()=>{}),btn('Code Space',()=>{}));document.querySelector('.channels button').setAttribute('aria-pressed','true');
     document.querySelector('#heading').textContent=route==='directory'?'Members':'# general';
     document.querySelector('#compose').hidden=false;document.querySelector('#body-label').textContent='Message';
     const rows=route==='directory'?[card(h('Fixture member'),txt('Creative · Code Space'),btn('View profile',()=>fixtureClicks++))]:[1,2,3].map(n=>{const a=el('article','','message'),face=el('span','◈','portrait'),content=stack(el('strong','Fixture member '+n),el('time','12:30'),txt(text));a.append(face,content,btn('Report',()=>fixtureClicks++));return a});
     document.querySelector('#items').replaceChildren(...rows);document.querySelector('#identity').textContent='Fixture member';return;
    }
    if(route==='profile'){
     document.querySelector('#profile-summary').hidden=false;document.querySelector('#profile-form').hidden=false;document.querySelectorAll('.scene-loader').forEach(n=>n.remove());
     document.querySelector('#profile-name').value='Fixture member';document.querySelector('#profile-bio').value=text;document.querySelector('#profile-preview-name').textContent='Fixture member';return;
    }
    if(route==='public')return;
    if(route==='policies')return;
    if(route==='wallet'){document.querySelector('#notice').hidden=true;document.querySelector('#wallet').hidden=false;document.querySelector('#balance').textContent='120';return}
    if(route==='ask'){document.querySelector('#ask-status').textContent='Founder-only pilot · availability checked before requests';document.querySelector('#ask-feed').replaceChildren(example());document.querySelector('#ask-compose').replaceChildren(card(h('Public AI help'),txt(text),field('summary','Public summary','textarea')));return}
    const main=document.querySelector('main');main.dataset.view=route;
    main.replaceChildren(label('BLANK.SPACE / '+route),el('h1',route[0].toUpperCase()+route.slice(1)));
    const tabs=el('nav','','section-tabs');tabs.append(link('Overview','#'+route),link('Details','#details'));tabs.firstChild.setAttribute('aria-current','page');main.append(tabs);
    if(route==='messages'){
     const list=el('div','','dm-message-list');for(const own of [false,true]){const bubble=card(label(own?'Your message':'Fixture member'),el('p','Hello!\n    Code indentation stays intact.','dm-text'),el('time','12:30','dm-time'));bubble.classList.add('dm-bubble',own?'dm-own':'dm-other');list.append(bubble)}main.append(list);return;
    }
    main.append(stack(example(),example()));
    if(route==='workspaces'){
     const board=el('div','','work-board grid');for(const title of ['To do','In progress','Done'])board.append(stack(h(title),example()));main.append(board,card(h('Notes & files'),el('pre','def hello():\n    return "café"\n'+'long_value = '.repeat(80),'shared-code-text')),card(h('Project Chat'),el('p',text,'project-chat-text')));
    }
    if(['learning','settings','admin'].includes(route))main.append(card(h('Your next step'),field('name','Display label'),field('notes','Notes','textarea'),btn('Save fixture',()=>fixtureClicks++)));
    if(route==='play'){main.firstElementChild.nextElementSibling.textContent='blank.play';main.lastChild.classList.add('play-catalogue-grid');}
   },{route,mode,width});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${route}/${width}/${mode} overflow`);
   if(!before){
    assert.equal(await page.locator('link[href*="vivid-site.css"]').count(),1);
    assert(await page.evaluate(()=>document.body.classList.contains('vivid-site')));
    if(['learning','settings','admin'].includes(route)){
     const control=page.getByRole('button',{name:'Save fixture',exact:true});await control.focus();assert.equal(await control.evaluate(n=>getComputedStyle(n).outlineStyle),'solid');await page.keyboard.press('Enter');await page.waitForFunction(()=>fixtureClicks===1);
    }
    if(['learning','shop','settings','admin','workspaces'].includes(route))assert(await page.locator('main article').first().evaluate(n=>document.documentElement.classList.contains('contrast')?getComputedStyle(n).backgroundImage==='none':getComputedStyle(n).backgroundImage.includes('gradient')));
    if(route==='messages'){const a=await page.locator('.dm-own').evaluate(n=>({x:n.getBoundingClientRect().x,color:getComputedStyle(n).backgroundColor})),b=await page.locator('.dm-other').evaluate(n=>({x:n.getBoundingClientRect().x,color:getComputedStyle(n).backgroundColor}));assert(a.x>b.x);if(!mode.includes('contrast'))assert.notEqual(a.color,b.color)}
    if(route==='public')assert.equal(await page.getByRole('link',{name:/Explore as Guest/}).first().getAttribute('href'),'#guest');
    const contrast=await page.evaluate(()=>{
     const c=document.createElement('canvas').getContext('2d'),lum=color=>{c.clearRect(0,0,1,1);c.fillStyle=color;c.fillRect(0,0,1,1);const a=[...c.getImageData(0,0,1,1).data].slice(0,3).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722};
     return [...document.querySelectorAll('main h1,main h2,main h3,main p,main label,main small,main time')].filter(n=>n.textContent.trim()&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden').map(n=>{let p=n;while(p.parentElement&&getComputedStyle(p).backgroundColor==='rgba(0, 0, 0, 0)')p=p.parentElement;const a=lum(getComputedStyle(n).color),b=lum(getComputedStyle(p).backgroundColor),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);return {text:n.textContent.slice(0,35),ratio}}).filter(x=>x.ratio<4.5);
    });assert.deepEqual(contrast,[],`${route}/${width}/${mode} text contrast`);
    // Inert text, no injected execution or hidden actions introduced by CSS.
    assert.equal(await page.locator('script').count(),0);
   }
   if(mode==='dark'&&[360,1440].includes(width)&&['workspaces','community','profile','public','shop','messages','learning'].includes(route))await page.screenshot({path:`${output}/${before?'before':'after'}-${route}-${width}.png`,fullPage:route!=='public'&&route!=='profile'});
  }
  await page.close();
 }
 console.log(`${before?'Before captures':'Shared site fixtures passed'}: dashboard workspaces/learning/shop/play/settings/admin/alerts/DMs, Community/directory, profile, public/guest, Ask Talia, wallet and policies; ${widths.join('/')}px ${modes.join('/')}, overflow, focus/keyboard and preserved links.`);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
