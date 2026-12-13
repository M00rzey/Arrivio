// Local prototype configuration. Values shipped to the browser are visible to users.
const orsConfig = {
  key() {
    const configured = window.ARRIVIO_ORS_KEY?.trim();
    if (configured) return configured;
    // Keep previously connected tabs working during the transition.
    try { return sessionStorage.getItem('arrivio.orsKey') || ''; }
    catch { return ''; }
  }
};
