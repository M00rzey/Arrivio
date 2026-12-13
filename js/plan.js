function readSetup(key) {
  try {
    return JSON.parse(planner.preferences.getItem('arrivio.' + key)) || {};
  } catch {
    return {};
  }
}

function getMorningPlan(start = 480, travel = 30) {
  const { preparation = 30, breakfast = 15, buffer = 10 } = readSetup('routine');
  const arrival = start - buffer;
  const departure = arrival - travel;
  const wake = departure - preparation - breakfast;
  return { preparation, breakfast, buffer, arrival, departure, wake };
}

function clockTime(minutes) {
  return Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0");
}

function planTime(minutes) {
  const local = ((minutes % 1440) + 1440) % 1440;
  const hour = Math.floor(local/60);
  return (hour % 12 || 12) + ':' + String(local % 60).padStart(2,'0') +
    (hour >= 12 ? ' PM' : ' AM') + (minutes < 0 ? ' (previous day)' : '');
}

function eventRoute(id,date) {
  return readSetup('route.' + new URLSearchParams({event:id,date}));
}

function eventTravel(id,date) {
  return eventRoute(id,date).minutes || 30;
}

// Display-only trip for Home and its route preview. Never added to eventStore.
function homePreviewTrip() {
  return {id:'home-preview',date:eventStore.days().tomorrow,title:'Lecture',
    start:'08:00',destination:'LT12',origin:'Setapak'};
}
