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
let approvedPhotos={};
function updatePreview() {
  const interests=document.querySelector('#profile-interests'),panel=document.querySelector('#profile-interests-panel');
  if(interests&&panel){const values=[...new Set(document.querySelector('#topics').value.split(',').map(v=>v.trim()).filter(Boolean))].slice(0,8);interests.replaceChildren(...values.map(v=>{const chip=document.createElement('span');chip.textContent=v;return chip}));panel.hidden=!values.length&&document.querySelector('#profile-skills').hidden;}
  document.querySelector('#profile-preview-name').textContent = profileName.value.trim() || 'Your name';
  document.querySelector('#profile-preview-bio').textContent = profileBio.value.trim() || 'A little about you will appear here.';
  document.querySelector('#profile-preview-space').textContent = profileSpace.value || 'Choose a Space';
  portrait.replaceChildren();
  if (wearable.portrait||approvedPhotos.avatar||selectedAvatar.image) {
    const image = document.createElement('img');
    image.src = wearable.portrait||approvedPhotos.avatar||selectedAvatar.image;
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
  cover.style.backgroundImage = (wearable.banner||approvedPhotos.cover)?'url("'+(wearable.banner||approvedPhotos.cover)+'")':selectedCover.image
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

[profileName, profileBio, profileSpace, document.querySelector('#topics')].forEach(field => field.addEventListener('input', updatePreview));
showChoices();

if (!config?.url || !config.publishableKey || !window.supabase) {
  profileStatus.textContent = 'The account service could not load. Please refresh and try again.';
} else {
  const client = window.supabase.createClient(config.url, config.publishableKey);
  let loadedUser = null, menuMounted=false;
  let baseline, saving=false, pendingNavigation;
  const save = document.querySelector('#profile-save');
  const feedback = document.querySelector('#save-feedback');
  const dialog = document.querySelector('#unsaved-profile');
  function values() {
    return {
      handle:document.querySelector('#handle').value,nickname:profileName.value,about:profileBio.value,
      topics:document.querySelector('#topics').value,icon:selectedAvatar.id,banner:selectedCover.id,
      joined:Array.from(joined.querySelectorAll(':checked'),input=>input.value),favourite:profileSpace.value,
      visible:document.querySelector('#visible').checked,accepted:document.querySelector('#eligible').checked
    };
  }
  const dirty = () => baseline !== undefined && baseline !== JSON.stringify(values());
  function feedbackText(message, kind) {
    feedback.dataset.kind=kind;
    feedback.textContent=message;
    window.memberFeedback?.(message,kind);
  }
  function edit() {
    if (saving || baseline===undefined) return;
    save.disabled=!dirty();
    save.textContent=dirty()?'Save changes':'Saved';
    feedback.textContent=dirty()?'Unsaved changes':'';
    if (dirty()) window.memberFeedback?.('');
  }
  profileForm.addEventListener('input',edit);
  profileForm.addEventListener('change',edit);
  window.addEventListener('beforeunload',event=>{
    if (!dirty() && !saving) return;
    event.preventDefault();
    event.returnValue=true;
  });
  function guard(next) {
    if (saving) return;
    if (!dirty()) return next();
    pendingNavigation=next;
    dialog.showModal();
  }
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');
    if (!link || link.target || link.download || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.shiftKey || link.href===location.href || (!dirty() && !saving)) return;
    event.preventDefault();
    guard(()=>location.assign(link.href));
  });
  dialog.oncancel=()=>{pendingNavigation=null;};
  document.querySelector('#keep-editing').onclick=()=>{pendingNavigation=null;dialog.close();};
  document.querySelector('#discard-profile').onclick=()=>{
    const next=pendingNavigation;
    pendingNavigation=null;
    baseline=undefined;
    dialog.close();
    next();
  };
  document.querySelector('#save-before-leaving').onclick=()=>{
    dialog.close();
    if (profileForm.reportValidity()) profileForm.requestSubmit();
    else pendingNavigation=null;
  };

  async function loadProfile(user) {
    const {data:member,error}=await client.from('bs_members').select('*').eq('id',user.id).maybeSingle();
    if (loadedUser!==user.id) return;
    if(error) throw error;
    if(member?.suspended) {
      profileStatus.textContent='Membership suspended. Contact the moderator to appeal.';
      document.querySelector('#profile-signout').hidden=false;
      profileForm.hidden=false;
      for(const input of profileForm.elements) input.disabled=!['profile-signout','profile-signout-everywhere'].includes(input.id);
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
        if (!menuMounted && data.features?.voice_rooms && data.features.chat) {
          menuMounted=true;
          import('./lounge.js?v=direct-rooms1').then(module=>module.mountRooms(client)).catch(()=>{menuMounted=false;});
        }
        const worn=(data.shop||[]).filter(i=>i.equipped);
        const assets=await loadArtwork(client,['portrait','banner',...worn.map(i=>'item-'+i.id)]);
        if(loadedUser!==user.id)return;
        wearable=Object.fromEntries(worn.map(i=>[i.slot,cosmeticSource(i,assets)]));
        styleName(document.querySelector('#profile-preview-name'),worn.find(i=>i.slot==='name'));
        const title=data.shop?.find(i=>i.equipped&&i.slot==='title');
        const border=data.shop?.find(i=>i.equipped&&i.slot==='border');
        const badge=data.shop?.find(i=>i.equipped&&i.slot==='badge');
        const founderRank=data.role==='founder' && data.features?.founder_perks && data.ranks.find(r=>r.slot==='infinite');
        const rank=founderRank || data.ranks.filter(r=>r.level<=1+Math.floor(data.wallet.earned/100)).at(-1);
        const badges=document.querySelector('#profile-title'),seen=new Set();badges.replaceChildren();
        for(const [kind,text] of [['rank',rank?.label],['title',title?.label],['badge',badge?.label]]){
          if(!text||seen.has(text))continue;seen.add(text);
          const chip=document.createElement('span');chip.className='profile-identity-badge';chip.dataset.kind=kind;chip.textContent=text;
          if(badges.childNodes.length)badges.append(document.createTextNode(' '));badges.append(chip);
        }
        if(border)portrait.style.borderColor=({ice:'#a7e7fa',orchid:'#d7bfff',ember:'#ffb68e',silver:'#e8ecf4'})[border.design];
        document.querySelector('#visible').disabled=data.teen===true;
      }
    }
    approvedPhotos={};
    applyMember(member,user.user_metadata || {});
    if(member&&!original){
      const {data:flag}=await client.from('bs_features').select('enabled').eq('kind','media').maybeSingle();
      if(flag?.enabled){
        for(const slot of ['avatar','cover']){
          const {data:photo}=await client.rpc('bs_media',{action:'show',p:{id:user.id,slot}});
          if(loadedUser!==user.id)return;
          if(photo?.png) approvedPhotos[slot]='data:image/png;base64,'+photo.png;
        }
        updatePreview();
      }
    }
    baseline=JSON.stringify(values());
    save.disabled=Boolean(member);
    save.textContent=member?'Saved':'Save profile';
    document.querySelector('#profile-email').textContent=user.email;
    profileForm.hidden=false;
    document.querySelector('#profile-summary').hidden=false;document.querySelector('#profile-edit-shortcut').hidden=!member;
    const skills=document.querySelector('#profile-skills');skills.textContent=typeof member?.skills==='string'?member.skills:'';skills.hidden=!skills.textContent;
    if(member)loadOwnerProjects(user);updatePreview();
    profileStatus.textContent=member?'':(user.email_confirmed_at?'Email confirmed. ':'')+'Choose a unique username and save your profile to enter the community.';
  }
  document.querySelector('#profile-edit-shortcut').onclick=()=>{if(profileForm.hidden||!loadedUser)return;const panel=document.querySelector('#profile-edit');panel.open=true;panel.scrollIntoView({block:'nearest'});profileName.focus({preventScroll:true})};
  async function loadOwnerProjects(user){
    const area=document.querySelector('#profile-projects');area.hidden=true;area.replaceChildren();
    try{const {data,error}=await client.rpc('bs_my_projects');if(error||loadedUser!==user.id||!Array.isArray(data)||!data.length)return;
      const title=document.createElement('h2');title.textContent='Your projects';const note=document.createElement('small');note.textContent='Your joined workspaces · visible only to you here';const list=document.createElement('div');list.className='profile-project-links';
      for(const p of data.slice(0,3)){if(typeof p.id!=='string'||typeof p.name!=='string')continue;const a=document.createElement('a');a.textContent=p.name;a.href='dashboard.html#workspaces/'+encodeURIComponent(p.id)+'/board';list.append(a)}
      if(!list.childElementCount)return;area.replaceChildren(title,note,list);area.hidden=false;
    }catch{ /* Keep profile editing available if joined-workspace metadata is unavailable. */ }
  }
  function applyMember(member,legacy={}) {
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
  }
  client.auth.onAuthStateChange((_event,session)=>{
    const user=session?.user;
    signedOut.hidden=Boolean(user);
    if (!user) {
      loadedUser=null;document.querySelector('#profile-edit-shortcut').hidden=true;document.querySelector('#profile-projects').replaceChildren();document.querySelector('#profile-projects').hidden=true;document.querySelector('#profile-interests-panel').hidden=true; profileForm.hidden=true; document.querySelector('#profile-summary').hidden=true;
      profileStatus.textContent=''; return;
    }
    if(loadedUser===user.id) return;
    baseline=undefined;wearable={};document.querySelector('#profile-summary').hidden=true;profileForm.hidden=true;document.querySelector('#profile-edit-shortcut').hidden=true;document.querySelector('#profile-projects').replaceChildren();document.querySelector('#profile-projects').hidden=true;loadedUser=user.id;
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
    if(saving || !loadedUser) return;
    const userId=loadedUser;
    const payload=values();
    const controls=Array.from(profileForm.elements).filter(node=>!node.disabled);
    saving=true;
    controls.forEach(node=>node.disabled=true);
    save.classList.add('busy-inline');
    save.textContent='Saving…';
    feedbackText('Saving…','loading');
    let written=false;
    let next;
    try {
      const {error}=await client.rpc('bs_save_profile',payload);
      if(error) throw error;
      written=true;
      const result=await client.from('bs_members').select('*').eq('id',userId).maybeSingle();
      if(loadedUser!==userId) return;
      if(result.error || !result.data) throw new Error('Readback failed');
      const row=result.data;
      if(row.username!==payload.handle.trim().toLowerCase() || row.display_name!==payload.nickname.trim() ||
        row.bio!==payload.about.trim() || row.interests!==payload.topics.trim() ||
        row.avatar!==payload.icon || row.cover!==payload.banner || row.primary_space!==payload.favourite ||
        row.discoverable!==payload.visible || JSON.stringify([...row.spaces].sort())!==JSON.stringify([...payload.joined].sort()))
        throw new Error('Saved values differ');
      applyMember(row);
      baseline=JSON.stringify(values());
      profileStatus.textContent='';
      feedbackText('Profile updated successfully.','success');
      const link=document.createElement('a');
      link.href='dashboard.html';
      link.textContent='Open dashboard';
      feedback.append(' ',link);
      next=pendingNavigation;
      try { localStorage.setItem('bs-profile-change',String(Date.now())); } catch {}
    } catch(error) {
      feedbackText(written?'Save received, but the stored values could not be confirmed. Review and retry.':
        error.code==='23505'?'Choose another username.':error.code==='P0001'?error.message:'Unable to save. Check the form and connection.','error');
      if(error.code==='23505') {
        profileStatus.textContent='';
        handle.setAttribute('aria-invalid','true');
        handleError.hidden=false;
        handleError.textContent='@'+handle.value+' is already taken. Choose a different username.';
        queueMicrotask(()=>handle.focus());
      }
    } finally {
      controls.forEach(node=>node.disabled=false);
      syncPrimary();
      saving=false;
      pendingNavigation=null;
      save.classList.remove('busy-inline');
      save.disabled=!dirty();
      save.textContent=dirty()?'Retry save':'Saved';
    }
    if(next) next();
  });
  const signouts=[document.querySelector('#profile-signout'),document.querySelector('#profile-signout-everywhere')];
  let signingOut=false;
  for(const [index,signout] of signouts.entries()){
    const scope=index===0?'local':'global';
    signout.addEventListener('click',()=>{
      if(signingOut)return;
      if(scope==='global'&&!confirm('Sign out everywhere? This will end your other blank.space sessions too.'))return;
      guard(async()=>{
        if(signingOut)return;
        signingOut=true;
        for(const control of signouts)control.disabled=true;
        try {
          const {error}=await client.auth.signOut({scope});
          if(error)profileStatus.textContent=error.message;
          else window.location.assign('index.html#join');
        }catch{
          profileStatus.textContent='Could not sign out. Please try again.';
        }finally{
          signingOut=false;
          for(const control of signouts)control.disabled=false;
        }
      });
    });
  }
}
