const find = selector => document.querySelector(selector);
const pad = number => String(number).padStart(2,'0');
function maneuver(step, last) {
  if (last) return '5';
  const text = step.instruction.toLowerCase();
  if (/keep left|slight left/.test(text)) return '3';
  if (/keep right|slight right/.test(text)) return '4';
  return ['2','1','2','1','3','4'][step.type] || (/turn left/.test(text) ? '2' : /turn right/.test(text) ? '1' : '');
}
function showRoute(route) {
  const {title,destination,start,end,transport,minutes,times,steps,from} = route;
  const [place,...area] = destination.split(/,\s*/);
  const back = find('#back');
  if (/^(home|muse|schedule(?:-today|-friday)?)\.html(?:[?#]|$)/.test(from)) {
    back.href = from;
    back.lastChild.textContent = from.startsWith('home') ? 'Home' : from.startsWith('muse') ? 'Muse' : 'Schedule';
    if (document.referrer === back.href.split('#')[0] && history.length > 1) {
      back.onclick = e => { e.preventDefault(); history.back(); };
    }
  }
  find('#destination').textContent = place;
  find('#title').textContent = title;
  find('#address').textContent = [area.join(', '),eventStore.range({start,end})].filter(Boolean).join(' · ');
  find('.metrics strong').textContent = (route.preview ? 'Sample · ' : '') + transport + ' · ' + minutes + ' min est.';
  find('#leave').textContent = 'Leave ' + planTime(times.departure);
  find('#wake').textContent = 'Wake ' + planTime(times.wake);
  find('#count').textContent = steps.length + (steps.length === 1 ? ' step' : ' steps');
  for (let offset=0; offset<steps.length; offset+=6) {
    const group = steps.slice(offset,offset+6);
    const section = document.createElement('section');
    section.className = 'group';
    const street = group.find(step => step.name && step.name !== '-')?.name;
    const heading = !offset ? 'Local streets' : offset+6 >= steps.length ? 'Approach to ' + (route.preview ? 'Sunway Geo Avenue' : place) : street || 'Along the route';
    const h3 = document.createElement('h3');
    const range = document.createElement('span');
    range.textContent = pad(offset+1) + '–' + pad(offset+group.length);
    h3.append(heading,range);
    const list = document.createElement('ol');
    list.start = offset+1;
    group.forEach((step,index) => {
      const number = offset+index+1;
      const last = number === steps.length;
      const row = document.createElement('li');
      if (last) row.className = 'finish';
      const icon = new Image();
      icon.alt = '';
      icon.src = '../assets/directions/Maneuver' + maneuver(step,last) + '.svg';
      const label = document.createElement('small');
      label.textContent = pad(number);
      row.append(label,icon,step.instruction);
      list.append(row);
    });
    section.append(h3,list);
    find('#steps').append(section);
  }
  find('#empty').hidden = !route.preview;
  find('#route').hidden = false;
}
const route = JSON.parse(planner.temporary.getItem('arrivio.directions') || 'null');
if (route?.preview) {
  const notice = find('#empty');
  notice.textContent = 'Sample only · The steps below illustrate the Sunway Geo Avenue route from the prototype. They are not navigation for this event.';
  notice.className = 'preview-note';
  find('#steps').before(notice);
  route.steps = [
    'Head northeast', 'Turn right', 'Turn left onto Jalan 1/48A',
    'Turn right onto Jalan 3/48A', 'Turn right onto Jalan 2/48A', 'Turn left onto Jalan Enam',
    'Keep left', 'Keep right', 'Keep right onto Lebuhraya Baru Pantai, E10',
    'Keep left onto Lebuhraya Baru Pantai, E10', 'Keep left onto Lebuhraya Baru Pantai, E10',
    'Keep right', 'Turn left', 'Keep left onto Jalan Timur', 'Turn right onto Jalan Lagoon Selatan',
    'Keep left', 'Arrive at your destination, on the left'
  ].map(instruction => ({instruction,name:'Lebuhraya Baru Pantai'}));
}
if (route?.steps?.length) showRoute(route);
