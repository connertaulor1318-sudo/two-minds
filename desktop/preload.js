/* Preload script: gives the shared app a small, safe desktop bridge. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('twomindsDesktop', {
  isDesktop: true,
  version: process.versions.electron,
  storage: {
    getItem: (key) => ipcRenderer.invoke('twominds:store:get', String(key)),
    setItem: (key, value) => ipcRenderer.invoke('twominds:store:set', String(key), String(value)),
    removeItem: (key) => ipcRenderer.invoke('twominds:store:remove', String(key)),
  },
  pickPhoto: () => ipcRenderer.invoke('twominds:pick-photo'),
  copyText: (text) => ipcRenderer.invoke('twominds:clipboard:write', String(text)),
});
