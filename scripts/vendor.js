/* npm install dan keyin Firebase va Supabase brauzer fayllarini app/vendor ga nusxalaydi.
   Shu sabab ilova CDN'ga bog'liq emas va tezroq ochiladi. */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'app', 'vendor');
fs.mkdirSync(out, { recursive: true });
const files = [
  ['node_modules/firebase/firebase-app-compat.js', 'firebase-app-compat.js'],
  ['node_modules/firebase/firebase-auth-compat.js', 'firebase-auth-compat.js'],
  ['node_modules/firebase/firebase-firestore-compat.js', 'firebase-firestore-compat.js'],
  ['node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'supabase.js'],
  ['node_modules/@twemoji/api/dist/twemoji.min.js', 'twemoji.min.js']
];
for (const [src, dst] of files) {
  const from = path.join(root, src);
  if (!fs.existsSync(from)) { console.warn('[vendor] topilmadi:', src); continue; }
  fs.copyFileSync(from, path.join(out, dst));
  console.log('[vendor]', dst);
}
