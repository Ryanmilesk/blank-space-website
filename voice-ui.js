import {el} from './ui.js';

const images = new Map();
export function face(db, person) {
  const node = el('span','','voice-face');
  const symbol = el('span',(person.name || person.handle || '•')[0].toUpperCase());
  node.append(symbol);
  const avatar = new Image();
  avatar.alt = '';
  avatar.onload = () => symbol.hidden = true;
  avatar.onerror = () => { avatar.hidden = true; symbol.hidden = false; };
  node.append(avatar);
  if (/^(cube|prism|robot|knight|ghost|cat|hood|astronaut|coder|animator)$/.test(person.avatar))
    avatar.src = 'images/avatars/'+person.avatar+'.png';
  async function apply(slot, image) {
    if (!slot || !window.loadArtwork) return;
    let entry = images.get(slot);
    if (!entry || Date.now()>entry.until) {
      entry={until:Date.now()+90000, request:window.loadArtwork(db,[slot]).catch(()=>new Map())};
      if (images.size>48) images.delete(images.keys().next().value);
      images.set(slot,entry);
    }
    const url = (await entry.request).get(slot);
    if (url) { image.hidden=false; image.src=url; }
  }
  apply(person.art?.portrait || person.avatar,avatar);
  if (person.art?.decoration) {
    const decoration = new Image();
    decoration.alt='';
    decoration.hidden=true;
    node.append(decoration);
    apply(person.art.decoration,decoration);
  }
  return node;
}

let owner;
export function claimVoice(manager) {
  if (owner && owner!==manager) return false;
  owner=manager;
  return true;
}
export function releaseVoice(manager) {
  if (owner===manager) owner=null;
}

// Full document navigations destroy WebRTC. Keep the active document open.
document.addEventListener('click',event=>{
  if (!owner || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const link=event.target.closest('a[href]');
  if (!link || link.target || link.download || link.origin!==location.origin || link.pathname===location.pathname) return;
  link.target='_blank';
  link.rel='noopener';
  setTimeout(()=>link.removeAttribute('target'),0);
  window.memberFeedback?.('Your call stays in this tab. Keep it open.','info');
},true);

// Local two-note cues use the existing opt-in sound and volume settings.
const tones = {join:[523,784], leave:[659,392], mute:[440,330], unmute:[440,587]};
let lastRemote = -Infinity;
export function voiceCue(event, remote=false) {
  if (remote) {
    if (performance.now()-lastRemote < 600) return;
    lastRemote=performance.now();
  }
  tones[event].forEach((hz,i)=>window.appearance?.chime?.(hz,i*0.09));
}
