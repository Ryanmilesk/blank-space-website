const profileForm = document.querySelector('#profile-form');
const profileStatus = document.querySelector('#profile-status');
const signedOut = document.querySelector('#profile-signed-out');
const profileName = document.querySelector('#profile-name');
const profileBio = document.querySelector('#profile-bio');
const profileSpace = document.querySelector('#profile-space');
const config = window.blankSpaceSupabase;

// Replace or extend these choices with your own image paths when the designs are ready.
const avatars = [
  { id: 'cube', label: 'Cube', symbol: '◈' },
  { id: 'star', label: 'Star', symbol: '✳' },
  { id: 'orbit', label: 'Orbit', symbol: '◎' },
  { id: 'spark', label: 'Spark', symbol: '✦' },
];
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

  client.auth.onAuthStateChange((event, session) => {
    if (event === 'TOKEN_REFRESHED') return;
    const user = session?.user;
    profileForm.hidden = !user;
    document.querySelector('#profile-summary').hidden = !user;
    signedOut.hidden = Boolean(user);
    if (!user) {
      loadedUser = null;
      profileStatus.textContent = '';
      return;
    }
    if (loadedUser !== user.id) {
      document.querySelector('#profile-email').textContent = user.email;
      profileName.value = user.user_metadata.display_name || '';
      profileBio.value = user.user_metadata.bio || '';
      profileSpace.value = user.user_metadata.favourite_space || '';
      selectedAvatar = avatars.find(item => item.id === user.user_metadata.avatar_choice) || avatars[0];
      selectedCover = covers.find(item => item.id === user.user_metadata.cover_choice) || covers[0];
      showChoices();
      loadedUser = user.id;
    }
    profileStatus.textContent = '';
  });

  profileForm.addEventListener('submit', async event => {
    event.preventDefault();
    const saveButton = document.querySelector('#profile-save');
    saveButton.disabled = true;
    profileStatus.textContent = 'Saving…';
    try {
      const { error } = await client.auth.updateUser({ data: {
        display_name: profileName.value.trim(),
        bio: profileBio.value.trim(),
        favourite_space: profileSpace.value,
        avatar_choice: selectedAvatar.id,
        cover_choice: selectedCover.id,
      } });
      profileStatus.textContent = error ? error.message : 'Your profile has been saved.';
    } catch {
      profileStatus.textContent = 'Could not save your profile. Please try again.';
    } finally {
      saveButton.disabled = false;
    }
  });

  document.querySelector('#profile-signout').addEventListener('click', async event => {
    event.currentTarget.disabled = true;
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
      event.currentTarget.disabled = false;
    }
  });
}
