/* =====================================================================
   Forum — yangilanish tizimi
   1) JONLI yangilanish (kichik o'zgarishlar): ilovaning ichki qismi (app/)
      saytdan (SITE_URL/live/) yuklab olinadi va o'zi qo'llanadi.
      Hech narsa o'rnatilmaydi.
   2) KATTA yangilanish (yangi .exe/.dmg): GitHub Releases'dan fonda yuklanadi,
      foydalanuvchi "Yangilash" ni bosadi → ilova yopiladi, yangilanadi va
      o'zi qayta ochiladi. Windows ham, macOS ham (imzosiz) ishlaydi.
   ===================================================================== */
const { app, net, Notification, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');

const IS_MAC = process.platform === 'darwin';
const IS_WIN = process.platform === 'win32';

let ctx = null;          // { getWin, config, iconPath, showWindow, setQuitting }
let state = { status: 'idle' };      // katta yangilanish holati
let liveState = { version: null, pending: null };

function send(ch, data) { const w = ctx && ctx.getWin(); if (w && !w.isDestroyed()) w.webContents.send(ch, data); }
function cmpVersion(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map(Number);
  const pb = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); }
  return 0;
}
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

/* ======================= 1) JONLI YANGILANISH ======================= */
const LIVE_DIR = () => path.join(app.getPath('userData'), 'live');
// Jonli to'plamda albatta bo'lishi kerak bo'lgan fayllar — bo'lmasa u buzuq hisoblanadi
const LIVE_REQUIRED = ['index.html', 'css/app.css', 'js/core.js', 'js/boot.js', 'js/config.js'];
function liveComplete(files) { return !!files && LIVE_REQUIRED.every(f => Object.prototype.hasOwnProperty.call(files, f)); }
function readCurrentLive() {
  try { return JSON.parse(fs.readFileSync(path.join(LIVE_DIR(), 'current.json'), 'utf8')); } catch (e) { return null; }
}
/* Oyna qaysi index.html ni ochishi kerak: jonli versiya (bo'lsa) yoki ichki nusxa */
function resolveIndex(bundledIndex) {
  const cur = readCurrentLive();
  if (cur && cur.version && (!cur.minShell || cmpVersion(app.getVersion(), cur.minShell) >= 0)) {
    const base = path.join(LIVE_DIR(), cur.version);
    const idx = path.join(base, 'index.html');
    if (LIVE_REQUIRED.every(f => fs.existsSync(path.join(base, f)))) { liveState.version = cur.version; return idx; }
  }
  liveState.version = null;
  return bundledIndex;
}
async function fetchBuf(url) {
  const res = await net.fetch(url, { cache: 'no-store', headers: { 'User-Agent': 'Forum-Desktop' } });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + url);
  return Buffer.from(await res.arrayBuffer());
}
let liveBusy = false;
async function checkLive() {
  const site = ctx.config.SITE_URL;
  if (!site || liveBusy) return;
  liveBusy = true;
  try {
    const manifest = JSON.parse((await fetchBuf(`${site}/live/manifest.json?t=${Date.now()}`)).toString('utf8'));
    if (!manifest.version || !manifest.files) return;
    // yangilanish turi: 'important' — so'ramasdan o'zi qo'llanadi; 'design' — foydalanuvchidan so'raladi
    liveState.meta = { type: manifest.type === 'important' ? 'important' : 'design', appVersion: manifest.appVersion || null, note: String(manifest.note || '').slice(0, 300) };
    if (!liveComplete(manifest.files)) { console.warn('[live] to\'liq bo\'lmagan to\'plam — o\'tkazib yuborildi'); return; }
    if (manifest.minShell && cmpVersion(app.getVersion(), manifest.minShell) < 0) return; // katta yangilanish kerak
    const cur = readCurrentLive();
    if ((cur && cur.version === manifest.version) || liveState.pending === manifest.version) return;
    const dir = path.join(LIVE_DIR(), manifest.version);
    const tmp = dir + '.tmp';
    fs.rmSync(tmp, { recursive: true, force: true });
    const prevDir = cur ? path.join(LIVE_DIR(), cur.version) : null;
    const prevFiles = (cur && cur.files) || {};
    const bundledDir = path.dirname(ctx.bundledIndex);
    for (const [rel, hash] of Object.entries(manifest.files)) {
      if (rel.includes('..')) throw new Error('bad path');
      const out = path.join(tmp, rel);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      // o'zgarmagan fayllar qayta yuklanmaydi
      if (prevDir && prevFiles[rel] === hash && fs.existsSync(path.join(prevDir, rel))) { fs.copyFileSync(path.join(prevDir, rel), out); continue; }
      // ilova ichidagi nusxa bilan bir xil bo'lsa — tarmoqdan emas, diskdan olinadi (twemoji kabi minglab fayllar)
      try {
        const local = fs.readFileSync(path.join(bundledDir, rel));
        if (sha256(local) === hash) { fs.writeFileSync(out, local); continue; }
      } catch (e) {}
      const buf = await fetchBuf(`${site}/live/${rel.split('/').map(encodeURIComponent).join('/')}?v=${manifest.version}`);
      if (sha256(buf) !== hash) throw new Error('hash mismatch ' + rel);
      fs.writeFileSync(out, buf);
    }
    fs.rmSync(dir, { recursive: true, force: true });
    fs.renameSync(tmp, dir);
    fs.writeFileSync(path.join(LIVE_DIR(), 'current.json'), JSON.stringify({ version: manifest.version, minShell: manifest.minShell || null, files: manifest.files, at: Date.now() }));
    liveState.pending = manifest.version;
    liveState.pendingType = liveState.meta.type;
    liveState.pendingNote = liveState.meta.note;
    liveState.notified = false;
    // eski versiyalarni tozalash (oxirgi 2 tasi qoladi)
    try {
      const keep = new Set([manifest.version, cur && cur.version]);
      for (const d of fs.readdirSync(LIVE_DIR())) {
        if (d === 'current.json' || keep.has(d)) continue;
        fs.rmSync(path.join(LIVE_DIR(), d), { recursive: true, force: true });
      }
    } catch (e) {}
    applyLiveIfIdle();
  } catch (e) {
    console.warn('[live]', e.message);
  } finally { liveBusy = false; }
}
/* Muhim yangilanish: foydalanuvchi ilovada bo'lmasa — darhol, ishlayotgan bo'lsa — ilova o'zi
   bo'sh paytni kutib qo'llaydi (so'ramaydi). Dizayn yangilanishi: hech qachon o'zi qo'llanmaydi —
   foydalanuvchidan so'raladi; "Keyinroq" desa, keyingi ochilishda o'zi yangi bo'ladi. */
function applyLiveIfIdle() {
  const w = ctx.getWin();
  if (!liveState.pending || !w || w.isDestroyed()) return;
  const type = liveState.pendingType || 'design';
  const away = !w.isVisible() || !w.isFocused();
  if (type === 'important' && away) { applyLive(); return; }
  if (!w.isVisible() || liveState.notified) return;
  liveState.notified = true;
  send('live-ready', { version: liveState.pending, type, note: liveState.pendingNote || '' });
}
function applyLive() {
  const w = ctx.getWin();
  if (!w || w.isDestroyed()) return;
  liveState.pending = null;
  w.loadFile(resolveIndex(ctx.bundledIndex));
}

/* ======================= 2) KATTA YANGILANISH ======================= */
async function checkShell(manual) {
  const repo = ctx.config.GITHUB_REPO;
  if (!repo || repo.startsWith('YOUR_')) { if (manual) send('update', { status: 'not-configured' }); return null; }
  if (state.status === 'downloading' || state.status === 'ready') { send('update', state); return state; }
  try {
    const res = await net.fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers: { 'Accept': 'application/vnd.github+json', 'User-Agent': 'Forum-Desktop' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const list = await res.json();
    // Windows: 32-bit ilova 32-bit o'rnatuvchini, 64-bit ilova oddiy (64-bit) o'rnatuvchini oladi
    const pick = (assets) => {
      if (IS_MAC) return assets.find(a => /\.dmg$/i.test(a.name));
      const exes = assets.filter(a => /\.exe$/i.test(a.name) && !/uninstall/i.test(a.name));
      const is32 = (a) => /32bit|ia32|x86/i.test(a.name);
      return process.arch === 'ia32' ? (exes.find(is32) || null) : (exes.find(a => !is32(a)) || exes[0]);
    };
    // fayli bor eng yangi reliz (fayli hali yuklanmagan relizlar o'tkazib yuboriladi)
    const rel = list.filter(r => !r.draft && !r.prerelease)
      .map(r => ({ r, a: pick(r.assets || []) }))
      .filter(x => x.a)
      .sort((x, y) => cmpVersion(y.r.tag_name, x.r.tag_name))[0];
    if (!rel || cmpVersion(rel.r.tag_name, app.getVersion()) <= 0) {
      state = { status: 'latest', current: app.getVersion() };
      if (manual) send('update', state);
      return state;
    }
    downloadShell(rel.r.tag_name.replace(/^v/, ''), rel.a);
    return state;
  } catch (e) {
    if (manual) send('update', { status: 'error', message: String(e.message || e) });
    return null;
  }
}
async function downloadShell(version, asset) {
  const dir = path.join(app.getPath('userData'), 'updates');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, asset.name);
  state = { status: 'downloading', latest: version, current: app.getVersion(), progress: 0 };
  send('update', state);
  try {
    if (fs.existsSync(file) && fs.statSync(file).size === asset.size) { /* allaqachon yuklangan */ }
    else {
      const res = await net.fetch(asset.browser_download_url, { headers: { 'User-Agent': 'Forum-Desktop' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const total = Number(res.headers.get('content-length')) || asset.size || 0;
      const out = fs.createWriteStream(file + '.part');
      const reader = res.body.getReader();
      let got = 0, lastSent = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        got += value.length;
        if (!out.write(Buffer.from(value))) await new Promise(r => out.once('drain', r));
        if (total && Date.now() - lastSent > 400) { lastSent = Date.now(); state.progress = Math.round(got / total * 100); send('update', state); }
      }
      await new Promise((r, j) => out.end(e => e ? j(e) : r()));
      if (asset.size && fs.statSync(file + '.part').size !== asset.size) throw new Error('size mismatch');
      fs.renameSync(file + '.part', file);
    }
    const meta = liveState.meta || {};
    const type = meta.type === 'important' && meta.appVersion === version ? 'important' : 'design';
    state = { status: 'ready', latest: version, current: app.getVersion(), file, type };
    try { fs.writeFileSync(path.join(dir, 'pending.json'), JSON.stringify({ version, file, size: asset.size || 0, type })); } catch (e) {}
    send('update', state);
    const w = ctx.getWin();
    if (Notification.isSupported() && (!w || !w.isFocused())) {
      const n = new Notification({ title: `Forum v${version} tayyor`, body: 'Yangilash uchun bosing — ilova o\'zi qayta ochiladi.', icon: IS_WIN ? ctx.iconPath('icon-win-256.png') : undefined });
      n.on('click', () => { ctx.showWindow(); send('update', state); });
      n.show();
    }
  } catch (e) {
    state = { status: 'error', message: String(e.message || e) };
    send('update', state);
  }
}
// Windows o'rnatuvchisini xavfsiz ishga tushirish:
// yashirin PowerShell Forum jarayonlari (asosiy + yordamchi) to'liq yopilishini kutadi,
// 25 soniyadan keyin ham yopilmaganlarini majburan yopadi, so'ng o'rnatuvchini ochadi.
// Yo'llar UTF-16 (EncodedCommand) orqali uzatiladi — bo'sh joy va kirill harflari muammo emas.
function winInstallScript(installer, appDir, pid) {
  const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  return [
    "$ErrorActionPreference = 'SilentlyContinue'",
    '$inst = ' + q(installer),
    '$dir = ' + q(appDir.replace(/[\\/]+$/, '') + '\\'),
    '$p = Get-Process -Id ' + Number(pid) + ' -ErrorAction SilentlyContinue',
    'if ($p) { [void]$p.WaitForExit(30000) }',
    'for ($i = 0; $i -lt 100; $i++) {',
    '  $left = @(Get-Process | Where-Object { $_.Path -and $_.Path.StartsWith($dir, [System.StringComparison]::OrdinalIgnoreCase) })',
    '  if ($left.Count -eq 0) { break }',
    '  if ($i -eq 50) { $left | Stop-Process -Force -ErrorAction SilentlyContinue }',
    '  Start-Sleep -Milliseconds 500',
    '}',
    'Start-Sleep -Seconds 1',
    "Start-Process -FilePath $inst -ArgumentList '/S','--updated','--force-run'"
  ].join('\r\n');
}
function runWinInstaller(file) {
  const direct = () => spawn(file, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
  try {
    const script = winInstallScript(file, path.dirname(process.execPath), process.pid);
    const enc = Buffer.from(script, 'utf16le').toString('base64');
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    if (!fs.existsSync(ps)) return direct();
    const child = spawn(ps, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', enc],
      { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', direct);   // PowerShell ishlamasa — eski usul
    child.unref();
  } catch (e) { direct(); }
}
function freeBytes(dir) {
  try { const st = fs.statfsSync(dir); return Number(st.bavail) * Number(st.bsize); } catch (e) { return Infinity; }
}
function installShell(auto) {
  if (state.status !== 'ready' || !state.file) return false;
  const file = state.file;
  if (!fs.existsSync(file)) {
    // fayl yo'q (masalan antivirus olib tashlagan) — qayta yuklab olamiz
    state = { status: 'idle' };
    checkShell(true);
    return false;
  }
  // diskda joy yetmasa o'rnatmaymiz — chala yozilgan Forum.exe ochilmay qoladi
  const NEED = 450 * 1024 * 1024;
  const free = freeBytes(IS_WIN ? path.dirname(process.execPath) : app.getPath('userData'));
  if (free < NEED) {
    const w = ctx.getWin();
    const opts = { type: 'warning', title: 'Forum', message: "Diskda joy yetarli emas",
      detail: `Yangilash uchun kamida 450 MB bo'sh joy kerak, hozir ${Math.max(0, Math.floor(free / 1048576))} MB bor.\n` +
              "C: diskdan keraksiz fayllarni o'chiring (Yuklab olishlar, Savat), keyin \"Yangilash\" ni qayta bosing.", buttons: ['OK'] };
    if (w && !w.isDestroyed()) dialog.showMessageBox(w, opts); else dialog.showMessageBox(opts);
    return false;
  }
  if (IS_WIN) {
    // NSIS: jim o'rnatish, tugagach ilovani o'zi ochadi.
    // Muhim: o'rnatuvchi Forum TO'LIQ yopilgandan keyingina ishga tushadi —
    // aks holda band (ochiq) Forum.exe ustiga yozilib, fayl buzilib qolishi mumkin.
    runWinInstaller(file);
  } else if (IS_MAC) {
    const appPath = path.resolve(process.execPath, '../../..'); // .../Forum.app
    if (!appPath.endsWith('.app') || appPath.startsWith('/Volumes/') || appPath.includes('AppTranslocation')) {
      if (auto === true) return false;   // avtomatik rejimda DMG oynasini ochib yubormaymiz
      // ilova Applications'dan ochilmagan — DMG ni ochib beramiz
      spawn('open', [file], { detached: true, stdio: 'ignore' }).unref();
      return true;
    }
    const script = path.join(app.getPath('userData'), 'updates', 'install.sh');
    fs.writeFileSync(script, [
      '#!/bin/bash',
      'PID="$1"; DMG="$2"; APP="$3"',
      'for i in $(seq 1 120); do kill -0 "$PID" 2>/dev/null || break; sleep 0.5; done',
      'MNT=$(mktemp -d /tmp/forumupd.XXXXXX)',
      'if ! hdiutil attach "$DMG" -nobrowse -noautoopen -quiet -mountpoint "$MNT"; then open "$DMG"; exit 1; fi',
      'NEW=$(ls -d "$MNT"/*.app 2>/dev/null | head -n 1)',
      'if [ -n "$NEW" ]; then',
      '  rm -rf "$APP.old"',
      '  if mv "$APP" "$APP.old" && cp -R "$NEW" "$APP"; then rm -rf "$APP.old"; else rm -rf "$APP"; mv "$APP.old" "$APP"; fi',
      '  xattr -cr "$APP" 2>/dev/null',
      'fi',
      'hdiutil detach "$MNT" -quiet || hdiutil detach "$MNT" -force -quiet',
      'open "$APP"'
    ].join('\n'), { mode: 0o755 });
    spawn('/bin/bash', [script, String(process.pid), file, appPath], { detached: true, stdio: 'ignore' }).unref();
  } else {
    return false;
  }
  setTimeout(() => { ctx.setQuitting(); app.quit(); }, 300);
  return true;
}

/* oldingi safar yuklab olingan MUHIM katta yangilanish — ilova ochilganda so'ramasdan o'rnatiladi */
function pendingShellAtStart() {
  try {
    const dir = path.join(app.getPath('userData'), 'updates');
    const p = JSON.parse(fs.readFileSync(path.join(dir, 'pending.json'), 'utf8'));
    if (!p || !p.version || cmpVersion(p.version, app.getVersion()) <= 0) { fs.rmSync(path.join(dir, 'pending.json'), { force: true }); return null; }
    if (!p.file || !fs.existsSync(p.file) || (p.size && fs.statSync(p.file).size !== p.size)) return null;
    return p;
  } catch (e) { return null; }
}
function init(c) {
  ctx = c;
  const pend = pendingShellAtStart();
  if (pend) {
    state = { status: 'ready', latest: pend.version, current: app.getVersion(), file: pend.file, type: pend.type || 'design' };
    if (state.type === 'important') {
      setTimeout(() => {
        send('update', { ...state, status: 'installing' });
        setTimeout(() => { if (!installShell(true)) send('update', state); }, 2500);
      }, 2500);
    } else setTimeout(() => send('update', state), 3000);
  }
  setTimeout(() => checkLive(), 4000);
  setInterval(() => checkLive(), 20 * 60 * 1000);
  setTimeout(() => checkShell(false), 9000);
  setInterval(() => checkShell(false), 3 * 60 * 60 * 1000);
}
module.exports = {
  init, resolveIndex, checkLive, checkShell, installShell, applyLive, applyLiveIfIdle, winInstallScript,
  __liveState: () => liveState,
  getState: () => ({ shell: state, live: { version: liveState.version, pending: liveState.pending, type: liveState.pendingType || null } })
};
