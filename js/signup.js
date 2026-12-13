const email = document.querySelector('#email');
const password = document.querySelector('#password');
const confirmation = document.querySelector('#confirm');
const terms = document.querySelector('#terms');
const create = document.querySelector('#create');
const privacy = document.querySelector('#privacy');
const hint = document.querySelector('#hint');

document.querySelector('#read').addEventListener('click', () => privacy.showModal());

function clearValidation() {
  document.querySelectorAll('[aria-invalid]').forEach(field => {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-errormessage');
  });
  document.querySelectorAll('p.error:not(#hint)').forEach(message => message.hidden = true);
  hint.classList.remove('error');
  document.querySelector('#account-status').textContent = '';
}

function showError(field, message) {
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-errormessage', message.id);
  message.hidden = false;
  message.classList.add('error');
  field.focus();
  field.scrollIntoView({block: 'center'});
}

document.querySelector('section').addEventListener('input', clearValidation);
terms.addEventListener('click', clearValidation);
document.querySelector('section').addEventListener('keydown', event => {
  if (event.target.matches('input') && event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    create.click();
  }
});

create.addEventListener('click', async () => {
  clearValidation();
  if (!email.validity.valid || !email.value.split('@')[1]?.includes('.')) {
    showError(email, document.querySelector('#email-error'));
  } else if (password.value.length < password.minLength) {
    showError(password, hint);
  } else if (confirmation.value !== password.value) {
    showError(confirmation, document.querySelector('#confirm-error'));
  } else if (terms.getAttribute('aria-checked') !== 'true') {
    showError(terms, document.querySelector('#terms-error'));
  } else {
    create.disabled = true;
    try {
      const address = email.value.trim().toLowerCase();
      const key = planner.record(address);
      if (localStorage.getItem(key)) return accountMessage('Account already exists. Sign in or reset your password.');
      const account = {
        id:randomHex(16),
        password:await passwordRecord(password.value)
      };
      if (localStorage.getItem(key)) return accountMessage('Account already exists. Please sign in.');
      localStorage.setItem(key,JSON.stringify(account));
      planner.signIn(address,false);
      password.value = confirmation.value = '';
      location.replace('intro.html');
    } catch {
      accountMessage('Could not create account. Use localhost or HTTPS and enable browser storage.');
    } finally { create.disabled = false; }
  }
});
