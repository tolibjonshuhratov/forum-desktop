/* =====================================================================
   Forum — yadro: Firebase, holat, yordamchilar, router, modal, toast,
   bildirishnoma va ovozlar
   ===================================================================== */
firebase.initializeApp(FORUM_CONFIG.firebase);
const auth = firebase.auth();
const db = firebase.firestore();
const FV = firebase.firestore.FieldValue;
let sb = null;
try { sb = supabase.createClient(FORUM_CONFIG.supabaseUrl, FORUM_CONFIG.supabaseKey); } catch (e) { console.warn('Supabase ulanmadi', e); }
const DESKTOP = window.forum || null;

/* ---------------- holat ---------------- */
const S = {
  me: null,                 // joriy foydalanuvchi hujjati
  following: new Set(),     // men obuna bo'lganlar
  blocked: new Set(),       // men bloklaganlar
  blockedBy: new Set(),     // meni bloklaganlar (ular menga ko'rinmaydi)
  users: {},                // username -> user (kesh)
  usersT: {},               // username -> yuklangan vaqt
  tab: 'home',
  param: null,
  history: [],
  focused: true,
  booted: false
};

/* ---------------- yordamchilar ---------------- */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const now = () => Date.now();
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function safeUrl(u) {
  if (!u || typeof u !== 'string') return '';
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(u)) return u;
  try { const x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : ''; } catch (e) { return ''; }
}
function initials(name) { return (name || '?').trim().split(/\s+/).slice(0, 2).map(w => (w[0] || '').toUpperCase()).join('') || '?'; }
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function fmtNum(n) {
  n = n || 0;
  if (n < 1000) return String(n);
  if (n < 1e6) return (n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, '') + 'K';
  return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
}
const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const MONTHS_FULL = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
function fmtTime(ts) { const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function fmtDate(ts, full) {
  const d = new Date(ts);
  const y = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
  return d.getDate() + ' ' + (full ? MONTHS_FULL : MONTHS)[d.getMonth()] + y;
}
function timeAgo(ts) {
  if (!ts) return '';
  const s = Math.max(0, (now() - ts) / 1000);
  if (s < 45) return 'hozir';
  if (s < 3600) return Math.floor(s / 60) + ' daq';
  if (s < 86400) return Math.floor(s / 3600) + ' soat';
  if (s < 86400 * 7) return Math.floor(s / 86400) + ' kun';
  return fmtDate(ts);
}
function dayLabel(ts) {
  const d = new Date(ts); const t = new Date();
  const y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Bugun';
  if (d.toDateString() === y.toDateString()) return 'Kecha';
  return fmtDate(ts, true);
}
function pairKey(a, b) { return [a, b].sort().join('__'); }
function isAdmin() { return !!(auth.currentUser && auth.currentUser.email === FORUM_CONFIG.adminEmail); }
function usernameToEmail(u) { return u + FORUM_CONFIG.emailSuffix; }

/* matn: havola, @mention, #teg, kod — richtext.js da */
function rich(text) { return richText(text); }
function extractTags(text) { return [...new Set((String(text).match(/#[\p{L}0-9_]{2,40}/gu) || []).map(t => t.slice(1).toLowerCase()))].slice(0, 10); }
function extractMentions(text) { return [...new Set((String(text).match(/(^|[\s(])@([a-z0-9_]{3,20})\b/gi) || []).map(m => m.trim().replace(/^\(?@/, '').toLowerCase()))].slice(0, 8); }
function firstUrl(text) { const m = String(text).match(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/); return m ? m[0] : null; }

/* ---------------- foydalanuvchilar keshi ---------------- */
async function getUser(username, fresh) {
  if (!username) return null;
  username = String(username).toLowerCase().replace(/^@/, '');
  if (HANDLE_KEY[username]) username = HANDLE_KEY[username];
  const c = S.users[username];
  if (c && !fresh && now() - (S.usersT[username] || 0) < 120000) return c;
  try {
    const s = await db.collection('users').doc(username).get();
    if (!s.exists) {
      if (c) return c;
      // username o'zgartirilgan bo'lishi mumkin: @handle → asl kalit
      const key = await handleToKey(username);
      if (key && key !== username) return getUser(key, fresh);
      return null;
    }
    S.users[username] = s.data(); S.usersT[username] = now();
    noteHandle(S.users[username]);
    return S.users[username];
  } catch (e) { return c || null; }
}
async function getUsers(list) {
  const uniq = [...new Set(list.filter(Boolean))];
  const got = await Promise.all(uniq.map(u => getUser(u)));
  const out = []; const seen = new Set();
  got.forEach(u => { if (u && u.username && !seen.has(u.username)) { seen.add(u.username); out.push(u); } });
  await ensurePerks(out.map(u => u.username));
  return out;
}
/* ---- ko'rinadigan username (@handle) ----
   users/{kalit} hujjatining ID si (kalit) hech qachon o'zgarmaydi — chat, post, obuna hammasi shunga bog'langan.
   Foydalanuvchi o'z username'ini o'zgartirsa, u "handle" maydoniga yoziladi va handles/{handle} → {key} xaritasi yaratiladi. */
const HANDLE_KEY = {};   // handle -> kalit
function noteHandle(u) { if (u && u.handle && u.username && u.handle !== u.username) HANDLE_KEY[u.handle] = u.username; }
function handleOf(x) {
  if (!x) return '';
  const u = typeof x === 'string' ? (S.users[x] || null) : x;
  return (u && u.handle) || (typeof x === 'string' ? x : (u && u.username) || '');
}
function atHandle(x) { return '@' + handleOf(x); }
async function handleToKey(h) {
  h = String(h || '').toLowerCase().replace(/^@/, '');
  if (!/^[a-z0-9_]{3,20}$/.test(h)) return null;
  if (HANDLE_KEY[h]) return HANDLE_KEY[h];
  try {
    const s = await db.collection('handles').doc(h).get();
    if (s.exists && s.data().key) { const k = String(s.data().key); if (k !== h) HANDLE_KEY[h] = k; return k; }
  } catch (e) {}
  return null;
}
function cacheUser(u) { if (u && u.username) { S.users[u.username] = u; S.usersT[u.username] = now(); noteHandle(u); } }

/* ---------------- avatar ---------------- */
function avatar(u, size, opts) {
  opts = opts || {};
  const p = u ? getPerks(u.username) : {};
  const ring = (u && premiumActive(p) && p.ring && !opts.ring) ? ringAttr(p.ring, tintOf(p, 'ring')) : (opts.ring ? ringAttr(opts.ring, opts.ringTint) : { cls: '', style: '' });
  const cls = `av ${size || ''}${opts.noRing ? '' : ring.cls}`;
  const src = u && safeUrl(u.avatar);
  const inner = src ? `<img src="${esc(src)}" alt="" loading="lazy" draggable="false">` : `<div class="av-in">${esc(initials(u ? u.name : '?'))}</div>`;
  const act = opts.noLink || !u ? '' : ` data-act="user" data-u="${esc(u.username)}"`;
  let extra = '';
  if (opts.online) extra += '<span class="on-dot"></span>';
  if (opts.follow && u && S.me && u.username !== S.me.username && !S.following.has(u.username)) {
    extra += `<span class="av-follow" data-act="follow" data-u="${esc(u.username)}" title="Obuna bo'lish">${ico('plus')}</span>`;
  }
  return `<div class="${cls}"${act}${ring.style && !opts.noRing ? ` style="${ring.style}"` : ''}>${inner}${extra}</div>`;
}

/* ---------------- harakatlar (event delegation) ---------------- */
const ACTIONS = {};
function act(name, fn) { ACTIONS[name] = fn; }
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  e.stopPropagation();
  closeMenus();
  try { fn(el, e); } catch (err) { console.error(err); }
});
act('ext', (el) => openExternal(el.dataset.url));
act('user', (el) => go('profile', el.dataset.u));
act('tag', (el) => go('search', { tag: el.dataset.tag }));
act('nav', (el) => go(el.dataset.tab));
act('back', () => goBack());
act('close-modal', () => closeModal());
act('open-site', async () => { const info = DESKTOP ? await DESKTOP.info() : null; openExternal(info ? info.site : location.href); });
function openExternal(url) {
  const u = safeUrl(url); if (!u) return;
  if (DESKTOP) DESKTOP.openExternal(u); else window.open(u, '_blank', 'noopener');
}

/* ---------------- router ---------------- */
const VIEWS = {};       // tab -> { render(param), title, wide }
function registerView(tab, def) { VIEWS[tab] = def; }
function go(tab, param, opts) {
  opts = opts || {};
  if (!VIEWS[tab]) return;
  if (tab === 'profile' && !param && S.me) param = S.me.username;
  if (!opts.noHistory && (S.tab !== tab || JSON.stringify(S.param) !== JSON.stringify(param))) S.history.push({ tab: S.tab, param: S.param });
  if (S.history.length > 50) S.history.shift();
  $$('#modals .modal-bg').forEach(m => m.remove());
  closeMenus();
  const prevTab = S.tab;
  S.tab = tab; S.param = param;
  if (VIEWS[prevTab] && VIEWS[prevTab].leave && prevTab !== tab) VIEWS[prevTab].leave();
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'view-' + tab));
  const railTab = (tab === 'profile' && param && S.me && param !== S.me.username) || tab === 'post' ? null : tab;
  $$('#rail .rail-btn').forEach(b => b.classList.toggle('on', b.dataset.tab === railTab));
  $('#app').classList.toggle('wide', !!VIEWS[tab].wide);
  $('#tbTitle').textContent = VIEWS[tab].title ? VIEWS[tab].title(param) : 'Forum';
  const view = $('#view-' + tab);
  if (!opts.keepScroll) view.scrollTop = 0;
  VIEWS[tab].render(param, view);
}
function goBack() {
  const prev = S.history.pop();
  if (prev && VIEWS[prev.tab]) go(prev.tab, prev.param, { noHistory: true });
  else go('home', null, { noHistory: true });
}
function backBtn() { return `<button class="icon-btn" data-act="back" title="Orqaga">${ico('back')}</button>`; }

/* ---------------- modal ---------------- */
function openModal(html, cls, onClose) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-bg';
  wrap.innerHTML = `<div class="modal ${cls || ''}">${html}</div>`;
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeModal(wrap); });
  wrap._onClose = onClose;
  $('#modals').appendChild(wrap);
  hydrateIcons(wrap);
  return wrap.querySelector('.modal');
}
function closeModal(which) {
  const list = $$('#modals .modal-bg');
  const el = which || list[list.length - 1];
  if (!el) return;
  if (el._onClose) try { el._onClose(); } catch (e) {}
  el.remove();
}
function modalHead(title, opts) {
  opts = opts || {};
  return `<div class="modal-head">${opts.left || `<button class="icon-btn" data-act="close-modal">${ico('close')}</button>`}<h3>${esc(title)}</h3>${opts.right || '<span style="width:38px"></span>'}</div>`;
}
function confirmDialog({ title, text, ok, danger, cancel }) {
  return new Promise((resolve) => {
    let done = false;
    const m = openModal(`<div class="confirm-body"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}</div>
      <div class="confirm-foot"><button class="btn btn-soft btn-lg" data-r="0">${esc(cancel || 'Bekor qilish')}</button>
      <button class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-lg" data-r="1">${esc(ok || 'Ha')}</button></div>`, 'sm', () => { if (!done) resolve(false); });
    m.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => { done = true; resolve(b.dataset.r === '1'); closeModal(); }));
  });
}

/* ---------------- menyu (popover) ---------------- */
function closeMenus() { $$('.menu-pop, .emoji-pop').forEach(m => m.remove()); }
document.addEventListener('mousedown', (e) => { if (!e.target.closest('.menu-pop, .emoji-pop')) closeMenus(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if ($('.menu-pop, .emoji-pop')) return closeMenus();
    if ($('.lightbox')) return $('.lightbox').remove();
    if ($('#modals .modal-bg')) return closeModal();
  }
});
function placePop(pop, anchor, prefer) {
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect();
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let left = prefer === 'left' ? r.left : r.right - pw;
  let top = r.bottom + 6;
  if (top + ph > innerHeight - 10) top = r.top - ph - 6;
  left = Math.max(10, Math.min(left, innerWidth - pw - 10));
  top = Math.max(50, top);
  pop.style.left = left + 'px'; pop.style.top = top + 'px';
}
function showMenu(anchor, items) {
  closeMenus();
  const pop = document.createElement('div');
  pop.className = 'menu-pop';
  items.forEach(it => {
    if (it === '-') { pop.appendChild(document.createElement('hr')); return; }
    const b = document.createElement('button');
    if (it.danger) b.className = 'danger';
    b.innerHTML = `${ico(it.icon || 'info')}<span>${esc(it.label)}</span>`;
    b.addEventListener('click', (e) => { e.stopPropagation(); closeMenus(); it.fn(); });
    pop.appendChild(b);
  });
  placePop(pop, anchor);
}

/* ---------------- emoji tanlagich ---------------- */
const EMOJI_SETS = {
  '😀': '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😮‍💨 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🥵 🥶 🥴 😵 🤯 🤠 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 💩 🤖',
  '👍': '👍 👎 👌 🤌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 🤝 🙏 👏 🙌 👐 🤲 💪 🦾 ✍️ 💅 🫶 🫡 🫰 🫵 🧠 👀 👁️',
  '🕌': '🕌 🕋 📿 🤲 🌙 ⭐ ✨ 🌴 🕯️ 📖 ☪️ 🌟 🙏 💚 🤍 🌾 🍯 🥛 🫖 🍵',
  '❤️': '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💯 💢 💥 💫 💦 💨 ✨ ⭐ 🌟 🔥 🎉 🎊 🎁 🏆 🥇 👑 💎 ✅ ❌ ⚠️ ❓ ❗',
  '💻': '💻 🖥️ ⌨️ 🖱️ 🖨️ 📱 📲 💾 💿 🧮 🔌 🔋 📡 🛰️ 🤖 👾 🎮 🕹️ 🧩 🔧 🔨 🛠️ ⚙️ 🧪 🔬 🔭 📊 📈 📉 🗂️ 📁 📝 📌 📎 🔗 🔒 🔓 🔑 🐛 🐞 🚀 🛸 ☁️ 🌐 🧑‍💻 👨‍💻 👩‍💻',
  '🐶': '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🦅 🦉 🐺 🐴 🦄 🐝 🦋 🐢 🐍 🐙 🐬 🐳 🦈 🌵 🌲 🌴 🌸 🌹 🌻 🌈 ☀️ 🌙 ⚡ ❄️ 🌊',
  '🍕': '🍎 🍊 🍋 🍌 🍉 🍇 🍓 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🌽 🥕 🍞 🧀 🍗 🍖 🌭 🍔 🍟 🍕 🌮 🍜 🍝 🍣 🍦 🍩 🍪 🎂 🍫 🍬 ☕ 🍵 🥤',
  '⚽': '⚽ 🏀 🏈 ⚾ 🎾 🏐 🎱 🏓 🥊 🎯 🎲 🎸 🎹 🥁 🎤 🎧 🎬 📷 🚗 ✈️ 🏠 📚 ✏️ ⏰ 💰 💳 🎓 🏁'
};
function emojiPicker(anchor, onPick) {
  closeMenus();
  const pop = document.createElement('div');
  pop.className = 'emoji-pop';
  const keys = Object.keys(EMOJI_SETS);
  let cur = keys[0];
  const draw = () => {
    pop.innerHTML = `<div class="emoji-tabs">${keys.map(k => `<button class="${k === cur ? 'on' : ''}" data-k="${k}">${emojiImg(k)}</button>`).join('')}</div>
      <div class="emoji-grid">${EMOJI_SETS[cur].split(' ').map(e => `<button data-e="${e}">${emojiImg(e)}</button>`).join('')}</div>`;
  };
  draw();
  pop.addEventListener('mousedown', (e) => e.preventDefault());
  pop.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.k) { cur = t.dataset.k; draw(); }
    else if (t.dataset.e) onPick(t.dataset.e);
  });
  placePop(pop, anchor, 'left');
}
function insertAtCursor(ta, text) {
  const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? ta.value.length;
  ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
  ta.selectionStart = ta.selectionEnd = s + text.length;
  ta.dispatchEvent(new Event('input'));
  ta.focus();
}
function autoGrow(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 420) + 'px'; }

/* ---------------- toast ---------------- */
function toast(title, body, type, onClick) {
  const t = document.createElement('div');
  t.className = 'toast ' + (type || '');
  const icon = type === 'ok' ? 'check' : type === 'err' ? 'info' : type === 'msg' ? 'chat' : 'bell';
  t.innerHTML = `<div class="t-ico">${ico(icon)}</div><div style="min-width:0"><b>${esc(title)}</b>${body ? `<span>${esc(body)}</span>` : ''}</div>`;
  t.addEventListener('click', () => { if (onClick) onClick(); t.remove(); });
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 4200);
}

/* ---------------- lightbox ---------------- */
function lightbox(urls, idx) {
  urls = urls.map(safeUrl).filter(Boolean); if (!urls.length) return;
  let i = idx || 0;
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  const draw = () => {
    lb.innerHTML = `<img src="${esc(urls[i])}" alt="">
      <button class="icon-btn lb-x">${ico('close')}</button>
      ${urls.length > 1 ? `<button class="icon-btn lb-nav lb-prev">${ico('back')}</button><button class="icon-btn lb-nav lb-next">${ico('chevR')}</button><div class="lb-count">${i + 1} / ${urls.length}</div>` : ''}`;
  };
  draw();
  lb.addEventListener('click', (e) => {
    if (e.target.closest('.lb-prev')) { i = (i - 1 + urls.length) % urls.length; draw(); return; }
    if (e.target.closest('.lb-next')) { i = (i + 1) % urls.length; draw(); return; }
    if (e.target.tagName !== 'IMG') lb.remove();
  });
  document.body.appendChild(lb);
}

/* ---------------- rasm yuklash ---------------- */
function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { res(img); };
    img.onerror = rej;
    img.src = url;
  });
}
async function compressImage(file, maxDim, quality) {
  const img = await loadImage(file);
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', quality || 0.85));
  return { blob, w: c.width, h: c.height, dataUrl: () => c.toDataURL('image/jpeg', quality || 0.85) };
}
async function uploadBlob(blob, folder, ext) {
  if (!sb) throw new Error('storage');
  const path = `${folder}/${S.me.username}_${now()}_${Math.random().toString(36).slice(2, 8)}.${ext || 'jpg'}`;
  const { error } = await sb.storage.from(FORUM_CONFIG.supabaseBucket).upload(path, blob, { contentType: blob.type || 'application/octet-stream', cacheControl: '31536000' });
  if (error) throw error;
  const { data } = sb.storage.from(FORUM_CONFIG.supabaseBucket).getPublicUrl(path);
  return { url: data.publicUrl, path };
}
async function deleteBlob(path) { if (!path || !sb) return; try { await sb.storage.from(FORUM_CONFIG.supabaseBucket).remove([path]); } catch (e) {} }
function pickFiles(accept, multiple) {
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept; inp.multiple = !!multiple;
    inp.onchange = () => res(Array.from(inp.files || []));
    inp.click();
  });
}

/* ---------------- sozlamalar (lokal) ---------------- */
const PREF_DEFAULTS = { glass: true, theme: 'dark', fsize: 'md', notifMsg: true, notifPost: 'following', notifAct: true, sound: 'forum', askedNotif: false };
function prefKey() { return 'forum_prefs_' + (S.me ? S.me.username : 'guest'); }
function getPrefs() { try { return { ...PREF_DEFAULTS, ...JSON.parse(localStorage.getItem(prefKey()) || '{}') }; } catch (e) { return { ...PREF_DEFAULTS }; } }
function setPref(k, v) { const p = getPrefs(); p[k] = v; try { localStorage.setItem(prefKey(), JSON.stringify(p)); } catch (e) {} applyPrefs(); }
let systemDark = matchMedia('(prefers-color-scheme: dark)').matches;
function applyPrefs() {
  const p = getPrefs();
  const theme = p.theme === 'system' ? (systemDark ? 'dark' : 'light') : p.theme;
  document.body.classList.toggle('theme-dark', theme === 'dark');
  document.body.classList.toggle('theme-light', theme === 'light');
  document.body.classList.remove('fs-sm', 'fs-md', 'fs-lg');
  document.body.classList.add('fs-' + p.fsize);
  document.body.classList.toggle('glass', p.glass !== false);
  if (DESKTOP) DESKTOP.setTheme(theme);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => { systemDark = e.matches; applyPrefs(); });

/* ---------------- ovozlar ---------------- */
let audioCtx = null;
function tone(freq, delay, dur, vol, type) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime + delay;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) {}
}
function playSound(kind) {
  if (getPrefs().sound !== 'forum') return;
  if (DESKTOP && S.desktopSettings && S.desktopSettings.muted) return;
  if (kind === 'msg') { tone(880, 0, .12, .12); tone(1320, .09, .16, .1); }
  else if (kind === 'post') { tone(660, 0, .1, .09); tone(990, .08, .1, .08); tone(1320, .16, .18, .07); }
  else if (kind === 'sent') { tone(1200, 0, .06, .04, 'triangle'); }
  else { tone(1046, 0, .14, .1); tone(784, .12, .2, .08); }
}

/* ---------------- tizim bildirishnomasi ---------------- */
function notify({ title, body, route, kind }) {
  const p = getPrefs();
  if (p.sound === 'forum') playSound(kind);
  const silent = p.sound !== 'system';
  if (S.focused && document.hasFocus()) {
    toast(title, body, kind === 'msg' ? 'msg' : '', route ? () => routeTo(route) : null);
    return;
  }
  if (DESKTOP) { DESKTOP.notify({ title, body, route, silent, bounce: kind === 'msg' }); return; }
  if ('Notification' in window && Notification.permission === 'granted') {
    const n = new Notification(title, { body, silent, icon: './assets/logo.png' });
    n.onclick = () => { window.focus(); if (route) routeTo(route); };
  }
}
function routeTo(route) {
  if (!route) return;
  if (route.type === 'u') go('profile', route.id);
  else if (route.type === 'post') go('post', route.id);
  else if (route.type === 'chat') go('messages', { type: 'dm', id: route.id });
  else if (route.type === 'group') go('messages', { type: 'group', id: route.id });
  else if (route.type === 'arena') go('arena', route.id || null);
  else if (route.type === 'premium') go('premium');
  else if (route.type === 'activity') go('activity');
  else if (route.type === 'forum') ACTIONS['open-forum-chat']();
  else if (route.type === 'join') joinByCode(route.id);
  else if (route.type === 'g') openGroupByHandle(route.id);
}

/* dock / taskbar badge */
function updateBadge(count) {
  document.title = count > 0 ? `(${count}) Forum` : 'Forum';
  if (!DESKTOP) return;
  let overlay = null;
  if (count > 0 && DESKTOP.platform === 'win32') {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    x.fillStyle = '#ff3a5c'; x.beginPath(); x.arc(16, 16, 16, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 18px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(count > 9 ? '9+' : String(count), 16, 17);
    overlay = c.toDataURL();
  }
  DESKTOP.setBadge(count, overlay);
}

/* onlayn/oflayn */
/* yangi qo'shilgan elementlarda emoji va @mention larni avtomatik qayta ishlash */
let _enhQueue = new Set(), _enhRaf = 0;
new MutationObserver((muts) => {
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType !== 1 || (n.tagName === 'IMG' && n.classList.contains('emo'))) continue;
    if (n.closest && n.closest('textarea, input, .no-enhance')) continue;
    _enhQueue.add(n);
  }
  if (_enhQueue.size && !_enhRaf) _enhRaf = requestAnimationFrame(() => {
    const list = [..._enhQueue]; _enhQueue.clear(); _enhRaf = 0;
    list.forEach(n => { if (n.isConnected && typeof enhance === 'function') enhance(n); });
  });
}).observe(document.documentElement, { childList: true, subtree: true });

/* Ro'yxatni qayta chizishda o'zgarmagan qatorlarni ALMASHTIRMAYMIZ (eski DOM qoladi).
   Shunda ism effektlari, animatsiyalar va rasmlar "qayta yuklangandek" boshidan boshlanmaydi. */
function patchHtml(box, html) {
  if (!box) return;
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const next = [...tpl.content.children];
  const pool = new Map();
  for (const old of [...box.children]) {
    const k = old._src;
    if (!k) continue;
    if (!pool.has(k)) pool.set(k, []);
    pool.get(k).push(old);
  }
  const out = next.map(n => {
    const src = n.outerHTML;
    const same = pool.get(src);
    if (same && same.length) return same.shift();
    n._src = src;
    return n;
  });
  // keraksiz eski qatorlarni olib tashlash, keyin tartib bo'yicha joylash (faqat kerakli joyda ko'chiriladi)
  const keep = new Set(out);
  for (const old of [...box.childNodes]) if (!keep.has(old)) old.remove();
  out.forEach((n, i) => { if (box.children[i] !== n) box.insertBefore(n, box.children[i] || null); });
}

/* Cheksiz CSS animatsiyalarni (ism effekti, emoji, avatar halqasi, sovg'a effektlari, "yozmoqda" nuqtalari)
   bitta umumiy vaqt chizig'iga bog'laymiz: element qayta chizilsa ham animatsiya uzilmaydi,
   to'xtagan joyidan silliq davom etadi. */
(function () {
  if (!document.getAnimations || typeof CSSAnimation === 'undefined') return;
  let raf = 0;
  const sync = () => {
    raf = 0;
    for (const a of document.getAnimations()) {
      if (a._fsync || !(a instanceof CSSAnimation)) continue;
      try {
        if (a.playState === 'paused') continue;
        const t = a.effect && a.effect.getTiming();
        a._fsync = 1;
        if (!t || t.iterations !== Infinity) continue;
        // faqat endigina boshlangan animatsiyalar bog'lanadi (allaqachon ketayotganlari sakramasin)
        if (a.currentTime != null && a.currentTime > 150) continue;
        a.startTime = 0;
      } catch (e) {}
    }
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(sync); };
  new MutationObserver(kick).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  kick();
})();

function updateOnline() { $('#offline').classList.toggle('hidden', navigator.onLine); }
addEventListener('online', updateOnline); addEventListener('offline', updateOnline);
