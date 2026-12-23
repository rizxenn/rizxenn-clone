// VLESS lewat Xray-core: hanya lalu lintas halaman di aplikasi ini yang lewat VPN.
const { app, ipcMain, session } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const PORT = 10808;
let proc = null;

function outbound(link) {
  const u = new URL(String(link).trim());
  if (u.protocol !== 'vless:' || !u.username || !u.hostname || !u.port) throw new Error('Link harus berbentuk vless://id@server:port');
  const q = k => u.searchParams.get(k) || '';
  const network = q('type') || 'tcp', security = q('security') || 'none';
  const stream = { network, security };
  const sni = q('sni') || q('host') || u.hostname.replace(/^\[|\]$/g, '');
  if (security === 'tls') stream.tlsSettings = { serverName: sni, fingerprint: q('fp') || 'chrome', ...(q('alpn') && { alpn: q('alpn').split(',') }) };
  if (security === 'reality') stream.realitySettings = { serverName: sni, fingerprint: q('fp') || 'chrome', publicKey: q('pbk'), shortId: q('sid'), spiderX: q('spx') };
  if (network === 'ws') stream.wsSettings = { path: q('path') || '/', host: q('host') };
  if (network === 'grpc') stream.grpcSettings = { serviceName: q('serviceName') };
  if (network === 'httpupgrade') stream.httpupgradeSettings = { path: q('path') || '/', host: q('host') };
  if (network === 'xhttp') stream.xhttpSettings = { path: q('path') || '/', host: q('host'), mode: q('mode') || 'auto' };
  return { protocol: 'vless', streamSettings: stream, settings: { vnext: [{ address: u.hostname.replace(/^\[|\]$/g, ''), port: Number(u.port),
    users: [{ id: decodeURIComponent(u.username), encryption: q('encryption') || 'none', flow: q('flow') }] }] } };
}

const web = () => session.fromPartition('persist:main');
function kill() { if (proc) { const p = proc; proc = null; p.kill(); } }

ipcMain.handle('rz:vpn-on', async (e, link) => {
  try {
    kill();
    const exe = app.isPackaged ? path.join(process.resourcesPath, 'xray', 'xray.exe') : path.join(__dirname, '..', 'xray', 'xray.exe');
    if (!fs.existsSync(exe)) throw new Error('xray.exe tidak ditemukan');
    const cfg = path.join(app.getPath('userData'), 'vless.json');
    fs.writeFileSync(cfg, JSON.stringify({ log: { loglevel: 'warning' },
      inbounds: [{ listen: '127.0.0.1', port: PORT, protocol: 'socks', settings: { udp: true } }], outbounds: [outbound(link)] }));
    const p = proc = spawn(exe, ['run', '-c', cfg], { windowsHide: true, stdio: 'ignore' });
    // kalau Xray mati sendiri, proxy tetap terpasang supaya IP asli tidak bocor
    const gone = () => { if (proc === p) { proc = null; if (!e.sender.isDestroyed()) e.sender.send('rz:vpn-down'); } };
    p.on('exit', gone); p.on('error', gone);
    await web().setProxy({ proxyRules: 'socks5://127.0.0.1:' + PORT });
    await web().closeAllConnections();
    await new Promise(r => setTimeout(r, 800));
    if (proc !== p) throw new Error('Xray berhenti. Cek link atau apakah port ' + PORT + ' sedang dipakai.');
    const r = await web().fetch('https://api.ipify.org', { signal: AbortSignal.timeout(15000) });
    return { ok: true, ip: (await r.text()).trim() };
  } catch (err) { return { ok: false, error: String(err.message || err) }; }
});
ipcMain.handle('rz:vpn-off', async () => { kill(); await web().setProxy({ mode: 'system' }); await web().closeAllConnections(); });
app.on('web-contents-created', (_e, wc) => { if (wc.getType() === 'webview') wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp'); });
app.on('will-quit', kill);
