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
const manifest = { version: all.digest('hex').slice(0, 16), minShell: MIN_SHELL, builtAt: new Date().toISOString(), files };
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`[live] ${Object.keys(files).length} fayl, versiya ${manifest.version}, minShell ${MIN_SHELL}`);
