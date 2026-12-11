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


if (config?.url && config.publishableKey && window.supabase) {
  const client = window.supabase.createClient(config.url, config.publishableKey);
  accountSubmit.disabled = false;
  accountMode.disabled = false;
  accountMessage.textContent = '';

  function showSession(session) {
    accountForm.hidden = Boolean(session);
    document.querySelector('#signed-in-note').hidden = !session;
    profileLink.hidden = !session;
    if (session) accountPassword.value = '';

  }

  client.auth.onAuthStateChange((event, session) => {
    if (event !== 'TOKEN_REFRESHED') showSession(session);
    if (event === 'PASSWORD_RECOVERY') {
      accountMessage.textContent = 'Choose a new password below.';
      accountForm.hidden = false;
      profileLink.hidden = true;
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
        if (!result.error) window.location.assign('profile.html');
      } else {
        result = await client.auth.signUp({
          email: accountEmail.value.trim(),
          password: accountPassword.value,
          options: { data: { favourite_space: favouriteSpace.value }, emailRedirectTo: new URL('profile.html', location.href).href },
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

} else if (config?.url && config.publishableKey) {
  accountMessage.textContent = 'The account service could not load. Please refresh and try again.';
}
