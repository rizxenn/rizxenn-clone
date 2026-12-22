'use strict';
// Sinkron + backup terenkripsi RizxennClone. Format sama di HP (APK) dan Windows.
// Data dienkripsi AES-GCM dengan kunci dari password pengguna (PBKDF2) di perangkat;
// server hanya menyimpan blob terkunci.
const SYNC_URL = 'https://rizxenn-code.vercel.app/api/sync';
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function syncKey(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function codeHashOf(password) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rizxenn-sync:' + password));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function encryptPayload(password, payload) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await syncKey(password, salt);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key,
    new TextEncoder().encode(JSON.stringify(payload)));
  return { v: 1, salt: b64(salt), iv: b64(iv), data: b64(data) };
}
async function decryptPayload(password, blob) {
  const key = await syncKey(password, unb64(blob.salt));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(blob.iv) }, key, unb64(blob.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
async function syncApi(action, password, extra = {}) {
  const r = await fetch(SYNC_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, codeHash: await codeHashOf(password), ...extra })
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || !d.ok) throw new Error((d && d.message) || 'Server sinkron tidak menjawab');
  return d;
}
