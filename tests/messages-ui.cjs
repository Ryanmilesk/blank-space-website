const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
 try{
  for(const founder of [false,true])for(const mode of ['light','dark'])for(const width of (process.env.BS_MESSAGE_WIDTHS?process.env.BS_MESSAGE_WIDTHS.split(',').map(Number):[360,390,1440])){
   const page=await browser.newPage({viewport:{width,height:850}});page.setDefaultTimeout(6000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());if(u.hostname!=='localhost')return route.fulfill({body:''});
    if(u.pathname==='/fixture.html')return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="dashboard.css"><link rel="stylesheet" href="vivid-site.css"><link rel="stylesheet" href="messages-layout.css"><link rel="stylesheet" href="messaging.css"><div id="status"></div><body class="vivid-site dashboard-app"><main style="padding:16px"></main>'});
    const f=path.resolve('.'+u.pathname);return fs.existsSync(f)&&f.startsWith(process.cwd()+'/')?route.fulfill({path:f}):route.fulfill({status:404,body:''});
   });
   await page.goto('http://localhost/fixture.html#messages');
   await page.evaluate(async({founder,mode})=>{
    document.documentElement.dataset.mode=mode;
    window.calls=[];window.enabled=true;window.threadStatus='accepted';window.thread='fixture-thread';window.cleanup=()=>{};
    window.source='Hello\nif True:\n\tprint("café 🐍")\n    # <script>window.executed=true</script>\n'+'long'.repeat(250);
    window.ctx={state:{member:{id:'fixture-member'}},render:async()=>{},change:async(...p)=>calls.push(['change',...p]),call:async(name,action,p)=>{
     calls.push([name,action,p]);if(name!=='dm')throw Error('Unexpected safety request');
     if(action==='inbox')return {enabled,founder,safety:[],threads:[{id:thread,username:'fixture_member',display_name:'Fixture member',status:threadStatus,unread:true,changed:'2026-12-21T12:01:00Z'}]};
     if(action==='read')return {can_send:true,reviews:[{id:'review-fixture',stamp:'2026-12-21T12:02:00Z',note:'A message in this conversation was reviewed by the founder for safety.'}],messages:[{id:'1',body:source,own:false,stamp:'2026-12-21T12:00:00Z'},{id:'2',body:source,own:true,stamp:'2026-12-21T12:01:00Z'}]};
     if(['seen','report','preferences','accept','decline'].includes(action))return true;
     if(action==='find')return [];
     throw Error('Unexpected action '+action);
    }};
    const {messages}=await import('./messages.js');window.draw=async hash=>{cleanup();location.hash=hash;const node=await messages(ctx);document.querySelector('main').replaceChildren(node);cleanup=node.mountInbox?.()||(()=>{})};
    await draw('messages');
   },{founder,mode});
   await page.getByRole('heading',{name:'Messages',exact:true}).waitFor();
   const finder=page.getByText(founder?'Find opted-in members · founder outreach':'Find a discoverable member',{exact:true});
   assert.equal(await finder.count(),1);
   assert.equal(await page.getByText('Founder tools',{exact:true}).count(),0);
   assert.equal(await page.getByText('Direct message safety review',{exact:true}).count(),0);
   assert(await page.evaluate(()=>[...document.querySelectorAll('details')].find(d=>d.firstElementChild.textContent.startsWith('Find ')).compareDocumentPosition(document.querySelector('.dm-conversation-row'))&Node.DOCUMENT_POSITION_FOLLOWING),'Recipient finder stays before conversations');
   assert.equal(await page.locator('.dm-conversation-row').count(),1);assert.equal(await page.locator('.dm-row-unread').count(),1);
   assert(!(await page.evaluate(()=>calls)).some(c=>c[1]==='read'),'Inbox list must not read unopened messages for previews');
   await page.evaluate(()=>Promise.all(document.querySelector('main').getAnimations({subtree:true}).filter(a=>a.effect.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
   if(mode==='dark'&&width!==360){fs.mkdirSync('/workspace/inbox-review',{recursive:true});await page.screenshot({path:'/workspace/inbox-review/list-'+width+'.png',fullPage:true})}
   await page.getByLabel('Search conversations',{exact:true}).fill('No match');assert.equal(await page.locator('.dm-conversation-row').isVisible(),false);await page.getByLabel('Search conversations',{exact:true}).fill('fixture');
   await page.getByRole('button',{name:'New chat',exact:true}).click();assert.equal(await finder.evaluate(n=>n.parentElement.open),true);
   await page.locator('.dm-conversation-row').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>location.hash==='#messages/'+thread);
   await page.evaluate(()=>draw('messages/'+thread));

   await page.locator('.dm-bubble').first().waitFor();
   assert.equal(await page.locator('.dm-conversations').isVisible(),width>720);assert(await page.locator('.dm-back').isVisible());
   await page.waitForFunction(()=>document.querySelectorAll('.dm-row-unread').length===0);
   assert.equal(await page.locator('.dm-row-preview').textContent(),await page.evaluate(()=>source));
   if(width<721){await page.setViewportSize({width,height:560});await page.getByLabel('Message',{exact:true}).fill('Fixture text');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.setViewportSize({width,height:850})}
   assert.equal(await page.locator('.dm-text').first().textContent(),await page.evaluate(()=>source));
   assert.equal(await page.evaluate(()=>window.executed),undefined);
   await page.getByText(/A message in this conversation was reviewed by the founder for safety/).waitFor();
   assert.equal(await page.locator('.dm-disclosure').isVisible(),false,'Acknowledged disclosure must stay compact on thread');
   assert(await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const c=canvas.getContext('2d');
    const luminance=color=>{c.fillStyle=color;c.fillRect(0,0,1,1);const a=[...c.getImageData(0,0,1,1).data].slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]};
    return [...document.querySelectorAll('.dm-bubble')].every(b=>{const bg=luminance(getComputedStyle(b).backgroundColor);return [b.querySelector('.dm-text'),b.querySelector('.dm-time')].every(n=>{const fg=luminance(getComputedStyle(n).color);return (Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05)>=4.5})});
   }),'Message and timestamp contrast below 4.5:1');
   const geometry=await page.evaluate(()=>{
    const own=document.querySelector('.dm-own'),other=document.querySelector('.dm-other');const a=own.getBoundingClientRect(),b=other.getBoundingClientRect();
    return {a:{left:a.left,right:a.right},b:{left:b.left,right:b.right},own:getComputedStyle(own).backgroundColor,other:getComputedStyle(other).backgroundColor,space:getComputedStyle(other.querySelector('.dm-text')).whiteSpace};
   });
   assert(geometry.a.left>geometry.b.left&&geometry.a.right>geometry.b.right,'Bubble alignment');assert.notEqual(geometry.own,geometry.other);assert.equal(geometry.space,'pre-wrap');
   assert.equal(await page.getByRole('listitem',{name:'Your message',exact:true}).count(),1);
   assert.equal(await page.getByRole('listitem',{name:'Message from @fixture_member',exact:true}).count(),1);
   assert.equal(await page.getByText('Message reference · 1',{exact:true}).isVisible(),false);
   const action=page.getByLabel('Message actions for message 1',{exact:true});await action.focus();await page.keyboard.press('Enter');
   await page.getByText('Message reference · 1',{exact:true}).waitFor();await page.getByText('Report this message',{exact:true}).click();
   await page.getByLabel('Reason for reporting · 8–500 characters',{exact:true}).fill('Synthetic report fixture');
   await page.getByRole('button',{name:'Submit private report',exact:true}).click();
   assert((await page.evaluate(()=>calls)).some(c=>c[0]==='dm'&&c[1]==='report'&&c[2].message==='1'&&c[2].thread==='fixture-thread'));
   assert.equal(await page.locator('.dm-own').getByText('Report this message',{exact:true}).count(),0);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile overflow with actions open');
   if(mode==='dark'&&width!==360)await page.screenshot({path:'/workspace/inbox-review/thread-'+width+'.png',fullPage:true});
   await page.evaluate(async()=>{threadStatus='pending';await draw('messages')});await page.getByRole('button',{name:'Requests · 1',exact:true}).click();assert(await page.locator('.dm-conversation-row').isVisible());
   await page.evaluate(()=>draw('messages/'+thread));assert.equal(await page.getByRole('button',{name:'Send message',exact:true}).count(),0);
   await page.getByRole('button',{name:'Accept request',exact:true}).click();assert((await page.evaluate(()=>calls)).some(c=>c[1]==='accept'&&c[2].thread==='fixture-thread'));
   await page.getByRole('button',{name:'Decline request',exact:true}).click();assert((await page.evaluate(()=>calls)).some(c=>c[1]==='decline'&&c[2].thread==='fixture-thread'));
   await page.evaluate(async()=>{threadStatus='accepted';await draw('messages/'+thread)});
   await page.getByText('Message requests & privacy',{exact:true}).click();
   await page.getByText('Direct messages aren’t public. The founder may review reported messages or messages relevant to a specific safety investigation.',{exact:true}).waitFor();
   assert.equal(await page.getByRole('link',{name:'Direct messages and safety review · Terms'}).getAttribute('href'),'guidelines.html#terms');
   await page.evaluate(async()=>{enabled=false;await draw('messages/'+thread)});
   assert.equal(await page.locator('.dm-privacy').evaluate(n=>n.open),false,'Returning opted-out thread stays compact');
   await page.evaluate(async()=>{cleanup();localStorage.clear();ctx.call=async(name,action,p)=>{calls.push([name,action,p]);if(action==='inbox')return {enabled:false,founder:false,safety:[],threads:[]};if(action==='preferences')return true;throw Error('Unexpected action')};await draw('messages')});
   assert.equal(await page.locator('.dm-privacy').evaluate(n=>n.open),true);
   assert.equal(await page.getByLabel('I have read the safety review note',{exact:true}).isVisible(),true);
   await page.getByLabel('I have read the safety review note',{exact:true}).check();
   await page.getByRole('button',{name:'Save message preferences',exact:true}).click();
   await page.waitForFunction(()=>localStorage.getItem('bs-dm-disclosure:fixture-member')==='1');
   await page.evaluate(()=>draw('messages'));
   assert.equal(await page.locator('.dm-privacy').evaluate(n=>n.open),false,'Confirmed acknowledgement is remembered even while opted out');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Privacy layout overflow');
   assert.equal(await page.locator('dialog[open]').count(),0);assert.deepEqual(errors,[]);
   await page.evaluate(()=>cleanup());await page.close();
  }
  console.log('Founder/regular list and thread fixtures passed at 360/390/1440px in light/dark: unchanged founder controls, first-use/returning disclosure and Terms, aligned/labeled bubbles, inert multiline/indented text, keyboard actions/report and no overflow.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
