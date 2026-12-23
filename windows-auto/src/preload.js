const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('rzNative', {
  mail: (cmd, args, key) => ipcRenderer.invoke('rz:mail', cmd, args, key),
  vpnOn: link => ipcRenderer.invoke('rz:vpn-on', link),
  vpnOff: () => ipcRenderer.invoke('rz:vpn-off'),
  onVpnDown: fn => ipcRenderer.on('rz:vpn-down', () => fn())
});
