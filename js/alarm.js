const find = selector => document.querySelector(selector);
const tab = new URLSearchParams(location.search).get('from');
const returnURL = 'events.html' + (['past','drafts'].includes(tab) ? '#' + tab : '');
for (const link of document.querySelectorAll('a[href="events.html"]')) link.href = returnURL;

const now = new Date();
const upcoming = eventStore.read().filter(item => !item.draft && item.date && item.start)
  .map(item => eventStore.occurrence(item,false,now)).filter(Boolean)
  .sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start));
const picker = find('#event-picker');
const manual = {id:'', date:eventStore.days().tomorrow};
const scheduled = eventStore.alarms().filter(a => a.enabled && eventStore.dueTime(a) > now.getTime());
const standalone = [...new Set(scheduled.filter(a => !a.eventId).map(a => a.date))].sort().map(date => ({id:'',date}));
const historyTimes = [];
let next, day, time, editing;
function alarmList() {
  find('#delete-alarm').hidden = !editing;
  const list = find('#alarm-list');
  list.replaceChildren();
  const alarms = eventStore.alarmsFor(next);
  if (!alarms.length) return;
  for (const alarm of [...alarms,null]) {
    const button = document.createElement('button');
    button.className = 'secondary';
    button.textContent = alarm ? planTime(alarm.time) : '+ Add alarm';
    button.setAttribute('aria-pressed',String((alarm?.id || null)===editing));
    button.onclick = () => selectEvent(next,alarm);
    list.append(button);
  }
}
function suggestedTime(item, preferred) {
  const now = new Date();
  const first = item.date === eventStore.dateKey(now) ? now.getHours()*60+now.getMinutes()+1 : 0;
  const last = item.start ? Number(item.start.slice(0,2))*60+Number(item.start.slice(3,5)) : 1440;
  const taken = new Set(eventStore.alarmsFor(item).map(a=>a.time));
  for (let t=Math.max(first,preferred);t<last;t++) if (!taken.has(t)) return t;
  for (let t=first;t<last;t++) if (!taken.has(t)) return t;
  return null;
}
function report(text) {
  const error = find('[role=alert]');
  error.hidden = false;
  error.textContent = text;
  error.scrollIntoView({block:'nearest'});
}


function selectEvent(item, selected = eventStore.alarmFor(item)) {
  next = item;
  day = eventStore.label(item.date);
  const place = item.destination;
  const [hour,minute] = (item.start || '08:00').split(':').map(Number);
  const plan = getMorningPlan(hour*60+minute,eventTravel(item.id,item.date));
  const alarm = selected || {};
  editing = alarm.id || null;
  find('[role=alert]').hidden = true;
  alarmList();
  time = alarm.time ?? (!item.id ? 390 : (plan.wake+1440)%1440);
  if (!selected) {
    const last = eventStore.alarmsFor(item).at(-1);
    const suggestion = suggestedTime(item,last ? last.time+5 : time);
    if (suggestion === null) report('No unused alarm times remain before this event.');
    else time = suggestion;
  }
  historyTimes.length = 0;
  find('#event').textContent = !item.id ? day + ' · Manual alarm' :
    [item.title,day + ', ' + eventStore.time(item.start),place].filter(Boolean).join(' · ');
  find('#title').textContent = !item.id ? day : [item.title,place].filter(Boolean).join(' · ');
  find('#trip').textContent = !item.id ? 'No upcoming event' :
    'Leave ' + planTime(plan.departure) + ' · Arrive ' + planTime(plan.arrival);
  find('#repeat').textContent = 'Repeat: ' + day + ' only. Confirm to save this alarm.';
  find('#sound').value = alarm.sound || 'Gentle Chime';
  find('#enabled').setAttribute('aria-checked',String(alarm.enabled ?? true));
  find('#smart').setAttribute('aria-checked',String(alarm.smart ?? readSetup('choices').smart ?? true));
  renderTime();
}

function openEventPicker() {
  const options = find('#options');
  options.replaceChildren();
  for (const item of [...upcoming,...standalone.filter(item => eventStore.alarmsFor(item).length)]) {
    const button = document.createElement('button');
    button.className = 'secondary';
    button.setAttribute('aria-pressed',String(next === item));
    const saved = eventStore.alarmsFor(item);
    const detail = document.createElement('small');
    detail.textContent = [eventStore.label(item.date),eventStore.range(item),item.destination].filter(Boolean).join(' · ');
    if (!item.id) detail.textContent = eventStore.label(item.date);
    button.append(item.title || 'Manual alarm',detail);
    if (saved.length) {
      const state = document.createElement('small');
      state.textContent = 'Alarms · ' + saved.map(a=>planTime(a.time)).join(', ');
      button.append(state);
    }
    button.onclick = () => {
      if (item !== next) selectEvent(item);
      picker.close();
    };
    options.append(button);
  }
  if (!upcoming.length) {
    const add = document.createElement('a');
    add.className = 'action';
    add.href = 'event-editor.html?from=upcoming';
    add.textContent = '+ Add event';
    options.append('No upcoming events. You can still save a manual alarm.',add);
  }
  picker.showModal();
}
find('#pick-event').onclick = openEventPicker;
find('#cancel').onclick = () => picker.close();
for (const toggle of document.querySelectorAll('[role=switch]')) {
  toggle.onclick = () => toggle.setAttribute('aria-checked',String(toggle.getAttribute('aria-checked') !== 'true'));
}
function renderTime() {
  find('#time').value = planTime(time);
  find('#hour').value = Math.floor(time/60)%12 || 12;
  find('#minute').value = String(time%60).padStart(2,'0');
  find('#am').setAttribute('aria-pressed',String(time<720));
  find('#pm').setAttribute('aria-pressed',String(time>=720));
  find('#undo').disabled = !historyTimes.length;
}
function change(delta) {
  if (!delta) return;
  find('[role=alert]').hidden = true;
  historyTimes.push(time);
  time = (time + delta + 1440)%1440;
  renderTime();
}
for (const button of document.querySelectorAll('[data-change]')) button.onclick = () => change(Number(button.dataset.change));
find('#am').onclick = () => change(time>=720 ? -720 : 0);
find('#pm').onclick = () => change(time<720 ? 720 : 0);
find('#undo').onclick = () => {
  time = historyTimes.pop();
  renderTime();
};
const params = new URLSearchParams(location.search);
const again = upcoming.find(item => item.id===params.get('event') && item.date===params.get('date'));
if (again) selectEvent(again,null);
else {
  const choices = [...upcoming, ...standalone];
  const latest = scheduled.sort((a,b) => b.savedAt - a.savedAt).find(alarm =>
    choices.some(item => item.id === alarm.eventId && item.date === alarm.date));
  if (latest) {
    selectEvent(choices.find(item => item.id === latest.eventId && item.date === latest.date), latest);
  } else {
    selectEvent(upcoming[0] || manual);
  }
}
const alarmNotice = find('#alarm-status');
let alarmNoticeTimer;
function clearNotice() {
  clearTimeout(alarmNoticeTimer);
  alarmNotice.textContent = '';
}

const deleteDialog = find('#delete-confirm');
find('#keep-alarm').onclick = () => deleteDialog.close();
find('#delete-alarm').onclick = () => {
  const alarm = eventStore.alarms().find(item => item.id === editing);
  if (!alarm) return selectEvent(next);
  clearNotice();
  find('#delete-detail').textContent = [next.title || 'Manual alarm',day,planTime(alarm.time)].join(' · ');
  find('#remove-alarm').onclick = () => {
    deleteDialog.close();
    try {
      planner.data.removeItem(alarm.id);
    } catch {
      return report('Could not delete this alarm. Check browser storage.');
    }
    window.dispatchEvent(new Event('arrivio-alarm-change'));
    selectEvent(next);
    alarmNotice.textContent = 'Alarm deleted · ' + planTime(alarm.time);
    alarmNoticeTimer = setTimeout(clearNotice,3000);
  };
  deleteDialog.showModal();
};

find('#save').onclick = () => {
  clearNotice();
  find('[role=alert]').hidden = true;
  const enabled = find('#enabled').getAttribute('aria-checked') === 'true';
  const smart = find('#smart').getAttribute('aria-checked') === 'true';
  const due = eventStore.dueTime({date:next.date,time});
  if (enabled && due <= Date.now()) return report('Choose an alarm time in the future.');
  if (enabled && next.start && due >= new Date(next.date+'T'+next.start).getTime())
    return report('Choose a time before your event starts.');
  if (enabled && eventStore.alarmsFor(next).some(a=>a.id!==editing && a.time===time))
    return report('An alarm already exists for this time.');
  try {
    editing = eventStore.saveAlarm(next,{id:editing,time,enabled,smart,sound:find('#sound').value,savedAt:Date.now()});
    alarmList();
    planner.preferences.setItem('arrivio.choices',JSON.stringify({...readSetup('choices'),smart}));
  } catch {
    find('[role=alert]').hidden = false;
    find('[role=alert]').textContent = 'Could not save this alarm. Check browser storage.';
    return;
  }
  alarmNotice.textContent = enabled ? 'Alarm set · ' + day + ' · ' + planTime(time) : 'Alarm turned off';
  alarmNoticeTimer = setTimeout(clearNotice, 3000);
  window.dispatchEvent(new CustomEvent('arrivio-alarm-change',{detail:{sound:enabled && find('#sound').value}}));
};
window.addEventListener('arrivio-alarm-result', () => {
  if (editing && !eventStore.alarmsFor(next).some(a=>a.id===editing)) {
    deleteDialog.close();
    clearNotice();
    selectEvent(next);
  } else alarmList();
});

const notify = find('#notify');
const notice = find('#notification-status');
function notificationStatus() {
  const supported = window.isSecureContext && 'Notification' in window;
  notify.hidden = !supported || Notification.permission==='denied';
  if (!supported) notice.textContent = 'Browser notifications require a supported browser on HTTPS or localhost.';
  else if (Notification.permission==='denied') notice.textContent = 'Notifications blocked. Allow them in your browser settings.';
  else {
    const on = Notification.permission==='granted' && planner.data.getItem('arrivio.notify')==='true';
    notify.textContent = on ? 'Turn off browser notifications' : 'Enable browser notifications';
    notice.textContent = on ? 'Keep an Arrivio tab open to receive alerts.' : '';
  }
}
notify.onclick = async () => {
  try {
    const on = Notification.permission==='granted' && planner.data.getItem('arrivio.notify')==='true';
    const enabled = !on && await Notification.requestPermission()==='granted';
    planner.data.setItem('arrivio.notify',String(enabled));
    planner.preferences.setItem('arrivio.choices', JSON.stringify({...readSetup('choices'),notifications:enabled}));
    notificationStatus();
  } catch { notice.textContent = 'This browser could not enable notifications.'; }
};
notificationStatus();
