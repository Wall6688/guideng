'use strict';
const { app, BrowserWindow, ipcMain, Menu, protocol, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

// Keep the save origin independent of the install folder and package version.
const home = 'guideng://game/index.html';
const profile = path.join(app.getPath('appData'), 'Guideng');
fs.mkdirSync(profile, {recursive: true});
app.setPath('userData', profile);
app.setPath('sessionData', profile);
app.setAppUserModelId('Guideng.Game');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
protocol.registerSchemesAsPrivileged([{
  scheme: 'guideng',
  privileges: {standard: true, secure: true, supportFetchAPI: true, corsEnabled: true}
}]);

const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ttf': 'font/ttf', '.otf': 'font/otf'
};
async function serve(request) {
  try {
    const url = new URL(request.url);
    const rel = decodeURIComponent(url.pathname.slice(1));
    const type = mime[path.extname(rel).toLowerCase()];
    if (url.host !== 'game' || !type || /[\\:\0]/.test(rel) ||
        rel.split('/').some(part => !part || part.startsWith('.'))) {
      return new Response(null, {status: 403});
    }
    const data = await fs.promises.readFile(path.join(__dirname, rel));
    return new Response(data, {headers: {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"
    }});
  } catch {
    return new Response(null, {status: 404});
  }
}

let win;
function toggleFullscreen() {
  win.setFullScreen(!win.isFullScreen());
}

function createGame() {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((_contents, _name, reply) => reply(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.webRequest.onBeforeRequest((request, reply) => {
    const local = /^(guideng:\/\/game\/|data:|blob:)/.test(request.url);
    reply({cancel: !local});
  });
  protocol.handle('guideng', serve);
  win = new BrowserWindow({
    title: '归灯录',
    width: 1440, height: 810, minWidth: 960, minHeight: 540,
    useContentSize: true, show: false, autoHideMenuBar: true,
    backgroundColor: '#090f13',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true, contextIsolation: true, nodeIntegration: false,
      webSecurity: true, devTools: false, spellcheck: false
    }
  });
  win.setAspectRatio(16 / 9);
  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({action: 'deny'}));
  wc.on('will-navigate', event => event.preventDefault());
  wc.on('page-title-updated', event => event.preventDefault());
  wc.on('before-input-event', (event, key) => {
    if (key.key !== 'F11') return;
    event.preventDefault();
    if (key.type === 'keyDown' && !key.isAutoRepeat) toggleFullscreen();
  });
  ipcMain.on('guideng:quit', event => {
    if (event.sender === wc && event.senderFrame === wc.mainFrame) app.quit();
  });
  ipcMain.on('guideng:fullscreen', event => {
    if (event.sender === wc && event.senderFrame === wc.mainFrame) toggleFullscreen();
  });
  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });
  win.loadURL(home);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(createGame);
}
