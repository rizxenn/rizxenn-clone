const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('path');
require('./vpn');

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 820, minWidth: 760, minHeight: 560,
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
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(createWindow);
}
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
