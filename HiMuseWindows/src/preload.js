const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('himuse', {
  openAccount: (account) => ipcRenderer.invoke('open-account', account),
  closeAccount: (id) => ipcRenderer.invoke('close-account', id),
  activeSessions: () => ipcRenderer.invoke('active-sessions'),
  broadcast: (payload) => ipcRenderer.invoke('broadcast', payload),
  copyText: (text) => ipcRenderer.invoke('copy-text', text),
  openExternal: (url) => ipcRenderer.invoke('open-external', url)
});
