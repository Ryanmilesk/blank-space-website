const profileForm = document.querySelector('#profile-form');
const profileStatus = document.querySelector('#profile-status');
const signedOut = document.querySelector('#profile-signed-out');
const profileName = document.querySelector('#profile-name');
const profileBio = document.querySelector('#profile-bio');
const profileSpace = document.querySelector('#profile-space');
const config = window.blankSpaceSupabase;

// Replace or extend these choices with your own image paths when the designs are ready.
const avatars = [
  { id: 'cube', label: 'Cube', image: 'images/avatars/cube.png' },
  { id: 'star', label: 'Star', symbol: '✳' },
  { id: 'orbit', label: 'Orbit', symbol: '◎' },
  { id: 'spark', label: 'Spark', symbol: '✦' },
];
for (const name of ['prism','robot','knight','ghost','cat','hood','astronaut','coder','animator']) {
  avatars.push({id:name,label:name[0].toUpperCase()+name.slice(1),image:'images/avatars/'+name+'.png'});
}
const joined = document.querySelector('#joined');
function addSpace(option){
  const label=document.createElement('label');
  label.className='check';
  const input=document.createElement('input');
  input.type='checkbox'; input.value=option.value;
  label.append(input,document.createTextNode(option.value)); joined.append(label);
}
for(const option of profileSpace.options)if(option.value)addSpace(option);
function syncPrimary() {
  for(const input of joined.querySelectorAll('input')) {
    input.disabled=input.value===profileSpace.value;
    if(input.disabled) input.checked=true;
  }
}
profileSpace.addEventListener('change',syncPrimary);
const covers = [
  { id: 'midnight', label: 'Midnight', background: 'linear-gradient(125deg, #11111c, #393053 55%, #111923)' },
  { id: 'slate', label: 'Slate', background: 'linear-gradient(125deg, #0b0c10, #383b44, #111216)' },
  { id: 'dusk', label: 'Dusk', background: 'linear-gradient(125deg, #100f16, #37313f, #16151b)' },
  { id: 'graphite', label: 'Graphite', background: 'linear-gradient(125deg, #111, #444, #181818)' },
];
let selectedAvatar = avatars[0];
let selectedCover = covers[0];
const portrait = document.querySelector('#profile-portrait');
const cover = document.querySelector('#profile-cover');

function renderChoices(items, container, name, selected, onSelect) {
  container.replaceChildren();
  items.forEach(item => {
    const label = document.createElement('label');
    label.className = 'choice-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = name;
    input.value = item.id;
    input.checked = item.id === selected.id;
    const visual = document.createElement('span');
    visual.className = name === 'avatar' ? 'choice-avatar' : 'choice-cover';
    if (item.image) {
      const image = document.createElement('img');
      image.src = item.image;
      image.alt = '';
      visual.append(image);
    } else if (name === 'avatar') {
      visual.textContent = item.symbol;
    } else {
      visual.style.background = item.background;
    }
    const text = document.createElement('span');
    text.textContent = item.label;
    input.addEventListener('change', () => onSelect(item));
    label.append(input, visual, text);
    container.append(label);
  });
}

let wearable={};
function updatePreview() {
  document.querySelector('#profile-preview-name').textContent = profileName.value.trim() || 'Your name';
  document.querySelector('#profile-preview-bio').textContent = profileBio.value.trim() || 'A little about you will appear here.';
  document.querySelector('#profile-preview-space').textContent = profileSpace.value || 'Choose a Space';
  portrait.replaceChildren();
  if (wearable.portrait||selectedAvatar.image) {
    const image = document.createElement('img');
    image.src = wearable.portrait||selectedAvatar.image;
    image.alt = '';
    portrait.append(image);
  } else {
    portrait.textContent = selectedAvatar.symbol;
  }
  const pieces = cosmeticProfilePieces(wearable);
  const wrapper = document.querySelector('#profile-cosmetic-avatar');
  const showcase = document.querySelector('#profile-cosmetic-showcase');
  wrapper.replaceChildren(portrait, ...pieces.filter(i => i.alt === ''));
  showcase.replaceChildren(...pieces.filter(i => i.alt !== ''));
  showcase.hidden = showcase.childElementCount === 0;
  cover.style.backgroundImage = wearable.banner?'url("'+wearable.banner+'")':selectedCover.image
    ? `url("${selectedCover.image}")`
    : selectedCover.background;
}

function showChoices() {
  renderChoices(avatars, document.querySelector('#avatar-options'), 'avatar', selectedAvatar, item => {
    selectedAvatar = item;
    updatePreview();
  });
  renderChoices(covers, document.querySelector('#cover-options'), 'cover', selectedCover, item => {
    selectedCover = item;
    updatePreview();
  });
  updatePreview();
}

[profileName, profileBio, profileSpace].forEach(field => field.addEventListener('input', updatePreview));
showChoices();

if (!config?.url || !config.publishableKey || !window.supabase) {
  profileStatus.textContent = 'The account service could not load. Please refresh and try again.';
} else {
  const client = window.supabase.createClient(config.url, config.publishableKey);
  let loadedUser = null;

  async function loadProfile(user) {
    const {data:member,error}=await client.from('bs_members').select('*').eq('id',user.id).maybeSingle();
    if (loadedUser!==user.id) return;
    if(error) throw error;
    if(member?.suspended) {
      profileStatus.textContent='Membership suspended. Contact the moderator to appeal.';
      document.querySelector('#profile-signout').hidden=false;
      profileForm.hidden=false;
      for(const input of profileForm.elements) input.disabled=input.id!=='profile-signout';
      return;
    }
    const {data:catalogue,error:spaceError}=await client.rpc('bs_spaces');
    const original=spaceError?.code==='PGRST202';
    if(original){
      const safety=document.querySelector('a[href="dashboard.html#safety"]');
      safety.href='guidelines.html';safety.textContent='Community rules and reporting';
    }
    for(const space of catalogue||[]){
      if([...profileSpace.options].some(o=>o.value===space.name))continue;
      const option=new Option(space.name,space.name);profileSpace.add(option);addSpace(option);
    }
    const artwork=original?new Map():await loadArtwork(client,avatars.filter(a=>a.image).map(a=>a.id));
    if (loadedUser!==user.id) return;
    for(const avatar of avatars) if(avatar.image) avatar.image=artwork.get(avatar.id)||"images/avatars/"+avatar.id+".png";
    if(member&&!original){
      const {data}=await client.rpc('bs_dashboard');
      if(loadedUser!==user.id)return;
      if(data){
        const worn=(data.shop||[]).filter(i=>i.equipped);
        const assets=await loadArtwork(client,['portrait','banner',...worn.map(i=>'item-'+i.id)]);
        if(loadedUser!==user.id)return;
        wearable=Object.fromEntries(worn.map(i=>[i.slot,cosmeticSource(i,assets)]));
        styleName(document.querySelector('#profile-preview-name'),worn.find(i=>i.slot==='name'));
        const title=data.shop?.find(i=>i.equipped&&i.slot==='title');
        const border=data.shop?.find(i=>i.equipped&&i.slot==='border');
        const badge=data.shop?.find(i=>i.equipped&&i.slot==='badge');
        const rank=data.ranks.filter(r=>r.level<=1+Math.floor(data.wallet.earned/100)).at(-1);
        document.querySelector('#profile-title').textContent=[rank.label,title?.label,badge?.label].filter(Boolean).join(' · ');
        if(border)portrait.style.borderColor=({ice:'#a7e7fa',orchid:'#d7bfff',ember:'#ffb68e',silver:'#e8ecf4'})[border.design];
        document.querySelector('#visible').disabled=data.teen===true;
      }
    }
    const legacy=user.user_metadata;
    document.querySelector('#profile-email').textContent=user.email;
    document.querySelector('#handle').value=member?.username||'';
    profileName.value=member?.display_name??legacy.display_name??'';
    profileBio.value=member?.bio??legacy.bio??'';
    profileSpace.value=member?.primary_space||legacy.favourite_space||'';
    document.querySelector('#topics').value=member?.interests||'';
    document.querySelector('#visible').checked=Boolean(member?.discoverable);
    document.querySelector('#eligible').checked=Boolean(member);
    selectedAvatar=avatars.find(a=>a.id===(member?.avatar||legacy.avatar_choice))||avatars[0];
    selectedCover=covers.find(c=>c.id===(member?.cover||legacy.cover_choice))||covers[0];
    for(const input of joined.querySelectorAll('input')) input.checked=Boolean(member?.spaces.includes(input.value));
    syncPrimary(); showChoices();
    if(member&&!original){
      const {data:flag}=await client.from('bs_features').select('enabled').eq('kind','media').maybeSingle();
      if(flag?.enabled){
        for(const slot of ['avatar','cover']){
          const {data:photo}=await client.rpc('bs_media',{action:'show',p:{id:user.id,slot}});
          if(loadedUser!==user.id)return;
          if(photo&&!(slot==='avatar'?wearable.portrait:wearable.banner)){
            const src='data:image/png;base64,'+photo.png;
            if(slot==='avatar'){
              const pic=new Image();pic.alt=photo.caption;pic.src=src;portrait.replaceChildren(pic);
            }else cover.style.backgroundImage='url('+src+')';
          }
        }
      }
    }
    profileForm.hidden=false; document.querySelector('#profile-summary').hidden=false;
    profileStatus.textContent=member?'':(user.email_confirmed_at?'Email confirmed. ':'')+'Choose a unique username and save your profile to enter the community.';
  }
  client.auth.onAuthStateChange((_event,session)=>{
    const user=session?.user;
    signedOut.hidden=Boolean(user);
    if (!user) {
      loadedUser=null; profileForm.hidden=true; document.querySelector('#profile-summary').hidden=true;
      profileStatus.textContent=''; return;
    }
    if(loadedUser===user.id) return;
    loadedUser=user.id;
    setTimeout(()=>loadProfile(user).catch(error=>{profileStatus.textContent='Profile unavailable. '+error.message;}),0);
  });
  const handle = document.querySelector('#handle');
  const handleError = document.querySelector('#handle-error');
  handle.addEventListener('input', () => {
    const start = handle.selectionStart, end = handle.selectionEnd;
    handle.value = handle.value.toLowerCase();
    handle.setSelectionRange(start, end);
    handle.removeAttribute('aria-invalid');
    handleError.hidden = true;
    handleError.textContent = '';
  });
  profileForm.addEventListener('submit',async event=>{
    event.preventDefault();
    const save=document.querySelector('#profile-save'); save.disabled=true;
    profileStatus.classList.add('busy-inline');
    profileStatus.textContent='Saving…';
    try{
      const {error}=await client.rpc('bs_save_profile',{
        handle:document.querySelector('#handle').value,nickname:profileName.value,about:profileBio.value,
        topics:document.querySelector('#topics').value,icon:selectedAvatar.id,banner:selectedCover.id,
        joined:Array.from(joined.querySelectorAll(':checked'),input=>input.value),favourite:profileSpace.value,
        visible:document.querySelector('#visible').checked,accepted:document.querySelector('#eligible').checked
      });
      if(error) throw error;
      profileStatus.textContent='Profile saved. ';
      const link=document.createElement('a'); link.href='dashboard.html';link.textContent='Open dashboard';profileStatus.append(link);
    } catch(error) {
      if(error.code==='23505') {
        profileStatus.textContent='';
        handle.setAttribute('aria-invalid','true');
        handleError.hidden=false;
        handleError.textContent='@'+handle.value+' is already taken. Choose a different username.';
        handle.focus();
      } else profileStatus.textContent=error.code==='P0001'?error.message:'Unable to save. Check the form and connection.';
    }
    finally{profileStatus.classList.remove('busy-inline');save.disabled=false;}
  });
  document.querySelector('#profile-signout').addEventListener('click', async event => {
    const signout = event.currentTarget;
    signout.disabled = true;
    try {
      const { error } = await client.auth.signOut();
      if (error) {
        profileStatus.textContent = error.message;
      } else {
        window.location.assign('index.html#join');
      }
    } catch {
      profileStatus.textContent = 'Could not sign out. Please try again.';
    } finally {
      signout.disabled = false;
    }
  });
}
