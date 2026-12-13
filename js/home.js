function greet() {
  const hour = new Date().getHours();
  document.querySelector('#greeting').textContent = hour < 5 ? 'Good night' :
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}
setInterval(greet,60000);
document.querySelector('.alarm').onclick = () => location.assign('alarm-preview.html');

function updateBrief() {
  greet();
  const profile = readSetup('profile');
  const find = selector => document.querySelector(selector);
  find('#name').textContent = profile.name?.trim() || 'Alex';
  let records;
  try {
    records = eventStore.read();
  } catch {
    find('header p').textContent = 'Could not load saved events.';
    return;
  }
  const upcoming = records.filter(item => !item.draft && item.date && item.start)
    .map(item => eventStore.occurrence(item,false,new Date())).filter(Boolean)
    .sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start))[0];
  const event = upcoming || homePreviewTrip();
  const commute = find('.commute');
  find('main > .trip-panel')?.remove();
  find('.alarm').hidden = find('.morning').hidden = false;
  const alarm = upcoming ? eventStore.alarmFor(event) : null;
  const formatDate = date => new Date(date+'T12:00').toLocaleDateString('en-GB',
    {day:'numeric',month:'short',year:'numeric'});
  const manual = Boolean(alarm);
  function renderTimes({preparation, breakfast, buffer, arrival, departure, wake}) {
    if (manual && alarm.enabled) wake = alarm.time;
    find('#prep').textContent = preparation + ' min';
    find('#meal').textContent = breakfast + ' min';
    find('#wake').textContent = planTime(wake).split(' (')[0];
    find('#wake').title = planTime(wake);
    const alarmDate = wake < 0 ? eventStore.shift(event.date,-1) : event.date;
    find('.alarm .eyebrow').textContent = (manual ? 'Smart alarm' : 'Wake-up estimate') + ' · ' + formatDate(alarmDate);
    if (alarmDate !== event.date) find('header p').textContent = event.title + ' · ' + formatDate(event.date) + ' · ' + eventStore.time(event.start);
    find('#leave').textContent = planTime(departure).replace(' (previous day)',' −1d');
    find('#arrival').firstChild.textContent = buffer ? 'Arrive · ' + buffer + ' min early' : 'Arrive on time';
    find('#arrive').textContent = planTime(arrival).replace(' (previous day)',' −1d');
  }

  const query = new URLSearchParams({event:event.id,date:event.date});
  commute.onclick = () => location.assign('transport.html?' + query);
  const route = eventRoute(event.id,event.date);
  const travel = route.minutes || 30;
  if (!upcoming) {
    find('header .eyebrow').firstChild.textContent = 'Tomorrow / Morning brief';
    find('header p').textContent = 'Sample plan · Lecture tomorrow · 8:00 AM';
    find('.alarm .event').textContent = event.title + ' · ' + event.destination;
    renderTimes(trips.plan(event,travel));
    find('.alarm .eyebrow').textContent = 'Smart alarm · ' + formatDate(event.date);
    commute.hidden = false;
    find('.map .pill').textContent = 'Simulated forecast';
    find('.map .pill:last-child').textContent = event.destination;
    find('.commute .eyebrow').textContent = 'Commute to ' + event.destination;
    find('.commute b').textContent = route.mode ? travel + ' min' : '30 → 50 min';
    find('.commute > .pill').textContent = route.mode || '+20 min';
    return;
  }
  const day = eventStore.label(event.date);
  find('header .eyebrow').firstChild.textContent = day + ' / Trip brief';
  find('header p').textContent = event.title + ' · ' + eventStore.time(event.start);
  find('.alarm .event').textContent = [event.title,event.destination].filter(Boolean).join(' · ');

  renderTimes(trips.plan(event,travel));
  commute.hidden = !event.destination;
  if (!event.destination) {
    find('.alarm .eyebrow').textContent += ' · 30 min sample trip';
    return;
  }
  find('.map .pill').textContent = 'Sample travel time';
  find('.map .pill:last-child').textContent = event.destination;
  find('.commute .eyebrow').textContent = 'Commute · ' + (route.mode || trips.mode());
  find('.commute b').textContent = travel + ' min';
  find('.commute > .pill').textContent = 'Trip options';
  const panel = trips.panel(event,(times, minutes) => {
    renderTimes(times);
    find('.map .pill').textContent = 'openrouteservice · Estimate';
    find('.commute b').textContent = minutes + ' min';
  });
  commute.after(panel);
}
window.addEventListener('pageshow',updateBrief);
window.addEventListener('storage',updateBrief);
window.addEventListener('arrivio-alarm-result',updateBrief);
