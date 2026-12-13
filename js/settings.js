const find = selector => document.querySelector(selector);
const switches = [...document.querySelectorAll('[data-choice]')];
const statusLine = find('#status');
function restore() {
  const choices = {smart:true,...readSetup('choices')};
  if (planner.data.getItem('arrivio.notify')!==null) choices.notifications = planner.data.getItem('arrivio.notify')==='true';
  for (const toggle of switches) toggle.setAttribute('aria-checked',String(choices[toggle.dataset.choice] === true));
}
window.addEventListener('pageshow',restore);
for (const toggle of switches) {
  toggle.onclick = async () => {
    const enabled = toggle.getAttribute('aria-checked') !== 'true';
    try {
      if (toggle.dataset.choice==='notifications') {
        if (enabled && (!window.isSecureContext || !('Notification' in window) ||
            await Notification.requestPermission()!=='granted')) {
          statusLine.textContent = 'Allow notifications in your browser on HTTPS or localhost.';
          return;
        }
        planner.data.setItem('arrivio.notify',String(enabled));
      }
      planner.preferences.setItem('arrivio.choices',JSON.stringify({...readSetup('choices'),[toggle.dataset.choice]:enabled}));
      toggle.setAttribute('aria-checked',String(enabled));
      statusLine.textContent = 'Preferences saved for this preview.';
    } catch { statusLine.textContent = 'Could not save preferences. Check browser storage.'; }
  };
}
const deletion = find('#deletion');
find('#remove').onclick = () => deletion.showModal();
find('#keep').onclick = () => deletion.close();
find('#confirm').onclick = () => {
  try {
    planner.erase();
  } catch {
    deletion.close();
    statusLine.textContent = 'Could not finish deleting data. Check browser storage and try again.';
    return;
  }
  location.replace('../index.html');
};

find('#sign-out').onclick = () => planner.signOut();
