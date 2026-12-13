// Shared by the editor, event lists and daily schedule. Dates are local YYYY-MM-DD.
const eventStore = (() => {
  const key = 'arrivio.events.v1';
  const pad = n => String(n).padStart(2, '0');
  function dateKey(date) {
    return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  }
  const localDate = day => new Date(day + 'T12:00:00');
  function shift(day, count) {
    const date = localDate(day);
    date.setDate(date.getDate() + count);
    return dateKey(date);
  }
  function days() {
    const today = dateKey(new Date());
    const tomorrow = shift(today, 1);
    const friday = shift(tomorrow, (5 - localDate(tomorrow).getDay() + 7) % 7 || 7);
    return { today, tomorrow, friday };
  }
  function label(day) {
    if (!day) return 'No date';
    const { today, tomorrow, friday } = days();
    if (day === today) return 'Today';
    if (day === tomorrow) return 'Tomorrow';
    if (day === friday) return 'Friday';
    return localDate(day).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'});
  }
  function scheduleURL(day) {
    const { today, tomorrow, friday } = days();
    if (day === today) return 'schedule-today.html';
    if (day === tomorrow) return 'schedule.html';
    if (day === friday) return 'schedule-friday.html';
    return 'schedule-today.html?date=' + day;
  }
  function time(value) {
    if (!value) return 'Time pending';
    const [h, m] = value.split(':');
    return (Number(h) % 12 || 12) + ':' + m + (Number(h) < 12 ? ' AM' : ' PM');
  }
  function range(event) {
    if (!event.start || !event.end) return time(event.start);
    const start = time(event.start), end = time(event.end);
    return (start.slice(-2) === end.slice(-2) ? start.slice(0,-3) : start) + '–' + end;
  }
  function remove(ids) {
    const saved = read().filter(item => !ids.has(item.id));
    planner.data.setItem(key, JSON.stringify(saved));
    for (const alarm of alarms()) {
      if (ids.has(alarm.eventId)) planner.data.removeItem(alarm.id);
    }
    window.dispatchEvent(new Event('arrivio-alarm-change'));
  }
  function read() {
    const saved = JSON.parse(planner.data.getItem(key) || '[]');
    return saved.filter(item => !item.sample);
  }
  function save(event) {
    const records = read().filter(item => item.id !== event.id);
    planner.data.setItem(key, JSON.stringify([...records, event]));
  }
  function occurs(event, day) {
    if (event.draft || day < event.date) return false;
    if (event.date === day || event.repeat === 'daily') return true;
    if (event.repeat === 'weekly') return localDate(event.date).getDay() === localDate(day).getDay();
    if (event.repeat === 'monthly') return event.date.slice(-2) === day.slice(-2);
    return false;
  }
  // Show the nearest occurrence on each side of now without expanding an infinite series.
  function occurrence(event, past, now) {
    const today = dateKey(now);
    const started = new Date(event.date + 'T' + event.start) <= now;
    if (!started) return past ? null : event;
    if (event.repeat === 'never') return past ? event : null;
    for (let i = 0; i <= 62; i++) {
      const date = shift(today, past ? -i : i);
      if (date < event.date) break;
      if (occurs(event, date) && (new Date(date + 'T' + event.start) <= now) === past) {
        return { ...event, date };
      }
    }
    return null;
  }
  function onDay(records, day) {
    return records.filter(event => occurs(event, day)).sort((a,b) => a.start.localeCompare(b.start));
  }
  function watch(render) {
    window.addEventListener('pageshow', render);
    window.addEventListener('storage', e => { if (e.key === planner.prefix + key || !e.key) render(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  }
  const prefix = 'arrivio.alarm.';
  function alarms() {
    return planner.data.keys().filter(k=>k.startsWith(prefix)).map(id=>{
      try { return {...JSON.parse(planner.data.getItem(id)),id}; } catch { return null; }
    }).filter(a=>a && Number.isInteger(a.time) && a.date)
      .sort((a,b)=>dueTime(a)-dueTime(b));
  }
  function dueTime(alarm) {
    const when = new Date(alarm.date+'T00:00');
    when.setMinutes(alarm.time);
    return alarm.snoozeUntil ?? alarm.dueAt ?? when.getTime();
  }
  function alarmsFor(event) {
    return alarms().filter(a=>a.eventId===event.id && a.date===event.date && a.enabled);
  }
  function alarmFor(event) {
    return alarmsFor(event)[0] || null;
  }
  function saveAlarm(event, settings) {
    const id = settings.id || prefix + (crypto.randomUUID?.() || Date.now() + '-' + Math.random());
    planner.data.setItem(id,JSON.stringify({...settings,id,eventId:event.id,date:event.date}));
    return id;
  }
  // Move alarms saved by earlier versions into shared storage once.
  try {
    for (const old of planner.temporary.keys().filter(k=>k.startsWith(prefix) || k==='arrivio.alarm')) {
      const a = JSON.parse(planner.temporary.getItem(old));
      if (!a?.date || !Number.isInteger(a.time)) continue;
      const id = prefix+a.date+'.'+a.eventId;
      if (a.enabled && !planner.data.getItem(id)) planner.data.setItem(id,JSON.stringify(a));
      planner.temporary.removeItem(old);
    }
  } catch { /* Storage can be disabled in private browsing. */ }
  return { alarms, dueTime, alarmsFor, alarmFor, saveAlarm, read, save, remove, days, dateKey, shift, label, scheduleURL, range, time, occurrence, onDay, watch };
})();
