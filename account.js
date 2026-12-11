const accountForm = document.querySelector('#account-form');
const accountMessage = document.querySelector('#account-message');
const accountSubmit = document.querySelector('#account-submit');
const accountMode = document.querySelector('#account-mode');
const accountEmail = document.querySelector('#account-email');
const accountPassword = document.querySelector('#account-password');
const spaceChoice = document.querySelector('#space-choice');
const favouriteSpace = document.querySelector('#favourite-space');
const memberPanel = document.querySelector('#member-panel');
const memberSpace = document.querySelector('#member-space');
const profile = document.querySelector('#profile');
const profileLink = document.querySelector('#profile-link');
const profileMessage = document.querySelector('#profile-message');
const memberName = document.querySelector('#member-name');
const memberBio = document.querySelector('#member-bio');
const resetPassword = document.querySelector('#reset-password');
const config = window.blankSpaceSupabase;
let signingIn = false;

memberSpace.innerHTML = favouriteSpace.innerHTML;

if (config?.url && config.publishableKey && window.supabase) {
  const client = window.supabase.createClient(config.url, config.publishableKey);
  accountSubmit.disabled = false;
  accountMode.disabled = false;
  accountMessage.textContent = '';

  function showSession(session) {
    accountForm.hidden = Boolean(session);
    document.querySelector('#signed-in-note').hidden = !session;
    profile.hidden = !session;
    profileLink.hidden = !session;
    if (session) {
      document.querySelector('#member-email').textContent = session.user.email;
      memberSpace.value = session.user.user_metadata.favourite_space || '';
      memberName.value = session.user.user_metadata.display_name || '';
      memberBio.value = session.user.user_metadata.bio || '';
      accountPassword.value = '';
    }
  }

  client.auth.onAuthStateChange((event, session) => {
    if (event !== 'TOKEN_REFRESHED') showSession(session);
    if (event === 'SIGNED_IN' && session && !accountForm.dataset.recovery) {
      requestAnimationFrame(() => profile.scrollIntoView({ behavior: 'smooth' }));
    }
    if (event === 'PASSWORD_RECOVERY') {
      accountMessage.textContent = 'Choose a new password below.';
      accountForm.hidden = false;
      profile.hidden = true;
      accountEmail.required = false;
      accountEmail.hidden = true;
      document.querySelector('label[for="account-email"]').hidden = true;
      spaceChoice.hidden = true;
      favouriteSpace.required = false;
      accountMode.hidden = true;
      resetPassword.hidden = true;
      document.querySelector('#account-title').textContent = 'Set a new password';
      accountSubmit.textContent = 'Save new password';
      accountForm.dataset.recovery = 'true';
    }
  });

  accountMode.addEventListener('click', () => {
    signingIn = !signingIn;
    document.querySelector('#account-title').textContent = signingIn ? 'Sign in' : 'Create your account';
    accountSubmit.textContent = signingIn ? 'Sign in' : 'Create your account';
    accountMode.textContent = signingIn ? 'New here? Create an account' : 'Already a member? Sign in';
    accountPassword.autocomplete = signingIn ? 'current-password' : 'new-password';
    spaceChoice.hidden = signingIn;
    favouriteSpace.required = !signingIn;
    resetPassword.hidden = !signingIn;
    accountMessage.textContent = '';
  });

  accountForm.addEventListener('submit', async event => {
    event.preventDefault();
    accountSubmit.disabled = true;
    accountMessage.textContent = 'Please wait…';
    try {
      let result;
      if (accountForm.dataset.recovery) {
        result = await client.auth.updateUser({ password: accountPassword.value });
        if (!result.error) {
          delete accountForm.dataset.recovery;
          accountEmail.hidden = false;
          accountEmail.required = true;
          document.querySelector('label[for="account-email"]').hidden = false;
          accountMode.hidden = false;
          showSession((await client.auth.getSession()).data.session);
          accountMessage.textContent = 'Your password has been updated.';
        }
      } else if (signingIn) {
        result = await client.auth.signInWithPassword({ email: accountEmail.value.trim(), password: accountPassword.value });
        if (!result.error) accountMessage.textContent = 'You are signed in.';
      } else {
        result = await client.auth.signUp({
          email: accountEmail.value.trim(),
          password: accountPassword.value,
          options: { data: { favourite_space: favouriteSpace.value }, emailRedirectTo: location.origin + location.pathname + '#join' },
        });
        if (!result.error) {
          accountPassword.value = '';
          accountMessage.textContent = result.data.session
            ? 'Your account is ready.'
            : 'If your address can be registered, check your email for a confirmation link. Already registered? Sign in.';
        }
      }
      if (result.error) accountMessage.textContent = result.error.message;
    } catch {
      accountMessage.textContent = 'Could not connect. Please try again.';
    } finally {
      accountSubmit.disabled = false;
    }
  });

  resetPassword.addEventListener('click', async () => {
    if (!accountEmail.reportValidity()) return;
    resetPassword.disabled = true;
    try {
      const { error } = await client.auth.resetPasswordForEmail(accountEmail.value.trim(), {
        redirectTo: location.origin + location.pathname + '#join',
      });
      accountMessage.textContent = error ? error.message : 'If an account exists for that address, check your email for a password reset link.';
    } catch {
      accountMessage.textContent = 'Could not connect. Please try again.';
    } finally {
      resetPassword.disabled = false;
    }
  });

  memberPanel.addEventListener('submit', async event => {
    event.preventDefault();
    if (!memberSpace.value) {
      profileMessage.textContent = 'Choose a Space first.';
      return;
    }
    const saveButton = document.querySelector('#save-space');
    saveButton.disabled = true;
    try {
      const { error } = await client.auth.updateUser({ data: {
        favourite_space: memberSpace.value,
        display_name: memberName.value.trim(),
        bio: memberBio.value.trim(),
      } });
      profileMessage.textContent = error ? error.message : 'Your profile has been saved.';
    } catch {
      profileMessage.textContent = 'Could not save your profile. Please try again.';
    } finally {
      saveButton.disabled = false;
    }
  });

  document.querySelector('#sign-out').addEventListener('click', async () => {
    const { error } = await client.auth.signOut();
    accountMessage.textContent = error ? error.message : 'You have signed out.';
    if (!error) document.querySelector('#join').scrollIntoView({ behavior: 'smooth' });
  });
} else if (config?.url && config.publishableKey) {
  accountMessage.textContent = 'The account service could not load. Please refresh and try again.';
}
