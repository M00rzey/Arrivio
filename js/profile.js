const profile = document.querySelector('#profile');
const picker = document.querySelector('#location');
const nickname = document.querySelector('#nickname');
const address = document.querySelector('#address');
const search = document.querySelector('#search');
const use = document.querySelector('#use');
const choices = [...document.querySelectorAll('.choices button')];
const selected = document.querySelector('#selected');
const storageKey = 'arrivio.profile';

function updateProfile() {
  const transport = choices.filter(button => button.getAttribute('aria-pressed') === 'true')
    .map(button => button.textContent);
  selected.textContent = transport.join(', ') || 'None';
  try {
    planner.preferences.setItem(storageKey, JSON.stringify({
      name: nickname.value, address: address.textContent, transport
    }));
  } catch {
    // The prototype also works in browsers that block storage for local files.
  }
}

try {
  const saved = JSON.parse(planner.preferences.getItem(storageKey));
  if (saved && Array.isArray(saved.transport)) {
    nickname.value = saved.name;
    address.textContent = saved.address;
    for (const button of choices) {
      button.setAttribute('aria-pressed', String(saved.transport.includes(button.textContent)));
    }
  }
} catch {
  // Keep the sample profile when the session is unavailable.
}

for (const button of choices) {
  button.addEventListener('click', () => {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    updateProfile();
  });
}
nickname.addEventListener('input', updateProfile);
updateProfile();

function updateLocationButton() {
  const value = search.value.trim();
  use.disabled = !value;
  use.textContent = value ? 'Use ' + value : 'Enter an address';
}

function showScreen(event) {
  const choosing = location.hash === '#location';
  profile.hidden = choosing;
  picker.hidden = !choosing;
  document.querySelector('footer a:first-child').hidden = choosing;
  document.querySelector('footer a:last-child').hidden = !choosing;
  const active = choosing ? picker : profile;
  document.title = active.querySelector('h1').textContent + ' · Arrivio';
  if (choosing) {
    search.value = address.textContent;
    updateLocationButton();
  }
  active.scrollTop = 0;
  if (event) active.querySelector('nav a').focus({preventScroll: true});
}

search.addEventListener('input', updateLocationButton);
search.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) use.click();
});
use.addEventListener('click', () => {
  address.textContent = search.value.trim();
  updateProfile();
  location.hash = 'profile';
});
window.addEventListener('hashchange', showScreen);
showScreen();

trips.attach(search);
picker.querySelector('header p').textContent = 'Tap to search for your home address.';
picker.querySelector('aside strong').textContent = 'Your home address';
picker.querySelector('aside p').textContent = 'Search for a place or type an address. Only Current Location requests device access.';
