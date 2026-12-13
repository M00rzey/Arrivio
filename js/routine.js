const routine = { preparation: 30, breakfast: 15, buffer: 10 };
const draftKey = 'arrivio.routine.draft';
const savedKey = 'arrivio.routine';
const fromHome = new URLSearchParams(location.search).get('from') === 'home';
if (fromHome) {
  const back = document.querySelector('header nav a');
  back.href = 'home.html';
  back.setAttribute('aria-label','Back to Home');
  back.nextSibling.textContent = 'ARRIVIO / ROUTINE';
  document.querySelector('h1').textContent = 'Morning routine';
  document.querySelector('.progress').remove();
  document.querySelector('#save').textContent = 'Save routine';
}
const step = 5;
const maximum = 90;

try {
  const previous = JSON.parse(fromHome ? planner.preferences.getItem(savedKey) : planner.preferences.getItem(draftKey) ?? planner.preferences.getItem(savedKey));
  for (const key of Object.keys(routine)) {
    const value = previous?.[key];
    if (Number.isInteger(value) && value >= 0 && value <= maximum && value % step === 0) {
      routine[key] = value;
    }
  }
} catch {
  // Keep the sample values if local file storage is unavailable.
}

function storeRoutine(key) {
  try {
    planner.preferences.setItem(key, JSON.stringify(routine));
    return true;
  } catch {
    return false;
  }
}

function updateSummary() {
  document.querySelector('#departure').textContent = (routine.preparation + routine.breakfast) + ' min';
  document.querySelector('#arrival').textContent = routine.buffer + ' min';
}

for (const card of document.querySelectorAll('.duration')) {
  const key = card.dataset.key;
  const [minus, plus] = card.querySelectorAll('button');
  const output = card.querySelector('output');

  function render() {
    output.value = routine[key] + ' min';
    minus.disabled = routine[key] === 0;
    plus.disabled = routine[key] === maximum;
  }

  function adjust(delta) {
    routine[key] = Math.max(0, Math.min(maximum, routine[key] + delta));
    render();
    updateSummary();
    if (!fromHome) storeRoutine(draftKey);
  }

  minus.addEventListener('click', () => adjust(-step));
  plus.addEventListener('click', () => adjust(step));
  render();
}
updateSummary();

document.querySelector('#save').addEventListener('click', () => {
  storeRoutine(savedKey);
  if (fromHome) planner.preferences.removeItem(draftKey);
  window.location.assign(fromHome ? 'home.html' : 'choices.html');
});
