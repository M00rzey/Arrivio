const main = document.querySelector('main');
const timeline = document.querySelector('.timeline');
const emptyPlan = document.querySelector('.empty-plan');
const dateQuery = new URLSearchParams(location.search).get('date');
const customDate = /^\d{4}-\d{2}-\d{2}$/.test(dateQuery) && !isNaN(Date.parse(dateQuery));
const pageDay = location.pathname.endsWith('schedule-today.html') ? 'today' :
  location.pathname.endsWith('schedule-friday.html') ? 'friday' : 'tomorrow';

const editButton = main.querySelector('.schedule-actions button');
const addLink = main.querySelector('.schedule-actions a');
const editPicker = document.createElement('dialog');
editPicker.id = 'edit-picker';
editPicker.setAttribute('aria-labelledby', 'edit-title');
editPicker.innerHTML = `
  <h2 id="edit-title" tabindex="-1" autofocus>Choose an event to edit</h2>
  <p></p>
  <div></div>
  <form method="dialog"><button>Cancel</button></form>
`;
document.body.append(editPicker);
editButton.addEventListener('click', () => editPicker.showModal());

function editorURL(day, eventId) {
  const query = new URLSearchParams({date:day});
  if (eventId) query.set('event', eventId);
  return 'event-editor.html?' + query;
}

function configureActions(day, events) {
  addLink.href = editorURL(day);
  editButton.disabled = !events.length;
  if (!events.length) editPicker.close();
  editPicker.querySelector('p').textContent = eventStore.label(day);
  const options = events.map(item => {
    const link = document.createElement('a');
    link.href = editorURL(day, item.id);
    const title = document.createElement('strong');
    title.textContent = item.title;
    const detail = document.createElement('small');
    detail.textContent = [eventStore.range(item), item.destination].filter(Boolean).join(' · ');
    link.append(title, detail);
    link.addEventListener('click', () => editPicker.close());
    return link;
  });
  editPicker.querySelector('div').replaceChildren(...options);
}

// Match the title first so the venue doesn't override the activity.
const categories = [
  [/lecture|school|class|tutorial|seminar|university|college|graduation/i,'cap'],
  [/study|library|exam|read|lesson|revision|homework/i,'book'],
  [/badminton|tennis|squash|padel/i,'racket'],
  [/gym|fitness|workout|training|exercise/i,'weights'],
  [/sport|basketball|football|soccer|volleyball/i,'ball'],
  [/dinner|lunch|breakfast|meal|cafe|restaurant|brunch|coffee/i,'meal'],
  [/birthday|party|celebration/i,'cake'],
  [/doctor|clinic|hospital|dentist|medical|pharmacy/i,'health'],
  [/shopping|grocer|mall|market/i,'bag'],
  [/music|concert|piano|guitar/i,'music'],
  [/meeting|meetup|conference|interview|work|office|project/i,'case'],
  [/flight|airport|plane/i,'plane'],
  [/home|house/i,'house']
];
function eventIcon(event) {
  for (const value of [event.title,event.destination]) {
    const match = categories.find(([pattern]) => pattern.test(value || ''));
    if (match) return match[1];
  }
  return 'pin';
}
function timelineTime(time, minutes) {
  const local = (minutes+1440)%1440;
  time.dateTime = clockTime(local).padStart(5,'0');
  const [clock,period] = planTime(local).split(' ');
  const suffix = document.createElement('b');
  suffix.textContent = period;
  time.replaceChildren(clock+' ',suffix);
}
function eventRow(item, day) {
  const row = document.createElement('li');
  row.id = 'event-' + item.id;
  row.innerHTML = '<time></time><span><svg class="category" aria-hidden="true" viewBox="0 0 24 24"><use href="../assets/schedule/categories.svg#cap"></use></svg></span><a><small></small></a>';
  const time = row.querySelector('time');
  const [hour,minute] = item.start.split(':').map(Number);
  timelineTime(time,hour*60+minute);
  row.querySelector('use').setAttribute('href','../assets/schedule/categories.svg#'+eventIcon(item));
  const link = row.querySelector('a');
  link.href = editorURL(day, item.id);
  link.prepend(item.title);
  link.querySelector('small').textContent = [eventStore.range(item), item.destination].filter(Boolean).join(' · ');
  const alarm = eventStore.alarmFor({...item,date:day});
  if (alarm?.enabled) {
    const badge = document.createElement('small');
    badge.textContent = 'Alarm · ' + planTime(alarm.time);
    link.append(badge);
  }
  row.append(trips.panel({...item,date:day}));
  return row;
}

function renderSchedule() {
  const day = customDate ? dateQuery : eventStore.days()[pageDay];
  let records;
  try {
    records = eventStore.read();
  } catch {
    main.textContent = 'Cannot load saved events. Check browser storage and reload.';
    return;
  }
  configureDays(day, records);
  if (customDate) {
    const label = eventStore.label(day);
    document.title = label + ' · Schedule · Arrivio';
    dayTrigger.textContent = label + ' ▾';
    dayTrigger.setAttribute('aria-label', 'Choose day, ' + label);
    const previous = document.createElement('a');
    previous.className = 'action secondary';
    previous.textContent = '‹';
    previous.setAttribute('aria-label','Previous day');
    previous.href = eventStore.scheduleURL(eventStore.shift(day,-1));
    dayTrigger.previousElementSibling.replaceWith(previous);
    const next = dayTrigger.nextElementSibling;
    next.href = eventStore.scheduleURL(eventStore.shift(day,1));
    next.setAttribute('aria-label','Next day');
  }
  const events = eventStore.onDay(records,day);
  configureActions(day, events);
  timeline.replaceChildren(...events.map(item => eventRow(item, day)));
  timeline.hidden = !timeline.children.length;
  emptyPlan.hidden = !timeline.hidden;
  const target = document.getElementById(location.hash.slice(1));
  if (target && timeline.contains(target)) target.scrollIntoView({block:'nearest'});
}
eventStore.watch(renderSchedule);
window.addEventListener('arrivio-alarm-result',renderSchedule);
