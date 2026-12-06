/* Jonli yangilanish to'plamini yaratadi: app/ → website/live/ + manifest.json
   Netlify har safar GitHub'ga push qilinganda shu skriptni o'zi ishga tushiradi
   (netlify.toml). Ilovalar website/live/manifest.json ni tekshirib, o'zgargan
   fayllarni yuklab oladi va o'zi yangilanadi. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'app');
const OUT = path.join(ROOT, 'website', 'live');
const pkg = require(path.join(ROOT, 'package.json'));
// Jonli to'plam ishlashi uchun kerak bo'lgan eng past ilova versiyasi.
// electron/ (qobiq) da o'zgarish qilsangiz — buni oshiring va yangi reliz chiqaring.
const MIN_SHELL = pkg.forum && pkg.forum.minShell || '1.2.0';

function walk(dir, base = '') {
  let out = [];
  for (const name of fs.readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const full = path.join(dir, name), rel = base ? base + '/' + name : name;
    if (fs.statSync(full).isDirectory()) out = out.concat(walk(full, rel)); else out.push(rel);
  }
  return out;
}
// Himoya: app/ to'liq bo'lmasa (masalan, faqat bir nechta fayl yuklangan bo'lsa)
// buzilgan yangilanish hamma ilovalarga tarqalmasligi uchun build TO'XTATILADI.
// Netlify bunday holda eski (ishlayotgan) saytni qoldiradi.
const REQUIRED = ['index.html', 'css/app.css', 'css/v14.css', 'js/core.js', 'js/boot.js', 'js/config.js',
  'js/chat.js', 'js/feed.js', 'js/gifts.js', 'js/admin.js', 'js/admin-sec.js', 'js/security.js', 'js/richtext.js'];
const missing = REQUIRED.filter(f => !fs.existsSync(path.join(SRC, f)));
if (missing.length) {
  console.error('[live] XATO: app/ papkasi to\'liq emas. Yo\'q fayllar: ' + missing.join(', '));
  console.error('[live] Butun loyihani (to\'liq zip) qo\'ying va qayta push qiling.');
  process.exit(1);
}
const html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const refs = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?#]+)"/g)].map(m => m[1]);
const badRefs = refs.filter(r => !fs.existsSync(path.join(SRC, r)));
if (badRefs.length) {
  console.error('[live] XATO: index.html quyidagi fayllarni chaqiradi, lekin ular yo\'q: ' + badRefs.join(', '));
  process.exit(1);
}
if (!fs.existsSync(path.join(SRC, 'vendor', 'twemoji')) || fs.readdirSync(path.join(SRC, 'vendor', 'twemoji')).length < 500) {
  console.error('[live] XATO: app/vendor/twemoji yo\'q yoki to\'liq emas.');
  process.exit(1);
}
fs.rmSync(OUT, { recursive: true, force: true });
const files = {};
const all = crypto.createHash('sha256');
for (const rel of walk(SRC).sort()) {
  const buf = fs.readFileSync(path.join(SRC, rel));
  const h = crypto.createHash('sha256').update(buf).digest('hex');
  files[rel] = h; all.update(rel + ':' + h + '\n');
  const dst = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(path.join(SRC, rel), dst);
}
// Yangilanish turi (package.json → forum.updateType):
//   "important" — yangi funksiya yoki tuzatish: ilovalar so'ramasdan o'zi yangilanadi
//   "design"    — faqat ko'rinish o'zgargan: ilova foydalanuvchidan so'raydi
const UPDATE_TYPE = (pkg.forum && pkg.forum.updateType) === 'important' ? 'important' : 'design';
const NOTE = String((pkg.forum && pkg.forum.updateNote) || '').slice(0, 300);
const manifest = { version: all.digest('hex').slice(0, 16), minShell: MIN_SHELL, appVersion: pkg.version, type: UPDATE_TYPE, note: NOTE, builtAt: new Date().toISOString(), files };
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`[live] ${Object.keys(files).length} fayl, versiya ${manifest.version}, minShell ${MIN_SHELL}, turi ${UPDATE_TYPE}`);
