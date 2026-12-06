/* =====================================================================
   Forum Desktop — Electron asosiy jarayoni
   - oyna (macOS: hiddenInset, Windows: titleBarOverlay)
   - macOS menu bar / Windows tray ikonka va menyu
   - tizim bildirishnomalari (ovoz bilan), dock/taskbar badge
   - havola oldindan ko'rinishi (link preview), forum:// deep link
   - yangi versiyani GitHub Releases orqali tekshirish
   ===================================================================== */
const {
  app, BrowserWindow, Menu, Tray, Notification, ipcMain, nativeImage,
  shell, net, session, nativeTheme, powerMonitor, desktopCapturer, systemPreferences
} = require('electron');
const path = require('path');
const fs = require('fs');
const CONFIG = require('./config');
const updater = require('./updater');

const IS_MAC = process.platform === 'darwin';
const IS_WIN = process.platform === 'win32';
const DEV = process.argv.includes('--dev');
const ROOT = path.join(__dirname, '..');

let win = null;
let tray = null;
let quitting = false;
let unreadCount = 0;
let pendingRoute = null;

/* ---------------- sozlamalar (userData/settings.json) ---------------- */
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');
const DEFAULTS = { closeToTray: true, launchAtLogin: false, muted: false, bounds: null, trayHintShown: false };
let settings = { ...DEFAULTS };
function loadSettings() {
  try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')) }; } catch (e) { settings = { ...DEFAULTS }; }
}
function saveSettings() {
  try { fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 2)); } catch (e) {}
}

/* ---------------- yagona nusxa ---------------- */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    const url = argv.find((a) => a.startsWith(CONFIG.PROTOCOL + '://'));
    if (url) handleDeepLink(url);
    showWindow();
  });
}

if (IS_WIN) app.setAppUserModelId('app.forum.desktop');
if (process.defaultApp) {
  app.setAsDefaultProtocolClient(CONFIG.PROTOCOL, process.execPath, [path.resolve(process.argv[1] || '.')]);
} else {
  app.setAsDefaultProtocolClient(CONFIG.PROTOCOL);
}
app.on('open-url', (e, url) => { e.preventDefault(); handleDeepLink(url); });

function handleDeepLink(url) {
  // forum://u/username  |  forum://post/ID  |  forum://chat/username
  try {
    const u = new URL(url);
    const parts = (u.host + u.pathname).split('/').filter(Boolean);
    const route = { type: parts[0], id: decodeURIComponent(parts[1] || '') };
    if (!['u', 'post', 'chat', 'premium', 'join', 'g', 'forum'].includes(route.type)) return;
    if (route.id && !/^[A-Za-z0-9_.-]{1,64}$/.test(route.id)) return;
    if (win && !win.webContents.isLoading()) win.webContents.send('navigate', route);
    else pendingRoute = route;
    showWindow();
  } catch (e) {}
}

/* ---------------- oyna ---------------- */
function iconPath(name) { return path.join(ROOT, 'build', name); }

function createWindow() {
  const b = settings.bounds || {};
  win = new BrowserWindow({
    width: b.width || 1360,
    height: b.height || 880,
    x: b.x, y: b.y,
    minWidth: 980,
    minHeight: 660,
    show: false,
    backgroundColor: '#000000',
    title: 'Forum',
    icon: IS_WIN ? iconPath('icon-win-256.png') : iconPath('icon.png'),
    titleBarStyle: IS_MAC ? 'hiddenInset' : 'hidden',
    trafficLightPosition: { x: 20, y: 22 },
    titleBarOverlay: IS_MAC ? undefined : { color: '#000000', symbolColor: '#f5f5f5', height: 44 },
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      backgroundThrottling: false // fonda ham xabarlar real vaqtda kelsin
    }
  });
  if (b.maximized) win.maximize();

  win.loadFile(updater.resolveIndex(path.join(ROOT, 'app', 'index.html')));

  win.once('ready-to-show', () => {
    win.show();
    if (DEV) win.webContents.openDevTools({ mode: 'detach' });
  });
  win.webContents.on('did-finish-load', () => {
    if (pendingRoute) { win.webContents.send('navigate', pendingRoute); pendingRoute = null; }
  });

  // Tashqi havolalar brauzerda ochilsin, ilova ichida emas
  win.webContents.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); openExternalSafe(url); }
  });

  const saveBounds = () => {
    if (!win || win.isDestroyed()) return;
    settings.bounds = { ...win.getNormalBounds(), maximized: win.isMaximized() };
    saveSettings();
  };
  win.on('resize', debounce(saveBounds, 400));
  win.on('move', debounce(saveBounds, 400));

  win.on('focus', () => { if (IS_WIN) win.flashFrame(false); win.webContents.send('window-focus', true); setTimeout(() => updater.applyLiveIfIdle(), 1200); });
  win.on('blur', () => { win.webContents.send('window-focus', false); setTimeout(() => updater.applyLiveIfIdle(), 1500); });
  win.on('hide', () => updater.applyLiveIfIdle());

  win.on('close', (e) => {
    if (quitting) return;
    if (IS_MAC || settings.closeToTray) {
      e.preventDefault();
      win.hide();
      if (IS_WIN && !settings.trayHintShown && Notification.isSupported()) {
        settings.trayHintShown = true; saveSettings();
        new Notification({ title: 'Forum fonda ishlamoqda', body: 'Yangi xabarlar kelib turadi. Ilovani tray ikonkasi orqali ochishingiz mumkin.', icon: iconPath('icon-win-256.png') }).show();
      }
    }
  });
}

function showWindow() {
  if (!win || win.isDestroyed()) { createWindow(); return; }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  if (IS_MAC) app.dock && app.dock.show();
}

function sendAction(action, payload) {
  showWindow();
  const go = () => win.webContents.send('action', { action, payload });
  if (win.webContents.isLoading()) win.webContents.once('did-finish-load', go); else go();
}

/* ---------------- macOS menu bar / Windows tray ---------------- */
function createTray() {
  const img = IS_MAC
    ? nativeImage.createFromPath(iconPath('trayTemplate.png'))
    : nativeImage.createFromPath(iconPath('tray-win.png'));
  if (IS_MAC) img.setTemplateImage(true);
  tray = new Tray(img);
  tray.setToolTip('Forum');
  // macOS: bosilganda menyu ochiladi; Windows: chap tugma — oyna, o'ng tugma — menyu
  if (!IS_MAC) tray.on('click', showWindow);
  refreshTrayMenu();
}

function refreshTrayMenu() {
  if (!tray) return;
  const msgLabel = unreadCount > 0 ? `Xabarlar  •  ${unreadCount > 99 ? '99+' : unreadCount} ta yangi` : 'Xabarlar';
  const menu = Menu.buildFromTemplate([
    { label: 'Forum’ni ochish', click: showWindow },
    { type: 'separator' },
    { label: 'Yangi post yozish', accelerator: IS_MAC ? 'Cmd+N' : 'Ctrl+N', click: () => sendAction('compose') },
    { label: msgLabel, click: () => sendAction('nav', 'messages') },
    { label: 'Faollik', click: () => sendAction('nav', 'activity') },
    { label: 'Profilim', click: () => sendAction('nav', 'profile') },
    { label: 'Premium', click: () => sendAction('nav', 'premium') },
    { type: 'separator' },
    {
      label: 'Bildirishnomalarni o‘chirish', type: 'checkbox', checked: !!settings.muted,
      click: (item) => { settings.muted = item.checked; saveSettings(); broadcastSettings(); }
    },
    { label: 'Yangilanishni tekshirish', click: () => checkForUpdate(true) },
    { type: 'separator' },
    { label: 'Chiqish', accelerator: IS_MAC ? 'Cmd+Q' : 'Alt+F4', click: () => { quitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu);
  if (IS_MAC) tray.setTitle(unreadCount > 0 ? ` ${unreadCount > 99 ? '99+' : unreadCount}` : '', { fontType: 'monospacedDigit' });
  tray.setToolTip(unreadCount > 0 ? `Forum — ${unreadCount} ta o‘qilmagan xabar` : 'Forum');
}

/* ---------------- ilova menyusi (macOS yuqori menyu) ---------------- */
function buildAppMenu() {
  const nav = (label, key, tab) => ({ label, accelerator: `CmdOrCtrl+${key}`, click: () => sendAction('nav', tab) });
  const template = [
    ...(IS_MAC ? [{
      label: 'Forum',
      submenu: [
        { role: 'about', label: 'Forum haqida' },
        { type: 'separator' },
        { label: 'Sozlamalar…', accelerator: 'Cmd+,', click: () => sendAction('nav', 'settings') },
        { label: 'Yangilanishni tekshirish', click: () => checkForUpdate(true) },
        { type: 'separator' },
        { role: 'services', label: 'Xizmatlar' },
        { type: 'separator' },
        { role: 'hide', label: 'Forum’ni yashirish' },
        { role: 'hideOthers', label: 'Boshqalarni yashirish' },
        { role: 'unhide', label: 'Hammasini ko‘rsatish' },
        { type: 'separator' },
        { label: 'Chiqish', accelerator: 'Cmd+Q', click: () => { quitting = true; app.quit(); } }
      ]
    }] : []),
    {
      label: 'Fayl',
      submenu: [
        { label: 'Yangi post', accelerator: 'CmdOrCtrl+N', click: () => sendAction('compose') },
        { label: 'Qidiruv', accelerator: 'CmdOrCtrl+K', click: () => sendAction('nav', 'search') },
        { type: 'separator' },
        IS_MAC ? { role: 'close', label: 'Oynani yopish' } : { label: 'Chiqish', click: () => { quitting = true; app.quit(); } }
      ]
    },
    {
      label: 'Tahrirlash',
      submenu: [
        { role: 'undo', label: 'Bekor qilish' }, { role: 'redo', label: 'Qaytarish' }, { type: 'separator' },
        { role: 'cut', label: 'Kesish' }, { role: 'copy', label: 'Nusxalash' }, { role: 'paste', label: 'Qo‘yish' },
        { role: 'selectAll', label: 'Hammasini tanlash' }
      ]
    },
    {
      label: 'Ko‘rinish',
      submenu: [
        nav('Bosh sahifa', 1, 'home'), nav('Qidiruv', 2, 'search'), nav('Faollik', 3, 'activity'),
        nav('Xabarlar', 4, 'messages'), nav('Profil', 5, 'profile'), nav('Premium', 6, 'premium'),
        { type: 'separator' },
        { role: 'resetZoom', label: 'Asl o‘lcham' }, { role: 'zoomIn', label: 'Kattalashtirish' }, { role: 'zoomOut', label: 'Kichiklashtirish' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'To‘liq ekran' },
        ...(DEV ? [{ role: 'reload' }, { role: 'toggleDevTools' }] : [])
      ]
    },
    { role: 'windowMenu', label: 'Oyna' },
    {
      label: 'Yordam',
      submenu: [
        { label: 'Forum sayti', click: () => openExternalSafe(CONFIG.SITE_URL) },
        { label: 'Versiya ' + app.getVersion(), enabled: false }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------------- yordamchilar ---------------- */
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function openExternalSafe(url) {
  try {
    const u = new URL(url);
    if (['http:', 'https:', 'mailto:'].includes(u.protocol)) shell.openExternal(u.toString());
  } catch (e) {}
}
function broadcastSettings() {
  if (win && !win.isDestroyed()) win.webContents.send('settings', publicSettings());
  refreshTrayMenu();
}
function publicSettings() {
  return { closeToTray: settings.closeToTray, launchAtLogin: settings.launchAtLogin, muted: settings.muted };
}
function cmpVersion(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map(Number);
  const pb = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); }
  return 0;
}

/* ---------------- yangilanish (electron/updater.js) ---------------- */
function checkForUpdate(manual) { updater.checkLive(); return updater.checkShell(manual); }

/* ---------------- havola oldindan ko'rinishi ---------------- */
const previewCache = new Map();
function decodeEntities(s) {
  return String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();
}
async function linkPreview(rawUrl) {
  let url;
  try { url = new URL(rawUrl); } catch (e) { return null; }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  if (previewCache.has(url.href)) return previewCache.get(url.href);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await net.fetch(url.href, {
      signal: ctrl.signal, redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ForumBot/1.0; +link-preview)', 'Accept': 'text/html' }
    });
    const type = res.headers.get('content-type') || '';
    if (type.startsWith('image/')) {
      const r = { url: url.href, site: url.hostname, title: '', desc: '', image: url.href };
      previewCache.set(url.href, r); return r;
    }
    if (!type.includes('html')) return null;
    // faqat birinchi ~600KB ni o'qiymiz
    const reader = res.body.getReader();
    let html = ''; let total = 0; const dec = new TextDecoder();
    while (total < 600000) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length; html += dec.decode(value, { stream: true });
      if (html.includes('</head>')) break;
    }
    try { reader.cancel(); } catch (e) {}
    const meta = (prop) => {
      const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, 'i');
      const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, 'i');
      const m = html.match(re1) || html.match(re2);
      return m ? decodeEntities(m[1]) : '';
    };
    const titleTag = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1];
    let image = meta('og:image') || meta('twitter:image');
    if (image) { try { image = new URL(image, res.url || url.href).href; } catch (e) { image = ''; } }
    if (image && !image.startsWith('https://')) image = '';
    const r = {
      url: url.href,
      site: meta('og:site_name') || url.hostname.replace(/^www\./, ''),
      title: (meta('og:title') || meta('twitter:title') || decodeEntities(titleTag)).slice(0, 200),
      desc: (meta('og:description') || meta('description') || meta('twitter:description')).slice(0, 300),
      image
    };
    if (!r.title && !r.desc && !r.image) return null;
    previewCache.set(url.href, r);
    return r;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- IPC ---------------- */
function registerIpc() {
  ipcMain.handle('app:device', () => {
    const os = require('os');
    const names = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' };
    return { host: String(os.hostname() || '').slice(0, 40), os: `${names[process.platform] || os.type()} ${os.release()}`, arch: process.arch };
  });
  ipcMain.handle('app:info', () => ({ version: app.getVersion(), platform: process.platform, site: CONFIG.SITE_URL, repo: CONFIG.GITHUB_REPO }));
  ipcMain.handle('settings:get', () => publicSettings());
  ipcMain.handle('settings:set', (_e, key, value) => {
    if (!['closeToTray', 'launchAtLogin', 'muted'].includes(key)) return publicSettings();
    settings[key] = !!value;
    if (key === 'launchAtLogin') app.setLoginItemSettings({ openAtLogin: !!value, openAsHidden: true, args: ['--hidden'] });
    saveSettings(); broadcastSettings();
    return publicSettings();
  });

  ipcMain.on('notify', (_e, n) => {
    if (settings.muted || !Notification.isSupported() || !n) return;
    const focused = win && win.isVisible() && win.isFocused();
    if (focused && !n.force) return;
    const notif = new Notification({
      title: String(n.title || 'Forum').slice(0, 120),
      body: String(n.body || '').slice(0, 300),
      icon: IS_WIN ? iconPath('icon-win-256.png') : undefined,
      silent: !!n.silent,
      timeoutType: 'default'
    });
    notif.on('click', () => {
      showWindow();
      if (n.route) win.webContents.send('navigate', n.route);
    });
    notif.show();
    if (IS_WIN && win && !win.isFocused()) win.flashFrame(true);
    if (IS_MAC && n.bounce && app.dock) app.dock.bounce('informational');
  });

  ipcMain.on('badge', (_e, count, overlayDataUrl) => {
    unreadCount = Math.max(0, Number(count) || 0);
    if (IS_MAC) app.setBadgeCount(unreadCount);
    if (IS_WIN && win) {
      if (unreadCount > 0 && overlayDataUrl) win.setOverlayIcon(nativeImage.createFromDataURL(overlayDataUrl), `${unreadCount} ta yangi`);
      else win.setOverlayIcon(null, '');
    }
    refreshTrayMenu();
  });

  ipcMain.on('theme', (_e, mode) => {
    if (!win || IS_MAC) return;
    const light = mode === 'light';
    try { win.setTitleBarOverlay({ color: light ? '#ffffff' : '#000000', symbolColor: light ? '#111111' : '#f5f5f5', height: 44 }); } catch (e) {}
    win.setBackgroundColor(light ? '#ffffff' : '#000000');
  });

  ipcMain.on('open-external', (_e, url) => openExternalSafe(url));
  ipcMain.on('win:show', () => showWindow());
  // macOS: kamera/mikrofon uchun tizim ruxsati
  ipcMain.handle('media:ask', async (_e, kind) => {
    if (!IS_MAC || !['camera', 'microphone'].includes(kind)) return true;
    try {
      const st = systemPreferences.getMediaAccessStatus(kind);
      if (st === 'granted') return true;
      return await systemPreferences.askForMediaAccess(kind);
    } catch (e) { return false; }
  });
  // ekran ulashish uchun ekran/oynalar ro'yxati
  ipcMain.handle('screen:sources', async () => {
    try {
      const list = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 360, height: 220 }, fetchWindowIcons: false });
      return list.filter(s => !/^Forum$/.test(s.name) || s.id.startsWith('screen')).slice(0, 24).map(s => ({ id: s.id, name: s.name || 'Ekran', thumb: s.thumbnail.toDataURL() }));
    } catch (e) { return []; }
  });
  ipcMain.handle('link-preview', (_e, url) => linkPreview(url));
  ipcMain.handle('update:check', () => checkForUpdate(true));
  ipcMain.handle('update:install', () => updater.installShell());
  ipcMain.handle('update:state', () => updater.getState());
  ipcMain.on('live:apply', () => updater.applyLive());
}

/* ---------------- ishga tushirish ---------------- */
app.whenReady().then(() => {
  loadSettings();
  registerIpc();
  buildAppMenu();

  // ruxsatlar: mikrofon (ovozli xabar), bildirishnoma, clipboard
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => {
    cb(['media', 'display-capture', 'notifications', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen'].includes(permission));
  });

  const startHidden = process.argv.includes('--hidden') || app.getLoginItemSettings().wasOpenedAsHidden;
  createWindow();
  if (startHidden) win.once('ready-to-show', () => win.hide());
  createTray();

  const deep = process.argv.find((a) => a.startsWith(CONFIG.PROTOCOL + '://'));
  if (deep) handleDeepLink(deep);

  nativeTheme.on('updated', () => win && win.webContents.send('system-theme', nativeTheme.shouldUseDarkColors ? 'dark' : 'light'));
  powerMonitor.on('resume', () => win && win.webContents.send('resume'));

  updater.init({
    getWin: () => win, config: CONFIG, iconPath, showWindow,
    setQuitting: () => { quitting = true; },
    bundledIndex: path.join(ROOT, 'app', 'index.html')
  });

  app.on('activate', () => showWindow());
});

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { if (!IS_MAC) app.quit(); });
