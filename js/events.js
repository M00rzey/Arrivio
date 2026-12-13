const list = document.querySelector('#event-list');
const empty = document.querySelector('.empty-events');
const repeatLabels = {daily:'Every day', weekly:'Every week', monthly:'Every month'};
let refreshTimer;

const selectButton = document.querySelector('#select-events');
const actions = document.querySelector('#delete-actions');
const selectAll = document.querySelector('#select-all');
const deleteButton = document.querySelector('#delete-events');
const confirmation = document.querySelector('#confirm-delete');
const selected = new Set();
let selecting = false;
let visibleEvents = [];

function updateSelection() {
  selectButton.hidden = !visibleEvents.length;
  selectButton.textContent = selecting ? 'Cancel' : 'Select';
  document.querySelector('.event-actions').hidden = selecting;
  actions.hidden = !selecting;
  selectAll.textContent = selected.size === visibleEvents.length ? 'Deselect all' : 'Select all';
  deleteButton.disabled = !selected.size;
  deleteButton.textContent = selected.size ? 'Delete (' + selected.size + ')' : 'Delete';
}

function exitSelection() {
  confirmation.close();
  selected.clear();
  selecting = false;
}
selectButton.onclick = () => {
  if (selecting) exitSelection();
  else selecting = true;
  showEventList();
};
selectAll.onclick = () => {
  if (selected.size === visibleEvents.length) selected.clear();
  else visibleEvents.forEach(item => selected.add(item.id));
  showEventList();
};
document.querySelector('#keep-events').onclick = () => confirmation.close();
deleteButton.onclick = () => {
  const items = visibleEvents.filter(item => selected.has(item.id));
  confirmation.querySelector('h2').textContent = items.length === 1
    ? 'Delete “' + (items[0].title || 'Untitled event') + '”?' : 'Delete ' + items.length + ' events?';
  const recurring = items.some(item => repeatLabels[item.repeat]);
  confirmation.querySelector('p').textContent =
    (recurring ? 'This deletes entire repeating series, including past and future dates. ' : '') +
    'Linked alarms will also be deleted. This cannot be undone.';
  confirmation.showModal();
};
document.querySelector('#remove-events').onclick = () => {
  try {
    eventStore.remove(selected);
  } catch {
    confirmation.querySelector('p').textContent = 'Could not complete deletion. Check browser storage.';
    return;
  }
  exitSelection();
  showEventList();
};

function cardFor(event, view) {
  const article = document.createElement('article');
  article.innerHTML = '<div class="eyebrow"><time></time><span></span></div><h2><a></a></h2><p></p><small></small>';
  article.querySelector('time').textContent = eventStore.label(event.date) + ' · ' + eventStore.range(event);
  const status = article.querySelector('span');
  status.textContent = event.draft ? 'Draft' : view === 'past' ? 'Past' :
    'Planned';
  status.classList.toggle('planned', status.textContent === 'Planned');
  const link = article.querySelector('a');
  link.href = 'event-editor.html?' + new URLSearchParams({event:event.id,from:view});
  link.textContent = event.title || 'Untitled event';
  article.querySelector('p').textContent = event.destination || 'Destination pending';
  article.querySelector('small').textContent =
    [repeatLabels[event.repeat],event.notes || event.origin].filter(Boolean).join(' · ');
  const alarms = view === 'upcoming' ? eventStore.alarmsFor(event) : [];
  if (alarms.length) {
    const badge = document.createElement('small');
    badge.textContent = 'Alarm · ' + alarms.map(alarm=>planTime(alarm.time)).join(', ');
    article.append(badge);
  }
  if (selecting) {
    link.replaceWith(link.textContent);
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = selected.has(event.id);
    box.setAttribute('aria-label', 'Select ' + (event.title || 'Untitled event'));
    box.onchange = () => {
      if (box.checked) selected.add(event.id);
      else selected.delete(event.id);
      updateSelection();
    };
    const label = document.createElement('label');
    label.className = 'event-choice';
    label.append(box);
    article.append(label);
  }
  return article;
}

function showEventList() {
  const view = ['#past','#drafts'].includes(location.hash) ? location.hash.slice(1) : 'upcoming';
  const title = { upcoming:'Events', past:'Past events', drafts:'Drafts' };
  document.title = title[view] + ' · Arrivio';
  document.querySelector('#set-alarm').href = 'alarm.html?from=' + view;
  document.querySelector('#add-event').href = 'event-editor.html?from=' + view;
  for (const link of document.querySelectorAll('.filters a')) {
    const active = (link.hash || '#upcoming') === '#' + view;
    link.classList.toggle('quiet', active);
    link.classList.toggle('secondary', !active);
    if (active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  const now = new Date();
  const past = view === 'past';
  let records;
  try {
    records = eventStore.read();
  } catch {
    list.textContent = 'Unable to load saved events. Check browser storage.';
    list.hidden = false;
    empty.hidden = true;
    return;
  }
  const rows = view === 'drafts' ? records.filter(item => item.draft) :
    records.filter(item => !item.draft).map(item => eventStore.occurrence(item,past,now)).filter(Boolean);
  rows.sort((a,b) => (past ? -1 : 1) * (a.date+a.start).localeCompare(b.date+b.start));
  visibleEvents = rows;
  const ids = new Set(rows.map(item => item.id));
  if (!rows.length || [...selected].some(id => !ids.has(id))) exitSelection();
  updateSelection();
  list.replaceChildren(...rows.map(item => cardFor(item,view)));
  list.setAttribute('aria-label', view + ' events');
  list.hidden = !rows.length;
  empty.hidden = !!rows.length;
  empty.setAttribute('aria-label', view + ' events');
  empty.querySelector('h2').lastChild.textContent = 'No ' + (view === 'drafts' ? 'drafts' : view + ' events');
  empty.querySelector('p').textContent = past ? 'Completed events will appear here after their start time.' :
    view === 'drafts' ? 'Unfinished events will appear here.' : 'Add an event to start planning.';
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(showEventList, 60010 - Date.now() % 60000);
}
eventStore.watch(showEventList);
window.addEventListener('hashchange', () => { exitSelection(); showEventList(); });
window.addEventListener('arrivio-alarm-result',showEventList);
