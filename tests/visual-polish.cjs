const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const before=process.env.BS_POLISH_BEFORE==='1';
const spaces=[['Code Space','code','#bca6ff'],['Artificial Intelligence','ai','#ffe286'],['Game Development','development','#ffb07b'],['Gaming','gaming','#84e1bd'],['Robotics','robotics','#83dae9']].map(([name,slug,accent])=>({name,slug,accent,intro:'Learn, share ideas and build with your Space.'}));
const projects=[{id:'joined',name:'Orbital tools',status:'Joined',job:'Developer',department:'Code Space',phase:'Development',pending:2,owner:true},{id:'invited',name:'Creative weekend',status:'Invited',department:'Artificial Intelligence',phase:'Planning',recruitment:'Invitation only'},{id:'applied',name:'Pocket arcade',status:'Applied',department:'Game Development',phase:'Planning'}];
const member={id:'fixture-user',username:'fixture',display_name:'Fixture member',avatar:'cat',spaces:spaces.slice(0,3).map(d=>d.name),primary_space:'Code Space'};
const state={member,adult:true,role:null,features:{workspaces:true,project:true,chat:true,learning:true,event:true,announcement:true,missions:true,shop:false,radio:false,mentions:false,media:false,voice_rooms:false,voice_private:false,talia:false,activity_feed:false,direct_messages:false,idea:false},preferences:{tutorial:0,home:'home',goal:'Build something small with my team.',difficulty:1,seen:'-infinity',alerts:true},wallet:{balance:120,earned:180,claimed:true},ranks:[{slot:'origin',level:1,label:'Origin',perk:'Core missions'},{slot:'explorer',level:10,label:'Explorer'}],rewards:{streak:20,daily:5,mission:10},streak:3,mission:{progress:1,claimed:true},awards:{},shop:[],courses:[{id:'intro',department:'Code Space',difficulty:'Beginner',title:'Python first steps',sequence:1}],notices:[]};
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
 try{
  for(const width of (process.env.BS_WIDTHS?process.env.BS_WIDTHS.split(',').map(Number):[360,390,1440]))for(const variant of process.env.BS_VARIANTS?process.env.BS_VARIANTS.split(','):before?['dark']:['dark','light','contrast','lite','reduce','orchid']){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:['lite','reduce'].includes(variant)?'reduce':'no-preference'});page.setDefaultTimeout(7000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(p=>localStorage.setItem('bs-display',JSON.stringify(p)),{theme:variant==='light'?'light':variant==='orchid'?'orchid':'dark',contrast:variant==='contrast',lightweight:variant==='lite'?'on':'off',motion:variant==='lite'});
   const api=`window.fixtureCalls=[];window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'fixture-user'}}}}),onAuthStateChange(){}},from(table){return {select(){return this},eq(){return this},in(){return this},then(ok){return Promise.resolve({data:[]}).then(ok)},maybeSingle:async()=>({data:${JSON.stringify(member)}})}},rpc:async(name,args={})=>{fixtureCalls.push([name,args]);let data=[];const state=${JSON.stringify(state)},spaces=${JSON.stringify(spaces)},projects=${JSON.stringify(projects)};if(name==='bs_control')data={assigned:false,founder:false};else if(name==='bs_dashboard')data=state;else if(name==='bs_spaces')data=spaces;else if(name==='bs_my_projects')data=[{id:'joined',name:'Orbital tools',unread:true}];else if(name==='bs_workspace_revision')data='1';else if(name==='bs_collab')data=args.action==='directory'?{projects,me:'fixture-user',admin:false,eligible:false,preferences:{}}:{team:[{member:'fixture-user',name:'Fixture member',status:'Joined',job:'Developer'}],work:[{id:'task1',kind:'Task',title:'Completed fixture',state:'Done',plan_phase:1},{id:'task2',kind:'Task',title:'Open fixture',state:'To do',plan_phase:1}],repo:null};else if(name==='bs_project_plan')data={can_manage:true,readonly:false,phases:[{number:1,name:'Phase 1',position:1}],polls:[]};else if(name==='bs_board')data=args.p.kind==='announcement'?[{title:'Welcome to your next project',body:'Share your ideas and make something together.'}]:[];return {data}}})};`;
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='cdn.jsdelivr.net')return route.fulfill({contentType:'application/javascript',body:api});
    if(u.hostname!=='localhost')return route.abort();
    if(u.pathname==='/community.html')return route.fulfill({body:'<h1>Fixture Space destination</h1>'});
    const f=path.resolve('.'+u.pathname);return f.startsWith(process.cwd()+'/')&&fs.existsSync(f)?route.fulfill({path:f}):route.fulfill({status:404,body:''});
   });
   await page.goto('http://localhost/dashboard.html#home');
   await page.getByRole('heading',{name:'Your projects',exact:true}).waitFor();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Home overflow');
   await page.evaluate(()=>Promise.all(document.querySelector('main').getAnimations({subtree:true}).filter(a=>a.effect.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
   if(variant==='dark')await page.screenshot({path:'/workspace/vivid-review/'+(before?'before':'after')+'-home-'+width+'.png',fullPage:true});
   if(!before){
    assert.equal(await page.locator('.home-hero').count(),1);
    await page.getByRole('heading',{name:'Make something out of nothing.',exact:true}).waitFor();
    assert.equal(await page.locator('.home-space-card').count(),3);
    assert.equal(await page.getByText('PUBLIC AI · FOUNDER-ONLY PILOT',{exact:true}).count(),1);
    assert.equal(await page.locator('.home-ai a').getAttribute('href'),'ask-talia.html');
    if(variant!=='contrast')assert((await page.locator('.home-hero').evaluate(n=>getComputedStyle(n).backgroundImage)).includes('radial-gradient'));
    else assert.equal(await page.locator('.home-hero').evaluate(n=>getComputedStyle(n).backgroundImage),'none');
    assert.equal(await page.locator('.home-orbit linearGradient stop').count(),3);
    assert.equal(await page.locator('.home-hero a').first().getAttribute('href'),'community.html#chat');
    await page.getByRole('link',{name:'Open your community',exact:true}).focus();await page.keyboard.press('Enter');await page.waitForURL('**/community.html#chat');
    await page.goto('http://localhost/dashboard.html#home');await page.getByRole('heading',{name:'Your projects',exact:true}).waitFor();
    const joined=page.locator('.project-row').filter({hasText:'Orbital tools'}),invited=page.locator('.project-row').filter({hasText:'Creative weekend'});
    assert.equal(await joined.getByRole('link',{name:'Open Board',exact:true}).getAttribute('href'),'#workspaces/joined/board');
    assert.equal(await invited.getByRole('link',{name:'Review invitation',exact:true}).getAttribute('href'),'#workspaces/invited');
    assert.equal(await invited.getByRole('link',{name:'Open Board',exact:true}).count(),0);
    assert.equal(await joined.getByText('1 / 2 tasks complete',{exact:true}).count(),1);
    assert.equal(await invited.locator('progress').count(),0);
    if(width===360&&variant==='dark'){await page.evaluate(async()=>{const {welcomeHero,homeSpaces}=await import('./dashboard-visual.js?v=vivid2');const base={features:{chat:false,workspaces:true,project:false},member:{primary_space:'Code',spaces:['Code']},spaces:[{name:'Code',slug:'code'}]};if(welcomeHero(base).querySelector('a[href="#workspaces"]'))throw Error('Disabled workspace advertised');const uploaded=document.createElement('img');if(homeSpaces(base,()=>uploaded).querySelector('img')!==uploaded)throw Error('Uploaded Space artwork replaced');const {projectHome}=await import('./collaboration.js?v=facelift1');const box=await projectHome({state:{spaces:[]},call:async(name,action)=>action==='directory'?{projects:[{id:'denied',name:'Fixture unavailable',status:'Joined',phase:'Development',department:'Code Space'}]}:Promise.reject(Error('Fixture access revoked'))});if(!box.textContent.includes('Task progress unavailable'))throw Error('Missing honest progress fallback')})}
    assert(!(await page.evaluate(()=>fixtureCalls)).some(([name,args])=>name==='bs_collab'&&args.action==='open'&&args.p?.project==='invited'));
    if(width<861){await page.getByRole('button',{name:'Navigation',exact:true}).click();await page.locator('#rail.open').waitFor();await page.keyboard.press('Escape');assert.equal(await page.locator('#rail.open').count(),0);assert(await page.locator('#mobile-destinations').isVisible())}
    else assert(await page.locator('#quick .quick-profile').isVisible());
    const control=joined.getByRole('link',{name:'Open Board',exact:true});await control.focus();
    assert.equal(await control.evaluate(n=>getComputedStyle(n).outlineStyle),'solid');assert((await control.boundingBox()).height>=44);
    assert(await page.evaluate(()=>{
     const c=document.createElement('canvas').getContext('2d');
     const lum=s=>{c.clearRect(0,0,1,1);c.fillStyle=s;c.fillRect(0,0,1,1);const a=[...c.getImageData(0,0,1,1).data].slice(0,3).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]};
     return [...document.querySelectorAll('.polish-card h2,.polish-card h3,.polish-card p,.polish-card .label')].filter(n=>n.getClientRects().length).every(n=>{let p=n;while(p.parentElement&&getComputedStyle(p).backgroundColor==='rgba(0, 0, 0, 0)')p=p.parentElement;const fg=lum(getComputedStyle(n).color),bg=lum(getComputedStyle(p).backgroundColor);return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)>=4.5});
    }),'Card text contrast below 4.5:1');
    if(variant==='contrast')assert.equal(await joined.evaluate(n=>getComputedStyle(n).borderTopColor),await joined.evaluate(n=>getComputedStyle(n).color));

    await joined.getByRole('link',{name:'Open Board',exact:true}).click();await page.getByRole('button',{name:'Board',exact:true}).waitFor();assert.equal(new URL(page.url()).hash,'#workspaces/joined/board');
    await page.goto('http://localhost/dashboard.html#home');await page.getByRole('heading',{name:'Your projects',exact:true}).waitFor();
    await page.getByRole('link',{name:'Review invitation',exact:true}).click();await page.getByRole('button',{name:'Accept invitation',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Board',exact:true}).count(),0);
    await page.goto('http://localhost/dashboard.html#my_projects');await page.getByRole('link',{name:'Open Board',exact:true}).last().waitFor();
    const card=page.locator('main article').filter({hasText:'Orbital tools'});assert.equal(await card.getByRole('link',{name:'Chat',exact:true}).getAttribute('href'),'#workspaces/joined/chat');assert.equal(await card.getByLabel('Unread project chat').isVisible(),true);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Joined cards overflow');
   }
   await page.goto('http://localhost/dashboard.html#departments');await page.getByRole('heading',{name:'Code Space',exact:true}).waitFor();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Space cards overflow');
   await page.evaluate(()=>Promise.all(document.querySelector('main').getAnimations({subtree:true}).filter(a=>a.effect.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
   if(variant==='dark')await page.screenshot({path:'/workspace/vivid-review/'+(before?'before':'after')+'-spaces-'+width+'.png',fullPage:true});
   if(!before){
    const code=page.locator('.space-card').filter({has:page.getByRole('heading',{name:'Code Space',exact:true})});
    const accents=await page.locator('.space-card h2').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n,'::before').backgroundColor));
    if(variant!=='contrast')assert.deepEqual(accents,['rgb(101, 200, 255)','rgb(224, 162, 255)','rgb(255, 192, 101)','rgb(132, 225, 189)','rgb(131, 218, 233)']);
    if(variant!=='contrast')assert.equal(new Set(await page.locator('.space-card').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundImage))).size,5,'Distinct configured Space gradients');

    assert(await page.evaluate(()=>{
     const ctx=document.createElement('canvas').getContext('2d'),rgb=s=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=s;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3)},lum=rgb=>rgb.map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
     return [...document.querySelectorAll('.space-surface')].every(n=>{const style=getComputedStyle(n),mix=document.documentElement.classList.contains('contrast')?0:document.documentElement.dataset.mode==='light'?.28:.62,base=rgb(style.getPropertyValue('--panel')),color=rgb(style.getPropertyValue('--space-color')),bg=lum(base.map((v,i)=>v*(1-mix)+color[i]*mix));return [...n.querySelectorAll('h2,p,.label')].every(t=>{const fg=lum(rgb(getComputedStyle(t).color)),ratio=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);if(ratio<4.5)throw Error(JSON.stringify({text:t.textContent,ratio,mode:document.documentElement.dataset.mode,fg:getComputedStyle(t).color,color:style.getPropertyValue('--space-color'),panel:style.getPropertyValue('--panel')}));return true})});
    }),'Space text contrast against brightest gradient highlight');
    assert.equal(await code.getByRole('link',{name:'Discussion',exact:true}).getAttribute('href'),'community.html#code');
    await code.getByRole('link',{name:'Discussion',exact:true}).click();await page.waitForURL('**/community.html#code');
    if(['lite','reduce'].includes(variant)){await page.goBack();if(variant==='lite')assert(await page.evaluate(()=>document.documentElement.classList.contains('lite')));assert.equal(await page.locator('.polish-card').first().evaluate(n=>getComputedStyle(n).boxShadow),'none')}
   }
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log((before?'Before captures':'After checks')+' passed: signed-in Home/Spaces at 360/390/1440px'+(before?'':', dark/light/high contrast/lite, joined Board navigation, invitations, My Projects/Chat/unread and Space discussion links.'));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
