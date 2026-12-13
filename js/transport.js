(() => {
  const query = new URLSearchParams(location.search);
  const date = query.get('date');
  const preview = homePreviewTrip();
  const event = query.get('event') === preview.id ? preview : eventStore.read().find(item => item.id === query.get('event'));
  if (!event || !date) return location.replace('home.html');
  const [hour, minute] = event.start.split(':').map(Number);
  const start = hour * 60 + minute;
  const arrival = planTime(getMorningPlan(start).arrival);
  const origin = event.origin || readSetup('profile').address || 'Home';
  const destination = event.destination;
  const find = selector => document.querySelector(selector);
  find('#summary').textContent = origin + ' → ' + destination +
    ' · Arrive ' + eventStore.label(date).replace(/^(Today|Tomorrow)$/, m=>m.toLowerCase()) + ', ' + arrival;
  find('#origin').textContent = origin;
  find('#destination').textContent = destination;
  find('.caption strong').textContent = origin + ' → ' + destination;
  find('#arrival').textContent = 'Arrive ' + arrival;
  const routes = [
    ['Car','Car',30,6,4.2,'#51403d'],
    ['Bus','Bus',45,3,1.1,'#ba9e9b'],
    ['Grab','Car',30,22,4.2,'#ba9e9b'],
    ['Walking','Walk',55,0,0,'#9c8d96'],
    ['Cycling','Bike',40,0,0,'#9c8d96']
  ];
  const key = 'route.' + query;
  const initial = readSetup(key).mode || readSetup('profile').transport?.[0] || 'Car';
  const occurrence = {...event,date};
  function proposedAlarm(minutes) {
    if (event === preview) return {};
    const alarms = eventStore.alarmsFor(occurrence);
    const alarm = alarms[0];
    if (!alarm) return {};
    const delta = eventTravel(event.id,date) - minutes;
    const time = alarm.time + delta;
    if (!(alarm.smart ?? readSetup('choices').smart ?? true) || alarm.snoozeUntil || alarm.dueAt)
      return {reason:'Alarm unchanged · ' + planTime(alarm.time)};
    if (time < 0 || time >= start || eventStore.dueTime({date,time}) <= Date.now() ||
        alarms.some(other => other.id !== alarm.id && other.time === time))
      return {reason:'Alarm unchanged. Choose another valid time in Alarm.'};
    return {alarm,time,delta};
  }
  const keep = find('#keep');
  let choice, reviewedTime;
  function choose(index, preview) {
    const [mode,,minutes] = routes[index];
    choice = {mode,minutes};
    Array.from(find('#routes').children).forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
    keep.textContent = 'Keep ' + mode.toLowerCase() + ' route';
    if (preview) {
      const plan = getMorningPlan(start,minutes);
      const proposed = proposedAlarm(minutes);
      reviewedTime = proposed.time;
      const hint = proposed.reason || (proposed.alarm ? 'Smart alarm · ' : 'Sample wake-up · ') + planTime(proposed.time ?? plan.wake);
      find('#hint').textContent = hint + ' · Leave ' + planTime(plan.departure);
      if (Math.abs(proposed.delta) > 5) keep.textContent = 'Keep route & update alarm to ' + planTime(proposed.time);
    }
  }
  routes.forEach(([mode,icon,minutes,cost,carbon,color],index)=>{
    const button = document.createElement('button');
    button.className = 'columns';
    button.innerHTML = `<span><img src="../assets/transport/${icon}.svg" alt="">${mode}</span>
      <b>${minutes} min<i style="--length:${minutes/60*100}%;--fill:${color}"></i></b>
      <span>RM ${cost}</span><span>${carbon} kg</span><img src="../assets/transport/ChooseCar.svg" alt="">`;
    button.onclick = () => choose(index,true);
    find('#routes').append(button);
  });
  choose(Math.max(0,routes.findIndex(([mode,icon])=>[mode,icon].includes(initial))),Boolean(eventStore.alarmFor(occurrence)));
  keep.onclick = () => {
    const {alarm,time,delta} = proposedAlarm(choice.minutes);
    if (alarm && delta) {
      // The explicit Keep route & update alarm button confirms larger shifts.
      if (Math.abs(delta) > 5 && reviewedTime !== time) {
        choose(routes.findIndex(([mode]) => mode === choice.mode),true);
        return;
      }
      eventStore.saveAlarm(occurrence,{...alarm,time,savedAt:Date.now()});
      window.dispatchEvent(new Event('arrivio-alarm-change'));
    }
    planner.preferences.setItem('arrivio.' + key,JSON.stringify(choice));
    location.assign('home.html');
  };
})();
