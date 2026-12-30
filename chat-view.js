// Presentation only. All rows must come from the caller's existing authorized API.
import {el,btn} from './ui.js';
const versions=new WeakMap(),views=new WeakMap();
export const shortTime=stamp=>new Date(stamp).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'});
export function chatNode(node,key,version){node.dataset.chatKey=String(key);versions.set(node,JSON.stringify(version));return node}
export function datedRows(entries){
 let day='',previous=null;const nodes=[];
 for(const e of entries){const date=new Date(e.stamp),label=date.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'}),valid=Number.isFinite(date.getTime());
  if(valid&&label!==day){const divider=el('div',label,'chat-date');divider.setAttribute('role','separator');divider.setAttribute('aria-label',label);nodes.push(chatNode(divider,'day:'+label,label));day=label;previous=null}
  e.node.classList.toggle('chat-grouped',Boolean(previous&&e.author&&previous.author===e.author&&date-new Date(previous.stamp)>=0&&date-new Date(previous.stamp)<300000));nodes.push(e.node);previous=e;
 }
 return nodes;
}
export function chatView(scroller,{content=scroller,onLatest,onBottom}={}){
 views.get(scroller)?.dispose();
 if(!scroller.hasAttribute('tabindex'))scroller.tabIndex=0;if(!scroller.hasAttribute('aria-label'))scroller.setAttribute('aria-label','Conversation messages');if(!scroller.hasAttribute('role')&&scroller.tagName!=='SECTION')scroller.setAttribute('role','region');
 let initial=true,pinned=true,stopped=false;const jump=btn('Jump to latest ↓',async()=>{if(onLatest)await onLatest();bottom()});jump.className='chat-jump';jump.hidden=true;jump.setAttribute('aria-label','Jump to latest messages');
 const near=()=>scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<72;
 const update=()=>{const was=pinned;pinned=near();jump.hidden=pinned;if(pinned&&!was)onBottom?.()};scroller.addEventListener('scroll',update,{passive:true});
 function bottom(){if(stopped)return;scroller.scrollTop=scroller.scrollHeight;pinned=true;jump.hidden=true}
 function replace(nodes,{force=false}={}){
  const stay=initial||force||near(),top=scroller.getBoundingClientRect().top,anchor=[...content.querySelectorAll('[data-chat-key]')].find(n=>n.getBoundingClientRect().bottom>top),offset=anchor?.getBoundingClientRect().top,oldTop=scroller.scrollTop;
  const old=new Map([...content.children].filter(n=>n.dataset.chatKey).map(n=>[n.dataset.chatKey,n]));
  nodes=nodes.map(n=>{const prior=old.get(n.dataset.chatKey);if(prior&&versions.get(prior)===versions.get(n)&&prior.className===n.className)return prior;return n});
  // Keyed reuse preserves an open report menu and entered reason on unchanged polls.
  const active=document.activeElement,selection=active?.selectionStart,selectionEnd=active?.selectionEnd;
  const wanted=new Set(nodes);for(const child of [...content.children])if(!wanted.has(child))child.remove();
  nodes.forEach((node,index)=>{if(content.children[index]!==node)content.insertBefore(node,content.children[index]||null)});initial=false;
  if(stay)bottom();else{const match=anchor&&nodes.find(n=>n.dataset.chatKey===anchor.dataset.chatKey);scroller.scrollTop=match?oldTop+match.getBoundingClientRect().top-offset:oldTop;update()}
  if(active&&content.contains(active)&&document.activeElement!==active){active.focus({preventScroll:true});try{active.setSelectionRange(selection,selectionEnd)}catch{}}
 }
 const mediaLoaded=()=>{if(pinned&&!initial)bottom()};scroller.addEventListener('load',mediaLoaded,true);
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(pinned&&!initial)bottom()}):null;observer?.observe(scroller);
 const dispose=()=>{stopped=true;observer?.disconnect();scroller.removeEventListener('scroll',update);scroller.removeEventListener('load',mediaLoaded,true);window.removeEventListener('pagehide',dispose);jump.remove()};
 window.addEventListener('pagehide',dispose,{once:true});
 const view={jump,replace,bottom,near,dispose};views.set(scroller,view);return view;
}
export function compactComposer(form,input,send){
 form.classList.add('chat-composer');input.placeholder=input.placeholder||'Write a message…';input.rows=1;send.classList.add('chat-send');send.setAttribute('aria-label',send.getAttribute('aria-label')||send.textContent);send.title='Send · Ctrl/⌘ + Enter';
 const resize=()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,120)+'px'};input.addEventListener('input',resize);input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();form.requestSubmit()}});resize();
}
