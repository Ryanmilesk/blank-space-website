import {el} from './ui.js';

const images = new Map();
async function equippedVoicePortrait(db, person) {
  const slot = person.art.portrait;
  const uploaded = await voiceArtwork(db, slot);
  if (uploaded) return uploaded;
  if (!person.id || !window.cosmeticSource) return null;

  const key = 'style:' + person.id + ':' + slot;
  let entry = images.get(key);
  if (!entry || Date.now() > entry.until) {
    const request = Promise.resolve().then(async () => {
      const {data} = await db.rpc('bs_community_portrait_styles', {members:[person.id]});
      const item = data?.[person.id];
      if (!item || 'item-' + item.id !== slot) return null;
      const fallback = await voiceArtwork(db, 'portrait');
      return window.cosmeticSource(item, new Map([['portrait',fallback]]), 'portrait');
    }).catch(() => null);
    entry = {until:Date.now() + 90000, request};
    if (images.size > 48) images.delete(images.keys().next().value);
    images.set(key, entry);
  }
  return entry.request;
}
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
    if (!slot) return;
    const url = await voiceArtwork(db, slot);
    if (url) { image.hidden = false; image.src = url; }
  }
  if (person.art?.portrait) {
    equippedVoicePortrait(db,person).then(source => {
      if (source) { avatar.hidden = false; avatar.src = source; }
      else apply(person.avatar || 'voice-default', avatar);
    });
  } else if (person.id && person.photo) {
    const slot = 'photo:' + person.photo;
    let entry = images.get(slot);
    if (!entry || Date.now() > entry.until) {
      const request = db.rpc('bs_media', {action:'show', p:{id:person.id,slot:'avatar'}})
        .then(({data}) => data?.png ? new Map([[slot,'data:image/png;base64,' + data.png]]) : new Map())
        .catch(() => new Map());
      entry = {until:Date.now() + 90000, request};
      if (images.size > 48) images.delete(images.keys().next().value);
      images.set(slot, entry);
    }
    entry.request.then(photos => {
      const source = photos.get(slot);
      if (source) { avatar.hidden = false; avatar.src = source; }
      else apply(person.avatar || 'voice-default', avatar);
    });
  } else apply(person.avatar || 'voice-default', avatar);
  if (person.art?.decoration) {
    const decoration = new Image();
    decoration.alt='';
    decoration.hidden=true;
    node.append(decoration);
    apply(person.art.decoration,decoration);
  }
  return node;
}

export async function voiceArtwork(db, slot) {
  if (!window.loadArtwork) return null;
  let entry = images.get(slot);
  if (!entry || Date.now() > entry.until) {
    entry = {until:Date.now() + 90000, request:window.loadArtwork(db, [slot]).catch(() => new Map())};
    if (images.size > 48) images.delete(images.keys().next().value);
    images.set(slot, entry);
  }
  return (await entry.request).get(slot);
}

let owner;
let view;
let originPage;
const memberPages = /\/(community|dashboard|profile|centre)\.html$/;

export function isVoiceView() {
  return typeof window !== 'undefined' && window.frameElement?.dataset.voiceView === 'true';
}

export function claimVoice(manager) {
  if (isVoiceView() || (owner && owner !== manager)) return false;
  owner = manager;
  return true;
}

export function releaseVoice(manager) {
  if (owner !== manager) return;
  owner = null;
  if (!view) return;
  let destination = view.src;
  try { destination = view.contentWindow.location.href; } catch {}
  view.remove();
  view = null;
  originPage = null;
  // Let leave requests start before replacing the host document.
  setTimeout(() => location.replace(destination), 0);
}

function showVoiceView(url) {
  view?.remove();
  view = document.createElement('iframe');
  view.dataset.voiceView = 'true';
  view.className = 'voice-navigation-view';
  view.title = 'blank.space ' + url.pathname.split('/').at(-1).replace('.html', '');
  view.src = url.href;
  view.onload = () => {
    try { view.contentDocument.addEventListener('click', navigateDuringVoice); } catch {}
  };
  document.body.append(view);
}

function navigateDuringVoice(event) {
  if (!owner || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]');
  if (!link || link.target || link.download || link.origin !== location.origin ||
      !memberPages.test(link.pathname) || link.pathname === new URL(link.ownerDocument.URL).pathname) return;
  event.preventDefault();
  if (!originPage) originPage = location.href;
  const url = new URL(link.href);
  history.pushState({voiceView:true}, '', url);
  if (url.pathname === new URL(originPage).pathname && !url.hash) {
    view?.remove();
    view = null;
  } else showVoiceView(url);
}
if (!isVoiceView()) {
  document.addEventListener('click', navigateDuringVoice);
  globalThis.window?.addEventListener('popstate', event => {
    if (!owner || !originPage) return;
    if (event.state?.voiceView) showVoiceView(new URL(location.href));
    else {
      view?.remove();
      view = null;
      originPage = null;
    }
  });
}

// Local two-note cues use the voice sound preference and shared volume setting.
const tones = {join:[523,784], leave:[659,392], mute:[440,330], unmute:[440,587]};
let lastRemote = -Infinity;
export function voiceCue(event, remote=false) {
  if (remote) {
    if (performance.now()-lastRemote < 600) return;
    lastRemote=performance.now();
  }
  tones[event].forEach((hz,i)=>window.appearance?.chime?.(hz,i*0.09,true));
}

const iconPaths = {
  activities:'M8 7h8c3 0 4 3 5 7s-2 6-5 2H8c-3 4-6 2-5-2s2-7 5-7z M8 10v4 M6 12h4 M15 12h1 M18 11h1',
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 9a4 4 0 0 1 0 6 M19 6a8 8 0 0 1 0 12',
  mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v4 M9 22h6',
  muted: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v4 M3 3l18 18',
  headphones: 'M3 14v-3a9 9 0 0 1 18 0v3 M3 13h4v7H5a2 2 0 0 1-2-2z M21 13h-4v7h2a2 2 0 0 0 2-2z',
  deafened: 'M3 14v-3a9 9 0 0 1 18 0v3 M3 13h4v7H5a2 2 0 0 1-2-2z M21 13h-4v7h2a2 2 0 0 0 2-2z M3 3l18 18',
  settings: 'M4 6h16 M4 12h16 M4 18h16 M8 3v6 M15 9v6 M10 15v6',
  minimize: 'M6 9l6 6 6-6',
  expand: 'M6 15l6-6 6 6',
  leave: 'M3 15v-3c5-5 13-5 18 0v3h-5l-1-3H9l-1 3z',
  lock: 'M6 10h12v10H6z M8 10V7a4 4 0 0 1 8 0v3',
  more: 'M4 12h1 M11.5 12h1 M19 12h1',
};
export function voiceIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'voice-icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', iconPaths[name]);
  svg.append(path);
  return svg;
}

export function labelVoiceControl(control, icon, label) {
  control.replaceChildren(voiceIcon(icon));
  control.setAttribute('aria-label', label);
  control.title = label;
  control.classList.add('voice-control');
  return control;
}

export function voiceButton(icon, label, action) {
  const button = el('button');
  button.type = 'button';
  button.onclick = action;
  return labelVoiceControl(button, icon, label);
}

export function participantAppearance(tile, person) {
  const identity = person.handle || person.name || person.seat || 'blank';
  let index = 0;
  for (const character of identity) index = (index * 31 + character.codePointAt(0)) >>> 0;
  tile.style.setProperty('--voice-hue', [158, 192, 221, 256, 281, 19, 342][index % 7]);
  if (person.id) tile.dataset.member = person.id;
}
