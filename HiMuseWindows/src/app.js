'use strict';
const $ = (s) => document.querySelector(s);
const MAX_SLOT = 50;
const CAT_LABEL = { muse: 'Akun Muse', social: 'Media Sosial', agent: 'Agent AI' };
let state = load();
let currentCat = 'muse';
let editingId = null;
let formPhoto = '';
let talkRoom = 'muse';
let activeIds = [];
let statusMap = {}; // id -> kerja|santai|offline
let splitIds = [];
let vpnState = { connected: false, name: '', ip: '', error: '' };
let vpnBusy = false;

// Kunci localStorage 'himuse' dipertahankan dari versi lama agar data akun tidak hilang.
function load() {
  try {
    const s = JSON.parse(localStorage.getItem('himuse') || '{}');
    return { accounts: s.accounts || [], talks: s.talks || { muse: [], agent: [] },
      vless: s.vless || [], settings: s.settings || { name: 'HiMuse', theme: '#2fe6c8' } };
  } catch (e) { return { accounts: [], talks: { muse: [], agent: [] }, vless: [], settings: { name: 'HiMuse', theme: '#2fe6c8' } }; }
}
function save() {
  try { localStorage.setItem('himuse', JSON.stringify(state)); }
  catch (e) { toast('Penyimpanan penuh. Kecilkan foto akun lalu simpan lagi.'); }
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', 3000); }
function esc(s) { return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmtTime(ts) { if (!ts) return 'belum pernah dibuka'; const d = new Date(ts);
  return 'Terakhir aktif ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.') + ' • ' + d.toLocaleDateString('id-ID'); }
function avaHtml(a) { return a.photo ? `<img src="${esc(a.photo)}" alt="">` : esc((a.name || '?').slice(0, 1).toUpperCase()); }
function statusOf(id) {
  if (statusMap[id]) return statusMap[id];
  if (splitIds.includes(id)) return 'santai';
  return activeIds.includes(id) ? 'santai' : 'offline';
}
const ST_LABEL = { kerja: '● Kerja', santai: '● Santai', offline: '○ Offline' };

// ---------- Navigasi ----------
function go(view) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('on', v.id === 'view-' + view));
  document.querySelectorAll('.nav > div').forEach((n) => n.classList.toggle('on', n.dataset.view === view));
  if (view === 'kantor') renderOffice();
  if (view === 'broadcast') { renderBroadcastChecks(); renderTalk(); }
  if (view === 'monitor') renderMonitor();
  if (view === 'sesi') renderSessions();
  if (view === 'fitur') renderVless();
  window.scrollTo(0, 0);
}
document.querySelectorAll('.nav > div').forEach((n) => n.onclick = () => go(n.dataset.view));
document.querySelectorAll('[data-go]').forEach((el) => el.onclick = () => go(el.dataset.go));
document.querySelectorAll('[data-talk]').forEach((el) => el.onclick = () => {
  talkRoom = el.dataset.talk;
  $('#talkTitle').textContent = talkRoom === 'muse' ? 'Muse Talk' : 'Agent Talk';
  go('broadcast');
});
$('#btnMenu').onclick = () => go('pengaturan');
$('#btnBell').onclick = () => { $('#bellBadge').style.display = 'none'; toast('Tidak ada notifikasi baru.'); };
$('#btnSearch').onclick = () => {
  const row = $('#searchRow');
  row.style.display = row.style.display === 'block' ? 'none' : 'block';
  if (row.style.display === 'block') $('#search').focus();
};

// ---------- Akun ----------
function renderAccounts() {
  const q = ($('#search').value || '').toLowerCase();
  const list = state.accounts.filter((a) => a.cat === currentCat && a.name.toLowerCase().includes(q));
  $('#listTitle').textContent = CAT_LABEL[currentCat];
  $('#cardCount').textContent = list.length + ' kartu';
  $('#accountList').innerHTML = list.length ? list.map((a) => `
    <div class="glass card" data-card="${a.id}">
      <div class="ava">${avaHtml(a)}</div>
      <div><h3>${esc(a.name)}</h3><p>${statusOf(a.id) !== 'offline' ? '<span class="st-' + statusOf(a.id) + '">' + ST_LABEL[statusOf(a.id)] + '</span>' : '○ ' + fmtTime(a.lastActive)}</p></div>
      <div class="dots" data-dots="${a.id}" title="Menu"><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg></div>
    </div>`).join('') : '<div class="glass empty">Belum ada akun di tab ini. Tekan “＋ Tambah Akun”.</div>';
  document.querySelectorAll('[data-card]').forEach((c) => c.onclick = (e) => {
    if (e.target.closest('[data-dots]') || e.target.closest('.menu')) return;
    openAccount(c.dataset.card);
  });
  document.querySelectorAll('[data-dots]').forEach((d) => d.onclick = (e) => { e.stopPropagation(); toggleMenu(d); });
  renderSlots();
}
function closeMenus() { document.querySelectorAll('.menu').forEach((m) => m.remove()); }
document.addEventListener('click', (e) => { if (!e.target.closest('.menu') && !e.target.closest('[data-dots]')) closeMenus(); });
function toggleMenu(dotsEl) {
  const id = dotsEl.dataset.dots;
  const card = dotsEl.closest('.card');
  const wasOpen = card.querySelector('.menu');
  closeMenus();
  if (wasOpen) return;
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.innerHTML = '<div data-m="open">Buka</div><div data-m="edit">Edit</div><div data-m="del" class="del">Hapus</div>';
  card.appendChild(menu);
  menu.querySelectorAll('[data-m]').forEach((item) => item.onclick = (e) => {
    e.stopPropagation(); closeMenus();
    if (item.dataset.m === 'open') openAccount(id);
    if (item.dataset.m === 'edit') editAccount(id);
    if (item.dataset.m === 'del') deleteAccount(id);
  });
}
function deleteAccount(id) {
  const a = state.accounts.find((x) => x.id === id);
  if (a && confirm('Hapus slot akun "' + a.name + '"? Sesi login tersimpannya tidak ikut terhapus otomatis.')) {
    state.accounts = state.accounts.filter((x) => x.id !== a.id);
    save(); renderAll(); toast('Akun dihapus.');
  }
}
function renderSlots() {
  const used = state.accounts.length;
  $('#slotPct').textContent = Math.round(used / MAX_SLOT * 100) + '%';
  $('#slotText').textContent = used + ' dari ' + MAX_SLOT + ' slot';
  $('#lgUsed').textContent = 'Terpakai ' + used;
  $('#lgFree').textContent = 'Tersedia ' + (MAX_SLOT - used);
  $('#donutArc').style.strokeDashoffset = String(339 - 339 * used / MAX_SLOT);
}
document.querySelectorAll('.tab').forEach((t) => t.onclick = () => {
  currentCat = t.dataset.cat;
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
  renderAccounts();
});
$('#search').oninput = renderAccounts;

// Form akun + foto file
function setFormPhoto(dataUrl, nameForInitial) {
  formPhoto = dataUrl || '';
  $('#photoPrev').innerHTML = formPhoto
    ? `<img src="${esc(formPhoto)}" alt="">`
    : esc((nameForInitial || $('#fName').value || '?').slice(0, 1).toUpperCase());
}
function openForm() { $('#accountForm').style.display = 'block'; $('#accountForm').scrollIntoView({ behavior: 'smooth' }); }
$('#btnAdd').onclick = () => {
  if (state.accounts.length >= MAX_SLOT) return toast('Slot penuh: maksimal ' + MAX_SLOT + ' akun.');
  editingId = null; $('#formTitle').textContent = 'Tambah Akun';
  $('#fName').value = ''; $('#fUrl').value = 'https://muse.ai'; $('#fCat').value = currentCat; $('#fPhoto').value = '';
  setFormPhoto('', '?'); openForm();
};
function editAccount(id) {
  const a = state.accounts.find((x) => x.id === id); if (!a) return;
  editingId = id; $('#formTitle').textContent = 'Edit Akun';
  $('#fName').value = a.name; $('#fUrl').value = a.url; $('#fCat').value = a.cat;
  const isData = (a.photo || '').startsWith('data:');
  $('#fPhoto').value = isData ? '' : (a.photo || '');
  setFormPhoto(isData ? a.photo : '', a.name);
  if (!isData && a.photo) $('#photoPrev').innerHTML = `<img src="${esc(a.photo)}" alt="">`;
  openForm();
}
$('#btnPhotoFile').onclick = () => $('#fPhotoFile').click();
$('#btnPhotoClear').onclick = () => { setFormPhoto('', ''); $('#fPhoto').value = ''; };
$('#fPhotoFile').onchange = () => {
  const file = $('#fPhotoFile').files[0];
  if (!file) return;
  if (!/^image\/(jpeg|png)$/.test(file.type)) return toast('Foto harus JPG atau PNG.');
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      // Kecilkan ke maks 256px agar localStorage tidak penuh, tetap persisten.
      const scale = Math.min(1, 256 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      setFormPhoto(canvas.toDataURL('image/jpeg', 0.85), '');
      $('#fPhoto').value = '';
      toast('Foto siap, tekan Simpan.');
    };
    img.onerror = () => toast('File foto tidak bisa dibaca.');
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
};
$('#fName').oninput = () => { if (!formPhoto && !$('#fPhoto').value.trim()) setFormPhoto('', ''); };
$('#btnCancel').onclick = () => $('#accountForm').style.display = 'none';
$('#btnSave').onclick = () => {
  const name = $('#fName').value.trim(); if (!name) return toast('Nama akun wajib diisi.');
  let url = $('#fUrl').value.trim() || 'https://muse.ai';
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const photo = formPhoto || $('#fPhoto').value.trim();
  const data = { name, url, cat: $('#fCat').value, photo };
  if (editingId) Object.assign(state.accounts.find((a) => a.id === editingId), data);
  else {
    if (state.accounts.length >= MAX_SLOT) return toast('Slot penuh: maksimal ' + MAX_SLOT + ' akun.');
    state.accounts.push({ id: 'a' + Date.now().toString(36), lastActive: null, ...data });
  }
  save(); $('#accountForm').style.display = 'none'; renderAll(); registerAccounts();
  toast('Akun tersimpan. Nama/foto berubah tanpa login ulang.');
};
async function openAccount(id) {
  const a = state.accounts.find((x) => x.id === id); if (!a) return;
  a.lastActive = Date.now(); save();
  if (window.himuse) { const r = await window.himuse.openAccount(a); activeIds = r.active || []; }
  else window.open(a.url, '_blank');
  renderAccounts(); renderOffice();
  toast('Membuka ' + a.name + ' (sesi terpisah).');
}
function registerAccounts() {
  if (window.himuse) window.himuse.registerAccounts(state.accounts.map((a) => a.id));
}

// ---------- Kantor visual ----------
function renderOffice() {
  const desks = state.accounts.map((a) => {
    const st = statusOf(a.id);
    return `<div class="desk ${st}" data-desk="${a.id}" title="Klik untuk membuka sesi ${esc(a.name)}">
      <div class="ava">${avaHtml(a)}</div><div class="table"></div>
      <div class="nm">${esc(a.name)}</div>
      <div class="st st-${st}">${ST_LABEL[st]}</div>
      <div class="st" style="color:#9fb4ba">${CAT_LABEL[a.cat]}</div>
    </div>`;
  }).join('');
  const empty = state.accounts.length < MAX_SLOT
    ? '<div class="desk emptyDesk" id="deskEmpty"><div><div class="plus">＋</div>Meja kosong<br>Tambah akun</div></div>' : '';
  $('#desks').innerHTML = desks + empty;
  document.querySelectorAll('[data-desk]').forEach((d) => d.onclick = () => openAccount(d.dataset.desk));
  const e = $('#deskEmpty');
  if (e) e.onclick = () => { go('akun'); $('#btnAdd').click(); };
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
  if (!prompt.trim()) return toast('Pesan masih kosong.');
  targets.forEach((a) => a.lastActive = Date.now()); save();
  if (window.himuse) {
    const r = await window.himuse.broadcast({ accounts: targets, prompt });
    toast('Broadcast: ' + r.opened + ' jendela dibuka, pesan tersalin — tempel di tiap jendela.');
  } else {
    await navigator.clipboard.writeText(prompt);
    targets.forEach((a) => window.open(a.url, '_blank'));
    toast('Pesan tersalin, jendela akun dibuka.');
  }
  renderAccounts();
}
$('#btnBroadcast').onclick = () => doBroadcast($('#bcPrompt').value);
function renderTalk() {
  const msgs = state.talks[talkRoom] || [];
  $('#talkMsgs').innerHTML = msgs.length ? msgs.map((m) =>
    `<div class="msg"><small>${esc(m.who)} • ${fmtTime(m.ts)}</small><div>${esc(m.text)}</div></div>`).join('')
    : '<p style="margin-bottom:12px">Ruang bersama masih kosong.</p>';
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

// ---------- Monitor & Sesi & Layar terbagi ----------
function renderMonitor() {
  const by = (c) => state.accounts.filter((a) => a.cat === c).length;
  $('#stats').innerHTML = [
    ['Slot Terpakai', state.accounts.length + '/' + MAX_SLOT],
    ['Akun Muse', by('muse')], ['Media Sosial', by('social')], ['Agent AI', by('agent')],
    ['Sesi Aktif', activeIds.length + splitIds.length],
    ['VPN VLESS', vpnState.connected ? 'Tersambung' : 'Mati']
  ].map(([k, v]) => `<div class="glass stat"><b>${v}</b>${k}</div>`).join('')
  + (vpnState.connected ? `<div class="ok" style="grid-column:1/-1">VPN tersambung${vpnState.name ? ' ke ' + esc(vpnState.name) : ''}${vpnState.ip ? ' • IP keluar ' + esc(vpnState.ip) : ''}</div>` : '');
}
async function renderSessions() {
  if (window.himuse) activeIds = await window.himuse.activeSessions();
  $('#splitChecks').innerHTML = state.accounts.length ? state.accounts.map((a) =>
    `<label><input type="checkbox" class="splitPick" value="${a.id}" ${splitIds.includes(a.id) ? 'checked' : ''}> ${esc(a.name)} <small>(${CAT_LABEL[a.cat]})</small></label>`).join('')
    : '<p>Belum ada akun. Tambahkan dulu di tab Akun.</p>';
  const act = state.accounts.filter((a) => activeIds.includes(a.id));
  $('#sessionList').innerHTML = act.length ? act.map((a) => `
    <div class="glass card"><div class="ava">${avaHtml(a)}</div>
    <div><h3>${esc(a.name)}</h3><p><span class="st-${statusOf(a.id)}">${ST_LABEL[statusOf(a.id)]}</span> • ${esc(a.url)}</p></div>
    <button class="ghost" data-focus="${a.id}" style="margin-left:auto">Fokus</button>
    <button class="danger" data-close="${a.id}">Tutup</button></div>`).join('')
    : '<div class="empty">Tidak ada jendela sesi terbuka. Buka akun dari tab Akun atau Kantor.</div>';
  document.querySelectorAll('[data-focus]').forEach((b) => b.onclick = async () => {
    if (window.himuse) await window.himuse.focusAccount(b.dataset.focus); else openAccount(b.dataset.focus);
  });
  document.querySelectorAll('[data-close]').forEach((b) => b.onclick = async () => {
    if (window.himuse) activeIds = (await window.himuse.closeAccount(b.dataset.close)).active;
    renderSessions(); renderAccounts(); renderOffice();
  });
}
$('#btnSplit').onclick = async () => {
  const ids = [...document.querySelectorAll('.splitPick:checked')].map((c) => c.value);
  if (ids.length < 2 || ids.length > 4) return toast('Pilih 2 sampai 4 akun untuk layar terbagi.');
  splitIds = ids;
  const grid = $('#splitGrid');
  grid.className = 'splitGrid n' + ids.length;
  grid.innerHTML = ids.map((id) => {
    const a = state.accounts.find((x) => x.id === id);
    return `<div class="splitPanel" data-panel="${id}">
      <div class="splitBar"><b>${esc(a.name)}</b>
      <button class="ghost" data-p-reload="${id}">Muat Ulang</button>
      <button class="ghost" data-p-max="${id}">Perbesar</button>
      <button class="danger" data-p-close="${id}">Tutup</button></div>
      <webview src="${esc(a.url)}" partition="persist:himuse-${id}"></webview>
    </div>`;
  }).join('');
  document.body.classList.add('split');
  $('#btnSplitClose').style.display = 'inline-block';
  if (window.himuse) await window.himuse.setSplitMode(true);
  ids.forEach((id) => { const a = state.accounts.find((x) => x.id === id); if (a) a.lastActive = Date.now(); });
  save();
  grid.querySelectorAll('[data-p-reload]').forEach((b) => b.onclick = () => {
    const wv = grid.querySelector(`[data-panel="${b.dataset.pReload}"] webview`);
    if (wv && wv.reload) wv.reload();
  });
  grid.querySelectorAll('[data-p-max]').forEach((b) => b.onclick = () => {
    const panel = grid.querySelector(`[data-panel="${b.dataset.pMax}"]`);
    const was = panel.classList.contains('max');
    grid.querySelectorAll('.splitPanel').forEach((p) => p.classList.remove('max'));
    if (!was) panel.classList.add('max');
    b.textContent = was ? 'Perbesar' : 'Kecilkan';
  });
  grid.querySelectorAll('[data-p-close]').forEach((b) => b.onclick = () => closeSplitPanel(b.dataset.pClose));
  grid.querySelectorAll('webview').forEach((wv) => {
    const id = wv.closest('.splitPanel').dataset.panel;
    wv.addEventListener('focus', () => { statusMap[id] = 'kerja'; renderOffice(); });
    wv.addEventListener('blur', () => { if (splitIds.includes(id)) statusMap[id] = 'santai'; renderOffice(); });
  });
  renderOffice(); renderAccounts();
  toast('Layar terbagi ' + ids.length + ' akun, sesi login sama seperti jendela biasa.');
};
async function closeSplitPanel(id) {
  splitIds = splitIds.filter((x) => x !== id);
  const panel = document.querySelector(`[data-panel="${id}"]`);
  if (panel) panel.remove();
  if (statusMap[id] === 'kerja' || statusMap[id] === 'santai') delete statusMap[id];
  const grid = $('#splitGrid');
  if (splitIds.length) grid.className = 'splitGrid n' + Math.max(2, splitIds.length);
  else await closeSplit();
  renderOffice(); renderAccounts(); renderSessions();
}
async function closeSplit() {
  splitIds = [];
  $('#splitGrid').innerHTML = '';
  document.body.classList.remove('split');
  $('#btnSplitClose').style.display = 'none';
  if (window.himuse) await window.himuse.setSplitMode(false);
  renderOffice(); renderAccounts();
}
$('#btnSplitClose').onclick = closeSplit;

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
function renderVpnStatus() {
  const el = $('#vpnStatus');
  if (vpnBusy) el.innerHTML = '<div class="note">Menyambungkan VPN dan mengetes koneksi nyata…</div>';
  else if (vpnState.connected) el.innerHTML = `<div class="ok">VPN tersambung${vpnState.name ? ' ke ' + esc(vpnState.name) : ''}${vpnState.ip ? ' • IP keluar ' + esc(vpnState.ip) : ''}. Semua sesi akun lewat VPN.</div>`;
  else if (vpnState.error) el.innerHTML = `<div class="err">VPN gagal: ${esc(vpnState.error)}</div>`;
  else el.innerHTML = '<div class="note">VPN mati. Impor link VLESS lalu tekan Connect pada konfigurasinya.</div>';
}
function renderVless() {
  renderVpnStatus();
  $('#vlessList').innerHTML = state.vless.length ? state.vless.map((v) => `
    <div class="glass card" style="cursor:default"><div class="ava">V</div>
    <div><h3>${esc(v.name)}</h3><p>${esc(v.server)}:${v.port} • ${esc(v.security)}/${esc(v.type)} • UUID ${maskUuid(v.uuid)}</p></div>
    <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
    ${vpnState.connected && vpnState.name === v.name
      ? `<button class="danger" data-vdisc="1" ${vpnBusy ? 'disabled' : ''}>Disconnect</button>`
      : `<button data-vconn="${v.id}" ${vpnBusy ? 'disabled' : ''}>Connect</button>`}
    <button class="ghost" data-vcfg="${v.id}">Config</button>
    <button class="danger" data-vdel="${v.id}">Hapus</button></div></div>`).join('')
    : '<div class="empty">Belum ada konfigurasi VLESS.</div>';
  document.querySelectorAll('[data-vdel]').forEach((b) => b.onclick = () => {
    state.vless = state.vless.filter((x) => x.id !== b.dataset.vdel); save(); renderVless(); $('#vlessDetail').innerHTML = '';
  });
  document.querySelectorAll('[data-vcfg]').forEach((b) => b.onclick = () => showVlessConfig(b.dataset.vcfg));
  document.querySelectorAll('[data-vconn]').forEach((b) => b.onclick = () => connectVpn(b.dataset.vconn));
  document.querySelectorAll('[data-vdisc]').forEach((b) => b.onclick = disconnectVpn);
}
async function connectVpn(id) {
  const v = state.vless.find((x) => x.id === id); if (!v) return;
  if (!window.himuse) return toast('Connect VPN hanya berjalan di aplikasi Windows HiMuse.');
  vpnBusy = true; renderVless();
  registerAccounts();
  vpnState = await window.himuse.vpnConnect(v);
  vpnBusy = false; renderVless();
  toast(vpnState.connected ? 'VPN tersambung. IP keluar: ' + (vpnState.ip || '-') : 'VPN gagal: ' + vpnState.error);
}
async function disconnectVpn() {
  if (!window.himuse) return;
  vpnBusy = true; renderVless();
  vpnState = await window.himuse.vpnDisconnect();
  vpnBusy = false; renderVless();
  toast('VPN diputus, sesi akun kembali koneksi biasa.');
}
function showVlessConfig(id) {
  const v = state.vless.find((x) => x.id === id); if (!v) return;
  const json = JSON.stringify(xrayConfig(v), null, 2);
  $('#vlessDetail').innerHTML = `<h3 style="margin:16px 0 8px">Config Xray — ${esc(v.name)}</h3>
    <p style="color:#cfe0e2">UUID disamarkan di tampilan. File unduhan berisi UUID lengkap, simpan baik-baik.</p>
    <pre>${esc(json.replace(v.uuid, maskUuid(v.uuid)))}</pre>
    <button id="btnVlessDownload">Unduh Config JSON</button>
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
$('#btnVpnLocation').onclick = async () => {
  const el = $('#vpnLocation');
  el.innerHTML = '<div class="note">Mengecek lokasi IP keluar…</div>';
  try {
    const r = await fetch('https://ipapi.co/json/', { cache: 'no-store' });
    const d = await r.json();
    const loc = [d.city, d.region, d.country_name].filter(Boolean).join(', ');
    const verdict = vpnState.connected
      ? 'VPN tersambung — lokasi di atas adalah lokasi server VPN kamu.'
      : 'VPN mati — lokasi di atas adalah lokasi aslimu, belum berubah.';
    el.innerHTML = `<div class="${vpnState.connected ? 'ok' : 'note'}">IP keluar: <b>${esc(d.ip || '-')}</b><br>Lokasi: <b>${esc(loc || '-')}</b>${d.org ? '<br>Jaringan: ' + esc(d.org) : ''}<br>${verdict}</div>`;
  } catch (e) {
    el.innerHTML = '<div class="err">Cek lokasi gagal: ' + esc(e.message) + '. Periksa koneksi/VPN lalu coba lagi.</div>';
  }
};
$('#btnVlessImport').onclick = () => {
  try {
    const v = parseVless($('#vlessInput').value);
    state.vless.push(v); save(); $('#vlessInput').value = ''; renderVless();
    toast('VLESS terimpor: ' + v.server + ':' + v.port + '. Tekan Connect untuk menyambungkan.');
  } catch (e) { toast('Link VLESS tidak valid: ' + e.message); }
};

// ---------- Pengaturan ----------
function applySettings() {
  $('#appName').textContent = state.settings.name || 'HiMuse';
  document.documentElement.style.setProperty('--accent', state.settings.theme || '#2fe6c8');
  $('#setName').value = state.settings.name || 'HiMuse';
  $('#setTheme').value = state.settings.theme || '#2fe6c8';
}
$('#btnSettings').onclick = () => {
  state.settings = { name: $('#setName').value.trim() || 'HiMuse', theme: $('#setTheme').value };
  save(); applySettings(); toast('Pengaturan tersimpan.');
};
$('#btnReset').onclick = () => {
  if (confirm('Hapus semua data lokal HiMuse (akun slot, talk, VLESS, pengaturan)? Sesi login tersimpan per akun tidak ikut terhapus.')) {
    localStorage.removeItem('himuse'); state = load(); save(); renderAll(); applySettings(); toast('Data lokal dihapus.');
  }
};

function renderAll() { renderAccounts(); renderOffice(); renderTalk(); renderVless(); }
applySettings(); renderAll(); registerAccounts();
if (window.himuse) {
  window.himuse.activeSessions().then((ids) => { activeIds = ids; renderAccounts(); renderOffice(); });
  window.himuse.vpnStatus().then((s) => { vpnState = s; renderVless(); });
  window.himuse.onSessionStatus((d) => {
    activeIds = d.active || activeIds;
    if (d.status === 'offline') delete statusMap[d.id];
    else statusMap[d.id] = d.status;
    renderAccounts(); renderOffice();
    if ($('#view-sesi').classList.contains('on')) renderSessions();
    if ($('#view-monitor').classList.contains('on')) renderMonitor();
  });
}
