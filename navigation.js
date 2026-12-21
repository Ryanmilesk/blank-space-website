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
export const mobile=[...primary.slice(0,4),['profile','Profile','profile']];
export function destination(key){return key==='profile'?'profile.html':'#'+key}
export function navLink(key,title,glyph,base=''){
 const a=link('',base+destination(key),'');
 a.append(icon(glyph),el('span',title));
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
  const bottom=el('nav','','mobile-destinations');bottom.setAttribute('aria-label','Mobile navigation');
  bottom.append(...mobile.map(([key,title,glyph])=>navLink(key,title==='blank.play'?'Play':title,glyph,key==='profile'?'':'dashboard.html')));
  document.body.append(bottom);
 }
}
