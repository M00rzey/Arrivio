// A local prototype account has its own planner data. Existing guest data stays separate.
const planner = (() => {
  const remembered = 'arrivioAccount:remember';
  const session = 'arrivioAccount:session';
  const record = email => 'arrivioAccount:user:' + email;
  function current() {
    try {
      const email = sessionStorage.getItem(session) || localStorage.getItem(remembered);
      if (!email) return null;
      const account = JSON.parse(localStorage.getItem(record(email)));
      return account && {email,id:account.id};
    } catch { return null; }
  }
  const user = current();
  const prefix = user ? 'arrivioAccount:data:' + user.id + ':' : '';
  function scope(store) {
    return {
      getItem: key => store().getItem(prefix + key),
      setItem: (key,value) => store().setItem(prefix + key,value),
      removeItem: key => store().removeItem(prefix + key),
      keys: () => Object.keys(store()).filter(k => k.startsWith(prefix+'arrivio.')).map(k=>k.slice(prefix.length))
    };
  }
  const data = scope(()=>localStorage);
  const temporary = scope(()=>sessionStorage);
  const preferences = user ? data : temporary;
  function signOut() {
    sessionStorage.removeItem(session);
    if (user && localStorage.getItem(remembered) === user.email) localStorage.removeItem(remembered);
  }
  function signIn(email,remember) {
    sessionStorage.setItem(session,email);
    if (remember) localStorage.setItem(remembered,email);
    else localStorage.removeItem(remembered);
  }
  function erase() {
    for (const store of [data,temporary]) {
      for (const key of store.keys()) store.removeItem(key);
    }
    if (user) {
      signOut();
      localStorage.removeItem(record(user.email));
    }
  }
  function checkAccount() {
    if (current()?.id !== user?.id) location.reload();
  }
  window.addEventListener('pageshow',e=>{ if (e.persisted) checkAccount(); });
  window.addEventListener('storage',e=>{
    if (!e.key || e.key===remembered || (user && e.key===record(user.email))) checkAccount();
  });
  if (user && /\/(index\.html)?$/.test(location.pathname)) location.replace('pages/home.html');
  return {user,record,signIn,signOut,erase,data,preferences,temporary,prefix};
})();
