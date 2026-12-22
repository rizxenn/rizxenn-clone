const { app, BrowserWindow, shell, ipcMain, session } = require('electron');
const path = require('path');

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 600,
    backgroundColor: '#0b1020',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webviewTag: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}
// Backup/pulihkan cookie sesi per akun untuk sinkron terenkripsi.
// Cookie hanya berpindah lewat blob terenkripsi password pengguna.
ipcMain.handle('rz:getCookies', async (_e, partition, url) => {
  const ses = session.fromPartition(partition);
  const cookies = await ses.cookies.get({ url });
  return cookies.map(c => ({ name: c.name, value: c.value, domain: c.domain, path: c.path,
    secure: c.secure, httpOnly: c.httpOnly, expirationDate: c.expirationDate }));
});
ipcMain.handle('rz:setCookies', async (_e, partition, url, cookies) => {
  const ses = session.fromPartition(partition);
  let ok = 0;
  for (const c of cookies || []) {
    try {
      await ses.cookies.set({ url, name: c.name, value: c.value, domain: c.domain,
        path: c.path || '/', secure: !!c.secure, httpOnly: !!c.httpOnly,
        expirationDate: c.expirationDate || Math.floor(Date.now() / 1000) + 30 * 86400 });
      ok++;
    } catch {}
  }
  await ses.cookies.flushStore().catch(() => {});
  return ok;
});
// Email sementara dari fake-email.pro, sama seperti FakeMail.java di Android.
// Kunci tertanam sesuai permintaan pemilik; menu "Isi kunci API" bisa menimpanya.
const MAIL_BASE = 'https://api.fake-email.pro/v1/mailboxes';
const MAIL_API_KEY = 'fep_SUsBSXiI8Vv32mlg7iGlCvaKxtXId8vNgBkN5DzRdNg';
ipcMain.handle('rz:mail', async (_e, cmd, args, keyOverride) => {
  const key = String(keyOverride || '').trim() || MAIL_API_KEY;
  if (!key) return { ok: false, body: 'Isi kunci API dulu' };
  let method = 'GET', url = MAIL_BASE;
  const a = Array.isArray(args) ? args : [];
  if (cmd === 'mailnew') method = 'POST';
  else if (cmd === 'mailinbox') url += '/' + encodeURIComponent(a[0] || '') + '/messages';
  else if (cmd === 'mailread') url += '/' + encodeURIComponent(a[0] || '') + '/messages/' + encodeURIComponent(a[1] || '');
  else return { ok: false, body: 'Perintah tidak dikenal' };
  try {
    const r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + key },
      signal: AbortSignal.timeout(20000) });
    const body = await r.text();
    return { ok: r.ok, body: r.ok ? body : 'HTTP ' + r.status + ' ' + body };
  } catch (e) {
    return { ok: false, body: String(e && e.message || e) };
  }
});
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
