import { el, btn, link, txt } from './ui.js';

const groups = Object.fromEntries([...document.querySelectorAll('[data-guest]')].map(node => [node.dataset.guest,node]));
const prompt = document.querySelector('#guest-prompt');
document.querySelector('main').addEventListener('click', event => {
  const action = event.target.closest('[data-guest-action]');
  if (action && typeof prompt.showModal === 'function') {
    event.preventDefault();
    document.querySelector('#guest-prompt-message').textContent =
      'Create an account to ' + action.dataset.guestAction + '. An account lets you participate under a username and keep your progress.';
    prompt.showModal();
  }
  if (event.target.closest('[data-guest-join]')) prompt.close();
});

const gameDescriptions = {
  impostor:'Trade clues and vote for the player who may be bluffing.',
  truth:'Take turns choosing a truth or a creative dare. Every prompt can be skipped.',
  emoji:'Race to decode phrases and ideas from emoji clues.',
  colour:'Match cards by colour or rune and use action cards to empty your hand.',
  knockout:'Jump, guard and knock rivals off a floating platform. A solo bot is also available.',
};
const localGames = [
  ['Chess','Play the chess bot or share a board with a friend.'],
  ['Three in a row','Play a local computer, a ranked round or a friend.'],
  ['Stack','Rotate falling shapes to fill complete rows.'],
  ['Sudoku','Solve a nine-by-nine number puzzle.'],
  ['Merge Grid','Combine matching tiles and reach a target in 30 moves.'],
  ['Pairs','Turn over cards to find matching symbols.'],
];
const onlineGames = [
  ['Word Relay','Guess a five-letter word against a local computer or a friend.'],
  ['Fourline','Place tiles on a four-by-four board. Line up four against computers or friends.'],
  ['Number Signal','Choose 1–99. The number closest to the hidden signal wins this chance game.'],
];
const config = window.blankSpaceSupabase;
const client = config?.url && config.publishableKey && window.supabase?.createClient(config.url,config.publishableKey,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'bs-guest'},
});

function card(title, ...children) {
  const item = el('article','','space-card');
  item.append(el('h4',title),...children);
  return item;
}
function gate(label, action) {
  const entry = link(label,'#join','card-status');
  entry.dataset.guestAction = action;
  return entry;
}
function fill(key, items, empty) {
  groups[key].replaceChildren(...(items.length ? items : [txt(empty)]));
}
const artRequests = new Map();
function artwork(slot) {
  if (!artRequests.has(slot)) {
    artRequests.set(slot,Promise.resolve(client.rpc('bs_guest_art',{slot_name:slot})).then(({data})=>
      typeof data === 'string' && data ? 'data:image/png;base64,'+data : null).catch(()=>null));
  }
  return artRequests.get(slot);
}
function addArtwork(target,source) {
  if (!source) return;
  const image = new Image();
  image.src=source;
  image.alt='';
  image.className='guest-art';
  image.loading='lazy';
  target.append(image);
}

function drawGames(data) {
  const items = data.games.map(game=>card(game.title,txt(gameDescriptions[game.game] || 'Multiplayer activity'),
    txt(game.minimum+'–'+game.maximum+' players'+(game.adult_only?' · Adults only':'')),
    gate('Play with friends','play multiplayer games')));
  if (data.game_rooms) for (const [title,description] of onlineGames)
    items.push(card(title,txt(description),gate('Play with friends','play multiplayer games')));
  if (data.play) for (const [title,description] of localGames)
    items.push(card(title,txt(description+(title==='Chess' && data.game_rooms && data.online_chess?' Online matches are also available.':'')),
      gate('Join to play','play games as a member')));
  fill('games',items,'No game previews are available.');
}
function drawShop(items) {
  const collections = new Map();
  for (const item of items) {
    const key = item.collection || '';
    if (!collections.has(key)) collections.set(key,[]);
    collections.get(key).push(item);
  }
  const cards = [...collections.entries()].map(([id, items])=>{
    const preview = el('details');
    const list = el('ul');
    const assets=[];
    for (const item of items) {
      const row=el('li',item.label+' · '+item.slot+' · '+item.rarity+' · '+item.price+' Bits');
      assets.push([item,row]);
      list.append(row);
    }
    const art = el('div');
    preview.append(el('summary','Preview '+items.length+(items.length===1?' cosmetic':' cosmetics')),art,list,gate('Join to customize','buy and equip cosmetics'));
    preview.addEventListener('toggle',()=>{
      if (!preview.open || preview.dataset.artLoaded) return;
      preview.dataset.artLoaded='true';
      if (id) artwork('collection-'+id+'-banner').then(source=>addArtwork(art,source));
    });
    for (const [item,row] of assets) {
      const view = btn('Show artwork',async ()=>{
        const holder = el('div');
        row.append(holder);
        const source = await artwork('item-'+item.id) || window.cosmeticSource?.(item,new Map());
        if (source) addArtwork(holder,source);
        else holder.append(txt('No separate artwork for this item.'));
        view.remove();
      });
      row.append(view);
    }
    return card(items[0].collection_label || 'Shop essentials',txt(items[0].collection_description || 'Cosmetics available in the Bits Shop.'),preview);
  });
  fill('shop',cards,'No shop collections are currently available to preview.');
}
function drawPosts(posts) {
  const cards = items=>items.map(post=>{
    const event = post.starts_at ? el('time',new Date(post.starts_at).toLocaleString()) : null;
    if (event) event.dateTime=post.starts_at;
    return card(post.title,txt(post.summary),...(event?[event]:[]));
  });
  fill('updates',cards(posts.filter(post=>post.kind==='announcement'&&!post.exhibition)),'No public announcements yet.');
  fill('projects',cards(posts.filter(post=>post.kind==='project'&&!post.exhibition)),'No public projects are featured yet.');
  fill('events',cards(posts.filter(post=>post.kind==='event')),'No upcoming public events are listed.');
  fill('exhibitions',cards(posts.filter(post=>post.exhibition)),'No public exhibitions are listed yet.');
}
let player;
function drawMusic(tracks) {
  fill('music',tracks.map(track=>{
    const controls = el('div');
    const listen = btn('Listen',async ()=>{
      const {data,error}=await client.storage.from('bs-radio').createSignedUrl(track.path,300);
      if (error || !data?.signedUrl) {
        controls.replaceChildren(txt('This track is unavailable. Try again later.'));
        return;
      }
      player?.pause();
      if (player) player.remove();
      player = el('audio');
      player.controls=true;
      player.preload='none';
      player.setAttribute('aria-label',track.title);
      player.src=data.signedUrl;
      controls.replaceChildren(player);
      await player.play().catch(()=>{}); // Native controls remain usable if playback requires a second tap.
    });
    return card(track.title,txt(track.artist+' · '+track.lounge),listen,controls);
  }),'No lounges have music approved for public listening yet.');
}
function drawRanks(ranks) {
  const images = new Map();
  groups.ranks.replaceChildren(...ranks.map(rank=>{
    const row=el('li');
    const image=new Image(44,44);
    image.src='images/ranks/'+rank.slot+'.svg';
    image.alt='';
    image.loading='lazy';
    images.set(rank.slot,image);
    row.append(image,el('span',rank.label+' · level '+rank.level));
    return row;
  }));
  if ('IntersectionObserver' in window && images.size) {
    const observer = new IntersectionObserver(entries=>{
      if (!entries.some(entry=>entry.isIntersecting)) return;
      observer.disconnect();
      for (const [slot,image] of images) artwork(slot).then(source=>{ if (source) image.src=source; });
    });
    observer.observe(groups.ranks);
  }
}
async function launches(){
  try{
    const target=new URLSearchParams(location.search).get('launch');
    if(target&&!/^[a-f0-9-]{36}$/.test(target))return;
    const {data}=await client.rpc('bs_launches',{target});
    const gallery=document.querySelector('#launch-gallery');
    if(!Array.isArray(data)||!data.length){
      if(target){gallery.hidden=false;gallery.textContent='This launch is unavailable.'}
      return;
    }
    const cards=data.map(r=>{
      const item=card(r.name,txt(r.department),txt(r.public_summary));
      if(r.cover){
        const art=new Image();art.alt='';art.src='data:image/png;base64,'+r.cover;
        art.style.width='100%';item.prepend(art);
      }
      item.append(target?link('All launches','index.html#launch-gallery'):link('View launch','?launch='+r.id+'#launch-gallery'));
      return item;
    });
    gallery.querySelector('.cards').replaceChildren(...cards);
    gallery.hidden=false;
    if(location.hash==='#launch-gallery')gallery.scrollIntoView();
  }catch{ /* Older installations still use the original guest catalogue. */ }
}
const loadStatus=document.querySelector('#guest-load-status'),retry=document.querySelector('#guest-retry');
let loading=false;
async function load() {
  if(loading)return;
  loading=true;if(retry){retry.disabled=true;retry.textContent='Loading public previews…';}
  if(loadStatus)loadStatus.textContent='Loading public previews…';
  try {
    if(navigator.onLine===false)throw new Error('Offline');
    const result = await client?.rpc('bs_guest_catalogue');
    if (!result?.data || result.error) {
      const {data} = await client?.rpc('bs_showcase') || {};
      if (Array.isArray(data)) drawPosts(data.map(post=>({...post,summary:post.body})));
      throw new Error('Guest catalogue unavailable');
    }
    const data = result.data;
    launches();
    drawGames(data);
    drawShop(data.shop);
    drawPosts(data.posts);
    drawMusic(data.music);
    drawRanks(data.ranks);
    if(loadStatus)loadStatus.textContent='';if(retry)retry.hidden=true;
  } catch {
    for (const node of Object.values(groups)) {
      if (node.textContent.startsWith('Loading')) node.replaceChildren();
    }
    if(loadStatus)loadStatus.textContent=!client?'The public preview service could not start. Reload the page to try again.':navigator.onLine===false?'You’re offline. Reconnect, then retry public previews.':'Public previews are temporarily unavailable. Check your connection and retry.';
    if(retry)retry.hidden=false;
  } finally {
    loading=false;if(retry){retry.disabled=false;retry.textContent=client?'Retry public previews':'Reload page';}
  }
}
if(retry)retry.onclick=()=>client?load():location.reload();
load();
