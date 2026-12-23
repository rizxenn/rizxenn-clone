const { app, BrowserWindow, ipcMain, clipboard, shell } = require('electron');
const path = require('path');

const accountWindows = new Map(); // accountId -> BrowserWindow

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1180, height: 820, minWidth: 900, minHeight: 640,
    backgroundColor: '#171233',
    title: 'HiMuse — Kantor Virtual AI-mu',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  return win;
}

function openAccountWindow(account) {
  const existing = accountWindows.get(account.id);
  if (existing && !existing.isDestroyed()) { existing.focus(); return existing; }
  const win = new BrowserWindow({
    width: 1100, height: 800,
    title: 'HiMuse — ' + account.name,
    backgroundColor: '#171233',
    webPreferences: {
      // Sesi login terpisah per akun slot.
      partition: 'persist:himuse-' + account.id,
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadURL(account.url || 'https://muse.ai');
  win.on('closed', () => accountWindows.delete(account.id));
  accountWindows.set(account.id, win);
  return win;
}

app.whenReady().then(createMainWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMainWindow(); });

ipcMain.handle('open-account', (_e, account) => {
  openAccountWindow(account);
  return { ok: true, active: [...accountWindows.keys()] };
});
ipcMain.handle('close-account', (_e, id) => {
  const win = accountWindows.get(id);
  if (win && !win.isDestroyed()) win.close();
  return { ok: true, active: [...accountWindows.keys()] };
});
ipcMain.handle('active-sessions', () => [...accountWindows.keys()]);
ipcMain.handle('broadcast', (_e, payload) => {
  const { accounts, prompt } = payload || {};
  if (prompt) clipboard.writeText(prompt);
  (accounts || []).forEach((a, i) => {
    setTimeout(() => openAccountWindow(a), i * 350);
  });
  return { ok: true, opened: (accounts || []).length, copied: !!prompt };
});
ipcMain.handle('copy-text', (_e, text) => { clipboard.writeText(String(text || '')); return true; });
ipcMain.handle('open-external', (_e, url) => { shell.openExternal(url); return true; });
