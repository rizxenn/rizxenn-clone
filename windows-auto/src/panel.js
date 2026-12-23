/* Panel samping: email, OTP masuk, username acak, riwayat pemakaian. */
(() => {
S.history = S.history || []; S.otps = S.otps || [];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const jam = t => new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const copy = async (v, label) => { if (!v) return mxToast('Belum ada yang bisa disalin'); await navigator.clipboard.writeText(v); mxToast(label + ' disalin'); };

const side = el('aside'); side.id = 'side';
side.innerHTML = `
<section><h2>Email sementara</h2><div id="pMail" class="big"></div>
  <div class="row"><button id="pNew" class="primary">Buat baru</button><button id="pCopy">Salin</button><button id="pFill">Isi ke halaman</button></div></section>
<section><h2>Kode OTP</h2><div id="pOtp" class="otp" title="Klik untuk menyalin"></div><div id="pOtpInfo" class="note"></div>
  <label class="check"><input type="checkbox" id="pWatch"> Pantau kotak masuk (10 menit)</label></section>
<section><h2>Username</h2><input id="pUser" placeholder="Ketik sendiri atau acak" spellcheck="false">
  <div class="row"><button id="pRand" class="primary">Acak</button><button id="pUserCopy">Salin</button><button id="pUserFill">Isi ke halaman</button></div></section>
<section><h2>Sudah dipakai <span id="pCount"></span></h2><div id="pHist"></div><button id="pClear">Hapus riwayat</button></section>`;
const work = el('div'); work.id = 'work'; view.before(work); work.append(view, side);
const menuBtn = $('#btnMailFloat'); menuBtn.textContent = 'Menu isi otomatis'; side.prepend(menuBtn);
const toggle = el('button', '', 'Panel'); toggle.onclick = () => { side.hidden = !side.hidden; }; $('#toolbar').append(toggle);
$('#btnMail').textContent = 'Kotak masuk';

function render() {
  $('#pMail').textContent = S.mail || 'Belum ada';
  const o = S.otps[0];
  $('#pOtp').textContent = o ? o.code : '– – – – – –';
  $('#pOtpInfo').textContent = o ? `Masuk ${jam(o.at)} di ${o.mail}` : 'Belum ada kode masuk.';
  if (document.activeElement !== $('#pUser')) $('#pUser').value = S.uname || '';
  $('#pCount').textContent = `(${S.history.length})`;
  const box = $('#pHist'); box.textContent = '';
  if (!S.history.length) box.append(el('div', 'note', 'Email yang diisikan ke halaman akan tercatat di sini.'));
  S.history.forEach(h => {
    const b = el('button', 'hist'); b.title = 'Klik untuk menyalin';
    b.append(el('b', '', h.mail), el('span', 'note', `${h.site}, ${jam(h.at)}`));
    b.onclick = () => copy(h.mail, 'Email'); box.append(b);
  });
}
function addHistory(mail) {
  let site = 'situs tidak diketahui';
  try { site = new URL(view.getURL()).hostname; } catch {}
  S.history = [{ mail, site, at: Date.now() }, ...S.history.filter(h => h.mail !== mail || h.site !== site)].slice(0, 100);
  save(); render();
}
const baseRun = mxRun;
mxRun = (kind, value, onlyEmpty, cb) => baseRun(kind, value, onlyEmpty, r => { if (kind === 'email' && r === 'ok') addHistory(value); cb(r); });

function addOtp(id, code, mail) {
  if (!code || S.otps.some(o => o.id === id)) return;
  S.otps = [{ id, code: String(code), mail, at: Date.now() }, ...S.otps].slice(0, 20); save(); render();
  mxToast('Kode OTP masuk: ' + code);
  new Notification('Kode OTP masuk', { body: String(code) });
}
const read = new Set();
const baseCall = mailCall;
mailCall = async (cmd, ...args) => {
  const d = await baseCall(cmd, ...args);
  if (cmd === 'mailinbox') (d.content || []).forEach(m => addOtp(m.id, m.code, args[0]));
  if (cmd === 'mailread') addOtp(args[1], mxCode((d.subject || '') + '\n' + (d.text || '')), args[0]);
  if (cmd === 'mailnew') { setTimeout(render); watch(true); }
  return d;
};

let until = 0, busy = false;
function watch(on) { until = on ? Date.now() + 600000 : 0; $('#pWatch').checked = on; }
setInterval(async () => {
  if (until && Date.now() > until) watch(false);
  if (!until || busy || !S.mail) return;
  busy = true;
  const mail = S.mail;
  try {
    const d = await mailCall('mailinbox', mail);
    for (const m of d.content || []) if (!m.code && !read.has(m.id)) { await mailCall('mailread', mail, m.id); read.add(m.id); }
  } catch (e) { watch(false); mxToast('Pantau OTP berhenti: ' + e.message.slice(0, 80)); }
  busy = false;
}, 10000);

const pick = a => a[Math.floor(Math.random() * a.length)];
const setUser = v => { S.uname = v.trim(); save(); renderProfileBtns(); };
$('#pRand').onclick = () => {
  setUser(pick(['nova','raka','zen','luna','arka','kiro','vega','sora']) + pick(['sky','byte','wave','fox','storm','pixel','leaf']) + Math.floor(100 + Math.random() * 9900));
  $('#pUser').value = S.uname;
};
$('#pUser').oninput = e => setUser(e.target.value);
$('#pUserCopy').onclick = () => copy(S.uname, 'Username');
$('#pUserFill').onclick = () => S.uname ? mxFillUser() : mxToast('Ketik atau acak username dulu');
$('#pNew').onclick = () => $('#mailNew').click();
$('#pCopy').onclick = () => copy(S.mail, 'Email');
$('#pFill').onclick = () => S.mail ? mxFillTemp() : mxToast('Buat email dulu');
$('#pOtp').onclick = () => copy(S.otps[0] && S.otps[0].code, 'Kode');
$('#pWatch').onchange = e => watch(e.target.checked);
let armed = 0;
$('#pClear').onclick = () => {
  if (Date.now() - armed > 4000) { armed = Date.now(); return mxToast('Klik sekali lagi untuk menghapus riwayat'); }
  S.history = []; S.otps = []; save(); render();
};
render();
})();

/* ---------- VPN VLESS ---------- */
(() => {
const s = document.createElement('section');
s.innerHTML = `<h2>VPN VLESS</h2><input id="vLink" type="password" placeholder="Tempel link vless://" spellcheck="false">
<div class="row"><button id="vOn" class="primary">Sambungkan</button><button id="vOff">Putuskan</button></div>
<div id="vState" class="note" role="status">Tidak tersambung.</div>`;
$('#btnMailFloat').after(s);
const state = t => { $('#vState').textContent = t; };
$('#vLink').value = S.vless || '';
$('#vOn').onclick = async () => {
  S.vless = $('#vLink').value.trim(); save();
  if (!S.vless) return state('Tempel link vless:// dulu.');
  $('#vOn').disabled = true; state('Menyambungkan…');
  const r = await window.rzNative.vpnOn(S.vless);
  $('#vOn').disabled = false;
  if (r.ok) { state('Tersambung. IP halaman: ' + r.ip); view.reload(); }
  else state('Gagal: ' + r.error + ' Halaman diblokir sampai kamu tekan Putuskan.');
};
$('#vOff').onclick = async () => { await window.rzNative.vpnOff(); state('Tidak tersambung.'); view.reload(); };
window.rzNative.onVpnDown(() => state('VPN terputus. Sambungkan lagi atau tekan Putuskan.'));
})();
