import {mobileTools,movableTalia} from './mobile-tools.js?v=flat-nav1';
export {movableTalia};
import {link,icon,el} from './ui.js';
export const primary=[['home','Home','home'],['community_hub','Community','community'],['create','Create','workspaces'],['play','blank.play','play'],['shop','Bits Shop','shop']];
export const groups={
 home:['home','announcement','tutorial'],
 community_hub:['community_hub','messages','activity_feed','departments','event','explore','voice'],
 create:['create','my_projects','workspaces','idea','learning','project'],
 play:['play','radio'],
 shop:['shop','inventory','wallet','rankings'],
};
export const sectionOf=page=>Object.keys(groups).find(s=>groups[s].includes(page));
export const mobile=[['home','Home','home'],['community_hub','Community','community'],['my_projects','My Projects','workspaces'],['play','blank.play','play'],['more','More','profile']];
export function mobileSection(page){
 if(['community_hub','messages','chat','rooms','voice'].includes(page))return 'community_hub';
 if(['create','my_projects','workspaces'].includes(page))return 'my_projects';
 if(['play','radio'].includes(page))return 'play';
 return page==='home'?'home':'more';
}
export function renderMobileNavigation(bottom,page){
 bottom.id='mobile-destinations';bottom.classList.add('mobile-destinations');bottom.setAttribute('aria-label','Mobile navigation');
 bottom.replaceChildren(...mobile.map(([key,title,glyph])=>{
  const a=navLink(key,title,glyph,'dashboard.html');
  a.href='dashboard.html#'+(key==='more'?'settings':key);
  if(key===mobileSection(page))a.setAttribute('aria-current','page');
  return a;
 }));
}
export function destination(key){return key==='profile'?'profile.html':key==='community_hub'?'community.html#chat':'#'+key}
export function navLink(key,title,glyph,base=''){
 const target=destination(key);const a=link('',target.startsWith('#')?base+target:target,'');
 a.append(icon(glyph),el('span',title));
 if(key==='more'){a.href=base+'#settings';a.dataset.mobileMore='true';a.setAttribute('aria-haspopup','dialog');a.setAttribute('aria-controls','mobile-more');a.setAttribute('aria-expanded','false')}
 a.title=title;
 return a;
}
// Public page shells link to the existing dashboard routes. Auth is checked there.
if(!document.querySelector('#shell')){
 const header=document.querySelector('.profile-header nav');
 if(header){
  header.dataset.simpleNav='true';
  header.replaceChildren(...primary.map(([key,title,glyph])=>navLink(key,title,glyph,'dashboard.html')));
  header.append(navLink('profile','Profile','profile'));
  if(document.body.classList.contains('profile-first')){
   document.body.classList.add('member-layout');
   const rail=el('aside','','member-rail');rail.id='member-rail';rail.setAttribute('aria-label','Member sidebar');
   const brand=link('blank.space','dashboard.html#home','member-brand'),cube=new Image(28,28);cube.src='images/favicon.svg';cube.alt='';brand.prepend(cube);
   const nav=el('nav');nav.setAttribute('aria-label','Member navigation');nav.append(...primary.map(([key,title,glyph])=>navLink(key,title,glyph,'dashboard.html')));
   nav.append(link('Search','dashboard.html#search','member-shortcut'),link('General chat','community.html#chat','member-shortcut'),link('Voice rooms','community.html#rooms','member-shortcut'),link('Messages','dashboard.html#messages','member-shortcut'));
   const me=navLink('profile','My profile','profile');me.setAttribute('aria-current','page');nav.append(me);rail.append(brand,nav);document.body.prepend(rail);
   const top=document.querySelector('.profile-header'),menu=el('button','☰','member-menu');menu.type='button';menu.setAttribute('aria-label','Navigation');menu.setAttribute('aria-controls','member-rail');menu.setAttribute('aria-expanded','false');
   const close=()=>{rail.classList.remove('open');menu.setAttribute('aria-expanded','false')};
   menu.onclick=()=>{const open=rail.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));if(open)nav.querySelector('a')?.focus()};
   document.addEventListener('keydown',e=>{if(e.key==='Escape'&&rail.classList.contains('open')){close();menu.focus()}if(e.key==='Tab'&&rail.classList.contains('open')){const links=[...nav.querySelectorAll('a')];if(e.shiftKey&&document.activeElement===links[0]){e.preventDefault();links.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===links.at(-1)){e.preventDefault();links[0].focus()}}});
   document.addEventListener('click',e=>{if(e.target.closest('a')||(!rail.contains(e.target)&&!menu.contains(e.target)))close()});
   header.replaceChildren(link('General chat','community.html#chat',''),link('Voice rooms','community.html#rooms',''),link('Notifications','dashboard.html#alerts',''));
   const search=link('Search blank.space','dashboard.html#search','member-search');top.prepend(menu,el('span','Profile','member-page-title'),search);
  }
 }
 if(header||document.body.classList.contains('ask-chat')){
  const bottom=el('nav');renderMobileNavigation(bottom,document.body.classList.contains('server')?'community_hub':'more');document.body.append(bottom);
 }
}

mobileTools();
if(!document.querySelector('#shell')&&document.querySelector('.profile-header')){const ai=link('Ask Talia · AI','ask-talia.html','');ai.id='talia-launch';document.body.append(ai);movableTalia(ai)}

// Chrome/custom tabs can report a toolbar-sized innerHeight/visualViewport gap
// while native fixed elements already follow the visible edge. Correct only the
// measured occlusion, undoing our current inset before measuring the native edge.
const fitMobileViewport=()=>{
 const v=window.visualViewport,root=document.documentElement,nav=document.querySelector('#mobile-destinations');
 const height=v?.height||innerHeight,top=v?.offsetTop||0;
 const set=(name,value)=>{if(root.style.getPropertyValue(name)!==value)root.style.setProperty(name,value)};
 set('--mobile-viewport-height',height+'px');set('--mobile-viewport-top',top+'px');
 let inset=0;
 if(nav){const style=getComputedStyle(nav),rect=nav.getBoundingClientRect();
  if(style.position==='fixed'&&rect.height)inset=Math.max(0,Math.round((rect.bottom+(parseFloat(style.bottom)||0)-top-height)*100)/100);
 }
 set('--mobile-keyboard-inset',inset+'px');
};
let viewportFrame=0;
const scheduleMobileViewport=()=>{if(!viewportFrame)viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;fitMobileViewport()})};
fitMobileViewport();
addEventListener('resize',scheduleMobileViewport,{passive:true});addEventListener('scroll',scheduleMobileViewport,{passive:true});
window.visualViewport?.addEventListener('resize',scheduleMobileViewport,{passive:true});window.visualViewport?.addEventListener('scroll',scheduleMobileViewport,{passive:true});
