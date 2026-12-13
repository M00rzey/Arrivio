const visibilityButtons = document.querySelectorAll('.eye');
for (const button of visibilityButtons) {
  button.addEventListener('click', () => {
    const show = button.getAttribute('aria-pressed') !== 'true';
    // Both Sign up controls use the same showPassword state in Figma.
    for (const control of visibilityButtons) {
      control.setAttribute('aria-pressed', String(show));
      control.closest('.field').querySelector('input').type = show ? 'text' : 'password';
    }
  });
}

const accountSwitch = document.querySelector('[role="switch"]');
accountSwitch.addEventListener('click', () => {
  accountSwitch.setAttribute('aria-checked', String(accountSwitch.getAttribute('aria-checked') !== 'true'));
});

function accountMessage(text, success=false) {
  const line = document.querySelector('#account-status');
  line.textContent = text;
  line.classList.toggle('success',success);
  line.scrollIntoView({block:'nearest'});
}
if (document.querySelector('#login')) {
  const find = selector => document.querySelector(selector);
  const login = find('#login');
  const reset = find('#reset');
  const email = find('#email');
  const password = find('#password');
  login.onclick = async () => {
    const address = email.value.trim().toLowerCase();
    if (!address || !email.validity.valid || !password.value) return accountMessage('Enter your email address and password.');
    login.disabled = true;
    try {
      const account = JSON.parse(localStorage.getItem(planner.record(address)));
      if (!account || !await matches(password.value,account.password))
        return accountMessage('Email or password is incorrect. New here? Create an account first.');
      planner.signIn(address,accountSwitch.getAttribute('aria-checked')==='true');
      password.value = '';
      location.replace('home.html');
    } catch {
      accountMessage('Unable to sign in. Use localhost or HTTPS and enable browser storage.');
    } finally { login.disabled = false; }
  };
  find('section').onkeydown = e => {
    if (e.key === 'Enter' && e.target.matches('input') && !e.isComposing) login.click();
  };
  find('#forgot').onclick = () => {
    reset.querySelector('form').reset();
    find('#reset-email').value = email.value;
    find('#reset [role=alert]').textContent = '';
    reset.showModal();
  };
  find('#cancel-reset').onclick = () => reset.close();
  reset.onclose = () => reset.querySelector('form').reset();
  reset.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const error = find('#reset [role=alert]');
    const address = find('#reset-email').value.trim().toLowerCase();
    const value = find('#new-password').value;
    const code = find('#code').value.toLowerCase().replace(/[\s-]/g,'').replace(/(.{4})(?=.)/g,'$1-');
    if (value.length < 8 || value !== find('#repeat-password').value) {
      error.textContent = 'Enter matching passwords of at least 8 characters.';
      return;
    }
    const button = find('#reset [type=submit]');
    button.disabled = true;
    try {
      const key = planner.record(address);
      const account = JSON.parse(localStorage.getItem(key));
      if (!account?.recovery || !await matches(code,account.recovery)) {
        error.textContent = 'Check your email and recovery code.';
        return;
      }
      account.password = await passwordRecord(value);
      if (!reset.open) return;
      localStorage.setItem(key,JSON.stringify(account));
      reset.close();
      email.value = address;
      password.value = '';
      password.focus();
      accountMessage('Password updated. Sign in with your new password.',true);
    } catch {
      error.textContent = 'Unable to reset your password. Check browser storage.';
    } finally { button.disabled = false; }
  };
}
