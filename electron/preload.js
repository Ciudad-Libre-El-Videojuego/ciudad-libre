const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  quit: () => ipcRenderer.send('quit'),
  onVisibility: (cb) => ipcRenderer.on('visibility', (_e, v) => cb(v)),
  host: (port) => ipcRenderer.invoke('host', port),
  unhost: () => ipcRenderer.invoke('unhost'),
});
