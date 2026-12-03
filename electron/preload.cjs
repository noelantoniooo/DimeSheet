const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('dimeActivation', {
  getMachineId: () => ipcRenderer.invoke('get-machine-id'),
  verifyKey: (key) => ipcRenderer.invoke('verify-key', key),
  activate: () => ipcRenderer.invoke('activate'),
})
