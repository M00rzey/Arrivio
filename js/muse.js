const find = selector => document.querySelector(selector);
const phone = find('.phone');
const input = find('textarea');
const example = input.placeholder;
let timer;
let draft;
input.addEventListener('input', () => find('#send').disabled = !input.value.trim());
input.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    input.blur();
  }
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault();
    send(input.value);
  }
});

function clockValue(token, fallback = '') {
  const [, hour, minutes = '00', period = fallback] = token.match(/^(\d+)(?::(\d+))?\s*([ap])?/i);
  const h = period ? Number(hour) % 12 + (/p/i.test(period) ? 12 : 0) : Number(hour);
  return String(h).padStart(2,'0') + ':' + minutes;
}

function extract(message, inheritedDate = '') {
  const days = eventStore.days();
  const weekdays = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  let date = inheritedDate;
  let text = message.replace(/\b(?:on\s+)?(?:(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})|(today|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday))\b/i,
    (_, d, m, y, day) => {
      if (day) {
        day = day.toLowerCase();
        date = days[day] || eventStore.shift(days.today,(weekdays.indexOf(day)-new Date().getDay()+7)%7 || 7);
      } else {
        const year = y.length === 2 ? '20' + y : y;
        const key = year + '-' + m.padStart(2,'0') + '-' + d.padStart(2,'0');
        const parsed = new Date(key + 'T00:00:00Z');
        date = Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(key) ? key : '';
      }
      return ' ';
    });

  let start = '', end = '';
  const clock = /(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*[ap]\.?m|(?:[01]?\d|2[0-3]):[0-5]\d/.source;
  const endpoint = '(' + clock + '|[01]?\\d|2[0-3])';
  const range = new RegExp('\\b(?:from\\s+|at\\s+)?' + endpoint + '\\s*(?:[-–—]|to|until|till)\\s*' + endpoint + '\\b','i');
  text = text.replace(range, (_, first, last) => {
    const period = token => token.match(/[ap]/i)?.[0];
    const shared = period(last);
    start = clockValue(first, shared);
    end = clockValue(last, period(first));
    // Infer noon crossings such as 11–1pm.
    if (shared && !period(first) && Number(first.split(':')[0]) <= 12 && start > end)
      start = clockValue(first, /p/i.test(shared) ? 'a' : 'p');
    return ' ';
  });
  if (!start) {
    const single = new RegExp('\\b(?:(starts?|starting|from|ends?|ending|until|till|to)\\s*:?\\s*)?(?:at\\s+)?(' + clock + ')\\b','gi');
    text = text.replace(single, (_, cue, token) => {
      if (/^(end|until|till|to$)/i.test(cue)) end = clockValue(token);
      else if (!start) start = clockValue(token);
      return ' ';
    });
  }
  const clean = value => value.replace(/\s+/g,' ').replace(/^[\s,.!?]+|[\s,.!?]+$/g,'');
  text = clean(text).replace(/^(?:(?:okay|hey|ok)\s+)?muse[,! ]+\s*/i,'')
    .replace(/^i (?:have to go to (?:the )?|have |am going to )/i,'');
  const parts = text.split(/\s*\b(?:at|in)\b\s+|\s*@\s*/i);
  const title = clean(parts.shift());
  const place = clean(parts.join(' at '));
  return { title, destination:/^lt12$/i.test(place)?'LT12, Campus':place, date, start, end };
}

function showDraft(event) {
  draft = event;
  find('#next').textContent = 'Confirm to save this event to Schedule.';
  find('#title').textContent = draft.title || 'Not provided';
  find('#place').textContent = draft.destination.replace('LT12, Campus','LT12 · Campus') || 'Not provided';
  find('#date').textContent = draft.date ? eventStore.label(draft.date) : 'Not provided';
  for (const field of ['start','end']) {
    find('#' + field).textContent = draft[field] ? eventStore.time(draft[field]) : 'Not provided';
  }
  display(draft.start ? 'found' : 'missing');
  find('.details').hidden = false;
  const options = trips.panel({...draft, origin:readSetup('profile').address});
  options.prepend(trips.button('Find place', () => {
    trips.search(event.destination, value => {
      event.destination = value;
      showDraft(event);
    });
  }));
  find('.details .trip-panel')?.remove();
  find('.details').append(options);
}

function display(state) {
  const composing = state === 'compose';
  phone.classList.toggle('chatting', !composing);
  find('#chat').hidden = composing;
  const actions = {alarm:['revise','set-alarm'], clarify:['revise'], saved:['done'], compose:['send'], reading:['cancel'], missing:['manual','retry'], found:['edit','confirm']}[state];
  find('footer').classList.toggle('paired', actions.length === 2);
  for (const button of document.querySelectorAll('footer button')) button.hidden = !actions.includes(button.id);
  for (const node of document.querySelectorAll('.found,.details,#next')) node.hidden = state !== 'found';
  find('.reply').hidden = state === 'found';
  find('#missing').hidden = state !== 'missing';
  find('#reading').hidden = find('.dots').hidden = state !== 'reading';
  find('.reply p').textContent = state === 'missing'
    ? 'I couldn’t find a start time. Try including a time like 8 AM.' : 'Reading your request...';
  find('main').scrollTop = 0;
}

function send(value) {
  const message = value.trim();
  if (!message) return;
  clearTimeout(timer);
  input.blur();
  input.value = message;
  find('#send').disabled = false;
  find('#sent').textContent = message;
  find('#event-choice').hidden = true;
  if (/\b(?:alarms?|wake me(?: up)?)\b/i.test(message)) return reviewAlarm(message);
  const events = [];
  for (const part of message.split(/\s*\b(?:and\s+)?then\b\s*/i).filter(Boolean)) {
    events.push(extract(part, events.at(-1)?.date));
  }
  if (!events.length) events.push(extract(message));
  const picker = find('#event-choice');
  picker.replaceChildren(...events.map((event,i) => new Option((i+1) + '. ' + (event.title || 'Event'),i)));
  picker.hidden = true;
  picker.onchange = () => showDraft(events[picker.selectedIndex]);
  display('reading');
  timer = setTimeout(() => {
    picker.hidden = events.length < 2;
    showDraft(events[0]);
  },1100);
}
find('#send').onclick = () => send(input.value);
find('.example').onclick = find('#retry').onclick = () => send(example);
find('#cancel').onclick = () => {
  clearTimeout(timer);
  display('compose');
};
function openEditor() {
  try {
    planner.temporary.setItem('arrivio.museDraft', JSON.stringify(draft));
    location.assign('event-editor.html?from=muse');
  } catch {
    location.assign('event-editor.html');
  }
}
find('#manual').onclick = find('#edit').onclick = openEditor;
find('#confirm').onclick = () => {
  const status = find('#next');
  const missing = ['title','date','start'].find(key => !draft[key]);
  if (missing || (draft.end && draft.end <= draft.start)) {
    status.textContent = missing
      ? 'Use Edit details to add ' + ({title:'an event title', date:'a valid date', start:'a start time'})[missing] + ' before saving.'
      : 'Use Edit details to choose an end time after the start time.';
    status.scrollIntoView({block:'nearest'});
    return;
  }

  const id = crypto.randomUUID?.() || Date.now().toString(36);
  try {
    const profile = JSON.parse(planner.preferences.getItem('arrivio.profile') || '{}');
    eventStore.save({
      ...draft, id, draft:false, repeat:'never', notes:'',
      origin:profile?.address ? 'Home · ' + profile.address : ''
    });
  } catch {
    status.textContent = 'Could not save this event. Check browser storage and try again.';
    status.scrollIntoView({block:'nearest'});
    return;
  }
  find('#confirm').disabled = true;
  location.replace(eventStore.scheduleURL(draft.date) + '#event-' + id);
};

function alarmReply(state, text) {
  display(state);
  find('.reply p').textContent = text;
}

function reviewAlarm(message) {
  const ask = text => alarmReply('clarify',text);
  const now = new Date();
  const days = eventStore.days();
  const text = message.toLowerCase()
    .replace(/([ap])\.m\.?/g,'$1m')
    .replace(/\b(\d{1,2})\.(\d{2})(?=\b|[ap]m\b)/g,'$1:$2')
    .replace(/\b(tmrw?|tmw)\b/g,'tomorrow');
  if (/\b(cancel|remove|delete|disable|don't|every|daily|weekly|alarms)\b/.test(text))
    return ask('I can set one alarm at a time. To change an existing alarm, open the Alarm tab.');
  const dateText = text.match(/\b(?:today|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|\d+\/\d+\/\d+)\b/g) || [];
  const weekday = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(dateText[0]);
  const explicit = weekday >= 0 ? eventStore.shift(days.today,(weekday-now.getDay()+7)%7 || 7)
    : dateText.length ? extract(dateText[0]).date : '';
  if (dateText.length > 1 || (dateText.length && !explicit))
    return ask('Please include one valid date, like tomorrow or DD/MM/YY.');
  const times = text.match(/\b(?:\d{1,2}(?::\d{2})?\s*[ap]m|\d{1,2}:\d{2}|noon|midnight)\b/g) || [];
  const offset = text.match(/\b(in\s+)?(\d+)\s*(hours?|hrs?|minutes?|mins?)\s*(before\b)?/);
  if (times.length > 1 || (offset && times.length))
    return ask('Please give me one alarm time per request.');
  const matches = eventStore.read().filter(e => !e.draft && e.title &&
    (' '+text.replace(/[.,!?]/g,' ')+' ').includes(' '+e.title.toLowerCase()+' '))
    .map(e => explicit ? eventStore.onDay([e],explicit)[0] : eventStore.occurrence(e,false,now)).filter(Boolean);
  if (matches.length > 1) return ask('Which event do you mean? Include its title and date.');
  const event = matches[0];
  let date = explicit || event?.date || days.today;
  let time, dueAt;
  const start = event && new Date(date+'T'+event.start);
  if (offset) {
    const minutes = Number(offset[2]) * (offset[3].startsWith('h') ? 60 : 1);
    if (!minutes || (!offset[1] && !offset[4]) || (offset[4] && !event))
      return ask('Try “Set an alarm in 15 minutes” or “Set an alarm 30 minutes before Lecture”.');
    const target = new Date((offset[4] ? start : now).getTime() + minutes*60000*(offset[4] ? -1 : 1));
    if (!Number.isFinite(target.getTime()) || ((explicit || event) && eventStore.dateKey(target)!==date))
      return ask('Please specify the alarm date and time directly.');
    if (!offset[4]) dueAt = target.getTime();
    date = eventStore.dateKey(target);
    time = target.getHours()*60 + target.getMinutes();
  } else if (times.length) {
    const token = times[0].replace('noon','12pm').replace('midnight','12am');
    const hour = parseInt(token,10);
    if ((/[ap]m/.test(token) ? hour < 1 || hour > 12 : hour > 23) || /:[6-9]\d/.test(token))
      return ask('Please enter a valid time, like 7:30 AM or 19:30.');
    const [h,m] = clockValue(token).split(':').map(Number);
    time = h*60+m;
    if (!event && !explicit && eventStore.dueTime({date,time}) <= now.getTime()) date = days.tomorrow;
  } else if (event && !/\d/.test(text.replace(dateText[0] || '',''))) {
    time = getMorningPlan(start.getHours()*60+start.getMinutes(),eventTravel(event.id,date)).wake;
  } else {
    return ask('What time should I set the alarm for? Try “Wake me up tomorrow at 7 AM”.');
  }
  const target = event || {id:'',date};
  const due = eventStore.dueTime({date,time,dueAt});
  const label = [event?.title,eventStore.label(date),planTime(time)].filter(Boolean).join(' · ');
  function validate() {
    if (time < 0 || due <= Date.now()) return 'Please choose a future alarm time.';
    if (event && due >= start.getTime()) return 'Choose an alarm time before the event starts.';
    if (eventStore.alarmsFor(target).some(a => a.time === time)) return 'An alarm is already set for ' + label + '.';
  }
  function confirmAlarm(save) {
    try {
      const issue = validate();
      if (issue) return ask(issue);
      if (!save) return alarmReply('alarm','Set an alarm for ' + label + '?');
      eventStore.saveAlarm(target,{enabled:true,time,dueAt,sound:'Gentle Chime',savedAt:Date.now()});
      window.dispatchEvent(new CustomEvent('arrivio-alarm-change',{detail:{sound:'Gentle Chime'}}));
      alarmReply('saved','Alarm set · ' + label + '. Keep this tab open with sound on.');
    } catch {
      ask('Could not save the alarm. Check browser storage and try again.');
    }
  }
  find('#set-alarm').onclick = () => confirmAlarm(true);
  confirmAlarm(false);
}

find('#revise').onclick = () => {
  display('compose');
  input.focus();
};
find('#done').onclick = () => {
  input.value = '';
  find('#send').disabled = true;
  display('compose');
};
