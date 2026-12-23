const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('rzNative', {
  mail: (cmd, args, key) => ipcRenderer.invoke('rz:mail', cmd, args, key)
});
