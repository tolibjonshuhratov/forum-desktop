/* Forum — ikonka, tray, DMG foni va sayt rasmlarini logo-mark.svg dan yaratadi.
   Ishga tushirish (faqat logoni o'zgartirganda kerak):  node scripts/gen-assets.js
   Talab: playwright (npm i -D playwright && npx playwright install chromium) */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const markSvg = fs.readFileSync(path.join(ROOT, 'app/assets/logo-mark.svg'), 'utf8');
const mark = (color) => markSvg.replace('fill="currentColor"', `fill="${color}"`);

async function shot(page, html, file, w, h, transparent) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><style>
    html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent}
    *{box-sizing:border-box}
  </style></head><body>${html}</body></html>`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: file, omitBackground: !!transparent, clip: { x: 0, y: 0, width: w, height: h } });
  console.log('✓', path.relative(ROOT, file));
}

// macOS uslubidagi ikonka: qora "squircle" + oq F
const appIcon = (s) => `
  <div style="width:${s}px;height:${s}px;display:flex;align-items:center;justify-content:center">
    <div style="width:${s * 0.82}px;height:${s * 0.82}px;border-radius:${s * 0.185}px;
      background:radial-gradient(120% 90% at 30% 0%,#2a2a30 0%,#0b0b0d 55%,#000 100%);
      box-shadow:inset 0 0 0 ${Math.max(1, s / 256)}px rgba(255,255,255,.10), 0 ${s * 0.02}px ${s * 0.04}px rgba(0,0,0,.35);
      display:flex;align-items:center;justify-content:center">
      <div style="width:${s * 0.40}px;height:${s * 0.40}px">${mark('#fff').replace('<svg', '<svg width="100%" height="100%"')}</div>
    </div>
  </div>`;

// Kvadrat (to'liq) ikonka — Windows va sayt uchun
const flatIcon = (s, r) => `
  <div style="width:${s}px;height:${s}px;border-radius:${r}px;background:#000;display:flex;align-items:center;justify-content:center">
    <div style="width:${s * 0.5}px;height:${s * 0.5}px">${mark('#fff').replace('<svg', '<svg width="100%" height="100%"')}</div>
  </div>`;

const trayIcon = (s, color) => `
  <div style="width:${s}px;height:${s}px;display:flex;align-items:center;justify-content:center">
    <div style="width:${s * 0.82}px;height:${s * 0.82}px">${mark(color).replace('<svg', '<svg width="100%" height="100%"')}</div>
  </div>`;

const dmgBg = (scale) => {
  const w = 660 * scale, h = 420 * scale, k = scale;
  return `<div style="width:${w}px;height:${h}px;position:relative;overflow:hidden;font-family:-apple-system,'SF Pro Display','Inter',Arial,sans-serif;
    background:radial-gradient(80% 70% at 50% 0%,#24242a 0%,#0c0c0e 60%,#050505 100%);color:#fff">
    <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:${28 * k}px ${28 * k}px;mask-image:radial-gradient(70% 60% at 50% 45%,#000,transparent)"></div>
    <div style="position:absolute;top:${34 * k}px;left:0;right:0;text-align:center">
      <div style="font-size:${26 * k}px;font-weight:700;letter-spacing:-.02em">Forum'ni o'rnating</div>
      <div style="font-size:${13 * k}px;color:rgba(255,255,255,.55);margin-top:${8 * k}px">Ikonkani <b style="color:#fff">Applications</b> papkasiga sudrab olib boring</div>
    </div>
    <svg style="position:absolute;left:${262 * k}px;top:${196 * k}px" width="${136 * k}" height="${40 * k}" viewBox="0 0 136 40">
      <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient></defs>
      <path d="M6 20 H118" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 9"/>
      <path d="M112 9 L128 20 L112 31" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <div style="position:absolute;bottom:${22 * k}px;left:0;right:0;text-align:center;font-size:${11 * k}px;color:rgba(255,255,255,.38)">
      Birinchi ochishda: Applications → Forum ustida o'ng tugma → <b style="color:rgba(255,255,255,.7)">Open</b>
    </div>
  </div>`;
};

const ogImage = () => `
  <div style="width:1200px;height:630px;position:relative;overflow:hidden;background:radial-gradient(70% 90% at 80% 10%,#2b2b33,#09090b 60%,#000);font-family:Inter,Arial,sans-serif;color:#fff">
    <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px);background-size:40px 40px"></div>
    <div style="position:absolute;left:90px;top:150px;width:150px;height:150px">${flatIcon(150, 36)}</div>
    <div style="position:absolute;left:90px;top:340px;font-size:84px;font-weight:800;letter-spacing:-.04em">Forum</div>
    <div style="position:absolute;left:94px;top:450px;font-size:30px;color:rgba(255,255,255,.65)">IT hamjamiyati uchun desktop ilova — Windows va macOS</div>
  </div>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const B = path.join(ROOT, 'build');
  const A = path.join(ROOT, 'app/assets');
  const W = path.join(ROOT, 'website/assets');

  await shot(page, appIcon(1024), path.join(B, 'icon.png'), 1024, 1024, true);
  await shot(page, flatIcon(256, 0), path.join(B, 'icon-win-256.png'), 256, 256, true);
  await shot(page, flatIcon(512, 112), path.join(A, 'logo.png'), 512, 512, true);
  await shot(page, flatIcon(512, 112), path.join(W, 'logo.png'), 512, 512, true);
  await shot(page, flatIcon(64, 14), path.join(W, 'favicon.png'), 64, 64, true);
  await shot(page, appIcon(512), path.join(W, 'app-icon.png'), 512, 512, true);
  // macOS menu bar (Template = macOS o'zi oq/qora rangga bo'yaydi)
  await shot(page, trayIcon(16, '#000'), path.join(B, 'trayTemplate.png'), 16, 16, true);
  await shot(page, trayIcon(32, '#000'), path.join(B, 'trayTemplate@2x.png'), 32, 32, true);
  // Windows tray
  await shot(page, flatIcon(32, 7), path.join(B, 'tray-win.png'), 32, 32, true);
  // DMG oynasi foni
  await shot(page, dmgBg(1), path.join(B, 'background.png'), 660, 420);
  await shot(page, dmgBg(2), path.join(B, 'background@2x.png'), 1320, 840);
  await shot(page, ogImage(), path.join(W, 'og.png'), 1200, 630);
  await browser.close();
})();
