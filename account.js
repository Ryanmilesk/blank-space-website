const accountForm = document.querySelector('#account-form');
const accountMessage = document.querySelector('#account-message');
const accountSubmit = document.querySelector('#account-submit');
const accountMode = document.querySelector('#account-mode');
const accountEmail = document.querySelector('#account-email');
const accountPassword = document.querySelector('#account-password');
const spaceChoice = document.querySelector('#space-choice');
const favouriteSpace = document.querySelector('#favourite-space');
const profileLink = document.querySelector('#profile-link');
const resetPassword = document.querySelector('#reset-password');
const config = window.blankSpaceSupabase;
let signingIn = false;
const band=document.getElementById('age-band');
const eligibility = document.querySelector('#signup-eligible');


if (config?.url && config.publishableKey && window.supabase) {
  const client = window.supabase.createClient(config.url, config.publishableKey);
  const departments=client.rpc('bs_spaces').then(({data})=>{
    if(!Array.isArray(data))return;
    for(const d of data){
      const cards=document.querySelector('#spaces .cards');
      let item=[...cards.children].find(c=>c.querySelector('h3')?.textContent===d.name);
      if(!item){
        favouriteSpace.add(new Option(d.name,d.name));
        item=document.createElement('article');item.className='space-card';
        const title=document.createElement('h3'),choose=document.createElement('a');
        title.textContent=d.name;choose.href='profile.html';choose.textContent='Choose my Spaces';choose.className='card-status';
        item.append(title,document.createElement('p'),choose);cards.append(item);
      }
      item.style.setProperty('--accent',d.accent);item.querySelector('p').textContent=d.intro;
    }
    return true;
  });
  departments.then(async enabled=>{
    if(!enabled)return;
    const {data}=await client.rpc('bs_brand');
    if(data?.favicon)document.querySelector('link[type="image/svg+xml"]').href='data:image/png;base64,'+data.favicon;
    if(data?.logo){
      const custom=new Image(40,40);
      custom.alt='blank.space';custom.src='data:image/png;base64,'+data.logo;
      const original=document.querySelector('.brand svg');
      original.after(custom);
      const sync=()=>{original.style.display=original.parentNode.hasAttribute('data-department')?'':'none';custom.hidden=original.style.display!=='none';};
      new MutationObserver(sync).observe(original.parentNode,{attributeFilter:['data-department']});sync();
    }
  });
  departments.then(async enabled=>{
    if(!enabled)return;
    const {data}=await client.rpc('bs_showcase');
    if(!data?.length)return;
    const showcase=document.getElementById('showcase');
    for(const post of data){
      const item=document.createElement('article');
      item.className='space-card';
      for(const [tag,text] of [['small',post.kind],['h3',post.title],['p',post.body],['time',post.starts_at?new Date(post.starts_at).toLocaleString():'']]){
        const child=document.createElement(tag);child.textContent=text;item.append(child);
      }
      showcase.querySelector('.cards').append(item);
    }
    showcase.hidden=false;
  });
  accountSubmit.disabled = false;
  accountMode.disabled = false;
  accountMessage.textContent = '';

  function showSession(session) {
    accountForm.hidden = Boolean(session);
    document.querySelector('#signed-in-note').hidden = !session;
    profileLink.hidden = !session;
    document.querySelector('.sign-in').hidden=Boolean(session);
    const entry=document.querySelector('#hero-join');
    entry.href=session?'dashboard.html':'#join';
    entry.firstChild.textContent=session?'Open dashboard ':'Join blank.space ';
    if (session) accountPassword.value = '';

  }

  client.auth.onAuthStateChange((event, session) => {
    if (event !== 'TOKEN_REFRESHED') showSession(session);
    if (event === 'PASSWORD_RECOVERY') {
      accountMessage.textContent = 'Choose a new password below.';
      document.querySelector('#pilot-email').hidden = true;
      accountForm.hidden = false;
      profileLink.hidden = true;
      accountEmail.required = false;
      accountEmail.hidden = true;
      document.querySelector('label[for="account-email"]').hidden = true;
      spaceChoice.hidden = true;
      favouriteSpace.required = false;
      band.required = eligibility.required = false;
      accountMode.hidden = true;
      resetPassword.hidden = true;
      document.querySelector('#account-title').textContent = 'Set a new password';
      accountSubmit.textContent = 'Save new password';
      accountForm.dataset.recovery = 'true';
    }
  });

  accountMode.addEventListener('click', () => {
    signingIn = !signingIn;
    document.querySelector('#pilot-email').hidden = signingIn;
    document.querySelector('#account-title').textContent = signingIn ? 'Sign in' : 'Create your account';
    accountSubmit.textContent = signingIn ? 'Sign in' : 'Create your account';
    accountMode.textContent = signingIn ? 'New here? Create an account' : 'Already a member? Sign in';
    accountPassword.autocomplete = signingIn ? 'current-password' : 'new-password';
    spaceChoice.hidden = signingIn;
    favouriteSpace.required = !signingIn;
    band.required = eligibility.required = !signingIn;
    resetPassword.hidden = !signingIn;
    accountMessage.textContent = '';
  });

  document.querySelector('.sign-in').onclick=()=>{
    if(!signingIn&&!accountForm.dataset.recovery)accountMode.click();
  };
  document.querySelector('#hero-join').onclick=()=>{
    if(!accountForm.hidden&&signingIn&&config.publicRegistration&&!accountForm.dataset.recovery)accountMode.click();
  };
  if (!config.publicRegistration) {
    accountMode.click();
    accountMode.hidden = true;
    document.querySelector('#pilot-email + p').textContent = 'Public signup is coming soon. Existing members can sign in.';
  }
  accountForm.addEventListener('submit', async event => {
    event.preventDefault();
    accountSubmit.disabled = true;
    accountMessage.classList.add('busy-inline');
    accountMessage.textContent = accountForm.dataset.recovery ? 'Saving password…' : signingIn ? 'Signing in…' : 'Creating account…';
    try {
      let result;
      if (accountForm.dataset.recovery) {
        result = await client.auth.updateUser({ password: accountPassword.value });
        if (!result.error) {
          delete accountForm.dataset.recovery;
          accountEmail.hidden = false;
          accountEmail.required = true;
          document.querySelector('label[for="account-email"]').hidden = false;
          accountMode.hidden = !config.publicRegistration;
          showSession((await client.auth.getSession()).data.session);
          accountMessage.textContent = 'Your password has been updated.';
        }
      } else if (signingIn) {
        result = await client.auth.signInWithPassword({ email: accountEmail.value.trim(), password: accountPassword.value });
        if (!result.error) window.location.assign('dashboard.html?start');
      } else if (config.publicRegistration) {
        result = await client.auth.signUp({
          email: accountEmail.value.trim(),
          password: accountPassword.value,
          options: { data: { age_band:band.value, favourite_space: favouriteSpace.value }, emailRedirectTo: new URL('profile.html', location.href).href },
        });
        if (!result.error) {
          accountPassword.value = '';
          if (result.data.session) {
            window.location.assign('profile.html');
            return;
          }
          accountMessage.textContent = result.data.session
            ? 'Your account is ready.'
            : 'If your address can be registered, check your email for a confirmation link. Already registered? Sign in.';
        }
      }
      if (result.error) accountMessage.textContent = result.error.message;
    } catch {
      accountMessage.textContent = 'Could not connect. Please try again.';
    } finally {
      accountMessage.classList.remove('busy-inline');
      accountSubmit.disabled = false;
    }
  });

  resetPassword.addEventListener('click', async () => {
    if (!accountEmail.reportValidity()) return;
    resetPassword.disabled = true;
    accountMessage.classList.add('busy-inline');
    accountMessage.textContent = 'Requesting password reset…';
    try {
      const { error } = await client.auth.resetPasswordForEmail(accountEmail.value.trim(), {
        redirectTo: new URL('index.html',location.href).href,
      });
      accountMessage.textContent = error ? error.message : 'If an account exists for that address, check your email for a password reset link.';
    } catch {
      accountMessage.textContent = 'Could not connect. Please try again.';
    } finally {
      accountMessage.classList.remove('busy-inline');
      resetPassword.disabled = false;
    }
  });

} else if (config?.url && config.publishableKey) {
  accountMessage.textContent = 'The account service could not load. Please refresh and try again.';
}
