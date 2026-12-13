const dayTrigger = document.querySelector('[data-day="choose"]');
const dayPicker = document.createElement('dialog');
dayPicker.id = 'day-picker';
dayPicker.setAttribute('aria-labelledby', 'day-title');
dayPicker.setAttribute('aria-describedby', 'day-description');
dayPicker.innerHTML = `
  <h2 id="day-title">Jump to a day</h2>
  <p id="day-description">Choose a date to see its events.</p>
  <div class="day-options"></div>
  <label>Other date<input type="date"></label>
  <form method="dialog"><button class="quiet">Cancel</button></form>
`;
document.body.append(dayPicker);
const dateField = dayPicker.querySelector('input');
function configureDays(current, records) {
  const dates = new Set([...Object.values(eventStore.days()), current]);
  for (const item of records) if (!item.draft) dates.add(item.date);
  const options = dayPicker.querySelector('.day-options');
  options.replaceChildren();
  for (const day of [...dates].sort()) {
    const link = document.createElement('a');
    const events = eventStore.onDay(records, day);
    const first = events[0];
    const summary = first?.title;
    link.className = 'action secondary';
    link.href = eventStore.scheduleURL(day);
    link.textContent = eventStore.label(day) + ' · ' + (summary || 'No events');
    if (day === current) {
      link.setAttribute('aria-current', 'page');
      link.autofocus = true;
    }
    options.append(link);
  }
  dateField.value = current;
}
dayTrigger.addEventListener('click', () => {
  dayPicker.showModal();
  dayPicker.scrollTop = 0;
});
dayPicker.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (link.hasAttribute('aria-current')) event.preventDefault();
  dayPicker.close();
});
dateField.addEventListener('change', () => {
  if (dateField.value) {
    dayPicker.close();
    location.assign(eventStore.scheduleURL(dateField.value));
  }
});
