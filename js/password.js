function randomHex(size) {
  return Array.from(crypto.getRandomValues(new Uint8Array(size)), b=>b.toString(16).padStart(2,'0')).join('');
}
async function passwordRecord(value, salt=randomHex(16)) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw',encoder.encode(value),'PBKDF2',false,['deriveBits']);
  const result = await crypto.subtle.deriveBits({
    name:'PBKDF2',salt:encoder.encode(salt),iterations:600000,hash:'SHA-256'
  },key,256);
  return {salt,hash:btoa(String.fromCharCode(...new Uint8Array(result)))};
}
async function matches(value,record) {
  return (await passwordRecord(value,record.salt)).hash === record.hash;
}

