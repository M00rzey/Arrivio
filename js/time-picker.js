(() => {
  const picker = document.querySelector('#time-picker');
  const group = picker.querySelector('.wheels');
  const triggers = document.querySelectorAll('[data-time]');
  const pad = value => String(value).padStart(2, '0');
  let active;

  function refreshLabel(button) {
    const value = button.form.elements[button.dataset.time].value;
    const label = button.querySelector('time');
    label.dateTime = value;
    label.textContent = value ? eventStore.time(value) : 'Select time';
  }

  function updateTime() {
    const [hour, minute, period] = wheels.map(wheel => wheel.value());
    const field = active.form.elements[active.dataset.time];
    field.value = pad(Number(hour) % 12 + (period === 'PM' ? 12 : 0)) + ':' + minute;
    refreshLabel(active);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function createWheel(name, values, loop) {
    const wheel = document.createElement('div');
    wheel.className = 'wheel';
    wheel.tabIndex = 0;
    wheel.setAttribute('role', 'spinbutton');
    wheel.setAttribute('aria-label', name);
    wheel.setAttribute('aria-valuemin', name === 'Hour' ? '1' : '0');
    wheel.setAttribute('aria-valuemax', name === 'AM or PM' ? '1' : values.at(-1));
    group.append(wheel);

    // Extra cycles let the hour and minute columns scroll through 12 and 00.
    const count = values.length;
    const middle = loop ? count * 2 : 0;
    let selected;
    const rows = Array.from({length: loop ? count * 5 : count}, (_, index) => {
      const row = document.createElement('div');
      row.textContent = values[index % count];
      row.setAttribute('aria-hidden', 'true');
      row.addEventListener('click', () => move(index));
      wheel.append(row);
      return row;
    });
    const height = () => rows[0].offsetHeight;
    function select(index) {
      if (index === selected) return;
      rows[selected]?.classList.remove('selected');
      selected = index;
      rows[index].classList.add('selected');
      const value = rows[index].textContent;
      wheel.setAttribute('aria-valuenow', name === 'AM or PM' ? index : Number(value));
      wheel.setAttribute('aria-valuetext', value);
    }
    function move(index) {
      index = Math.max(0, Math.min(rows.length - 1, index));
      wheel.scrollTop = index * height();
      select(index);
      updateTime();
    }
    wheel.addEventListener('scroll', () => {
      if (picker.hidden) return;
      const index = Math.max(0, Math.min(rows.length - 1, Math.round(wheel.scrollTop / height())));
      if (selected !== index) {
        select(index);
        updateTime();
      }
    });
    wheel.addEventListener('scrollend', () => {
      if (loop && !picker.hidden && (selected < count || selected >= count * 4)) {
        move(middle + selected % count);
      }
    });
    wheel.addEventListener('keydown', event => {
      if (!['ArrowUp','ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      move(selected + (event.key === 'ArrowDown' ? 1 : -1));
    });
    return {
      value: () => rows[selected].textContent,
      set(value) {
        select(middle + values.indexOf(value));
        wheel.scrollTop = selected * height();
      }
    };
  }

  function close() {
    picker.hidden = true;
    active.setAttribute('aria-expanded', 'false');
    active.focus({preventScroll: true});
    active = null;
  }

  let wheels;
  function open(button) {
    if (active === button) return close();
    active?.setAttribute('aria-expanded','false');
    active = button;
    button.setAttribute('aria-expanded','true');
    picker.hidden = false;
    picker.querySelector('strong').textContent = button.dataset.time === 'start' ? 'Start time' : 'End time';
    const field = button.form.elements[button.dataset.time];
    const [hour,minute] = (field.value || '08:00').split(':').map(Number);
    const minutes = Array.from({length:12}, (_,i) => i * 5);
    // Preserve older events with minute values between five-minute steps.
    if (minute % 5) minutes.push(minute);
    group.replaceChildren();
    wheels = [
      createWheel('Hour', Array.from({length:12}, (_,i) => String(i+1)), true),
      createWheel('Minute', minutes.sort((a,b) => a-b).map(pad), true),
      createWheel('AM or PM', ['AM','PM'], false)
    ];
    wheels[0].set(String(hour % 12 || 12));
    wheels[1].set(pad(minute));
    wheels[2].set(hour < 12 ? 'AM' : 'PM');
    if (!field.value) updateTime();
    picker.scrollIntoView({block:'nearest'});
  }
  triggers.forEach(button => {
    refreshLabel(button);
    button.addEventListener('click', () => open(button));
  });
  picker.querySelector('button').addEventListener('click', close);
  document.addEventListener('keydown', event => {
    if (active && event.key === 'Escape') close();
  });
})();
