'use strict';
const $ = (s) => document.querySelector(s);
const MAX_SLOT = 50;
const CAT_LABEL = { muse: 'Akun Muse', social: 'Media Sosial', agent: 'Agent AI' };
let state = load();
let currentCat = 'muse';
let editingId = null;
let talkRoom = 'muse';
let activeIds = [];

function load() {
  try {
    const s = JSON.parse(localStorage.getItem('himuse') || '{}');
    return { accounts: s.accounts || [], talks: s.talks || { muse: [], agent: [] },
      vless: s.vless || [], settings: s.settings || { name: 'HiMuse', theme: '#2fe6c8' } };
  } catch (e) { return { accounts: [], talks: { muse: [], agent: [] }, vless: [], settings: { name: 'HiMuse', theme: '#2fe6c8' } }; }
}
function save() { localStorage.setItem('himuse', JSON.stringify(state)); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; setTimeout(() => t.style.display = 'none', 2600); }
function esc(s) { return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmtTime(ts) { if (!ts) return 'belum pernah dibuka'; const d = new Date(ts);
  return 'Terakhir aktif ' + d.toLocaleDateString('id-ID') + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); }

// ---------- Navigasi ----------
function go(view) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('on', v.id === 'view-' + view));
  document.querySelectorAll('.nav div').forEach((n) => n.classList.toggle('on', n.dataset.view === view));
  if (view === 'kantor') renderBroadcastChecks();
  if (view === 'monitor') renderMonitor();
  if (view === 'sesi') renderSessions();
  window.scrollTo(0, 0);
}
document.querySelectorAll('.nav div').forEach((n) => n.onclick = () => go(n.dataset.view));
document.querySelectorAll('[data-go]').forEach((el) => el.onclick = () => go(el.dataset.go));
document.querySelectorAll('[data-talk]').forEach((el) => el.onclick = () => {
  talkRoom = el.dataset.talk;
  $('#talkTitle').textContent = talkRoom === 'muse' ? '💬 Muse Talk' : '👥 Agent Talk';
  renderTalk(); go('kantor');
});
$('#btnMenu').onclick = () => go('pengaturan');
$('#btnBell').onclick = () => { $('#bellBadge').style.display = 'none'; toast('Tidak ada notifikasi baru.'); };

// ---------- Akun ----------
function renderAccounts() {
  const q = ($('#search').value || '').toLowerCase();
  const list = state.accounts.filter((a) => a.cat === currentCat && a.name.toLowerCase().includes(q));
  $('#listTitle').textContent = CAT_LABEL[currentCat];
  $('#cardCount').textContent = list.length + ' kartu';
  $('#accountList').innerHTML = list.length ? list.map((a) => `
    <div class="glass card">
      <div class="ava">${a.photo ? `<img src="${esc(a.photo)}" alt="">` : esc(a.name.slice(0, 1).toUpperCase())}</div>
      <div><h3>${esc(a.name)}</h3><p>${activeIds.includes(a.id) ? '🟢 Sesi aktif' : '○ ' + fmtTime(a.lastActive)}</p><p>${esc(a.url)}</p></div>
      <div class="acts">
        <button data-open="${a.id}">Buka</button>
        <button class="ghost" data-edit="${a.id}">⋮ Edit</button>
        <button class="danger" data-del="${a.id}">Hapus</button>
      </div>
    </div>`).join('') : '<div class="glass empty">Belum ada akun di tab ini. Tekan “＋ Tambah Akun”.</div>';
  document.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => openAccount(b.dataset.open));
  document.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => editAccount(b.dataset.edit));
  document.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => {
    const a = state.accounts.find((x) => x.id === b.dataset.del);
    if (a && confirm('Hapus slot akun "' + a.name + '"? Sesi loginnya di jendela terpisah tidak ikut terhapus otomatis.')) {
      state.accounts = state.accounts.filter((x) => x.id !== a.id); save(); renderAll(); toast('Akun dihapus.');
    }
  });
  renderSlots();
}
function renderSlots() {
  const used = state.accounts.length;
  const pct = Math.round(used / MAX_SLOT * 100);
  $('#slotPct').textContent = pct + '%';
  $('#slotText').textContent = used + ' dari ' + MAX_SLOT + ' slot';
  $('#lgUsed').textContent = 'Terpakai ' + used;
  $('#lgFree').textContent = 'Tersedia ' + (MAX_SLOT - used);
  $('#donutArc').style.strokeDashoffset = String(452 - 452 * used / MAX_SLOT);
}
document.querySelectorAll('.tab').forEach((t) => t.onclick = () => {
  currentCat = t.dataset.cat;
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
  renderAccounts();
});
$('#search').oninput = renderAccounts;
$('#btnAdd').onclick = () => {
  if (state.accounts.length >= MAX_SLOT) return toast('Slot penuh: maksimal ' + MAX_SLOT + ' akun.');
  editingId = null; $('#formTitle').textContent = 'Tambah Akun';
  $('#fName').value = ''; $('#fUrl').value = 'https://muse.ai'; $('#fCat').value = currentCat; $('#fPhoto').value = '';
  $('#accountForm').style.display = 'block';
};
function editAccount(id) {
  const a = state.accounts.find((x) => x.id === id); if (!a) return;
  editingId = id; $('#formTitle').textContent = 'Edit Akun';
  $('#fName').value = a.name; $('#fUrl').value = a.url; $('#fCat').value = a.cat; $('#fPhoto').value = a.photo || '';
  $('#accountForm').style.display = 'block';
}
$('#btnCancel').onclick = () => $('#accountForm').style.display = 'none';
$('#btnSave').onclick = () => {
  const name = $('#fName').value.trim(); if (!name) return toast('Nama akun wajib diisi.');
  let url = $('#fUrl').value.trim() || 'https://muse.ai';
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const data = { name, url, cat: $('#fCat').value, photo: $('#fPhoto').value.trim() };
  if (editingId) Object.assign(state.accounts.find((a) => a.id === editingId), data);
  else state.accounts.push({ id: 'a' + Date.now().toString(36), lastActive: null, ...data });
  save(); $('#accountForm').style.display = 'none'; renderAll(); toast('Akun tersimpan.');
};
async function openAccount(id) {
  const a = state.accounts.find((x) => x.id === id); if (!a) return;
  a.lastActive = Date.now(); save();
  if (window.himuse) { const r = await window.himuse.openAccount(a); activeIds = r.active || []; }
  else window.open(a.url, '_blank');
  renderAccounts(); toast('Membuka ' + a.name + ' (sesi terpisah).');
}

// ---------- Broadcast & Talk ----------
function renderBroadcastChecks() {
  $('#bcChecks').innerHTML = state.accounts.length ? state.accounts.map((a) =>
    `<label><input type="checkbox" class="bcPick" value="${a.id}" checked> ${esc(a.name)} <small>(${CAT_LABEL[a.cat]})</small></label>`).join('')
    : '<p>Belum ada akun. Tambahkan dulu di tab Akun.</p>';
}
function pickedAccounts() {
  const ids = [...document.querySelectorAll('.bcPick:checked')].map((c) => c.value);
  return state.accounts.filter((a) => ids.includes(a.id));
}
async function doBroadcast(prompt) {
  const targets = pickedAccounts();
  if (!targets.length) return toast('Pilih minimal satu akun tujuan.');
  if (!prompt.trim()) return toast('Prompt masih kosong.');
  targets.forEach((a) => a.lastActive = Date.now()); save();
  if (window.himuse) { const r = await window.himuse.broadcast({ accounts: targets, prompt }); activeIds = targets.map((a) => a.id); toast('Broadcast: ' + r.opened + ' jendela dibuka, prompt tersalin — tempel di tiap jendela.'); }
  else { await navigator.clipboard.writeText(prompt); targets.forEach((a) => window.open(a.url, '_blank')); toast('Prompt tersalin, jendela akun dibuka.'); }
  renderAccounts();
}
$('#btnBroadcast').onclick = () => doBroadcast($('#bcPrompt').value);
function renderTalk() {
  const msgs = state.talks[talkRoom] || [];
  $('#talkMsgs').innerHTML = msgs.length ? msgs.map((m) =>
    `<div class="msg"><small>${esc(m.who)} • ${fmtTime(m.ts)}</small><div>${esc(m.text)}</div></div>`).join('')
    : '<p style="color:#cfe0e2;margin-bottom:12px">Ruang bersama masih kosong.</p>';
}
$('#btnTalkSend').onclick = () => {
  const text = $('#talkInput').value.trim(); if (!text) return;
  state.talks[talkRoom].push({ who: 'Saya', text, ts: Date.now() });
  $('#talkInput').value = ''; save(); renderTalk();
};
$('#btnTalkBroadcast').onclick = () => {
  const text = $('#talkInput').value.trim(); if (!text) return toast('Pesan masih kosong.');
  state.talks[talkRoom].push({ who: 'Saya', text, ts: Date.now() }); save(); renderTalk();
  doBroadcast(text);
};

// ---------- Monitor & Sesi ----------
function renderMonitor() {
  const by = (c) => state.accounts.filter((a) => a.cat === c).length;
  $('#stats').innerHTML = [
    ['Total Slot Terpakai', state.accounts.length + '/' + MAX_SLOT],
    ['Akun Muse', by('muse')], ['Media Sosial', by('social')], ['Agent AI', by('agent')],
    ['Sesi Aktif', activeIds.length], ['Konfigurasi VLESS', state.vless.length]
  ].map(([k, v]) => `<div class="glass stat"><b>${v}</b>${k}</div>`).join('');
}
async function renderSessions() {
  if (window.himuse) activeIds = await window.himuse.activeSessions();
  const act = state.accounts.filter((a) => activeIds.includes(a.id));
  $('#sessionList').innerHTML = act.length ? act.map((a) => `
    <div class="glass card"><div class="ava">${esc(a.name.slice(0, 1).toUpperCase())}</div>
    <div><h3>${esc(a.name)}</h3><p>🟢 Jendela sesi terbuka • ${esc(a.url)}</p></div>
    <div class="acts"><button class="ghost" data-focus="${a.id}">Fokus</button>
    <button class="danger" data-close="${a.id}">Tutup Sesi</button></div></div>`).join('')
    : '<div class="empty">Tidak ada sesi aktif. Buka akun dari tab Akun.</div>';
  document.querySelectorAll('[data-focus]').forEach((b) => b.onclick = () => openAccount(b.dataset.focus));
  document.querySelectorAll('[data-close]').forEach((b) => b.onclick = async () => {
    if (window.himuse) activeIds = (await window.himuse.closeAccount(b.dataset.close)).active;
    renderSessions(); renderAccounts();
  });
}

// ---------- VPN VLESS ----------
function parseVless(link) {
  const u = new URL(link.trim());
  if (u.protocol !== 'vless:') throw new Error('Link harus diawali vless://');
  const uuid = decodeURIComponent(u.username || '');
  if (!uuid || !u.hostname) throw new Error('UUID/server tidak terbaca dari link.');
  const p = u.searchParams;
  return { id: 'v' + Date.now().toString(36), name: decodeURIComponent(u.hash.slice(1)) || u.hostname,
    uuid, server: u.hostname, port: Number(u.port) || 443,
    security: p.get('security') || 'none', type: p.get('type') || 'tcp',
    flow: p.get('flow') || '', sni: p.get('sni') || p.get('host') || u.hostname,
    path: p.get('path') || '/', host: p.get('host') || '', pbk: p.get('pbk') || '',
    sid: p.get('sid') || '', fp: p.get('fp') || 'chrome', encryption: p.get('encryption') || 'none' };
}
function maskUuid(uuid) { return uuid.length > 10 ? uuid.slice(0, 4) + '••••••••' + uuid.slice(-4) : '••••'; }
function xrayConfig(v) {
  const stream = { network: v.type, security: v.security };
  if (v.security === 'tls') stream.tlsSettings = { serverName: v.sni, fingerprint: v.fp };
  if (v.security === 'reality') stream.realitySettings = { serverName: v.sni, fingerprint: v.fp, publicKey: v.pbk, shortId: v.sid };
  if (v.type === 'ws') stream.wsSettings = { path: v.path, headers: v.host ? { Host: v.host } : {} };
  if (v.type === 'grpc') stream.grpcSettings = { serviceName: v.path.replace(/^\//, '') };
  return {
    log: { loglevel: 'warning' },
    inbounds: [{ tag: 'socks-in', port: 10808, listen: '127.0.0.1', protocol: 'socks', settings: { udp: true } },
               { tag: 'http-in', port: 10809, listen: '127.0.0.1', protocol: 'http' }],
    outbounds: [{ tag: 'proxy', protocol: 'vless',
      settings: { vnext: [{ address: v.server, port: v.port,
        users: [{ id: v.uuid, encryption: v.encryption, flow: v.flow || undefined }] }] },
      streamSettings: stream },
      { tag: 'direct', protocol: 'freedom' }]
  };
}
function renderVless() {
  $('#vlessList').innerHTML = state.vless.map((v) => `
    <div class="glass card"><div class="ava">🛡️</div>
    <div><h3>${esc(v.name)}</h3><p>${esc(v.server)}:${v.port} • ${esc(v.security)}/${esc(v.type)} • UUID ${maskUuid(v.uuid)}</p></div>
    <div class="acts"><button data-vcfg="${v.id}">Lihat Config</button>
    <button class="danger" data-vdel="${v.id}">Hapus</button></div></div>`).join('');
  document.querySelectorAll('[data-vdel]').forEach((b) => b.onclick = () => {
    state.vless = state.vless.filter((x) => x.id !== b.dataset.vdel); save(); renderVless(); $('#vlessDetail').innerHTML = '';
  });
  document.querySelectorAll('[data-vcfg]').forEach((b) => b.onclick = () => showVlessConfig(b.dataset.vcfg));
}
function showVlessConfig(id) {
  const v = state.vless.find((x) => x.id === id); if (!v) return;
  const json = JSON.stringify(xrayConfig(v), null, 2);
  $('#vlessDetail').innerHTML = `<h3 style="margin:16px 0 8px">Config Xray — ${esc(v.name)}</h3>
    <p style="color:#cfe0e2">File ini berisi UUID lengkap, simpan baik-baik. Jalankan dengan core Xray eksternal, misalnya <code>xray run -c himuse-vless.json</code>, lalu pakai proxy 127.0.0.1:10808.</p>
    <pre>${esc(json.replace(v.uuid, maskUuid(v.uuid)))}</pre>
    <button id="btnVlessDownload">⬇ Unduh Config JSON</button>
    <button class="ghost" id="btnVlessCopy">Salin Config</button>`;
  $('#btnVlessDownload').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = 'himuse-vless.json'; a.click(); URL.revokeObjectURL(a.href);
    toast('Config Xray diunduh.');
  };
  $('#btnVlessCopy').onclick = async () => {
    if (window.himuse) await window.himuse.copyText(json); else await navigator.clipboard.writeText(json);
    toast('Config tersalin (berisi UUID lengkap).');
  };
}
$('#btnVlessImport').onclick = () => {
  try {
    const v = parseVless($('#vlessInput').value);
    state.vless.push(v); save(); $('#vlessInput').value = ''; renderVless(); showVlessConfig(v.id);
    toast('VLESS terimpor: ' + v.server + ':' + v.port);
  } catch (e) { toast('Link VLESS tidak valid: ' + e.message); }
};

// ---------- Pengaturan ----------
function applySettings() {
  $('#appName').textContent = state.settings.name || 'HiMuse';
  document.documentElement.style.setProperty('--accent', state.settings.theme);
  document.querySelector('.rule').style.background = state.settings.theme;
  $('#setName').value = state.settings.name || 'HiMuse';
  $('#setTheme').value = state.settings.theme || '#2fe6c8';
}
$('#btnSettings').onclick = () => {
  state.settings = { name: $('#setName').value.trim() || 'HiMuse', theme: $('#setTheme').value };
  save(); applySettings(); toast('Pengaturan tersimpan.');
};
$('#btnReset').onclick = () => {
  if (confirm('Hapus semua data lokal HiMuse (akun slot, talk, VLESS, pengaturan)?')) {
    localStorage.removeItem('himuse'); state = load(); save(); renderAll(); applySettings(); toast('Data lokal dihapus.');
  }
};

function renderAll() { renderAccounts(); renderTalk(); renderVless(); }
applySettings(); renderAll();
if (window.himuse) window.himuse.activeSessions().then((ids) => { activeIds = ids; renderAccounts(); });
