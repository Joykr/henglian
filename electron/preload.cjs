const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("henglian", {
  openExternal: (url) => ipcRenderer.invoke("open-external", url),
});
