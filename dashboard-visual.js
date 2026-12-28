import {el,card,h,txt,label,cluster,link} from './ui.js';
import {markSpace} from './space-style.js';
// Original geometric artwork; fixed SVG paths only, never member-supplied markup.
const shapes={code:'M18 22 8 32l10 10m28-20 10 10-10 10M38 14 26 50',ai:'M32 8 53 20v24L32 56 11 44V20Zm0 0v48M11 20l42 24M53 20 11 44',development:'M12 18h40v28H12zM20 32h12m-6-6v12m16-10h.1m4 8h.1',gaming:'M18 22h28l10 24-10 4-8-10H26L18 50 8 46Zm0 10h12m-6-6v12m18-6h.1m6 5h.1',robotics:'M18 22h28v28H18zM32 10v12M26 33h.1m12 0h.1M25 43h14M10 30v12m44-12v12',anime:'m32 8 7 15 17 3-12 12 3 18-15-8-15 8 3-18L8 26l17-3Z',animation:'M12 18h40v32H12zM12 27h40M20 18l8 9m6-9 8 9m-14 5 12 7-12 7Z',creative:'m32 9 22 23-22 23L10 32Zm0 0v46M10 32h44'};
export function vector(kind='creative'){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('aria-hidden','true');svg.classList.add('space-vector');
 path.setAttribute('d',shapes[kind]||shapes.creative);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2.5');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);return svg;
}
export function spaceSurface(node,space){markSpace(node,space);node.classList.remove('space-mark');node.classList.add('space-surface');return node}
export function welcomeHero(state){
 const art=el('div','','home-orbit');art.setAttribute('aria-hidden','true');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 260 220');
 const defs=document.createElementNS(ns,'defs'),gradient=document.createElementNS(ns,'linearGradient');gradient.id='home-cube-color';gradient.setAttribute('x2','1');gradient.setAttribute('y2','1');
 for(const [offset,color] of [['0%','#3fe8ff'],['50%','#6885ff'],['100%','#df7dff']]){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',color);gradient.append(stop)}defs.append(gradient);svg.append(defs);
 for(const d of ['M130 38 199 78v80l-69 40-69-40V78Zm0 0v80m-69-40 69 40 69-40m-69 40v80','M130 22 220 74v100l-90 52-90-52V74Z']){const p=document.createElementNS(ns,'path');p.setAttribute('d',d);svg.append(p)}
 for(const angle of [-28,38]){const e=document.createElementNS(ns,'ellipse');for(const [k,v] of Object.entries({cx:130,cy:118,rx:119,ry:48,transform:`rotate(${angle} 130 118)`}))e.setAttribute(k,v);svg.append(e)}art.append(svg);
 const go=state.features.chat?link('Open your community','community.html#'+(state.spaces.find(s=>s.name===state.member.primary_space)?.slug||'general'),'btn primary'):link('Explore your Spaces','#departments','btn primary');
 const panel=card(el('div','','hero-copy'),art);panel.classList.add('home-hero');
 panel.firstChild.append(label('YOUR SPACE TO CREATE'),h('Make something out of nothing.'),txt('A new skill. A shared idea. Your next project. Start with the people and Spaces that inspire you.'),cluster(go,link('Find a project','#workspaces','btn')));
 // Respect feature availability rather than advertising a disabled workspace route.
 if(!state.features.workspaces||!state.features.project)panel.querySelector('a[href="#workspaces"]')?.remove();
 return panel;
}
export function homeSpaces(state,artwork=()=>null){
 const joined=state.spaces.filter(s=>state.member.spaces.includes(s.name));
 const root=el('section','','home-spaces'),head=cluster(h('Your Spaces'),link('Browse all Spaces','#departments'));
 const grid=el('div','','grid home-space-grid');
 for(const s of joined){const glyph=artwork(s.slug)||vector(s.slug);glyph.classList.add('space-vector');const p=spaceSurface(card(glyph,label(s.name===state.member.primary_space?'PRIMARY SPACE':'JOINED SPACE'),h(s.name),txt(s.intro||'Learn, share and build with your community.'),link(state.features.chat?'Open Space':'Explore Space',state.features.chat?'community.html#'+s.slug:'#departments','btn')),s);p.classList.add('home-space-card');grid.append(p)}
 root.append(head,grid);if(!joined.length)root.append(txt('Choose a Space to find your people.'),link('Choose your Spaces','#departments','btn'));return root;
}
export function aiCard(){
 const orb=el('span','','ai-orb');orb.setAttribute('aria-hidden','true');
 const panel=card(orb,label('PUBLIC AI · FOUNDER-ONLY PILOT'),h('A little spark for your next idea.'),txt('Ask Talia is in a founder-only pilot. Open its page for current availability; requests remain restricted.'),link('Explore Ask Talia','ask-talia.html','btn'));panel.classList.add('home-ai');return panel;
}
