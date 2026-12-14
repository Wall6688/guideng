'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  quit: () => ipcRenderer.send('guideng:quit'),
  fullscreen: () => ipcRenderer.send('guideng:fullscreen')
});
