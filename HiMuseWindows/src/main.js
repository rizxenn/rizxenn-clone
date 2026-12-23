'use strict';
const { app, BrowserWindow, ipcMain, clipboard, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const { spawn } = require('child_process');

const accountWindows = new Map(); // accountId -> BrowserWindow
const knownPartitions = new Set(); // account ids whose session partition exists
let mainWindow = null;
let savedBounds = null;

// ---------- VPN VLESS / Xray ----------
const SOCKS_PORT = 10808;
let xrayProc = null;
let vpnState = { connected: false, name: '', ip: '', error: '' };

function xrayBinaryPath() {
  const candidates = [
    process.env.HIMUSE_XRAY,
    process.resourcesPath ? path.join(process.resourcesPath, 'xray', 'xray.exe') : '',
    path.join(__dirname, '..', 'xray', 'xray.exe'),
    path.join(__dirname, '..', 'xray', 'xray')
  ].filter(Boolean);
  return candidates.find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } }) || '';
}

function xrayConfig(v) {
  let network = String(v.type || 'tcp').toLowerCase();
  if (network === 'raw') network = 'tcp';
  if (network === 'websocket') network = 'ws';
  const security = String(v.security || 'none').toLowerCase();
  const stream = { network, security };
  if (security === 'tls') stream.tlsSettings = { serverName: v.sni || v.host || v.server, fingerprint: v.fp || 'chrome', allowInsecure: !!v.allowInsecure };
  if (security === 'reality') stream.realitySettings = { serverName: v.sni || v.server, fingerprint: v.fp || 'chrome', publicKey: v.pbk || '', shortId: v.sid || '', spiderX: v.spx || '' };
  if (network === 'ws') stream.wsSettings = { path: v.path || '/', host: v.host || '' };
  if (network === 'grpc') stream.grpcSettings = { serviceName: v.serviceName || String(v.path || '').replace(/^\//, ''), multiMode: v.mode === 'multi' };
  if (network === 'httpupgrade') stream.httpupgradeSettings = { path: v.path || '/', host: v.host || '' };
  if (network === 'xhttp') stream.xhttpSettings = { path: v.path || '/', host: v.host || '', mode: v.mode || 'auto' };
  if (network === 'kcp') stream.kcpSettings = { header: { type: v.headerType || 'none' }, seed: v.seed || '' };
  // flow (xtls-rprx-vision) hanya sah untuk tcp + tls/reality; di luar itu Xray menolak config
  const flowOk = network === 'tcp' && (security === 'tls' || security === 'reality');
  const user = { id: v.uuid, encryption: v.encryption || 'none' };
  if (v.flow && flowOk) user.flow = v.flow;
  return {
    log: { loglevel: 'warning' },
    inbounds: [
      { tag: 'socks-in', port: SOCKS_PORT, listen: '127.0.0.1', protocol: 'socks', settings: { udp: true } },
      { tag: 'http-in', port: 10809, listen: '127.0.0.1', protocol: 'http' }
    ],
    outbounds: [
      { tag: 'proxy', protocol: 'vless',
        settings: Object.assign({ address: v.server, port: Number(v.port) || 443 }, user),
        streamSettings: stream },
      { tag: 'direct', protocol: 'freedom' }
    ]
  };
}

async function applyProxy(enabled) {
  const cfg = enabled
    ? { proxyRules: 'socks5://127.0.0.1:' + SOCKS_PORT, proxyBypassRules: '<local>' }
    : { mode: 'direct' };
  const targets = [session.defaultSession];
  knownPartitions.forEach((id) => targets.push(session.fromPartition('persist:himuse-' + id)));
  await Promise.all(targets.map((s) => s.setProxy(cfg).catch(() => {})));
}

function waitPort(port, timeoutMs) {
  return new Promise((resolve) => {
    const start = Date.now();
    (function tryOnce() {
      const sock = net.connect(port, '127.0.0.1');
      sock.once('connect', () => { sock.destroy(); resolve(true); });
      sock.once('error', () => {
        sock.destroy();
        if (Date.now() - start > timeoutMs) resolve(false);
        else setTimeout(tryOnce, 300);
      });
    })();
  });
}

async function testVpnConnection() {
  // Tes nyata: request HTTPS lewat proxy SOCKS Xray memakai sesi uji terpisah.
  const testSes = session.fromPartition('himuse-vpntest');
  await testSes.setProxy({ proxyRules: 'socks5://127.0.0.1:' + SOCKS_PORT, proxyBypassRules: '<local>' });
  const res = await Promise.race([
    testSes.fetch('https://api.ipify.org?format=json'),
    new Promise((_, rej) => setTimeout(() => rej(new Error('Tes koneksi VPN timeout (15 detik).')), 15000))
  ]);
  if (!res.ok) throw new Error('Tes koneksi VPN gagal: HTTP ' + res.status);
  const data = await res.json().catch(() => ({}));
  return data.ip || '';
}

async function vpnConnect(v) {
  await vpnDisconnect(true);
  const bin = xrayBinaryPath();
  if (!bin) {
    vpnState = { connected: false, name: v.name || '', ip: '', error: 'Xray core tidak ditemukan di aplikasi (resources/xray/xray.exe). Build ulang lewat GitHub Actions agar Xray disertakan.' };
    return vpnState;
  }
  try {
    const cfgPath = path.join(app.getPath('userData'), 'himuse-vless-active.json');
    fs.writeFileSync(cfgPath, JSON.stringify(xrayConfig(v), null, 2));
    let stderr = '';
    xrayProc = spawn(bin, ['run', '-c', cfgPath], { windowsHide: true });
    xrayProc.stderr.on('data', (d) => { stderr += d.toString(); });
    xrayProc.stdout.on('data', (d) => { stderr += d.toString(); });
    let exited = false;
    xrayProc.on('exit', () => { exited = true; });
    const up = await waitPort(SOCKS_PORT, 8000);
    if (!up || exited) {
      const lines = stderr.trim().split('\n').filter((l) => l && !/\[Info\]|A unified platform/.test(l));
      const detail = lines.slice(-2).join(' ').slice(0, 600);
      throw new Error('Xray gagal start.' + (detail ? ' ' + detail : ''));
    }
    const ip = await testVpnConnection();
    await applyProxy(true);
    vpnState = { connected: true, name: v.name || v.server, ip, error: '' };
  } catch (e) {
    await vpnDisconnect(true);
    vpnState = { connected: false, name: v.name || '', ip: '', error: String(e && e.message || e) };
  }
  return vpnState;
}

async function vpnDisconnect(silent) {
  if (xrayProc) { try { xrayProc.kill(); } catch (e) {} xrayProc = null; }
  await applyProxy(false);
  if (!silent) vpnState = { connected: false, name: '', ip: '', error: '' };
  return vpnState;
}

// ---------- Jendela ----------
function sendStatus(id, status) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('session-status', { id, status, active: [...accountWindows.keys()] });
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 450, height: 900, minWidth: 400, minHeight: 640,
    backgroundColor: '#171233',
    title: 'HiMuse — Kantor Virtual AI-mu',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
  return mainWindow;
}

function openAccountWindow(account) {
  knownPartitions.add(account.id);
  const existing = accountWindows.get(account.id);
  if (existing && !existing.isDestroyed()) { existing.focus(); return existing; }
  const win = new BrowserWindow({
    width: 900, height: 650, minWidth: 640, minHeight: 480,
    title: 'HiMuse — ' + account.name,
    backgroundColor: '#171233',
    webPreferences: {
      // Sesi login terpisah per akun slot. Partition dipertahankan dari versi lama.
      partition: 'persist:himuse-' + account.id,
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  if (vpnState.connected) {
    session.fromPartition('persist:himuse-' + account.id)
      .setProxy({ proxyRules: 'socks5://127.0.0.1:' + SOCKS_PORT, proxyBypassRules: '<local>' }).catch(() => {});
  }
  win.loadURL(account.url || 'https://muse.ai');
  // Kalau halaman muter terus lebih dari 25 detik, muat ulang otomatis sekali.
  let loadTimer = setTimeout(() => { if (!win.isDestroyed()) win.webContents.reload(); }, 25000);
  win.webContents.on('did-finish-load', () => { clearTimeout(loadTimer); });
  win.webContents.on('did-fail-load', (_e, code, desc) => {
    if (code !== -3 && !win.isDestroyed()) {
      win.webContents.executeJavaScript(
        "document.body.innerHTML='<div style=\"font-family:sans-serif;color:#fff;background:#171233;padding:40px\">Gagal memuat: " +
        desc.replace(/'/g, '') + "<br><br><button onclick=\"location.reload()\" style=\"padding:10px 22px;font-size:16px\">Muat Ulang</button></div>'"
      ).catch(() => {});
    }
  });
  win.on('focus', () => sendStatus(account.id, 'kerja'));
  win.on('blur', () => { if (!win.isDestroyed()) sendStatus(account.id, 'santai'); });
  win.on('closed', () => { accountWindows.delete(account.id); sendStatus(account.id, 'offline'); });
  accountWindows.set(account.id, win);
  sendStatus(account.id, 'santai');
  return win;
}

app.whenReady().then(createMainWindow);
app.on('window-all-closed', () => { vpnDisconnect(true); if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { if (xrayProc) { try { xrayProc.kill(); } catch (e) {} } });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMainWindow(); });

// ---------- IPC ----------
ipcMain.handle('open-account', (_e, account) => {
  openAccountWindow(account);
  return { ok: true, active: [...accountWindows.keys()] };
});
ipcMain.handle('close-account', (_e, id) => {
  const win = accountWindows.get(id);
  if (win && !win.isDestroyed()) win.close();
  return { ok: true, active: [...accountWindows.keys()] };
});
ipcMain.handle('focus-account', (_e, id) => {
  const win = accountWindows.get(id);
  if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); }
  return { ok: true, active: [...accountWindows.keys()] };
});
ipcMain.handle('active-sessions', () => [...accountWindows.keys()]);
ipcMain.handle('register-accounts', async (_e, ids) => {
  (ids || []).forEach((id) => knownPartitions.add(id));
  if (vpnState.connected) await applyProxy(true);
  return { ok: true };
});
ipcMain.handle('broadcast', (_e, payload) => {
  const { accounts, prompt } = payload || {};
  if (prompt) clipboard.writeText(prompt);
  (accounts || []).forEach((a, i) => { setTimeout(() => openAccountWindow(a), i * 350); });
  return { ok: true, opened: (accounts || []).length, copied: !!prompt };
});
ipcMain.handle('copy-text', (_e, text) => { clipboard.writeText(String(text || '')); return true; });
ipcMain.handle('open-external', (_e, url) => { shell.openExternal(url); return true; });
ipcMain.handle('set-split-mode', (_e, on) => {
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
  if (on) {
    savedBounds = mainWindow.getBounds();
    mainWindow.setBounds({ x: savedBounds.x, y: savedBounds.y, width: 1280, height: Math.max(savedBounds.height, 860) });
  } else if (savedBounds) {
    mainWindow.setBounds(savedBounds);
    savedBounds = null;
  } else {
    mainWindow.setSize(450, 900);
  }
  return { ok: true };
});
ipcMain.handle('vpn-connect', (_e, v) => vpnConnect(v || {}));
ipcMain.handle('vpn-disconnect', () => vpnDisconnect(false));
ipcMain.handle('vpn-status', () => vpnState);
ipcMain.handle('vpn-location', async () => {
  const urls = ['https://ipapi.co/json/', 'https://ipwho.is/', 'https://api.ipify.org?format=json'];
  let lastErr = '';
  for (const url of urls) {
    try {
      const res = await Promise.race([
        session.defaultSession.fetch(url, { cache: 'no-store' }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 10 detik')), 10000))
      ]);
      if (!res.ok) { lastErr = 'HTTP ' + res.status + ' dari ' + url; continue; }
      const d = await res.json();
      return { ok: true, ip: d.ip || '', city: d.city || '', region: d.region || d.region_name || '',
        country: d.country_name || d.country || '', org: d.org || (d.connection && d.connection.isp) || '',
        connected: vpnState.connected };
    } catch (e) { lastErr = String(e && e.message || e); }
  }
  return { ok: false, error: lastErr, connected: vpnState.connected };
});
