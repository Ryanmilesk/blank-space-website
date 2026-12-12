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
for (const option of Array.from(profileSpace.options).filter(item=>item.value)) {
  const label=document.createElement('label');
  label.className='check';
  const input=document.createElement('input');
  input.type='checkbox'; input.value=option.value;
  label.append(input,document.createTextNode(option.value)); joined.append(label);
}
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

function updatePreview() {
  document.querySelector('#profile-preview-name').textContent = profileName.value.trim() || 'Your name';
  document.querySelector('#profile-preview-bio').textContent = profileBio.value.trim() || 'A little about you will appear here.';
  document.querySelector('#profile-preview-space').textContent = profileSpace.value || 'Choose a Space';
  portrait.replaceChildren();
  if (selectedAvatar.image) {
    const image = document.createElement('img');
    image.src = selectedAvatar.image;
    image.alt = '';
    portrait.append(image);
  } else {
    portrait.textContent = selectedAvatar.symbol;
  }
  cover.style.backgroundImage = selectedCover.image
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
    profileForm.hidden=false; document.querySelector('#profile-summary').hidden=false;
    profileStatus.textContent=member?'':'Choose a username and save your profile to enter the community.';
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
  profileForm.addEventListener('submit',async event=>{
    event.preventDefault();
    const save=document.querySelector('#profile-save'); save.disabled=true;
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
      const link=document.createElement('a'); link.href='community.html';link.textContent='Enter the community';profileStatus.append(link);
    }catch(error){profileStatus.textContent=error.code==='23505'?'That username is taken. Try another.':error.message;}
    finally{save.disabled=false;}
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
