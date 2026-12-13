// All Arrivio pages share scheduled alarms. One playable tab owns the sound.
(() => {
  const assets = new URL('../assets/ringing/', document.currentScript.src);
  let timer, active;

  // Render a complete phrase once so looping does not rely on browser timers.
  let context, source;
  function unlock() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!context || context.state === 'closed') context = new Audio();
      if (context.state !== 'running') context.resume().catch(() => {});
      return context;
    } catch { return null; }
  }

  function phrase(ctx, name) {
    const rate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1,Math.ceil(rate*3.2),rate);
    const samples = buffer.getChannelData(0);
    function note(start,hz,length,volume,endHz=hz) {
      const offset = Math.round(start*rate);
      for (let i=0; i<length*rate && offset+i<samples.length; i++) {
        const t = i/rate;
        const phase = 2*Math.PI*t*(hz+(endHz-hz)*t/(2*length));
        const envelope = Math.min(1,t/.018,(length-t)/.045)*Math.exp(-3*t/length);
        samples[offset+i] += volume*envelope*Math.sin(phase);
      }
    }
    if (name === 'Morning Birds') {
      for (const start of [0,1.3]) {
        note(start,1450,.22,.16,2450);
        note(start+.22,2300,.18,.12,1650);
        note(start+.49,1650,.25,.15,2700);
      }
    } else {
      const bells = name === 'Soft Bells';
      const notes = bells ? [523,659,523,659] : [659,831,988,1319];
      notes.forEach((hz,i) => {
        const start = bells ? [0,.23,1.26,1.49][i] : i*.42;
        note(start,hz,1.45,.26);
        note(start,hz*2.01,.65,bells ? .075 : .03);
        if (bells) note(start,hz*1.008,1.2,.085);
      });
    }
    return buffer;
  }

  // Start the actual media element during Save so it can be reused after the wait.
  const player = new Audio();
  let readyTone, playbackId = 0;
  function toneURL(name) {
    const file = name === 'Morning Birds' ? 'morning-birds' :
      name === 'Soft Bells' ? 'soft-bells' : 'gentle-chime';
    return new URL(file + '.wav',assets).href;
  }
  function prepareTone(name) {
    const id = playbackId;
    readyTone = null;
    player.muted = true;
    player.src = toneURL(name);
    player.loop = false;
    player.play().then(()=>{
      if (id !== playbackId) return;
      readyTone = name;
      player.pause();
    }).catch(()=>{
      // Web Audio remains available when the alarm is due.
    });
  }

  function silence() {
    stopPreview();
    playbackId++;
    player.pause();
    if (!source) return;
    source.stop();
    source.disconnect();
    source = null;
  }

  function play(name,loop) {
    silence();
    const ctx = unlock();
    if (!ctx) return false;
    const sound = ctx.createBufferSource();
    sound.buffer = phrase(ctx,name);
    sound.loop = loop;
    sound.connect(ctx.destination);
    source = sound;
    sound.onended = () => {
      sound.disconnect();
      if (source === sound) source = null;
    };
    sound.start();
    return true;
  }

  const preview = document.querySelector('#preview-sound');
  // Preview uses its own unmuted player so it cannot change the armed alarm.
  let sample;
  function stopPreview() {
    if (!sample) return;
    sample.pause();
    sample = null;
    preview.textContent = 'Preview';
  }
  if (preview) {
    const selector = document.querySelector('#sound');
    preview.onclick = () => {
      if (sample || source) { silence(); return; }
      const name = selector.value;
      const audio = new Audio();
      sample = audio;
      audio.src = toneURL(name);
      audio.muted = false;
      preview.textContent = 'Stop';
      audio.onended = () => { if (sample === audio) stopPreview(); };
      audio.play().catch(() => {
        if (sample !== audio) return;
        stopPreview();
        if (!play(name,false)) {
          preview.textContent = 'Unavailable';
          return;
        }
        preview.textContent = 'Stop';
        const fallback = source;
        fallback.addEventListener('ended', () => {
          if (!sample && !source) preview.textContent = 'Preview';
        });
      });
    };
    selector.addEventListener('change',silence);
  }

  function arm(event) {
    // A tab may be open and in use before an alarm is saved in another tab.
    if (!active && !timer && !event?.isTrusted) return;
    if (!context || context.state !== 'running') unlock();
  }
  // Start the audio session in the original user gesture, before asynchronous work.
  for (const type of ['pointerup','touchend','click','keydown']) {
    document.addEventListener(type,arm,{capture:true,passive:true});
  }
  const alarmPage = new URL('../pages/alarm.html',document.currentScript.src);
  function nextAlarm() {
    return eventStore.alarms().filter(a=>a.enabled).map(alarm=>({
      key:alarm.id,alarm,due:eventStore.dueTime(alarm)
    })).filter(({alarm,due})=> Number.isFinite(due) &&
      (alarm.snoozeUntil || (alarm.savedAt ?? Date.now()) < due+60000));
  }

  function offerAnother(event, date) {
    if (!event || new Date(date+'T'+event.start).getTime() <= Date.now()+60000) return;
    const link = document.createElement('a');
    link.className = 'another-alarm';
    link.textContent = '+ Set another alarm for ' + event.title;
    link.href = alarmPage.href + '?' + new URLSearchParams({event:event.id,date});
    document.querySelector('.another-alarm')?.remove();
    document.body.append(link);
    setTimeout(()=>link.remove(),12000);
  }

  function check() {
    clearTimeout(timer);
    timer = null;
    if (active) return;
    let alarms;
    try { alarms = nextAlarm(); } catch { return; }
    for (const entry of alarms) {
      const wait = entry.due - Date.now();
      if (wait > 0) {
        timer = setTimeout(check, Math.min(wait,60000));
        return;
      }
      const {eventId,date} = entry.alarm;
      let event;
      if (eventId) {
        const records = eventStore.read();
        event = records.find(item => item.id === eventId &&
          eventStore.onDay([item],date).length);
        if (!event || new Date(date+'T'+event.start).getTime() <= Date.now()) continue;
      }
      show(entry,event);
      return;
    }
  }

  function show({key,alarm,due},event) {
    const when = new Date(due);
    const dialog = document.createElement('dialog');
    active = dialog;
    dialog.id = 'ringing';
    dialog.setAttribute('aria-labelledby','ring-title');
    dialog.setAttribute('role','alertdialog');
    dialog.innerHTML = `
      <div class="status" aria-hidden="true">
        9:41<span class="signal"><i></i><i></i><i></i></span>
        <img src="${assets}Wifi.svg" alt=""><span class="battery"></span>
      </div>
      <div class="ring-body">
        <div class="ring-label">Arrivio &nbsp;/&nbsp; Alarm</div>
        <div id="ring-title" tabindex="-1" autofocus>Time to wake up</div>
        <div class="ring-intro">Today’s morning plan is ready.</div>
        <div class="ring-art" aria-hidden="true">
          <img src="${assets}Ellipse.svg" alt="">
          <img src="${assets}Ellipse1.svg" alt="">
          <img src="${assets}Ellipse2.svg" alt="">
          <img src="${assets}Bell.svg" alt="">
        </div>
        <div class="ring-label">Smart alarm is ringing</div>
        <div class="ring-time"></div>
        <div class="ring-sound"></div>
        <div class="ring-caption" role="status"></div>
        <div class="ring-plan">
          <div></div><div></div><div></div>
        </div>
      </div>
      <div class="ring-actions">
        <button type="button">Snooze 5 min</button>
        <button type="button">Stop alarm · I’m awake</button>
      </div>
      <div class="home" aria-hidden="true"></div>`;
    const get = selector => dialog.querySelector(selector);
    get('.ring-time').textContent = planTime(when.getHours()*60 + when.getMinutes());
    get('.ring-sound').textContent = alarm.sound || 'Gentle Chime';
    const [title,prep,trip] = get('.ring-plan').children;
    const [hour,minute] = (event?.start || '08:00').split(':').map(Number);
    const plan = getMorningPlan(hour*60 + minute,eventTravel(alarm.eventId,alarm.date));
    const place = event?.destination;
    title.textContent = event ? [event.title,place,eventStore.label(alarm.date)+', '+eventStore.time(event.start)].filter(Boolean).join(' · ') : 'Manual alarm';
    prep.textContent = 'Prepare + breakfast ' + (plan.preparation+plan.breakfast) + ' min';
    if (event) trip.textContent = 'Leave ' + planTime(plan.departure) + ' · Arrive ' + planTime(plan.arrival);
    else trip.remove();

    const caption = get('.ring-caption');
    let notification, release, queued = false, retry;
    let yieldUntil = 0;
    const channel = navigator.locks && window.BroadcastChannel
      ? new BroadcastChannel(planner.prefix+'arrivio.ringing') : null;
    const controller = new AbortController();
    const originalTitle = document.title;
    document.title = 'Time to wake up · Arrivio';
    const start = event ? new Date(alarm.date+'T'+event.start).getTime() : Infinity;
    const snoozeButton = get('.ring-actions button:first-child');
    function allowSnooze() {
      if (Date.now()+300000 >= start) {
        snoozeButton.disabled = true;
        snoozeButton.textContent = 'Too close to event to snooze';
      }
    }
    allowSnooze();
    const limit = Number.isFinite(start) ? setTimeout(allowSnooze,Math.max(0,start-Date.now()-300000)) : null;
    const expires = Number.isFinite(start) ? setTimeout(()=>finish(false,false),Math.max(0,start-Date.now())) : null;

    function notify() {
      if (!document.hidden || !('Notification' in window) || Notification.permission!=='granted' ||
          planner.data.getItem('arrivio.notify')!=='true') return;
      try {
        notification = new Notification('Time to wake up',{
          body:'Your Arrivio alarm is ringing. Click to open it.',tag:key,requireInteraction:true,silent:context?.state==='running'
        });
        notification.onclick = () => { window.focus(); notification.close(); };
      } catch { /* Some mobile browsers only support service worker notifications. */ }
    }

    const canPlay = () => readyTone && readyTone === alarm.sound || context?.state === 'running';
    // Ask for playback only when this page can actually produce sound.
    // Background tabs stay in the lock queue as a fallback on navigation.
    function preferForeground() {
      if (active !== dialog || !document.hasFocus() || document.hidden ||
          !canPlay()) return;
      yieldUntil = 0;
      clearTimeout(retry);
      channel?.postMessage({key,due});
      updatePlayback();
    }
    if (channel) channel.onmessage = ({data}) => {
      if (data?.key !== key || data.due !== due || document.hasFocus()) return;
      yieldUntil = Date.now() + 350;
      if (release) {
        silence();
        notification?.close();
        release();
      }
    };
    window.addEventListener('focus',preferForeground,{signal:controller.signal});

    // A suspended tab must never hold the sound lock ahead of a playable tab.
    async function ownSound() {
      if (active !== dialog || !canPlay() || Date.now() < yieldUntil) return;
      const current = JSON.parse(planner.data.getItem(key));
      if (!current?.enabled || eventStore.dueTime(current)!==due) {
        cleanup();
        check();
        return;
      }
      const done = new Promise(resolve => { release = resolve; });
      if (readyTone && readyTone === alarm.sound) {
        silence();
        const id = playbackId;
        player.muted = false;
        player.loop = true;
        player.currentTime = 0;
        caption.textContent = 'Starting alarm sound…';
        player.play().then(()=>{
          if (id === playbackId) caption.textContent = 'Alarm sound on';
        }).catch(()=>{
          if (id !== playbackId) return;
          readyTone = null;
          if (context?.state === 'running' && play(alarm.sound,true)) {
            caption.textContent = 'Alarm sound on';
          } else {
            caption.textContent = 'Browser audio unavailable in this tab';
            release?.();
          }
        });
      } else {
        play(alarm.sound,true);
        caption.textContent = 'Alarm sound on';
      }
      notify();
      await done;
      release = null;
    }
    function updatePlayback() {
      if (active !== dialog) return;
      if (!canPlay()) {
        if (release) {
          silence();
          release();
        }
        caption.textContent = 'Browser audio unavailable in this tab';
        return;
      }
      if (queued) return;
      caption.textContent = 'Alarm active in another Arrivio tab';
      const delay = yieldUntil - Date.now();
      if (delay > 0) {
        clearTimeout(retry);
        retry = setTimeout(updatePlayback,delay);
        return;
      }
      queued = true;
      const task = navigator.locks
        ? navigator.locks.request(planner.prefix+'arrivio.ringing',{signal:controller.signal},ownSound)
        : ownSound();
      task.catch(error => {
        if (error.name !== 'AbortError') return ownSound();
      }).finally(()=>{
        queued = false;
        if (active === dialog && canPlay()) updatePlayback();
      });
    }
    function cleanup() {
      clearTimeout(retry);
      channel?.close();
      clearTimeout(limit);
      clearTimeout(expires);
      controller.abort();
      release?.();
      notification?.close();
      if (context) context.onstatechange = null;
      silence();
      document.title = originalTitle;
      dialog.close();
      dialog.remove();
      active = null;
    }
    dialog.cleanup = cleanup;
    dialog.sync = () => {
      const current = JSON.parse(planner.data.getItem(key));
      if (!current?.enabled || eventStore.dueTime(current)!==due) cleanup();
    };
    function finish(snooze,offer=true) {
      if (snooze && Date.now()+300000>=start) return allowSnooze();
      const current = JSON.parse(planner.data.getItem(key));
      if (current?.enabled && eventStore.dueTime(current)===due) {
        if (snooze) {
          current.snoozeUntil = Date.now()+300000;
          planner.data.setItem(key,JSON.stringify(current));
        } else planner.data.removeItem(key);
      }
      cleanup();
      window.dispatchEvent(new Event('arrivio-alarm-result'));
      check();
      if (offer && !snooze && !active) offerAnother(event,alarm.date);
    }
    dialog.oncancel = e => e.preventDefault();
    get('.ring-actions button:first-child').onclick = () => finish(true);
    get('.ring-actions button:last-child').onclick = () => finish(false);
    document.body.append(dialog);
    dialog.showModal();
    const ctx = unlock();
    if (ctx) ctx.onstatechange = () => {
      updatePlayback();
      preferForeground();
    };
    updatePlayback();
    preferForeground();
    if (ctx?.state !== 'running') notify();
    document.addEventListener('visibilitychange',()=>{
      if (release && document.hidden) notify();
      if (!document.hidden) {
        notification?.close();
        preferForeground();
      }
    },{signal:controller.signal});
  }

  window.addEventListener('arrivio-alarm-change',event=>{
    if (active) return;
    silence();
    unlock();
    if (event.detail?.sound) prepareTone(event.detail.sound);
    check();
  });
  window.addEventListener('storage',event=>{
    if (event.key && !event.key.startsWith(planner.prefix+'arrivio.alarm.') && event.key!==planner.prefix+'arrivio.events.v1') return;
    active?.sync();
    check();
    if (timer && !active) unlock();
    window.dispatchEvent(new Event('arrivio-alarm-result'));
  });
  window.addEventListener('pageshow',()=>{
    check();
    // A full page load creates a new audio context. Resume early when allowed.
    if (timer && !active) unlock();
  });
  window.addEventListener('focus',()=>{
    if (active || timer) arm();
    check();
  });
  window.addEventListener('pagehide',()=>{
    clearTimeout(timer);
    silence();
    active?.cleanup();
  });
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) { if (active) unlock(); else check(); } });
})();
