'use strict';
const $ = s => document.querySelector(s);
const KEY = 'rizxenn_windows_v1';
let S = JSON.parse(localStorage.getItem(KEY) || 'null') || {
  accounts: [1,2,3,4,5].map(n => ({ id:'acc'+n, name:'Akun '+n, service:'Muse AI', url:'https://muse.ai', active:true })),
  current: 'acc1', history: []
};
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const views = new Map(); // id -> webview

function ensureView(acc) {
  if (views.has(acc.id)) return views.get(acc.id);
  const w = document.createElement('webview');
  w.setAttribute('partition', 'persist:' + acc.id); // sesi login tiap akun terpisah
  w.setAttribute('allowpopups', '');
  w.src = acc.url;
  w.style.display = 'none';
  w.addEventListener('did-navigate', e => { if (S.current === acc.id) $('#curUrl').textContent = e.url; });
  $('#views').appendChild(w);
  views.set(acc.id, w);
  return w;
}
function renderAccounts() {
  const box = $('#accounts'); box.innerHTML = '';
  for (const a of S.accounts) {
    const d = document.createElement('div');
    d.className = 'acc' + (a.id === S.current ? ' on' : '');
    d.innerHTML = `<div class="av">${a.name.slice(0,1).toUpperCase()}</div>
      <div><b></b><span></span></div>
      <input type="checkbox" ${a.active?'checked':''} title="Ikut Ruang Bersama">
      <button class="del" title="Hapus akun">×</button>`;
    d.querySelector('b').textContent = a.name;
    d.querySelector('span').textContent = a.service;
    d.onclick = e => { if (e.target.tagName !== 'INPUT' && !e.target.classList.contains('del')) openAccount(a.id); };
    d.querySelector('input').onchange = e => { a.active = e.target.checked; save(); renderRoomMembers(); };
    d.querySelector('.del').onclick = () => {
      if (!confirm('Hapus ' + a.name + '? Sesi login akun ini di aplikasi ikut terhapus.')) return;
      const w = views.get(a.id); if (w) { w.remove(); views.delete(a.id); }
      S.accounts = S.accounts.filter(x => x.id !== a.id);
      if (S.current === a.id) S.current = S.accounts[0] && S.accounts[0].id;
      save(); renderAccounts(); if (S.current) openAccount(S.current);
    };
    box.appendChild(d);
  }
  renderRoomMembers();
}
function openAccount(id) {
  S.current = id; save();
  $('#room').hidden = true;
  for (const a of S.accounts) ensureView(a).style.display = a.id === id ? '' : 'none';
  const a = S.accounts.find(x => x.id === id);
  $('#curName').textContent = a ? a.name + ' · ' + a.service : '';
  renderAccounts();
}
const curView = () => views.get(S.current);
$('#btnBack').onclick = () => curView() && curView().goBack();
$('#btnFwd').onclick = () => curView() && curView().goForward();
$('#btnReload').onclick = () => curView() && curView().reload();
$('#btnAdd').onclick = () => { $('#fName').value = 'Akun ' + (S.accounts.length + 1); $('#modal').hidden = false; };
$('#fCancel').onclick = () => $('#modal').hidden = true;
$('#fSave').onclick = () => {
  const sel = $('#fService');
  const url = $('#fUrl').value.trim() || sel.value;
  if (!url) return alert('Isi URL dulu');
  const a = { id:'acc' + Date.now(), name: $('#fName').value.trim() || 'Akun baru',
    service: sel.options[sel.selectedIndex].text, url, active:true };
  S.accounts.push(a); save(); $('#modal').hidden = true; openAccount(a.id);
};

// ---- Ruang Bersama ----
function renderRoomMembers() {
  const act = S.accounts.filter(a => a.active);
  $('#roomMembers').textContent = act.length + ' dari ' + S.accounts.length + ' AI aktif: ' + act.map(a => a.name).join(', ');
}
function addMsg(kind, who, text) {
  const d = document.createElement('div'); d.className = 'msg ' + kind;
  if (who) { const s = document.createElement('small'); s.textContent = who; d.appendChild(s); }
  d.appendChild(document.createTextNode(text));
  if (kind === 'ai') {
    const b = document.createElement('button'); b.textContent = 'Salin';
    b.onclick = () => navigator.clipboard.writeText(text); d.appendChild(document.createElement('br')); d.appendChild(b);
  }
  $('#roomChat').appendChild(d); $('#roomChat').scrollTop = 1e9;
  S.history.push({ kind, who, text }); S.history = S.history.slice(-200); save();
  return d;
}
// Kirim prompt ke satu akun: isi kotak chat situsnya lalu tekan Enter/kirim.
// Selector sama dengan yang terbukti di APK (RoomBroadcast).
async function sendTo(acc, prompt) {
  const w = ensureView(acc);
  const before = await readReply(w).catch(() => '');
  const ok = await w.executeJavaScript(`(() => {
    const sels = ['textarea','[contenteditable="true"]','[role="textbox"]'];
    let el = null;
    for (const s of sels) { const c = [...document.querySelectorAll(s)].filter(e => e.offsetParent !== null); if (c.length) { el = c[c.length-1]; break; } }
    if (!el) return false;
    el.focus();
    document.execCommand('selectAll', false, null);
    document.execCommand('insertText', false, ${JSON.stringify('PROMPT_PLACEHOLDER')});
    el.dispatchEvent(new InputEvent('input', { bubbles:true }));
    return true;
  })()`.replace('PROMPT_PLACEHOLDER', prompt.replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\n/g,'\\n')));
  if (!ok) throw new Error('Kotak chat tidak ditemukan. Buka akun ini dan login dulu.');
  await new Promise(r => setTimeout(r, 400));
  await w.executeJavaScript(`(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => !b.disabled && b.offsetParent !== null);
    const send = btns.find(b => /send|kirim|submit/i.test(b.getAttribute('aria-label') || b.textContent || ''));
    if (send) { send.click(); return 'button'; }
    const el = document.activeElement;
    if (el) el.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', code:'Enter', bubbles:true }));
    return 'enter';
  })()`);
  // Tunggu jawaban baru terbaca (maks ~90 detik, berhenti bila teks stabil).
  let last = '', stable = 0;
  for (let i = 0; i < 45; i++) {
    await new Promise(r => setTimeout(r, 2000));
    const now = await readReply(w).catch(() => '');
    if (now && now !== before) {
      if (now === last) { if (++stable >= 2) return now; } else stable = 0;
      last = now;
    }
  }
  if (last) return last;
  throw new Error('Prompt terkirim, tapi jawabannya tidak terbaca di ruang. Buka sesi akun ini untuk melihatnya.');
}
function readReply(w) {
  return w.executeJavaScript(`(() => {
    const sels = ['[data-testid*="message"]','[class*="message"]','article','[role="article"]','main p'];
    let best = '';
    for (const s of sels) {
      const els = [...document.querySelectorAll(s)].map(e => (e.innerText || '').trim()).filter(t => t.length > 2);
      if (els.length) { const t = els[els.length - 1]; if (t.length > best.length) best = t; }
    }
    return best.slice(0, 8000);
  })()`);
}
$('#btnRoom').onclick = () => {
  $('#room').hidden = false; renderRoomMembers();
  if (!$('#roomChat').children.length) for (const h of S.history) {
    const d = document.createElement('div'); d.className = 'msg ' + h.kind;
    if (h.who) { const s = document.createElement('small'); s.textContent = h.who; d.appendChild(s); }
    d.appendChild(document.createTextNode(h.text)); $('#roomChat').appendChild(d);
  }
};
$('#btnCloseRoom').onclick = () => { $('#room').hidden = true; };
$('#btnSend').onclick = async () => {
  const prompt = $('#roomPrompt').value.trim(); if (!prompt) return;
  const act = S.accounts.filter(a => a.active);
  if (!act.length) return alert('Tidak ada akun aktif. Centang akun di sebelah kiri dulu.');
  const mode = document.querySelector('input[name="mode"]:checked').value;
  $('#roomPrompt').value = ''; $('#btnSend').disabled = true;
  addMsg('me', '', prompt);
  try {
    if (mode === 'paralel') {
      await Promise.all(act.map(async a => {
        try { addMsg('ai', a.name, await sendTo(a, prompt)); }
        catch (e) { addMsg('ai', a.name, 'Gagal: ' + e.message); }
      }));
    } else if (mode === 'tim') {
      // Mode Tim: akun aktif pertama koordinator/pembimbing, sisanya karyawan pr.social.
      // Koordinator membagi tugas, karyawan mengerjakan, koordinator mengecek hasil
      // dan tugas yang belum selesai. Karyawan baru dibimbing onboarding dulu.
      const coord = act[0], workers = act.slice(1);
      if (!workers.length) throw new Error('Mode Tim butuh minimal 2 akun aktif: 1 koordinator + 1 karyawan pr.social.');
      const teamList = workers.map((w, i) => (i + 1) + '. ' + w.name + ' — Karyawan pr.social').join('\n');
      const coordPrompt = 'Kamu Koordinator sekaligus Pembimbing Tim pr.social RIZXENN. ' +
        'Karyawanmu:\n' + teamList + '\n\nPerintah pemilik: ' + prompt + '\n\n' +
        'Aturan pemilik: karyawan baru fokus pasti pr.social, tidak langsung kerja (kenalan, siapkan akun miliknya sendiri dengan panduan, belajar aturan, tugas latihan, kamu cek, baru siap kerja). ' +
        'Aturan pemilik (skill pr.social): hanya kerjakan tugas bayaran >= $0,0020, hanya Instagram kecuali pemilik bilang platform lain. Kalau hanya ada 2 tugas yang memenuhi syarat atau tidak ada sama sekali, berhenti dan tutup browser. Urutan bayaran tertinggi dulu (Comment, lalu Follow, lalu Like); Like $0,001 tidak dikerjakan. Jangan bot otomatis Follow/Like/Comment pakai cookie, jangan multi-akun untuk tugas yang sama, jangan tugas massal tanpa jeda (akun pernah dibatasi). Simpan bukti screenshot bila diminta. Laporkan akun yang diikuti/disukai dan hitungan: dikirim verifikasi, dibayar, ditinjau.\n' +
        'Balas HANYA pembagian tugas, satu baris per karyawan dengan format persis: NAMA: tugasnya. Tanpa pembuka/penutup.';
      addMsg('ai', 'Koordinator membagi tugas...', 'Mengirim perintah ke ' + coord.name + ' sebagai koordinator.');
      const plan = await sendTo(coord, coordPrompt);
      addMsg('ai', coord.name + ' (Koordinator)', plan);
      const results = [];
      for (const w of workers) {
        const line = plan.split('\n').find(l => l.toLowerCase().includes(w.name.toLowerCase()));
        const task = line ? line.slice(line.indexOf(':') + 1).trim() : prompt;
        const workerPrompt = 'Kamu Karyawan pr.social di Tim RIZXENN, dibimbing koordinator. Fokusmu pasti pr.social. ' +
          'Kalau kamu karyawan baru, laporkan tahap onboarding-mu dulu dan jangan langsung mengerjakan tugas besar. ' +
          'Aturan pemilik (skill pr.social): hanya kerjakan tugas bayaran >= $0,0020, hanya Instagram kecuali pemilik bilang platform lain. Kalau hanya ada 2 tugas yang memenuhi syarat atau tidak ada sama sekali, berhenti dan tutup browser. Urutan bayaran tertinggi dulu (Comment, lalu Follow, lalu Like); Like $0,001 tidak dikerjakan. Jangan bot otomatis Follow/Like/Comment pakai cookie, jangan multi-akun untuk tugas yang sama, jangan tugas massal tanpa jeda (akun pernah dibatasi). Simpan bukti screenshot bila diminta. Laporkan akun yang diikuti/disukai dan hitungan: dikirim verifikasi, dibayar, ditinjau.\n\nTugas dari koordinator: ' + task +
          '\n\nLaporkan: selesai apa, buktinya apa, yang belum selesai apa.';
        try { const r = await sendTo(w, workerPrompt); addMsg('ai', w.name + ' (Karyawan pr.social)', r); results.push(w.name + ':\n' + r); }
        catch (e) { addMsg('ai', w.name + ' (Karyawan pr.social)', 'Gagal: ' + e.message); results.push(w.name + ': GAGAL ' + e.message); }
      }
      const checkPrompt = 'Kamu Koordinator Tim pr.social RIZXENN. Ini laporan karyawanmu:\n\n' + results.join('\n\n') +
        '\n\nCek pekerjaan mereka. Balas laporan akhir untuk pemilik: 1) yang sudah selesai, 2) yang belum selesai dan siapa yang mengerjakan lanjutannya, ' +
        '3) karyawan baru tahap onboarding-nya sampai mana, 4) keputusan apa yang butuh pemilik. Singkat dan jelas.';
      addMsg('ai', coord.name + ' (Koordinator mengecek)', await sendTo(coord, checkPrompt));
    } else { // bergiliran: jawaban sebelumnya diteruskan ke akun berikutnya
      let prev = '';
      for (const a of act) {
        const p = prev ? prompt + '\n\nJawaban AI sebelumnya:\n' + prev + '\n\nLanjutkan / tanggapi jawaban itu.' : prompt;
        try { prev = await sendTo(a, p); addMsg('ai', a.name, prev); }
        catch (e) { addMsg('ai', a.name, 'Gagal: ' + e.message); }
      }
    }
  } finally { $('#btnSend').disabled = false; }
};
// Mode Tim: tampilkan panel + checklist onboarding karyawan pr.social
const ONBOARDING = ['Kenalan, nama dicatat, fokus dikunci pr.social','Siapkan akun pr.social miliknya sendiri dengan panduan koordinator',
  'Lengkapi profil pr.social','Hubungkan akun sosial miliknya sendiri sampai status Bekerja',
  'Belajar aturan skill pr.social: hanya tugas >= $0,0020, Instagram saja, berhenti bila hanya 2/tidak ada tugas memenuhi syarat, tanpa bot cookie','Tugas latihan kecil, hasil dicek koordinator','Siap kerja'];
function renderTeam() {
  const tim = document.querySelector('input[name="mode"]:checked').value === 'tim';
  $('#teamPanel').hidden = !tim;
  if (!tim) return;
  const act = S.accounts.filter(a => a.active);
  $('#teamChecklist').innerHTML = act.map((a, i) =>
    '<div><b>' + a.name + '</b> — ' + (i === 0 ? 'Koordinator/Pembimbing' : 'Karyawan pr.social') + '</div>').join('') +
    '<div style="margin-top:6px;color:#93a4d4">Onboarding karyawan baru: ' + ONBOARDING.map((s, i) => (i + 1) + '. ' + s).join(' → ') + '</div>';
}
document.querySelectorAll('input[name="mode"]').forEach(r => r.onchange = renderTeam);
renderAccounts();
if (S.current) openAccount(S.current);

// ---- Sinkron + Backup terenkripsi (HP <-> Windows) ----
$('#btnSync').onclick = () => { $('#syncModal').hidden = false; };
$('#syncClose').onclick = () => { $('#syncModal').hidden = true; };
const syncStatus = m => { $('#syncStatus').textContent = m; };
$('#syncPush').onclick = async () => {
  const pass = $('#syncPass').value;
  if (pass.length < 6) return syncStatus('Password minimal 6 karakter.');
  syncStatus('Membackup...');
  try {
    const cookies = {};
    for (const a of S.accounts) {
      try { cookies[a.id] = await window.rzNative.getCookies('persist:' + a.id, a.url); } catch { cookies[a.id] = []; }
    }
    const payload = { accounts: S.accounts, history: S.history, cookies, device: 'windows' };
    const blob = await encryptPayload(pass, payload);
    await syncApi('push', pass, { blob, updatedAt: Date.now() });
    syncStatus('Backup tersimpan. Di HP pakai password yang sama lalu Tarik.');
  } catch (e) { syncStatus('Gagal: ' + e.message); }
};
$('#syncPull').onclick = async () => {
  const pass = $('#syncPass').value;
  if (pass.length < 6) return syncStatus('Password minimal 6 karakter.');
  syncStatus('Menarik data...');
  try {
    const d = await syncApi('pull', pass);
    if (!d.found) return syncStatus('Belum ada backup untuk password ini. Backup dulu dari perangkat lain.');
    const p = await decryptPayload(pass, d.blob).catch(() => { throw new Error('Password salah, backup tidak bisa dibuka.'); });
    if (Array.isArray(p.accounts) && p.accounts.length) {
      for (const a of S.accounts) { const w = views.get(a.id); if (w) { w.remove(); views.delete(a.id); } }
      S.accounts = p.accounts;
      S.current = S.accounts[0].id;
    }
    if (Array.isArray(p.history)) S.history = p.history;
    save();
    let restored = 0;
    for (const a of S.accounts) {
      const list = (p.cookies && p.cookies[a.id]) || [];
      if (list.length) { try { restored += await window.rzNative.setCookies('persist:' + a.id, a.url, list); } catch {} }
    }
    renderAccounts(); openAccount(S.current);
    syncStatus('Data dipulihkan: ' + S.accounts.length + ' akun, ' + restored + ' cookie login. Kalau situs tetap minta login, cookie-nya sudah kedaluwarsa.');
  } catch (e) { syncStatus('Gagal: ' + e.message); }
};

// ---- Email sementara (sama seperti Alat > Email di Android) ----
let mailMessages = [];
const mailStatus = m => { $('#mailStatus').textContent = m; };
function renderMail() {
  $('#mailAddress').textContent = S.mail || 'Belum ada';
  const box = $('#mailList'); box.innerHTML = '';
  mailMessages.forEach((m, i) => {
    const d = document.createElement('div'); d.className = 'mailItem';
    const b = document.createElement('b'); b.textContent = m.subject || '(tanpa judul)';
    const s = document.createElement('span');
    s.textContent = ((m.from && m.from.address) || '') + (m.code ? ' · Kode: ' + m.code : '');
    d.appendChild(b); d.appendChild(s);
    d.onclick = () => readMail(i);
    box.appendChild(d);
  });
}
async function mailCall(cmd, ...args) {
  const r = await window.rzNative.mail(cmd, args, S.mailKey || '');
  if (!r || !r.ok) throw new Error(((r && r.body) || 'Tidak ada jawaban').slice(0, 160));
  try { return JSON.parse(r.body); } catch { return {}; }
}
async function readMail(i) {
  try {
    mailStatus('Memuat pesan…');
    const d = await mailCall('mailread', S.mail, mailMessages[i].id);
    const box = $('#mailRead'); box.hidden = false;
    box.textContent = (d.subject || '(tanpa judul)') + '\n\n' + (d.text || 'Pesan ini tidak punya versi teks.');
    mailStatus('');
  } catch (e) { mailStatus('Gagal: ' + e.message); }
}
$('#btnMail').onclick = () => { $('#mailModal').hidden = false; renderMail(); };
$('#mailClose').onclick = () => { $('#mailModal').hidden = true; };
$('#mailNew').onclick = async () => {
  try {
    mailStatus('Membuat…');
    const d = await mailCall('mailnew');
    S.mail = d.address; mailMessages = []; save();
    $('#mailRead').hidden = true; renderMail(); mailStatus('Email baru dibuat.');
  } catch (e) { mailStatus('Gagal: ' + e.message); }
};
$('#mailCopy').onclick = async () => {
  if (!S.mail) return mailStatus('Buat email dulu.');
  await navigator.clipboard.writeText(S.mail); mailStatus('Alamat disalin.');
};
$('#mailInbox').onclick = async () => {
  if (!S.mail) return mailStatus('Buat email dulu.');
  try {
    mailStatus('Memuat…');
    const d = await mailCall('mailinbox', S.mail);
    mailMessages = d.content || []; renderMail();
    mailStatus(mailMessages.length ? mailMessages.length + ' pesan.' : 'Belum ada pesan.');
  } catch (e) { mailStatus('Gagal: ' + e.message); }
};
$('#mailKey').onclick = () => {
  const k = prompt('Kunci API fake-email.pro (kosongkan untuk pakai kunci tertanam):', S.mailKey || '');
  if (k === null) return;
  S.mailKey = k.trim(); save(); mailStatus(S.mailKey ? 'Kunci disimpan.' : 'Memakai kunci tertanam.');
};
