const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('rzNative', {
  getCookies: (partition, url) => ipcRenderer.invoke('rz:getCookies', partition, url),
  setCookies: (partition, url, cookies) => ipcRenderer.invoke('rz:setCookies', partition, url, cookies),
  mail: (cmd, args, key) => ipcRenderer.invoke('rz:mail', cmd, args, key)
});
