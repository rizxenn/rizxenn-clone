/* Rizxenn Auto Gmail — browser mini khusus pendaftaran akun.
   Semua fitur ✉ ada di auto.js; berkas ini hanya navigasi + panel email. */
const $ = s => document.querySelector(s);
const KEY = 'rizxenn_auto_gmail_v1';
let S = {};
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { S = {}; }
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const view = $('#view');

function ask(label, value) {
  return new Promise(done => {
    const d = $('#ask'), i = $('#askInput');
    $('#askLabel').textContent = label; i.value = value || ''; d.returnValue = '';
    d.addEventListener('close', () => done(d.returnValue === 'ok' ? i.value : null), { once: true });
    d.showModal(); i.select();
  });
}

function go(raw) {
  let url = String(raw || '').trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = /^[^\s]+\.[a-z]{2,}(?:[\/:?#]|$)/i.test(url)
    ? 'https://' + url : 'https://www.google.com/search?q=' + encodeURIComponent(url);
  view.src = url;
}
$('#addr').addEventListener('keydown', e => { if (e.key === 'Enter') go(e.target.value); });
$('#btnBack').onclick = () => { if (view.canGoBack()) view.goBack(); };
$('#btnFwd').onclick = () => { if (view.canGoForward()) view.goForward(); };
$('#btnReload').onclick = () => view.reload();
view.addEventListener('did-navigate', e => { $('#addr').value = e.url; S.lastUrl = e.url; save(); });
view.addEventListener('did-navigate-in-page', e => { $('#addr').value = e.url; S.lastUrl = e.url; save(); });
view.addEventListener('did-start-loading', () => document.body.classList.add('loading'));
view.addEventListener('did-stop-loading', () => document.body.classList.remove('loading'));
view.addEventListener('did-fail-load', e => {
  if (e.isMainFrame && e.errorCode !== -3) mxToast('Halaman gagal dimuat. Cek alamat atau internet.');
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('#mailModal').hidden = true; $('#mailMenuModal').hidden = true; }
  if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); $('#addr').select(); }
  if (e.key === 'F5') { e.preventDefault(); view.reload(); }
});
go(S.lastUrl || 'https://muse.ai');

// ---- Email sementara (sama seperti panel di RIZXENN Clone Windows) ----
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
$('#mailKey').onclick = async () => {
  const k = await ask('Kunci API fake-email.pro (kosongkan untuk pakai kunci tertanam):', S.mailKey || '');
  if (k === null) return;
  S.mailKey = k.trim(); save(); mailStatus(S.mailKey ? 'Kunci disimpan.' : 'Memakai kunci tertanam.');
};
renderMail();
