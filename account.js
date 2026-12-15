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

  const confirmation = document.querySelector('#confirm-email');
  const address = document.querySelector('#confirm-address');
  const resend = document.querySelector('#resend-email');
  const profileUrl = new URL('profile.html', location.href).href;
  let cooldown;
  function mailError(error) {
    if (error.code === 'email_address_not_authorized' || /email address not authorized/i.test(error.message))
      return 'Email delivery is limited to the project team during testing. The site owner needs to enable public email delivery before you can join.';
    if (error.status === 429 || error.code === 'over_email_send_rate_limit')
      return 'There have been too many email requests. Check your inbox and spam folder before trying again later.';
    if (/sending confirmation email/i.test(error.message))
      return 'We couldn’t send the confirmation email. Please try again later.';
    return error.message || 'Please try again later.';
  }
  function checkInbox(email) {
    accountPassword.value = '';
    accountMessage.textContent = '';
    address.textContent = email;
    accountForm.hidden = true;
    confirmation.hidden = false;
    document.querySelector('#confirm-title').focus();
  }
  function returnToForm(signIn) {
    confirmation.hidden = true;
    address.textContent = '';
    accountMessage.textContent = '';
    accountForm.hidden = false;
    if (signingIn !== signIn) accountMode.click();
    (signIn ? accountPassword : accountEmail).focus();
  }
  document.querySelector('#confirmed-signin').onclick = () => returnToForm(true);
  document.querySelector('#edit-email').onclick = () => returnToForm(false);
  resend.onclick = async () => {
    const email = address.textContent;
    if (resend.disabled || confirmation.hidden || !email) return;
    resend.disabled = true;
    accountMessage.textContent = 'Requesting a new confirmation link…';
    try {
      const { error } = await client.auth.resend({ type:'signup', email, options:{emailRedirectTo:profileUrl} });
      if (!confirmation.hidden && address.textContent === email)
        accountMessage.textContent = error ? mailError(error) : 'Check your inbox again and use the newest link. Delivery may take a few minutes.';
    } catch {
      if (!confirmation.hidden && address.textContent === email) accountMessage.textContent = 'Could not connect. Please try again.';
    } finally {
      resend.textContent = 'You can request another link in one minute';
      clearTimeout(cooldown);
      cooldown = setTimeout(() => {
        resend.disabled = false;
        resend.textContent = 'Resend confirmation email';
      }, 60000);
    }
  };
  function showSession(session) {
    if (session) {
      confirmation.hidden = true;
      address.textContent = '';
      accountMessage.textContent = '';
    }
    accountForm.hidden = Boolean(session) || !confirmation.hidden;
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
    document.querySelector('#signup-hint').hidden = signingIn && config.publicRegistration;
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
    if (!confirmation.hidden) return returnToForm(true);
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
    if (accountSubmit.disabled || accountForm.hidden) return;
    const email = accountEmail.value.trim();
    accountMode.disabled = accountEmail.readOnly = accountSubmit.disabled = true;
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
        result = await client.auth.signInWithPassword({ email, password: accountPassword.value });
        if (!result.error) window.location.assign('dashboard.html?start');
      } else if (config.publicRegistration) {
        result = await client.auth.signUp({
          email,
          password: accountPassword.value,
          options: { data: { age_band:band.value, favourite_space: favouriteSpace.value }, emailRedirectTo: profileUrl },
        });
        if (!result.error) {
          accountPassword.value = '';
          if (result.data.session) {
            window.location.assign('profile.html');
            return;
          }
          checkInbox(email);
        }
      }
      if (result.error?.code === 'email_not_confirmed') checkInbox(email);
      else if (result.error) accountMessage.textContent = mailError(result.error);
    } catch {
      accountMessage.textContent = 'Could not connect. Please try again.';
    } finally {
      accountMessage.classList.remove('busy-inline');
      accountMode.disabled = accountEmail.readOnly = accountSubmit.disabled = false;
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
