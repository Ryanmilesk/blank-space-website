import {el,btn} from './ui.js';
// Presentation only. Callers supply the signed-in member's existing artwork/actions.
export function accountStrip(identity,alerts,banner,onAccount){
 const strip=el('div','','account-strip');
 if(banner){const art=el('img','','account-strip-banner');art.src=banner;art.alt='';strip.append(art)}
 const bell=alerts.cloneNode(true);bell.classList.add('account-bell');
 const menu=btn('⌃',()=>{menu.setAttribute('aria-expanded',String(Boolean(onAccount())))});menu.setAttribute('aria-haspopup','true');menu.setAttribute('aria-controls','account-tools');menu.setAttribute('aria-expanded','false');menu.classList.add('account-chevron');menu.setAttribute('aria-label','Account menu');
 strip.append(identity,bell,menu);return strip;
}
