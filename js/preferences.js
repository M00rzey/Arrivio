const find = selector => document.querySelector(selector);
const editor = find('#editor');
const form = editor.querySelector('form');
const fields = form.elements;
const labels = { preparation:'Preparation', breakfast:'Breakfast', buffer:'Arrival buffer' };
let profile, routine, draft, transport;

function render() {
  profile = {name:'Alex',address:'Setapak, Kuala Lumpur',transport:['Car'],...readSetup('profile')};
  routine = {preparation:30, breakfast:15, buffer:10,...readSetup('routine')};
  find('#name').textContent = profile.name.trim() || 'Alex';
  find('#address').textContent = profile.address || 'Choose a home location';
  find('#mode').textContent = profile.transport.join(', ') || 'None';
  for (const key of Object.keys(labels)) find('#'+key).textContent = routine[key] + ' min';
  const plan = getMorningPlan();
  const suggestion = routine.preparation === 30;
  find('#suggestion').textContent = suggestion
    ? 'On 3 of 5 sample mornings, prep took 5 min longer. Add 5 min? For the lecture: wake ' + planTime(plan.wake-5) + ', leave ' + planTime(plan.departure) + '.'
    : 'On 3 of 5 sample mornings, prep took 35 min. Your saved preparation time is ' + routine.preparation + ' min.';
  find('#actions').hidden = !suggestion || find('aside').hidden;
}
find('#later').onclick = () => {
  find('aside').hidden = find('#actions').hidden = true;
  find('#restore').hidden = false;
};
find('#restore').onclick = () => {
  find('aside').hidden = false;
  find('#restore').hidden = true;
  render();
};

for (const [day,minutes] of Object.entries({Mon:30,Tue:35,Wed:35,Thu:30,Fri:35})) {
  const button = document.createElement('button');
  button.innerHTML = '<i aria-hidden="true"></i>' + day;
  button.classList.toggle('short',minutes===30);
  button.setAttribute('aria-label',day + ', ' + minutes + ' minutes');
  button.setAttribute('aria-pressed',String(day==='Mon'));
  const show = () => { find('section output').value = day + ' · ' + minutes + ' min'; };
  button.onclick = () => {
    for (const other of find('#days').children) other.setAttribute('aria-pressed',String(other===button));
    show();
  };
  find('#days').append(button);
  if (day==='Mon') show();
}

trips.attach(fields.address);
function selectMode(mode) {
  transport = mode;
  for (const button of find('#modes').children) {
    button.setAttribute('aria-pressed', String(button.textContent===mode));
    button.classList.toggle('secondary',button.textContent!==mode);
  }
}
for (const mode of ['Bus','Walk','Car']) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = mode;
  button.onclick = () => selectMode(mode);
  find('#modes').append(button);
}
function openEditor() {
  fields.nickname.value = profile.name;
  fields.address.value = profile.address;
  selectMode(profile.transport[0] || 'Car');
  draft = {...routine};
  find('[role=alert]').hidden = true;
  editor.querySelectorAll('.duration').forEach(node => node.remove());
  for (const [key,label] of Object.entries(labels)) {
    const row = document.createElement('div');
    row.className = 'duration';
    row.innerHTML = label + '<output></output><button type="button" class="secondary">−</button><button type="button" class="quiet">+</button>';
    const [minus,plus] = row.querySelectorAll('button');
    function adjust(delta) {
      draft[key] = Math.max(0,Math.min(90,draft[key]+delta));
      row.querySelector('output').value = draft[key] + ' min';
      minus.disabled = draft[key] === 0;
      plus.disabled = draft[key] === 90;
    }
    minus.setAttribute('aria-label','Decrease '+label);
    plus.setAttribute('aria-label','Increase '+label);
    minus.onclick = () => adjust(-5);
    plus.onclick = () => adjust(5);
    adjust(0);
    find('#durations').append(row);
  }
  editor.showModal();
  if (this.id==='routine') find('.duration button:not(:disabled)').focus();
}
for (const id of ['#person','#routine','#edit']) find(id).onclick = openEditor;
find('#cancel').onclick = () => editor.close();
form.onsubmit = event => {
  event.preventDefault();
  const next = {...profile,name:fields.nickname.value.trim(),address:fields.address.value.trim(),
    transport:transport===profile.transport[0] ? profile.transport : [transport]};
  try {
    planner.preferences.setItem('arrivio.profile', JSON.stringify(next));
    planner.preferences.setItem('arrivio.routine', JSON.stringify(draft));
    planner.preferences.removeItem('arrivio.routine.draft');
  } catch {
    find('[role=alert]').textContent = 'Unable to save changes. Check browser storage.';
    find('[role=alert]').hidden = false;
    return;
  }
  editor.close();
  render();
};
window.addEventListener('pageshow',render);
