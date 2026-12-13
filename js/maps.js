const trips = (() => {
  const modes = { Car:'driving-car', Walk:'foot-walking', Bus:null };
  const mode = () => readSetup('profile').transport?.find(name => Object.hasOwn(modes,name)) || 'Car';
  const clean = text => (text || '').replace(/^Home\s*·\s*/i,'').trim();
  const attribution = '© openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors';

  async function request(path, body, signal) {
    const headers = {Authorization:orsConfig.key()};
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch('https://api.heigit.org/' + path,{
      method:body ? 'POST' : 'GET', headers, body:JSON.stringify(body),
      signal, redirect:'error', referrerPolicy:'no-referrer'
    });
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }

  function message(error, fallback) {
    if (error.message === '410') return 'This service address has been retired. Refresh Arrivio to load the latest version.';
    if (error instanceof TypeError && !navigator.onLine) return 'You are offline. Check your connection and try again.';
    if (['401','403'].includes(error.message)) return 'Location service unavailable. Please try again later.';
    if (error.message === '429') return 'Request limit reached. Try again later.';
    return fallback;
  }

  async function places(text, autocomplete, signal) {
    const query = new URLSearchParams({text,'focus.point.lat':'3.139','focus.point.lon':'101.687'});
    const data = await request('pelias/v1/' + (autocomplete ? 'autocomplete' : 'search') + '?' + query,undefined,signal);
    return data.features || [];
  }

  function remember(label, point) {
    try { planner.preferences.setItem('arrivio.point.' + clean(label), JSON.stringify(point)); } catch {}
  }

  async function coordinates(address) {
    const text = clean(address);
    const pair = text.match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);
    if (pair) return [Number(pair[2]),Number(pair[1])];
    const stored = readSetup('point.' + text);
    if (Array.isArray(stored)) return stored;
    const [match] = await places(text,false);
    if (!match?.geometry?.coordinates) throw new Error('Missing place');
    return match.geometry.coordinates;
  }

  function button(label, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'maps-button';
    node.textContent = label;
    node.onclick = action;
    return node;
  }

  const examples = [
    ['Jalan Taylors','47500 Subang Jaya, Selangor, Malaysia'],
    ["Taylor's University","No. 1 Jalan Taylor's, 47500 Subang Jaya, Selangor, Malaysia"],
    ["Taylor's International School Kuala Lumpur",'No. 9 Jalan 1/75C, Kuala Lumpur'],
    ['KLCC','Kuala Lumpur, Malaysia'],
    ['Setapak','Kuala Lumpur, Malaysia']
  ];

  function search(value, choose) {
    const dialog = document.createElement('dialog');
    dialog.className = 'maps-picker';
    dialog.setAttribute('aria-label','Choose location');
    dialog.innerHTML = `
      <div class="place-heading">Choose location
        <button class="dismiss" aria-label="Close location search">×</button>
      </div>
      <div class="place-bar">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
        <input autofocus aria-label="Search locations" autocomplete="off" placeholder="Search locations" enterkeyhint="done">
        <button class="erase" aria-label="Clear search">×</button>
      </div>
      <div class="place-scroll">
        <div class="place-group"><button class="typed"></button>
        <button class="locate"><i aria-hidden="true"></i>Current location</button></div>
        <h2>Search results</h2>
        <div class="place-group matches"></div>
        <p role="status" class="maps-status"></p>
      </div>`;
    const get = selector => dialog.querySelector(selector);
    const field = get('input'), list = get('.matches'), status = get('p');
    let revision = 0, timer, controller;
    function finish(text) {
      if (!dialog.open) return;
      dialog.close();
      choose(text);
    }
    function result(name, detail, action) {
      const row = document.createElement('button');
      row.innerHTML = '<i aria-hidden="true"></i><div><b></b><small></small></div>';
      row.querySelector('b').textContent = name;
      row.querySelector('small').textContent = detail;
      if (/university|college|school/i.test(name)) row.className = 'campus';
      row.onclick = action;
      list.append(row);
    }
    function refresh() {
      clearTimeout(timer);
      const id = ++revision;
      controller?.abort();
      const enabled = Boolean(orsConfig.key());
      const query = field.value.trim();
      list.replaceChildren();
      get('.place-scroll').scrollTop = 0;
      get('.typed').hidden = !query;
      get('.typed').textContent = 'Use “' + query + '”';
      get('.erase').hidden = !field.value;
      if (!query) {
        status.textContent = enabled ? 'Type to search openrouteservice.' : 'Type to search sample locations or enter your own address.';
        return;
      }
      if (!enabled) {
        for (const [name,detail] of examples) {
          const full = name + ', ' + detail;
          if (full.toLowerCase().includes(query.toLowerCase())) result(name,detail,()=>finish(full));
        }
        status.textContent = list.childElementCount ? 'Showing sample locations.' : 'No sample matches. Select your typed address above.';
        return;
      }
      status.textContent = 'Searching openrouteservice…';
      timer = setTimeout(async () => {
        const current = () => dialog.open && id === revision;
        controller = new AbortController();
        try {
          const matches = await places(query,true,controller.signal);
          if (!current()) return;
          for (const {properties,geometry} of matches) {
            const label = properties.label || properties.name;
            if (!label || !geometry?.coordinates) continue;
            const name = properties.name || label;
            const detail = label.startsWith(name) ? label.slice(name.length).replace(/^,\s*/,'') : label;
            result(name,detail,()=> {
              remember(label,geometry.coordinates);
              finish(label);
            });
          }
          status.textContent = list.childElementCount ? attribution : 'No matches. Try another address.';
        } catch (error) {
          if (current()) status.textContent = message(error,'Search unavailable. Select your typed address above.');
        }
      },300);
    }
    get('.dismiss').onclick = () => dialog.close();
    get('.erase').onclick = () => { field.value = ''; field.focus(); refresh(); };
    get('.typed').onclick = () => finish(field.value.trim());
    get('.locate').onclick = () => {
      clearTimeout(timer);
      const id = ++revision;
      const failed = () => {
        if (revision === id) status.textContent = 'Location unavailable. Allow location access or type an address.';
      };
      if (!navigator.geolocation) return failed();
      list.replaceChildren();
      status.textContent = 'Finding your location…';
      navigator.geolocation.getCurrentPosition(({coords}) => {
        if (!dialog.open || revision !== id) return;
        const point = coords.latitude.toFixed(6) + ',' + coords.longitude.toFixed(6);
        result('Use current location',point,()=>finish(point));
        status.textContent = 'Select to use these coordinates as the address.';
      },failed,{timeout:10000});
    };
    field.oninput = refresh;
    field.onkeydown = event => {
      if (event.isComposing) return;
      if (event.key === 'Enter' && field.value.trim()) finish(field.value.trim());
      if (event.key === 'ArrowDown') list.firstElementChild?.focus();
    };
    dialog.onclose = () => { clearTimeout(timer); controller?.abort(); dialog.remove(); };
    document.body.append(dialog);
    field.value = clean(value);
    dialog.showModal();
    field.select();
    refresh();
  }

  function attach(input) {
    const open = () => search(input.value, value => {
      input.value = value;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    input.readOnly = true;
    input.setAttribute('aria-haspopup','dialog');
    input.addEventListener('click',open);
    input.addEventListener('keydown',event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopImmediatePropagation();
        open();
      } else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        open();
        const field = document.querySelector('.maps-picker[open] input');
        field.value = event.key;
        field.dispatchEvent(new Event('input'));
      }
    },true);
  }

  function plan(event, minutes) {
    const [hour,minute] = event.start.split(':').map(Number);
    return getMorningPlan(hour*60 + minute, minutes);
  }

  async function estimate(event, profile) {
    const points = await Promise.all([coordinates(event.origin),coordinates(event.destination)]);
    const data = await request('openrouteservice/v2/directions/' + profile + '/json',{coordinates:points,instructions:true});
    const route = data.routes?.[0];
    if (!Number.isFinite(route?.summary?.duration)) throw new Error('No route');
    return { minutes:Math.ceil(route.summary.duration/60), steps:(route.segments || []).flatMap(segment => segment.steps || []) };
  }

  function panel(event, update) {
    const box = document.createElement('div');
    box.className = 'trip-panel';
    if (!event.destination || !event.date || !event.start) return box;
    const preview = !orsConfig.key();
    const status = document.createElement('div');
    status.className = 'maps-status';
    status.setAttribute('role','status');
    const selected = eventRoute(event.id,event.date);
    const transport = selected.mode || mode();
    const routeProfile = modes[transport] || {Walking:modes.Walk,Grab:modes.Car,Cycling:'cycling-regular'}[transport];
    const origin = clean(event.origin) || readSetup('profile').address;
    let route;
    async function load(open) {
      if (!routeProfile && !preview) {
        status.textContent = 'Bus directions are unavailable. Sample trip · ' + (selected.minutes || 45) + ' min';
        return;
      }
      if (!preview && !origin) {
        status.textContent = 'Add a starting location in the event editor for directions.';
        return;
      }
      calculate.disabled = directions.disabled = true;
      try {
        if (!open || !route) {
          status.textContent = 'Checking openrouteservice…';
          route = preview ? {minutes:selected.minutes || 30,steps:[]} : await estimate({...event,origin},routeProfile);
        }
        if (!status.isConnected) return;
        const {minutes, steps} = route;
        const times = plan(event,minutes);
        status.textContent = (preview ? 'Sample · ' : '') + minutes + ' min · Leave ' + planTime(times.departure);
        if (!preview) update?.(times, minutes);
        if (!open) return;
        if (!steps.length && !preview) {
          status.textContent += ' · No directions available.';
          return;
        }
        const {title,destination,start,end} = event;
        planner.temporary.setItem('arrivio.directions', JSON.stringify({
          title,destination,start,end,transport,minutes,steps,times,preview,
          from:location.pathname.split('/').pop() + location.search + location.hash
        }));
        location.assign('directions.html');
      } catch (error) {
        status.textContent = message(error,'Route unavailable. Check the addresses and try again.');
      } finally { calculate.disabled = directions.disabled = false; }
    }
    const calculate = button('Estimate · ' + transport, () => load(false));
    const directions = button('Directions', () => load(true));
    box.append(calculate,directions,status);
    return box;
  }
  return {get enabled(){return Boolean(orsConfig.key());}, attach, search, panel, button, mode, plan};
})();
