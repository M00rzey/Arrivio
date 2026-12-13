const params = new URLSearchParams(location.search);
const returnPages = new Map([
  ['muse', 'muse.html'],
  ['home', 'home.html'],
  ['today', 'schedule-today.html'],
  ['tomorrow', 'schedule.html'],
  ['friday', 'schedule-friday.html'],
  ['past', 'events.html#past'],
  ['drafts', 'events.html#drafts']
]);
document.querySelector('header a').href = returnPages.get(params.get('from')) || 'events.html';

const form = document.querySelector('#details');
const error = form.querySelector('[role=alert]');
const from = params.get('from');
const id = params.get('event');
const days = eventStore.days();
const chosen = params.get('date');
const day = /^\d{4}-\d{2}-\d{2}$/.test(chosen) ? chosen : days[from] || days.tomorrow;
if (chosen) document.querySelector('header a').href = eventStore.scheduleURL(day);

function report(message) {
  error.hidden = false;
  error.textContent = message;
  error.scrollIntoView({block:'nearest'});
}

const inputs = form.querySelectorAll("input, select");
const eventId = id || crypto.randomUUID?.() || Date.now().toString(36);
try {
  const existing = id && eventStore.read().find(item => item.id === id);
  const heading = existing ? 'Edit event' : 'Add event';
  document.querySelector('h1').textContent = heading;
  document.title = heading + ' · Arrivio';
  if (existing) {
    for (const field of inputs) field.value = existing[field.name] ?? '';
    const alarmButton = document.querySelector('#event-alarm');
    alarmButton.hidden = false;
    const hasChanges = () => existing.draft || [...inputs].some(field => field.value !== (existing[field.name] ?? ''));
    function updateAlarmLabel() {
      const changed = hasChanges();
      alarmButton.textContent = changed ? 'Save event & set alarm' : 'Set alarm';
    }
    updateAlarmLabel();
    form.addEventListener('input',updateAlarmLabel);
    form.addEventListener('change',updateAlarmLabel);
    alarmButton.onclick = () => saveEvent(false,true,hasChanges());
    if (existing.repeat !== 'never') form.querySelector('small').textContent = 'Changes apply to the whole repeating series.';
  } else if (from === 'muse') {
    const request = JSON.parse(planner.temporary.getItem('arrivio.museDraft') || '{}');
    for (const key of ['title', 'destination', 'date', 'start', 'end']) {
      form.elements[key].value = request[key] || '';
    }
    const profile = JSON.parse(planner.preferences.getItem('arrivio.profile') || '{}');
    if (profile.address) form.elements.origin.value = 'Home · ' + profile.address;
  } else {
    form.elements.date.value = day;
    const home = readSetup('profile').address;
    if (home) form.elements.origin.value = 'Home · ' + home;
  }
} catch {
  report('Unable to read saved events. Check browser storage.');
}

function saveEvent(draft, setAlarm = false, persist = true) {
  const event = { id:eventId, draft };
  for (const field of inputs) event[field.name] = field.value.trim();
  if (!draft) {
    const missing = [...inputs].find(field => field.name !== 'notes' && !event[field.name]);
    if (missing) {
      if (missing.type === 'hidden') {
        form.querySelector('[data-time="' + missing.name + '"]').focus();
        return report('Choose a start and end time or save as draft.');
      }
      missing.focus();
      return report('Fill in ' + missing.labels[0].firstChild.textContent.trim().toLowerCase() + ' or save as draft.');
    }
    if (event.end <= event.start) {
      form.querySelector('[data-time="end"]').focus();
      return report('End time must be later than start time.');
    }
  }
  const upcoming = setAlarm && eventStore.occurrence(event,false,new Date());
  if (setAlarm && !upcoming) return report('Choose a future date and start time to set an alarm.');
  try {
    if (persist) eventStore.save(event);
  } catch {
    return report('Could not save this event. Check browser storage and try again.');
  }
  if (setAlarm) {
    return location.replace('alarm.html?' + new URLSearchParams({event:event.id,date:upcoming.date}));
  }
  location.replace(draft ? 'events.html#drafts' : eventStore.scheduleURL(event.date) + '#event-' + event.id);
}
form.addEventListener('submit', e => { e.preventDefault(); saveEvent(false); });
document.querySelector('#draft').addEventListener('click', () => saveEvent(true));
form.addEventListener('input', () => { error.hidden = true; });

trips.attach(form.elements.destination);
trips.attach(form.elements.origin);
