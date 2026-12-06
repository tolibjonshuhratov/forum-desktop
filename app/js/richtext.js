/* =====================================================================
   Forum — boy matn: ```kod bloklari``` (rangli), `inline kod`, **qalin**,
   to'liq havolalar (http/https), haqiqiy @username (faqat mavjud bo'lsa
   ajralib turadi), #teglar. Postlar, javoblar va chatda ishlatiladi.
   ===================================================================== */
const CODE_LANGS = {
  js: 'JavaScript', javascript: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript', jsx: 'JSX', tsx: 'TSX',
  py: 'Python', python: 'Python', java: 'Java', kt: 'Kotlin', kotlin: 'Kotlin', swift: 'Swift', go: 'Go', rs: 'Rust', rust: 'Rust',
  c: 'C', cpp: 'C++', 'c++': 'C++', cs: 'C#', csharp: 'C#', php: 'PHP', rb: 'Ruby', ruby: 'Ruby', dart: 'Dart', sql: 'SQL',
  html: 'HTML', css: 'CSS', scss: 'SCSS', json: 'JSON', yaml: 'YAML', yml: 'YAML', sh: 'Shell', bash: 'Bash', shell: 'Shell',
  lua: 'Lua', r: 'R', md: 'Markdown', txt: 'Matn', text: 'Matn'
};
const KW = new Set(('abstract and as assert async await break case catch class const continue def default del delete do elif else enum except export extends false final finally fn for from func function go if impl import in instanceof interface is lambda let loop match mod module mut namespace new nil none not null of or package pass private protected pub public raise return self static struct super switch this throw throws trait true try type typeof use val var void where while with yield None True False print println printf fmt console int float double string bool char long short unsigned void auto echo select insert update delete where join on group by order limit into values create table').split(' '));

function hlCode(src, lang) {
  lang = (lang || '').toLowerCase();
  if (lang === 'txt' || lang === 'text') return esc(src);
  const hashComment = /^(py|python|rb|ruby|sh|bash|shell|yaml|yml|r)$/.test(lang);
  const re = new RegExp([
    '(\\/\\*[\\s\\S]*?\\*\\/)',                 // 1 blok izoh
    hashComment ? '(#[^\\n]*)' : '(\\/\\/[^\\n]*|--[^\\n]*)', // 2 qator izoh
    '("(?:\\\\.|[^"\\\\])*"|\'(?:\\\\.|[^\'\\\\])*\'|`(?:\\\\.|[^`\\\\])*`)', // 3 satr
    '(\\b\\d+(?:\\.\\d+)?\\b)',                 // 4 son
    '(\\b[A-Za-z_][A-Za-z0-9_]*\\b)(?=\\s*\\()', // 5 funksiya
    '(\\b[A-Za-z_][A-Za-z0-9_]*\\b)',           // 6 so'z
    '(<\\/?[a-zA-Z][\\w-]*|\\/?>)'              // 7 html teg
  ].join('|'), 'g');
  let out = '', last = 0, m;
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index));
    const t = esc(m[0]);
    if (m[1] || m[2]) out += `<span class="tk-c">${t}</span>`;
    else if (m[3]) out += `<span class="tk-s">${t}</span>`;
    else if (m[4]) out += `<span class="tk-n">${t}</span>`;
    else if (m[5]) out += KW.has(m[5]) ? `<span class="tk-k">${t}</span>` : `<span class="tk-f">${t}</span>`;
    else if (m[6]) out += KW.has(m[6]) ? `<span class="tk-k">${t}</span>` : (/^[A-Z]/.test(m[6]) ? `<span class="tk-t">${t}</span>` : t);
    else if (m[7]) out += `<span class="tk-k">${t}</span>`;
    else out += t;
    last = re.lastIndex;
    if (m[0].length === 0) re.lastIndex++;
  }
  return out + esc(src.slice(last));
}

/* oddiy matn bo'lagi: havola, @mention, #teg, **qalin**, `kod` */
function richInline(text) {
  const parts = String(text).split(/(`[^`\n]+`)/g);
  return parts.map(part => {
    if (/^`[^`\n]+`$/.test(part)) return `<code class="ic">${esc(part.slice(1, -1))}</code>`;
    let h = esc(part);
    h = h.replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"&])/g, (u) => {
      const raw = u.replace(/&amp;/g, '&');
      const label = raw.replace(/^https?:\/\/(www\.)?/, '');
      return `<a href="#" class="lnk" data-act="ext" data-url="${u}" title="${u}">${esc(label.length > 64 ? label.slice(0, 60) + '…' : label)}</a>`;
    });
    h = h.replace(/(^|[\s(>])(forum:\/\/(?:join|g|u|post)\/[A-Za-z0-9_-]{1,40})/g, (m, p, u) => `${p}<a href="#" class="lnk flink" data-act="forum-link" data-href="${u}">${/join\//.test(u) ? ico('users') + "Guruhga qo'shilish" : u}</a>`);
    h = h.replace(/(^|[\s(>])@([a-z0-9_]{3,20})(?![a-z0-9_])/gi, (m, p, u) => `${p}<span class="mention" data-mu="${u.toLowerCase()}">@${u}</span>`);
    h = h.replace(/(^|[\s(>])#([\p{L}0-9_]{2,40})/gu, (m, p, t) => `${p}<a href="#" class="tag" data-act="tag" data-tag="${esc(t.toLowerCase())}">#${t}</a>`);
    h = h.replace(/\*\*([^*\n]{1,200})\*\*/g, '<b>$1</b>');
    return h;
  }).join('');
}
/* to'liq: kod bloklari + qolgani */
function richText(text) {
  const src = String(text == null ? '' : text);
  const re = /```([a-zA-Z0-9+#-]*)[ \t]*\n?([\s\S]*?)```/g;
  let out = '', last = 0, m;
  while ((m = re.exec(src))) {
    out += richInline(src.slice(last, m.index).replace(/\n$/, ''));
    const lang = (m[1] || '').toLowerCase();
    const code = m[2].replace(/\n$/, '');
    out += `<div class="codeblock" data-code="${esc(code)}"><div class="cb-head"><span>${esc(CODE_LANGS[lang] || lang || 'Kod')}</span><button class="cb-copy" data-act="copy-code">${ico('copy')}Nusxalash</button></div><pre><code>${hlCode(code, lang)}</code></pre></div>`;
    last = re.lastIndex;
  }
  out += richInline(src.slice(last).replace(/^\n/, ''));
  return out;
}
act('copy-code', (el) => {
  const code = el.closest('.codeblock').dataset.code;
  const txt = document.createElement('textarea'); txt.innerHTML = code; // HTML entitylarni ochish
  copyText(txt.value, 'Kod nusxalandi');
});

/* @mention lar: faqat haqiqatan mavjud username bo'lsa ko'k va bosiladigan bo'ladi */
const MENTION_OK = new Map(); // username -> true/false
async function validateMentions(root) {
  const els = $$('.mention:not([data-checked])', root || document);
  if (!els.length) return;
  const names = [...new Set(els.map(e => e.dataset.mu))];
  await Promise.all(names.map(async n => {
    if (MENTION_OK.has(n)) return;
    if (S.users[n]) { MENTION_OK.set(n, n); return; }
    // asl kalit yoki o'zgartirilgan @handle — ikkalasi ham topiladi
    try { const u = await getUser(n); MENTION_OK.set(n, u ? u.username : false); }
    catch (e) { MENTION_OK.set(n, false); }
  }));
  els.forEach(e => {
    e.dataset.checked = '1';
    const key = MENTION_OK.get(e.dataset.mu);
    if (key) { e.classList.add('ok'); e.dataset.act = 'user'; e.dataset.u = key; }
  });
}

/* emoji'lar hamma joyda faqat SVG rasm (Twemoji 17, ilova ichida — internet shart emas).
   Mahalliy fayl topilmasa CDN, u ham bo'lmasa matnga qaytadi (faqat shu bitta rasm). */
const TWEMOJI_BASE = './vendor/twemoji/';
const TWEMOJI_CDN = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@17.0.2/assets/svg/';
document.addEventListener('error', (e) => {
  const t = e.target;
  if (!t || t.tagName !== 'IMG' || !t.classList || !(t.classList.contains('emo') || t.classList.contains('emo-gift'))) return;
  if (t.classList.contains('emo-gift') && t.dataset.fb) { t.style.visibility = 'hidden'; return; }
  const file = String(t.getAttribute('src') || '').split('/').pop();
  if (!t.dataset.fb && file) { t.dataset.fb = '1'; t.src = TWEMOJI_CDN + file; }
  else t.replaceWith(document.createTextNode(t.alt || ''));
}, true);
function emojiCode(ch) {
  if (!window.twemoji) return '';
  return twemoji.convert.toCodePoint(String(ch).indexOf('\u200d') < 0 ? String(ch).replace(/\ufe0f/g, '') : String(ch));
}
/* bitta emoji → <img> (tugmalar, reaksiyalar, sovg'alar uchun) */
function emojiImg(ch, cls) {
  const c = emojiCode(ch);
  if (!c) return esc(ch);
  return `<img class="emo ${cls || ''}" draggable="false" alt="${esc(ch)}" src="${TWEMOJI_BASE}${c}.svg">`;
}
function emojify(root) {
  if (!window.twemoji || !root) return;
  try { twemoji.parse(root, { callback: (icon) => TWEMOJI_BASE + icon + '.svg', className: 'emo' }); } catch (e) {}
}
/* matnli element yangilangandan keyin: emoji + mention */
function enhance(root) { emojify(root); validateMentions(root); }
