// Simulated preferences only. No device permissions are requested.
const switches = [...document.querySelectorAll('[data-choice]')];
const save = document.querySelector('#save');
const skip = document.querySelector('#skip');
const key = 'arrivio.choices';
let confirmed = false;
function restoreChoices() {
  try {
    const stored = JSON.parse(planner.preferences.getItem(key));
    for (const control of switches) {
      control.setAttribute('aria-checked', String(stored?.[control.dataset.choice] === true));
    }
  } catch {
    // Keep the on-screen settings when local storage is blocked.
  }
}

function saveChoices() {
  const values = Object.fromEntries(switches.map(control => [
    control.dataset.choice, control.getAttribute('aria-checked') === 'true'
  ]));
  try {
    planner.preferences.setItem(key, JSON.stringify({...JSON.parse(planner.preferences.getItem(key)),...values}));
  } catch {
    document.querySelector('aside p').textContent = 'Storage is unavailable. Changes apply only on this screen.';
  }
}

for (const control of switches) {
  control.addEventListener('click', () => {
    control.setAttribute('aria-checked', String(control.getAttribute('aria-checked') !== 'true'));
    if (confirmed) saveChoices();
  });
}

function openHome() {
  window.location.assign('home.html');
}

save.addEventListener('click', () => {
  if (confirmed) return openHome();
  saveChoices();
  confirmed = true;
  document.querySelector('.phone').classList.add('saved');
  const title = document.querySelector('h1');
  title.textContent = 'Preferences saved';
  document.title = 'Preferences saved · Arrivio';
  document.querySelector('header p').textContent = 'You can change these choices at any time.';
  document.querySelector('aside').hidden = false;
  skip.hidden = true;
  save.textContent = 'Open home';
  document.querySelector('main').scrollTop = 0;
  title.focus({preventScroll: true});
});

skip.addEventListener('click', () => {
  for (const control of switches) control.setAttribute('aria-checked', 'false');
  saveChoices();
  openHome();
});

window.addEventListener('pageshow', restoreChoices);
