/* Forum — preload: sahifaga faqat kerakli, xavfsiz API ochiladi (window.forum). */
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (cb) => {
  const fn = (_e, data) => cb(data);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
};

contextBridge.exposeInMainWorld('forum', {
  isDesktop: true,
  platform: process.platform,
  info: () => ipcRenderer.invoke('app:info'),
  device: () => ipcRenderer.invoke('app:device'),
  notify: (n) => ipcRenderer.send('notify', n),
  setBadge: (count, overlayDataUrl) => ipcRenderer.send('badge', count, overlayDataUrl || null),
  setTheme: (mode) => ipcRenderer.send('theme', mode),
  openExternal: (url) => ipcRenderer.send('open-external', url),
  linkPreview: (url) => ipcRenderer.invoke('link-preview', url),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  updateState: () => ipcRenderer.invoke('update:state'),
  applyLive: () => ipcRenderer.send('live:apply'),
  onLiveReady: on('live-ready'),
  askMedia: (kind) => ipcRenderer.invoke('media:ask', kind),
  screenSources: () => ipcRenderer.invoke('screen:sources'),
  showWindow: () => ipcRenderer.send('win:show'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSetting: (k, v) => ipcRenderer.invoke('settings:set', k, v),
  onNavigate: on('navigate'),
  onAction: on('action'),
  onSettings: on('settings'),
  onUpdate: on('update'),
  onFocus: on('window-focus'),
  onSystemTheme: on('system-theme'),
  onResume: on('resume')
});
