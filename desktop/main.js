/* Electron main process for the Two Minds Windows app.
 * It serves the exported Expo web build on a private twominds:// scheme and
 * keeps the same storage keys in a JSON file inside the app's user data folder.
 */
const { app, BrowserWindow, protocol, ipcMain, dialog, clipboard, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_SCHEME = 'twominds';
const APP_HOST = 'app';
const ROOT = path.join(__dirname, '..');
const WEB_ROOT = path.join(ROOT, 'dist-web');
const APP_ICON = path.join(ROOT, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const APP_USER_MODEL_ID = 'com.twominds.desktop';

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

let storePath = '';
let storeCache = null;
let photosDir = '';

function backupBrokenStore() {
  try {
    if (!fs.existsSync(storePath)) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const copy = path.join(path.dirname(storePath), `twominds-store.broken-${stamp}.json`);
    fs.copyFileSync(storePath, copy);
  } catch (error) {
    console.error('Could not back up the broken Two Minds save:', error);
  }
}

function loadStore() {
  if (storeCache) return storeCache;
  try {
    const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    storeCache = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    if (error && error.code !== 'ENOENT') {
      // Keep a copy before the next save replaces a damaged file.
      backupBrokenStore();
    }
    storeCache = {};
  }
  return storeCache;
}

function saveStore() {
  try {
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    const data = JSON.stringify(loadStore());
    const temp = `${storePath}.tmp`;
    try {
      fs.writeFileSync(temp, data, 'utf8');
      fs.renameSync(temp, storePath);
    } catch (renameError) {
      // Some antivirus tools lock the temp file for a moment on Windows.
      try {
        fs.writeFileSync(storePath, data, 'utf8');
      } catch {
        throw renameError;
      }
    }
  } catch (error) {
    console.error('Could not save Two Minds data:', error);
  }
}

function registerIpc() {
  ipcMain.handle('twominds:store:get', (_event, key) => {
    if (typeof key !== 'string') return null;
    const value = loadStore()[key];
    return typeof value === 'string' ? value : null;
  });

  ipcMain.handle('twominds:store:set', (_event, key, value) => {
    if (typeof key !== 'string' || typeof value !== 'string') return false;
    loadStore()[key] = value;
    saveStore();
    return true;
  });

  ipcMain.handle('twominds:store:remove', (_event, key) => {
    if (typeof key !== 'string') return false;
    const store = loadStore();
    if (Object.prototype.hasOwnProperty.call(store, key)) {
      delete store[key];
      saveStore();
    }
    return true;
  });

  ipcMain.handle('twominds:clipboard:write', (_event, text) => {
    clipboard.writeText(typeof text === 'string' ? text : '');
    return true;
  });

  ipcMain.handle('twominds:pick-photo', async () => {
    const options = {
      title: 'Choose a photo',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
    };
    const owner = BrowserWindow.getFocusedWindow();
    const result = owner
      ? await dialog.showOpenDialog(owner, options)
      : await dialog.showOpenDialog(options);
    const source = result.filePaths && result.filePaths[0];
    if (result.canceled || !source) return null;
    try {
      const extension = (path.extname(source) || '.jpg').toLowerCase();
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 46656).toString(36)}`;
      const name = `profile-${stamp}${extension}`;
      fs.mkdirSync(photosDir, { recursive: true });
      fs.copyFileSync(source, path.join(photosDir, name));
      return `${APP_SCHEME}://${APP_HOST}/photos/${name}`;
    } catch (error) {
      console.error('Could not copy the photo:', error);
      return null;
    }
  });
}

function isInside(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function serveFile(filePath) {
  try {
    const data = fs.readFileSync(filePath);
    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    return new Response(data, {
      status: 200,
      headers: { 'content-type': type, 'cache-control': 'no-cache' },
    });
  } catch (error) {
    console.error('Could not read', filePath, error);
    return new Response('Not found', { status: 404 });
  }
}

function registerProtocol() {
  protocol.handle(APP_SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      if (url.host !== APP_HOST) return new Response('Not found', { status: 404 });
      let pathname = decodeURIComponent(url.pathname);
      if (pathname === '/' || pathname === '') pathname = '/index.html';

      if (pathname.startsWith('/photos/')) {
        const photo = path.join(photosDir, path.basename(pathname));
        if (!isInside(photosDir, photo) || !fs.existsSync(photo)) {
          return new Response('Not found', { status: 404 });
        }
        return serveFile(photo);
      }

      const filePath = path.normalize(path.join(WEB_ROOT, pathname));
      if (!isInside(WEB_ROOT, filePath)) return new Response('Not found', { status: 404 });
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        return serveFile(filePath);
      }
      // Expo Router uses client-side routes. Serve index.html for route paths.
      if (!path.extname(pathname)) {
        const index = path.join(WEB_ROOT, 'index.html');
        if (fs.existsSync(index)) return serveFile(index);
      }
      return new Response('Not found', { status: 404 });
    } catch (error) {
      console.error('Protocol error:', error);
      return new Response('Server error', { status: 500 });
    }
  });
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 620,
    show: false,
    title: 'Two Minds',
    backgroundColor: '#101A1C',
    autoHideMenuBar: true,
    icon: APP_ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.once('ready-to-show', () => window.show());

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });

  window.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(`${APP_SCHEME}://${APP_HOST}/`)) return;
    event.preventDefault();
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
  });

  void window.loadURL(`${APP_SCHEME}://${APP_HOST}/`);
}

const single = app.requestSingleInstanceLock();
if (!single) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const windows = BrowserWindow.getAllWindows();
    const first = windows[0];
    if (first) {
      if (first.isMinimized()) first.restore();
      first.focus();
    }
  });

  app.whenReady().then(() => {
    if (process.platform === 'win32') app.setAppUserModelId(APP_USER_MODEL_ID);
    const dataDir = app.getPath('userData');
    storePath = path.join(dataDir, 'twominds-store.json');
    photosDir = path.join(dataDir, 'photos');
    registerIpc();
    registerProtocol();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('before-quit', () => {
    if (storeCache) saveStore();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
