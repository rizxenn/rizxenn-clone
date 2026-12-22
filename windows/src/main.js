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
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
