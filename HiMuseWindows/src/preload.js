'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('himuse', {
  openAccount: (account) => ipcRenderer.invoke('open-account', account),
  closeAccount: (id) => ipcRenderer.invoke('close-account', id),
  focusAccount: (id) => ipcRenderer.invoke('focus-account', id),
  activeSessions: () => ipcRenderer.invoke('active-sessions'),
  registerAccounts: (ids) => ipcRenderer.invoke('register-accounts', ids),
  broadcast: (payload) => ipcRenderer.invoke('broadcast', payload),
  copyText: (text) => ipcRenderer.invoke('copy-text', text),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  setSplitMode: (on) => ipcRenderer.invoke('set-split-mode', on),
  vpnConnect: (v) => ipcRenderer.invoke('vpn-connect', v),
  vpnDisconnect: () => ipcRenderer.invoke('vpn-disconnect'),
  vpnStatus: () => ipcRenderer.invoke('vpn-status'),
  vpnLocation: () => ipcRenderer.invoke('vpn-location'),
  onSessionStatus: (cb) => ipcRenderer.on('session-status', (_e, data) => cb(data))
});
