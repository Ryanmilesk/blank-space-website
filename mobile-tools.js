// Small shared navigation helpers. No account data, microphone or AI requests.
const positionKey='bs-talia-position-v1';
export function movableTalia(node){
 if(!node||node.dataset.movable)return;node.dataset.movable='true';node.classList.add('talia-floating');
 node.setAttribute('aria-label','Ask Talia · AI. Drag to move, or use arrow keys when focused. Enter opens public chat.');
 let pos,drag,suppress=false;try{pos=JSON.parse(localStorage.getItem(positionKey))}catch{}
 const place=(x,y,save=false)=>{
  const vv=window.visualViewport,w=vv?.width||innerWidth,h=vv?.height||innerHeight,top=vv?.offsetTop||0,left=vv?.offsetLeft||0;
  const rect=node.getBoundingClientRect();let minY=top+70;for(const head of document.querySelectorAll('.profile-header,.topbar,#shell>header')){const r=head.getBoundingClientRect();if(r.width&&r.height&&r.height<h/2&&r.bottom<top+200)minY=Math.max(minY,r.bottom+8)}let minX=left+8;for(const nav of document.querySelectorAll('#rail,.member-rail,.space-rail,.server .profile-header')){const r=nav.getBoundingClientRect();if(r.width&&r.height>h/2&&r.width<w/2&&r.left<10)minX=Math.max(minX,r.right+8)}let bottom=top+h-rect.height-12;
  for(const blocker of document.querySelectorAll('#compose,#ask-compose,.mobile-destinations,.voice-strip')){
   const r=blocker.getBoundingClientRect();if(r.width&&r.height&&r.top>top+70&&getComputedStyle(blocker).display!=='none')bottom=Math.min(bottom,r.top-rect.height-10);
  }
  node.style.visibility=bottom<minY?'hidden':'';
  pos={x:Math.max(minX,Math.min(Number.isFinite(x)?x:left+w-rect.width-12,left+w-rect.width-8)),y:Math.max(minY,Math.min(Number.isFinite(y)?y:top+100,bottom))};
  node.style.setProperty('left',pos.x+'px');node.style.setProperty('top',pos.y+'px');node.style.setProperty('right','auto');node.style.setProperty('bottom','auto');
  if(save)try{localStorage.setItem(positionKey,JSON.stringify(pos))}catch{}
 };
 place(pos?.x,pos?.y);
 node.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,px:pos.x,py:pos.y,moved:false};});
 node.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>8){drag.moved=true;node.setPointerCapture(e.pointerId)}if(drag.moved){e.preventDefault();place(drag.px+dx,drag.py+dy)}});
 const end=e=>{if(!drag||e.pointerId!==drag.id)return;if(drag.moved){suppress=true;place(pos.x,pos.y,true);setTimeout(()=>suppress=false,500)}drag=null;};
 node.addEventListener('pointerup',end);node.addEventListener('pointercancel',end);
 node.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false}},true);
 node.addEventListener('keydown',e=>{const steps={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]},d=steps[e.key];if(d){e.preventDefault();place(pos.x+d[0],pos.y+d[1],true)}});
 const fit=()=>place(pos.x,pos.y);addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit);
 // Internal page changes can reveal a composer or call strip without a resize.
 let queued=false;new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;fit()})}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class','open']});
}
export function mobileTools(){
 if(document.querySelector('#mobile-more'))return;
 const dialog=document.createElement('dialog');dialog.id='mobile-more';dialog.setAttribute('aria-labelledby','mobile-more-title');
 const heading=document.createElement('h2');heading.id='mobile-more-title';heading.textContent='More & Spaces';
 const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dialog.close();
 const content=document.createElement('nav');content.setAttribute('aria-label','More destinations and Spaces');dialog.append(heading,close,content);document.body.append(dialog);
 document.addEventListener('click',e=>{
  const opener=e.target.closest('[data-mobile-more]');if(!opener)return;e.preventDefault();content.replaceChildren();const seen=new Set();opener.setAttribute('aria-expanded','true');
  const primaryTargets=['dashboard.html#home','dashboard.html#community_hub','dashboard.html#my_projects','dashboard.html#play','community.html#chat','community.html#rooms','dashboard.html#messages'].map(href=>new URL(href,location.href).href);
  const add=(title,href)=>{const key=new URL(href,location.href).href;if(seen.has(key)||primaryTargets.includes(key))return;seen.add(key);const a=document.createElement('a');a.textContent=title;a.href=href;content.append(a)};
  for(const [title,href] of [['Create','dashboard.html#create'],['Bits Shop','dashboard.html#shop'],['Learning','dashboard.html#learning'],['Account & Settings','dashboard.html#settings'],['My profile','profile.html'],['Ask Talia consent & privacy','ask-talia.html#consent']])add(title,href);
  for(const item of document.querySelectorAll('.space-rail button,.channels button[data-key]')){
   if(item.dataset.space==='chat'||item.dataset.key==='chat')continue;
   if(item.matches('.channels button')&&document.querySelector('.space-rail [data-space="'+item.dataset.key+'"]'))continue;
   const b=document.createElement('button');b.type='button';b.textContent=item.getAttribute('aria-label')||item.textContent;b.onclick=()=>{dialog.close();const channel=item.dataset.space&&[...document.querySelectorAll('.channels button[data-key]')].find(n=>n.dataset.key===item.dataset.space);(channel||item).click()};content.append(b);
  }
  // Reuse only existing authorized entries, including founder controls.
  for(const a of document.querySelectorAll('.channels>a,.account-tools a,.account-tools button')){
   if(a.tagName==='A')add(a.textContent,a.getAttribute('href'));else{const b=document.createElement('button');b.type='button';b.textContent=a.textContent;b.onclick=()=>{dialog.close();a.click()};content.append(b)}
  }
  dialog.showModal();close.focus();
 });
 dialog.addEventListener('close',()=>{for(const n of document.querySelectorAll('[data-mobile-more]'))n.setAttribute('aria-expanded','false')});
 content.addEventListener('click',e=>{if(e.target.closest('a'))dialog.close()});
}
