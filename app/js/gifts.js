/* =====================================================================
   Forum — SOVG'ALAR (Telegram uslubida, VC evaziga)
   config/gifts        = { p: { giftId: [narx, nusxa, almashtirish, yangilash, faol] } }  (admin)
   giftStock/{giftId}  = { sold, supply, last }      — cheklangan (VIP) sovg'alar hisobi
   giftUpN/{giftId}    = { n, last }                 — kolleksiya raqamlari
   userGifts/{iid}     = { gift, owner, from, msg, anon, ts, price, conv, shown, pinned, num,
                           replyTo?, replied?, up?{n,ts}, prev? }
   perks: lastGift / lastSold / lastUpg (to'lov), giftBg/giftBgG, giftStatus/giftStatusG
   Qanday ishlaydi:
     1) Do'kondan sovg'a tanlanadi → o'zingizga yoki boshqa odamga yuboriladi (VC yechiladi;
        admin uchun bepul). Qabul qiluvchiga chatda chiroyli xabar boradi.
     2) Egasi: profilda ko'rsatadi/yashiradi, mahkamlaydi, profil foni yoki emoji status
        qiladi, VC ga almashtiradi yoki kolleksiyaga yangilaydi (raqam + noyob fon/naqsh).
     3) Yangilangan (kolleksion) sovg'ani boshqa odamga o'tkazish mumkin.
   ===================================================================== */
const GIFT = { cfg: null, cfgT: 0, stock: {}, cache: {} };
const TIER_RANK = { common: 0, rare: 1, epic: 2, legend: 3, vip: 4 };
const SYM_PATH = {
  star: 'M5 0l1.5 3.3L10 3.8 7.4 6.2 8.1 10 5 8.1 1.9 10l.7-3.8L0 3.8l3.5-.5z',
  heart: 'M5 9S0 6 0 2.9A2.6 2.6 0 0 1 5 1.6 2.6 2.6 0 0 1 10 2.9C10 6 5 9 5 9z',
  gem: 'M2 0h6l2 3-5 7-5-7z',
  moon: 'M6.5 0A5 5 0 1 0 10 8.5 4 4 0 0 1 6.5 0z',
  spark: 'M5 0l1 4 4 1-4 1-1 4-1-4-4-1 4-1z',
  crown: 'M0 3l2.5 2L5 1l2.5 4L10 3 9 9H1z',
  leaf: 'M1 9C1 4 4 1 10 1 10 7 6 10 1 9z',
  sun: 'M5 2.5A2.5 2.5 0 1 1 5 7.5 2.5 2.5 0 0 1 5 2.5zM4.5 0h1v1.6h-1zM4.5 8.4h1V10h-1zM0 4.5h1.6v1H0zM8.4 4.5H10v1H8.4z',
  dot: 'M5 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  bolt: 'M6 0L1 6h3l-1 4 5-6H5z',
  star8: 'M5 0l1.2 2.1L8.5 1.5 7.9 3.8 10 5 7.9 6.2l.6 2.3-2.3-.6L5 10 3.8 7.9l-2.3.6.6-2.3L0 5l2.1-1.2-.6-2.3 2.3.6z',
  key: 'M3 1a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM5 4.5h5v1.5H9v1.5H7.5V6H5z',
  inf: 'M2.5 3C4 3 5 5 5 5s1-2 2.5-2a2 2 0 0 1 0 4C6 7 5 5 5 5S4 7 2.5 7a2 2 0 0 1 0-4z'
};
function giftOf(id) { return GIFT_MAP[id] || null; }
function giftPrice(g) { const c = GIFT.cfg && GIFT.cfg[g.id]; return c ? c[0] : g.price; }
async function loadGiftCfg(force) {
  if (GIFT.cfg && !force && now() - GIFT.cfgT < 300000) return GIFT.cfg;
  try { const s = await db.collection('config').doc('gifts').get(); GIFT.cfg = s.exists ? (s.data().p || {}) : null; GIFT.cfgT = now(); } catch (e) { GIFT.cfg = null; }
  return GIFT.cfg;
}
async function loadStock() {
  try { const qs = await db.collection('giftStock').get(); qs.forEach(d => { GIFT.stock[d.id] = d.data(); }); } catch (e) {}
}

/* ---------------- rasm (art) ---------------- */
function giftCardSvg(kind) {
  const [a, b] = GIFT_CARD_TEXT[kind] || ['Forum', ''];
  const u = 'gc' + (++_uid);
  return `<svg viewBox="0 0 64 64" class="ga-card"><defs><linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset=".5" stop-color="#f3c24a"/><stop offset="1" stop-color="#b9780e"/></linearGradient>
    <linearGradient id="${u}p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#f1e6cc"/></linearGradient></defs>
    <rect x="7" y="9" width="50" height="46" rx="9" fill="url(#${u}p)" stroke="url(#${u}g)" stroke-width="2.2"/>
    <rect x="10.5" y="12.5" width="43" height="39" rx="6.5" fill="none" stroke="url(#${u}g)" stroke-width=".7" stroke-dasharray="1.6 1.6"/>
    <path d="M32 15.5a5 5 0 1 0 4.6 7 4 4 0 1 1-4.6-7z" fill="url(#${u}g)"/><path d="M38.6 16.2l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z" fill="url(#${u}g)"/>
    <text x="32" y="36" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-style="italic" font-weight="700" font-size="${a.length > 9 ? 7.4 : 8.6}" fill="#7a4a00">${esc(a)}</text>
    <text x="32" y="46" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-style="italic" font-weight="700" font-size="${b.length > 9 ? 7.4 : 8.6}" fill="#7a4a00">${esc(b)}</text></svg>`;
}
function giftModelHtml(model) {
  if (!model) return '';
  if (model.startsWith('pe:')) return `<span class="ga-pe">${emojiSvg(model.slice(3))}</span>`;
  if (model.startsWith('card:')) return giftCardSvg(model.slice(5));
  return `<img class="ga-img emo-gift" src="${TWEMOJI_BASE}${model}.svg" alt="" draggable="false">`;
}
function giftColors(g, iid, up) {
  if (up && iid) { const a = upAttrs(iid); return { c: a.bd.c, sym: a.sym.k }; }
  const b = GIFT_BD_MAP[g.bd] || GIFT_BACKDROPS[0];
  return { c: [b[2], b[3], b[4]], sym: b[6] };
}
function giftPattern(sym, n1, n2) {
  const p = SYM_PATH[sym] || SYM_PATH.star;
  let out = '';
  const ring = (n, r, s, op, rot) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rot; const x = 50 + Math.cos(a) * r - s / 2, y = 50 + Math.sin(a) * r - s / 2; out += `<path d="${p}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s / 10).toFixed(2)})" opacity="${op}"/>`; } };
  ring(n1, 30, 5.2, .5, 0); ring(n2, 44, 4.2, .32, Math.PI / n2);
  return out;
}
/* g — katalog sovg'asi; o: { size:'sm'|'md'|'lg'|'xl'|'hero', iid, up, anim, badge }
   Darajaga qarab effektlar (Telegram sovg'alari uslubida):
     Oddiy      — yumshoq yorug'lik, sekin "nafas olish"
     Noyob      — yaltiroq nur o'tadi + uchqunlar
     Epik       — aylanuvchi nurlar, porlash pulsatsiyasi
     Afsonaviy  — oltin aylanuvchi hoshiya, aylanib uchuvchi zarralar, golografik yaltirash
     VIP        — kamalak hoshiya, miltillovchi yulduzlar, aura, hammasi birga
     Kolleksion — o'z noyob foni + oltin hoshiya */
const GA_STARS = [[14, 18, 0], [82, 14, .6], [88, 62, 1.2], [10, 70, 1.8], [30, 88, .9], [70, 86, 2.1], [50, 8, 1.5], [24, 44, 2.4], [78, 38, .3]];
function giftArt(g, o) {
  if (typeof g === 'string') g = giftOf(g);
  if (!g) return '<div class="gift-art ga-md"></div>';
  o = o || {};
  const { c, sym } = giftColors(g, o.iid, o.up);
  const rank = o.up ? 5 : TIER_RANK[g.tier] || 0;
  const sz = o.size || 'md';
  const big = sz === 'xl' || sz === 'hero' || sz === 'lg';
  const nSpark = rank >= 4 ? 14 : rank >= 3 ? 12 : rank >= 2 ? 10 : 8;
  const sparks = sz === 'sm' ? '' : `<span class="ga-sparks">${Array.from({ length: nSpark }, (_, i) => `<i style="--i:${i};--n:${nSpark}"></i>`).join('')}</span>`;
  const stars = rank >= 4 || (rank >= 3 && big) ? `<span class="ga-stars">${GA_STARS.map(([x, y, d]) => `<i style="left:${x}%;top:${y}%;--d:${d}s"></i>`).join('')}</span>` : '';
  const orbit = rank >= 3 && big ? `<span class="ga-orbit">${Array.from({ length: 6 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span>` : '';
  return `<div class="gift-art ga-${sz} r${rank} t-${o.up ? 'up' : g.tier}${o.anim ? ' anim' : ''}${o.up ? ' up' : ''}" style="--c1:${c[0]};--c2:${c[1]};--c3:${c[2]}">
    <svg class="ga-pat" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" fill="${c[0]}">${giftPattern(sym, 8, 14)}</svg>
    ${rank >= 2 ? '<i class="ga-rays"></i>' : ''}<i class="ga-glow"></i>${stars}${orbit}
    <div class="ga-model"><div class="ga-bob">${giftModelHtml(g.model)}</div></div>
    ${rank >= 1 ? '<i class="ga-shine"></i>' : ''}${sparks}${rank >= 3 ? '<i class="ga-ring"></i>' : ''}${o.badge ? `<span class="ga-badge">${o.badge}</span>` : ''}</div>`;
}
/* katta tabrik effekti (sotib olinganda / yangilanganda) — darajaga qarab kuchayadi */
function giftBurstHtml(g, up) {
  const rank = up ? 5 : TIER_RANK[g.tier] || 0;
  const n = 16 + rank * 6;
  const { c } = giftColors(g, null, false);
  return `<div class="gc-fx r${rank}" style="--c1:${c[0]};--c2:${c[1]}"><i class="gc-flash"></i><i class="gc-wave"></i>${rank >= 2 ? '<i class="gc-wave w2"></i>' : ''}
    <div class="gc-burst">${Array.from({ length: n }, (_, i) => `<i style="--i:${i};--n:${n};--h:${(i * 47) % 360}"></i>`).join('')}</div>
    ${rank >= 3 ? `<div class="gc-rain">${Array.from({ length: 16 }, (_, i) => `<i style="--i:${i};left:${(i * 37) % 100}%"></i>`).join('')}</div>` : ''}</div>`;
}
function vcHtml(n, cls) { return `<span class="vc-amt ${cls || ''}">${ico('vc')}${fmtNum(n)}</span>`; }
function tierChip(g, up) {
  const t = up ? ['up', 'Kolleksion', '#ffd36b'] : GIFT_TIER_MAP[g.tier];
  return `<span class="tier-chip" style="--tc:${t[2]}">${esc(t[1])}</span>`;
}
/* emoji status sifatidagi sovg'a (ism yonida) */
function giftStatusHtml(gid, iid, username, spark) {
  const g = giftOf(gid); if (!g) return '';
  const { c } = giftColors(g, iid, false);
  const act = username ? ` data-act="gift-status-info" data-u="${esc(username)}"` : '';
  return `<span class="gs-emo${spark ? ' spark' : ''}" style="--g:${c[1]}" title="${esc(g.name)}"${act}>${spark ? '<span class="gs-burst">' + Array.from({ length: 8 }, (_, i) => `<i style="--i:${i}"></i>`).join('') + '</span>' : ''}${giftModelHtml(g.model)}</span>`;
}
act('gift-status-info', async (el) => {
  const p = getPerks(el.dataset.u);
  if (!p.giftStatus) return;
  openGiftDetail(p.giftStatus);
});

/* ---------------- do'kon ---------------- */
const SHOP = { theme: 'salom', tier: '', q: '', to: null, via: null, shown: 90 };
act('gift-shop', () => openGiftShop());
act('gift-salom', () => { const id = CHAT.active && CHAT.active.type === 'dm' ? CHAT.active.id : null; openGiftBuy(giftOf('salom'), { to: id }); });
async function openGiftShop(o) {
  o = o || {};
  if (typeof featureOn === 'function' && !featureOn('gifts')) return toast("Sovg'alar vaqtincha o'chirilgan", '', 'err');
  SHOP.to = o.to || null; SHOP.via = o.via || null; SHOP.shown = 90; SHOP.q = '';
  if (o.theme) SHOP.theme = o.theme;
  const m = openModal(`${modalHead("Sovg'alar", { right: `<span class="shop-bal" id="shopBal">${isAdmin() ? '<b class="adm-free">VIP · bepul</b>' : vcHtml(myPerks().vc || 0)}</span>` })}
    <div class="modal-body shop">
      ${SHOP.to ? `<div class="shop-to">${avatar(S.users[SHOP.to] || { username: SHOP.to, name: SHOP.to }, 'sm', { noLink: true })}<span>Qabul qiluvchi: <b>${esc((S.users[SHOP.to] || { name: SHOP.to }).name)}</b></span><button class="btn btn-ghost btn-sm" id="shopToX">O'zgartirish</button></div>` : ''}
      <div class="shop-hero"><div><h3>Sovg'a — bu esdalik</h3><p>Do'stingizga yoki o'zingizga yuboring. Sovg'ani profilda ko'rsatish, profil foni yoki emoji status qilish, kolleksiyaga aylantirish yoki VC ga almashtirish mumkin.</p></div><button class="btn btn-soft btn-sm" data-act="gift-help">${ico('help')}Qanday ishlaydi?</button></div>
      <div class="shop-themes" id="shopThemes">${GIFT_THEMES.map(([k, n, i]) => `<button data-th="${k}" class="${SHOP.theme === k ? 'on' : ''}">${ico(i)}${esc(n)}</button>`).join('')}</div>
      <div class="shop-bar"><div class="pp-search sm">${ico('search')}<input id="shopQ" placeholder="Sovg'a qidirish (masalan: sher, oltin, osh)" spellcheck="false"></div>
        <div class="seg wrap shop-tiers" id="shopTiers"><button data-ti="" class="on">Hammasi</button>${GIFT_TIERS.map(([k, n]) => `<button data-ti="${k}">${esc(n.split(' ')[0])}</button>`).join('')}</div></div>
      <div class="shop-grid" id="shopGrid"></div>
      <div id="shopMore"></div>
    </div>`, 'xl shop-modal');
  const toX = m.querySelector('#shopToX'); if (toX) toX.onclick = () => { SHOP.to = null; m.querySelector('.shop-to').remove(); };
  m.querySelector('#shopThemes').addEventListener('click', (e) => { const b = e.target.closest('[data-th]'); if (!b) return; SHOP.theme = b.dataset.th; SHOP.shown = 90; m.querySelectorAll('#shopThemes button').forEach(x => x.classList.toggle('on', x === b)); drawShop(); });
  m.querySelector('#shopTiers').addEventListener('click', (e) => { const b = e.target.closest('[data-ti]'); if (!b) return; SHOP.tier = b.dataset.ti; SHOP.shown = 90; m.querySelectorAll('#shopTiers button').forEach(x => x.classList.toggle('on', x === b)); drawShop(); });
  m.querySelector('#shopQ').addEventListener('input', debounce((e) => { SHOP.q = normQ(e.target.value); SHOP.shown = 90; drawShop(); }, 150));
  m.querySelector('#shopGrid').addEventListener('click', (e) => { const c = e.target.closest('[data-gid]'); if (c) openGiftBuy(giftOf(c.dataset.gid), { to: SHOP.to, via: SHOP.via }); });
  drawShop();
  await Promise.all([loadGiftCfg(), loadStock()]);
  drawShop();
}
function shopList() {
  let L = GIFTS.filter(g => !g.hidden);
  if (SHOP.q) L = L.filter(g => normQ(g.name + ' ' + (g.sub || '') + ' ' + (GIFT_THEMES.find(t => t[0] === g.theme) || [])[1]).includes(SHOP.q));
  else L = L.filter(g => g.theme === SHOP.theme);
  if (SHOP.tier) L = L.filter(g => g.tier === SHOP.tier);
  if (GIFT.cfg) L = L.filter(g => !GIFT.cfg[g.id] || GIFT.cfg[g.id][4] === 1);
  return L;
}
function drawShop() {
  const grid = $('#shopGrid'); if (!grid) return;
  const L = shopList();
  grid.innerHTML = L.length ? L.slice(0, SHOP.shown).map(g => {
    const price = giftPrice(g);
    const st = g.supply ? GIFT.stock[g.id] : null;
    const left = g.supply ? g.supply - ((st && st.sold) || 0) : null;
    return `<button class="shop-card t-${g.tier}${left === 0 ? ' sold' : ''}" data-gid="${esc(g.id)}">
      ${giftArt(g, { size: 'md', anim: true })}
      <b>${esc(g.name)}</b><small>${esc(g.supply ? (left === null ? fmtNum(g.supply) + ' dona' : fmtNum(left) + ' / ' + fmtNum(g.supply) + ' qoldi') : (g.sub || GIFT_TIER_MAP[g.tier][1]))}</small>
      <span class="sc-price">${left === 0 ? 'Sotib bo\'lindi' : price ? vcHtml(price) : '<b>Bepul</b>'}</span>
      ${g.supply ? `<span class="sc-ribbon"><span>${left === 0 ? 'Tugadi' : 'Cheklangan'}</span></span>` : g.tier === 'legend' ? '<span class="sc-ribbon gold"><span>Afsonaviy</span></span>' : ''}</button>`;
  }).join('') : emptyHtml('gift', 'Topilmadi', "Boshqa so'z bilan qidiring");
  const more = $('#shopMore');
  if (more) more.innerHTML = L.length > SHOP.shown ? `<button class="btn btn-soft" style="width:100%;margin-top:12px" id="shopMoreBtn">Yana ${L.length - SHOP.shown} ta</button>` : '';
  const mb = $('#shopMoreBtn'); if (mb) mb.onclick = () => { SHOP.shown += 120; drawShop(); };
}
act('gift-help', () => {
  openModal(`${modalHead("Sovg'alar qanday ishlaydi?")}<div class="modal-body gift-help">
    <div class="gh-row">${ico('gift')}<div><b>1. Tanlang va yuboring</b><span>Do'kondan sovg'a tanlab, do'stingizga yoki o'zingizga yuborasiz. Narxi VC da — VC Arena masalalari, musobaqalar va admin mukofotlari orqali yig'iladi.</span></div></div>
    <div class="gh-row">${ico('chat')}<div><b>2. Chatda yetib boradi</b><span>Qabul qiluvchiga chiroyli animatsiyali xabar boradi. Xohlasangiz yoniga tilak yozasiz yoki profilda ismingizni yashirasiz.</span></div></div>
    <div class="gh-row">${ico('user')}<div><b>3. Profilni bezaydi</b><span>Egasi sovg'ani profilida ko'rsatadi, eng yaxshilarini tepaga mahkamlaydi, profil foni yoki ism yonidagi emoji status qilib qo'yadi. Sovg'a egasida turar ekan, fon ham turadi.</span></div></div>
    <div class="gh-row">${ico('sparkles')}<div><b>4. Kolleksiyaga yangilash</b><span>Sovg'ani “Kolleksion”ga aylantirsangiz, u raqam (#123), noyob fon va naqsh oladi. Kolleksion sovg'ani boshqa odamga sovg'a qilib o'tkazish mumkin.</span></div></div>
    <div class="gh-row">${ico('swap')}<div><b>5. VC ga almashtirish</b><span>Kerak bo'lmasa, oddiy sovg'ani narxining 70% iga (VIP — 85%) almashtirasiz. Sovg'a shunda yo'qoladi.</span></div></div>
    <div class="gh-row">${ico('crown')}<div><b>VIP kolleksiya</b><span>Cheklangan sonda chiqariladi. Tugasa — qayta chiqmaydi, har biri o'z raqamiga ega.</span></div></div>
    <div class="gh-row">${ico('smile')}<div><b>Salom — alik</b><span>“Assalomu alaykum” sovg'asini olgan odam bir bosishda bepul “Va alaykum assalom” qaytaradi.</span></div></div>
  </div>`, 'sm');
});

/* ---------------- sotib olish ---------------- */
async function openGiftBuy(g, o) {
  if (!g) return;
  o = o || {};
  await loadGiftCfg();
  const price = giftPrice(g);
  const st = { to: o.to || null, anon: false };
  const admin = isAdmin();
  const left = g.supply ? g.supply - ((GIFT.stock[g.id] && GIFT.stock[g.id].sold) || 0) : null;
  const m = openModal(`${modalHead(g.name)}<div class="modal-body gift-buy">
    <div class="gb-art">${giftArt(g, { size: 'hero', anim: true })}</div>
    <div class="gb-info"><h2>${esc(g.name)}</h2><div class="gb-tags">${tierChip(g)}<span class="dim">${esc(g.sub || '')}</span>${g.supply ? `<span class="dim">· ${fmtNum(left)} / ${fmtNum(g.supply)} qoldi</span>` : ''}</div>
      ${g.desc ? `<p class="muted">${esc(g.desc)}</p>` : ''}</div>
    <div class="fld"><span>Kimga</span><div class="gb-to" id="gbTo"></div></div>
    <label class="fld"><span>Tilak (ixtiyoriy)</span><textarea id="gbMsg" maxlength="140" placeholder="Masalan: Tug'ilgan kuningiz bilan!"></textarea></label>
    <div class="set-row" style="padding:6px 0;border:0"><div class="s-txt"><b>Ismimni yashirish</b><span>Boshqalar profilda kim yuborganini ko'rmaydi (qabul qiluvchi ko'radi)</span></div><button class="switch" id="gbAnon"></button></div>
    <div class="gb-note">${ico('info')}<span>Qabul qiluvchi sovg'ani profilda saqlaydi yoki ${vcHtml(giftConv({ ...g, price }))} ga almashtira oladi.</span></div>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-gold btn-lg" id="gbOk"></button></div>`, 'sm');
  const drawTo = () => {
    const box = m.querySelector('#gbTo');
    if (st.to && st.to !== S.me.username) { const u = S.users[st.to] || { username: st.to, name: st.to }; box.innerHTML = `<div class="gb-person">${avatar(u, 'sm', { noLink: true })}<b>${esc(u.name)}</b><span class="dim">@${esc(handleOf(u))}</span><button class="btn btn-ghost btn-sm" data-to="pick">O'zgartirish</button></div>`; }
    else box.innerHTML = `<div class="seg"><button data-to="me" class="${st.to === S.me.username ? 'on' : ''}">${ico('user')}O'zimga</button><button data-to="pick" class="${!st.to ? '' : ''}">${ico('users')}Boshqa odamga</button></div>`;
    const ok = m.querySelector('#gbOk');
    const vc = myPerks().vc || 0;
    const can = admin || vc >= price;
    ok.disabled = left === 0 || !st.to || (!can);
    ok.innerHTML = left === 0 ? "Sotib bo'lindi" : !st.to ? 'Qabul qiluvchini tanlang' : admin ? `${ico('gift')}Bepul yuborish (admin)` : can ? `${ico('gift')}${st.to === S.me.username ? 'Sotib olish' : 'Yuborish'} · ${vcHtml(price)}` : `VC yetarli emas (${fmtNum(vc)} / ${fmtNum(price)})`;
  };
  m.querySelector('#gbTo').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-to]'); if (!b) return;
    if (b.dataset.to === 'me') st.to = S.me.username;
    else { const u = await openPeoplePicker({ title: "Kimga sovg'a yuborasiz?", multi: false }); if (u) st.to = u; }
    drawTo();
  });
  m.querySelector('#gbAnon').onclick = (e) => { st.anon = !st.anon; e.currentTarget.classList.toggle('on', st.anon); };
  m.querySelector('#gbOk').onclick = async () => {
    const btn = m.querySelector('#gbOk'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    const res = await buyGift(g, st.to, m.querySelector('#gbMsg').value.trim(), st.anon, { via: o.via });
    if (res) { closeModal(); document.querySelectorAll('#modals .shop-modal').forEach(x => closeModal(x.closest('.modal-bg'))); celebrateGift(g, res, st.to); } else { drawTo(); }
  };
  drawTo();
}
/* Tranzaksiya: VC yechiladi, nusxa hisobi oshadi, sovg'a yaratiladi — hammasi bir vaqtda */
async function buyGift(g, to, msg, anon, opts) {
  opts = opts || {};
  const cfg = await loadGiftCfg(true);
  if (!cfg || !cfg[g.id]) { toast("Sovg'alar hali yoqilmagan", "Administrator do'konni ishga tushirishi kerak", 'err'); return null; }
  const [price, supply, conv, , active] = cfg[g.id];
  if (active !== 1) { toast("Bu sovg'a hozir sotuvda emas", '', 'err'); return null; }
  const me = S.me.username;
  const ref = db.collection('userGifts').doc();
  const iid = ref.id;
  try {
    await db.runTransaction(async (tx) => {
      const pRef = db.collection('perks').doc(me);
      const ps = await tx.get(pRef);
      const vc = (ps.exists && ps.data().vc) || 0;
      let num = 0;
      const sRef = db.collection('giftStock').doc(g.id);
      let sold = 0;
      if (supply > 0) {
        const ss = await tx.get(sRef);
        sold = (ss.exists && ss.data().sold) || 0;
        if (sold >= supply) throw Object.assign(new Error('soldout'), { code: 'soldout' });
        num = sold + 1;
      }
      if (!isAdmin() && price > 0) {
        if (vc < price) throw Object.assign(new Error('vc'), { code: 'novc' });
        tx.update(pRef, { vc: vc - price, lastGift: iid });
      }
      if (supply > 0) tx.update(sRef, { sold: num, last: iid });
      const doc = { gift: g.id, owner: to, from: me, msg: String(msg || '').slice(0, 140), anon: !!anon, ts: now(), price, conv, shown: true, pinned: false, num };
      if (opts.replyTo) { doc.replyTo = opts.replyTo; tx.update(db.collection('userGifts').doc(opts.replyTo), { replied: true }); }
      tx.set(ref, doc);
    });
  } catch (e) {
    console.warn(e);
    toast("Sovg'a yuborilmadi", e.code === 'novc' ? 'VC yetarli emas' : e.code === 'soldout' ? "Afsus, bu sovg'a tugadi" : e.code === 'permission-denied' ? "Server ruxsat bermadi — Firestore qoidalari (Rules) yangilanganini tekshiring" : ('Xatolik: ' + (e.code || e.message || 'internet')), 'err');
    return null;
  }
  GIFT.cache[iid] = { id: iid, gift: g.id, owner: to, from: me, msg, anon, ts: now(), price, conv, shown: true, pinned: false };
  if (to !== me) {
    const target = opts.via || { type: 'dm', id: to };
    await pushMessage({ type: 'gift', content: g.name, gift: { iid, gift: g.id, name: g.name, to, anon: !!anon, msg: String(msg || '').slice(0, 140) } }, "Sovg'a: " + g.name, target);
  }
  return iid;
}
function celebrateGift(g, iid, to) {
  const self = to === S.me.username;
  const m = openModal(`<div class="gift-celebrate t-${g.tier}">${giftBurstHtml(g)}
    ${giftArt(g, { size: 'xl', anim: true })}<h2>${self ? "Sovg'a sizniki!" : "Sovg'a yuborildi!"}</h2>
    <p class="muted">${self ? "Uni profilingizda ko'rsatish, fon yoki emoji status qilib qo'yishingiz mumkin." : `${esc((S.users[to] || { name: to }).name)} sovg'angizni chatda ko'radi.`}</p>
    <div class="row gap" style="justify-content:center"><button class="btn btn-soft" data-act="close-modal">Yopish</button>${self ? `<button class="btn btn-primary" data-act="gift-open" data-iid="${esc(iid)}">Sovg'ani ochish</button>` : ''}</div></div>`, 'sm');
  playSound('sent');
}

/* ---------------- sovg'a tafsiloti va egasining amallari ---------------- */
act('gift-open', (el) => { closeModal(); openGiftDetail(el.dataset.iid); });
async function getGiftInst(iid, fresh) {
  if (!fresh && GIFT.cache[iid] && GIFT.cache[iid]._t && now() - GIFT.cache[iid]._t < 60000) return GIFT.cache[iid];
  try { const s = await db.collection('userGifts').doc(iid).get(); if (!s.exists) return null; GIFT.cache[iid] = { id: iid, ...s.data(), _t: now() }; return GIFT.cache[iid]; } catch (e) { return GIFT.cache[iid] || null; }
}
async function openGiftDetail(iid) {
  const x = await getGiftInst(iid, true);
  if (!x) return toast("Sovg'a topilmadi", "U almashtirilgan yoki boshqaga o'tkazilgan bo'lishi mumkin", 'err');
  const g = giftOf(x.gift); if (!g) return;
  await getUsers([x.owner, x.from].filter(Boolean));
  await loadGiftCfg();
  const mine = x.owner === S.me.username;
  const up = !!x.up;
  const a = up ? upAttrs(iid) : null;
  const showFrom = !x.anon || mine || x.from === S.me.username;
  const p = myPerks();
  const isBg = mine && p.giftBg === iid, isSt = mine && p.giftStatus === iid;
  const conv = x.conv || 0;
  const upgPrice = (GIFT.cfg && GIFT.cfg[g.id] && GIFT.cfg[g.id][3]) || giftUpg(g);
  const m = openModal(`${modalHead(up ? `${g.name} #${x.up.n}` : g.name)}<div class="modal-body gift-detail">
    <div class="gb-art">${giftArt(g, { size: 'hero', anim: true, iid, up })}</div>
    <h2>${esc(g.name)}${up ? ` <span class="gd-num">#${fmtNum(x.up.n)}</span>` : x.num ? ` <span class="gd-num">№${fmtNum(x.num)}</span>` : ''}</h2>
    <div class="gb-tags" style="justify-content:center">${tierChip(g, up)}${g.supply ? `<span class="dim">${fmtNum(g.supply)} donadan biri</span>` : ''}</div>
    <div class="gd-table">
      <div><span>Egasi</span><b data-act="user" data-u="${esc(x.owner)}">${esc(uName(x.owner))}</b></div>
      <div><span>Kimdan</span><b>${showFrom ? `<a data-act="user" data-u="${esc(x.from)}">${esc(uName(x.from))}</a>${x.anon ? ' <small class="dim">(yashirin)</small>' : ''}` : 'Yashirin'}</b></div>
      <div><span>Sana</span><b>${fmtDate(x.ts, true)}</b></div>
      ${up ? `<div><span>Model</span><b>${esc(g.name)}</b></div><div><span>Fon</span><b>${esc(a.bd.name)} <small class="rare">${a.bd.pct}%</small></b></div><div><span>Naqsh</span><b>${esc(a.sym.name)} <small class="rare">${a.sym.pct}%</small></b></div>` : `<div><span>Qiymati</span><b>${vcHtml(x.price || 0)}</b></div>`}
      ${x.prev ? `<div><span>Oldingi egasi</span><b>${esc(uName(x.prev))}</b></div>` : ''}
    </div>
    ${x.msg ? `<div class="gd-msg">${ico('chat')}<span>${esc(x.msg)}</span></div>` : ''}
    ${mine ? `<div class="gd-acts">
      <button data-a="shown">${ico(x.shown ? 'eye' : 'lock')}<span>${x.shown ? "Profilda ko'rinadi" : 'Yashirilgan'}</span></button>
      <button data-a="pin" class="${x.pinned ? 'on' : ''}">${ico('pin')}<span>${x.pinned ? 'Mahkamlangan' : 'Mahkamlash'}</span></button>
      <button data-a="bg" class="${isBg ? 'on' : ''}">${ico('image')}<span>${isBg ? 'Profil foni' : 'Fon qilish'}</span></button>
      <button data-a="status" class="${isSt ? 'on' : ''}">${ico('sparkles')}<span>${isSt ? 'Emoji status' : 'Status qilish'}</span></button>
    </div>
    <div class="gd-big">
      ${!up ? `<button class="btn btn-gold" data-a="upgrade">${ico('sparkles')}Kolleksiyaga yangilash · ${isAdmin() ? 'bepul' : vcHtml(upgPrice)}</button>` : `<button class="btn btn-primary" data-a="transfer">${ico('send')}Boshqa odamga o'tkazish</button>`}
      ${!up && conv > 0 ? `<button class="btn btn-soft" data-a="sell">${ico('swap')}${vcHtml(conv)} ga almashtirish</button>` : ''}
      ${g.id === 'salom' && !x.replied && x.from !== S.me.username ? `<button class="btn btn-primary" data-a="alik">${ico('smile')}Alik olish (bepul)</button>` : ''}
    </div>` : `<div class="gd-big"><button class="btn btn-gold" data-a="buy">${ico('gift')}Shunday sovg'a yuborish</button></div>`}
  </div>`, 'sm');
  m.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a2 = b.dataset.a;
    const ref = db.collection('userGifts').doc(iid);
    try {
      if (a2 === 'buy') { closeModal(); openGiftBuy(g, {}); }
      else if (a2 === 'shown') { await ref.update({ shown: !x.shown }); closeModal(); openGiftDetail(iid); }
      else if (a2 === 'pin') {
        if (!x.pinned) { const qs = await db.collection('userGifts').where('owner', '==', S.me.username).get(); if (qs.docs.filter(d => d.data().pinned).length >= 6) return toast("Ko'pi bilan 6 ta sovg'a mahkamlanadi", '', 'err'); }
        await ref.update({ pinned: !x.pinned, shown: true }); closeModal(); openGiftDetail(iid);
      }
      else if (a2 === 'bg') { await setGiftStyle(isBg ? { giftBg: '', giftBgG: '' } : { giftBg: iid, giftBgG: g.id }); toast(isBg ? 'Fon olib tashlandi' : "Profil foni o'rnatildi", '', 'ok'); closeModal(); openGiftDetail(iid); }
      else if (a2 === 'status') { await setGiftStyle(isSt ? { giftStatus: '', giftStatusG: '' } : { giftStatus: iid, giftStatusG: g.id }); toast(isSt ? 'Status olib tashlandi' : "Emoji status o'rnatildi", '', 'ok'); closeModal(); openGiftDetail(iid); }
      else if (a2 === 'sell') sellGift(x, g);
      else if (a2 === 'upgrade') upgradeGift(x, g, upgPrice);
      else if (a2 === 'transfer') transferGift(x, g);
      else if (a2 === 'alik') { closeModal(); sendAlik(x); }
    } catch (er) { console.warn(er); toast('Bajarilmadi', er.code === 'permission-denied' ? 'Ruxsat yo\'q' : '', 'err'); }
  });
}
async function setGiftStyle(upd) {
  await db.collection('perks').doc(S.me.username).set(upd, { merge: true });
  PERKS[S.me.username] = { ...myPerks(), ...upd };
}
async function clearGiftStyleIf(iid) {
  const p = myPerks(); const upd = {};
  if (p.giftBg === iid) { upd.giftBg = ''; upd.giftBgG = ''; }
  if (p.giftStatus === iid) { upd.giftStatus = ''; upd.giftStatusG = ''; }
  if (Object.keys(upd).length) await setGiftStyle(upd).catch(() => {});
}
async function sellGift(x, g) {
  const ok = await confirmDialog({ title: `${fmtNum(x.conv)} VC ga almashtirilsinmi?`, text: `“${g.name}” butunlay yo'qoladi va hisobingizga ${fmtNum(x.conv)} VC tushadi.`, ok: 'Almashtirish' });
  if (!ok) return;
  try {
    await clearGiftStyleIf(x.id);
    await db.runTransaction(async (tx) => {
      const pRef = db.collection('perks').doc(S.me.username);
      const ps = await tx.get(pRef);
      const vc = (ps.exists && ps.data().vc) || 0;
      if (ps.exists) tx.update(pRef, { vc: vc + x.conv, lastSold: x.id }); else tx.set(pRef, { vc: x.conv, lastSold: x.id });
      tx.delete(db.collection('userGifts').doc(x.id));
    });
    closeModal(); toast(`+${fmtNum(x.conv)} VC`, "Sovg'a almashtirildi", 'ok');
    if (S.tab === 'profile') loadProfileTab();
  } catch (e) { console.warn(e); toast('Almashtirilmadi', '', 'err'); }
}
async function upgradeGift(x, g, price) {
  const ok = await confirmDialog({ title: 'Kolleksiyaga yangilansinmi?', text: `Sovg'a o'z raqamini, tasodifiy noyob fon va naqshni oladi. Kolleksion sovg'ani boshqaga o'tkazish mumkin bo'ladi, lekin VC ga almashtirib bo'lmaydi.${isAdmin() ? '' : ` Narxi: ${fmtNum(price)} VC.`}`, ok: 'Yangilash' });
  if (!ok) return;
  try {
    let n = 1;
    await db.runTransaction(async (tx) => {
      const cRef = db.collection('giftUpN').doc(g.id);
      const pRef = db.collection('perks').doc(S.me.username);
      const cs = await tx.get(cRef);
      const ps = await tx.get(pRef);
      n = ((cs.exists && cs.data().n) || 0) + 1;
      if (!isAdmin()) {
        const vc = (ps.exists && ps.data().vc) || 0;
        if (vc < price) throw Object.assign(new Error('vc'), { code: 'novc' });
        tx.update(pRef, { vc: vc - price, lastUpg: x.id });
      }
      tx.set(cRef, { n, last: x.id });
      tx.update(db.collection('userGifts').doc(x.id), { up: { n, ts: now() } });
    });
    closeModal();
    const a = upAttrs(x.id);
    openModal(`<div class="gift-celebrate t-up">${giftBurstHtml(g, true)}${giftArt(g, { size: 'xl', anim: true, iid: x.id, up: true })}
      <h2>${esc(g.name)} #${fmtNum(n)}</h2><p class="muted">Fon: <b>${esc(a.bd.name)}</b> (${a.bd.pct}%) · Naqsh: <b>${esc(a.sym.name)}</b> (${a.sym.pct}%)</p>
      <button class="btn btn-primary" data-act="close-modal">Ajoyib!</button></div>`, 'sm');
  } catch (e) { console.warn(e); toast('Yangilanmadi', e.code === 'novc' ? 'VC yetarli emas' : '', 'err'); }
}
async function transferGift(x, g) {
  const to = await openPeoplePicker({ title: `“${g.name}” kimga o'tkaziladi?`, multi: false });
  if (!to) return;
  const ok = await confirmDialog({ title: `${uName(to)} ga o'tkazilsinmi?`, text: "Sovg'a butunlay uning ixtiyoriga o'tadi. Qaytarib bo'lmaydi.", ok: "O'tkazish" });
  if (!ok) return;
  try {
    await clearGiftStyleIf(x.id);
    await db.collection('userGifts').doc(x.id).update({ owner: to, prev: S.me.username, shown: true, pinned: false, tts: now() });
    await pushMessage({ type: 'gift', content: g.name, gift: { iid: x.id, gift: g.id, name: g.name, to, anon: false, msg: '', transfer: true } }, "Kolleksion sovg'a: " + g.name, { type: 'dm', id: to });
    closeModal(); toast("O'tkazildi", '', 'ok');
  } catch (e) { console.warn(e); toast("O'tkazilmadi", '', 'err'); }
}
async function sendAlik(x) {
  const alik = giftOf('alik');
  const iid = await buyGift(alik, x.from, '', false, { replyTo: x.id });
  if (iid) { toast('Alik olindi', `${uName(x.from)} ga “Va alaykum assalom” yuborildi`, 'ok'); }
}

/* ---------------- chatdagi sovg'a xabari ---------------- */
function giftMsgHtml(m, mine) {
  const gm = m.gift; const g = giftOf(gm.gift); if (!g) return '';
  const toMe = gm.to === S.me.username;
  const title = gm.transfer ? "Kolleksion sovg'a" : (mine ? (gm.to ? `${esc(uFirst(gm.to))} ga sovg'a` : "Sovg'a") : "Sizga sovg'a!");
  const showAlik = g.id === 'salom' && toMe;
  const { c } = giftColors(g, null, false);
  return `<div class="gift-msg t-${g.tier}" style="--c1:${c[0]};--c2:${c[1]};--c3:${c[2]}" data-act="gift-open-msg" data-iid="${esc(gm.iid)}">
    ${giftArt(g, { size: 'lg', anim: true })}
    <div class="gm-meta"><small>${title}</small><b>${esc(g.name)}</b>${gm.msg ? `<span class="gm-wish">${esc(gm.msg)}</span>` : ''}
      ${toMe && !gm.transfer && g.price ? `<span class="gm-hint">Profilda saqlang yoki ${vcHtml(giftConv(g))} ga almashtiring</span>` : ''}</div>
    <div class="gm-btns">${showAlik ? `<button class="btn btn-primary btn-sm" data-act="gift-alik" data-iid="${esc(gm.iid)}">${ico('smile')}Alik olish</button>` : ''}<button class="btn btn-soft btn-sm" data-act="gift-open-msg" data-iid="${esc(gm.iid)}">Ko'rish</button></div></div>`;
}
act('gift-open-msg', (el) => openGiftDetail(el.dataset.iid));
act('gift-alik', async (el) => {
  const x = await getGiftInst(el.dataset.iid, true);
  if (!x) return toast("Sovg'a topilmadi", '', 'err');
  if (x.replied) return toast('Alik allaqachon olingan', '', '');
  if (x.owner !== S.me.username) return toast("Bu sovg'a endi sizda emas", '', 'err');
  sendAlik(x);
});

/* ---------------- profil: sovg'alar bo'limi ---------------- */
async function profileGiftsHtml(username) {
  let L = [];
  try { const qs = await db.collection('userGifts').where('owner', '==', username).limit(500).get(); L = qs.docs.map(d => ({ id: d.id, ...d.data() })); } catch (e) {}
  L.forEach(x => { GIFT.cache[x.id] = { ...x, _t: now() }; });
  const me = username === S.me.username;
  if (!me) L = L.filter(x => x.shown);
  L.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (TIER_RANK[(giftOf(b.gift) || {}).tier] || 0) - (TIER_RANK[(giftOf(a.gift) || {}).tier] || 0) || b.ts - a.ts);
  const total = L.reduce((s, x) => s + (x.price || 0), 0);
  if (!L.length) return emptyHtml('gift', me ? "Sovg'alaringiz shu yerda turadi" : "Hali sovg'a yo'q", me ? "Do'kondan o'zingizga yoki do'stlaringizga sovg'a oling." : "Birinchi bo'lib sovg'a yuboring!", `<button class="btn btn-gold" style="margin-top:14px" data-act="${me ? 'gift-shop' : 'gift-to'}" data-u="${esc(username)}">${ico('gift')}${me ? "Sovg'alar do'koni" : "Sovg'a yuborish"}</button>`);
  return `<div class="pg-head"><span>${L.length} ta sovg'a · ${vcHtml(total)} qiymatida</span><button class="btn btn-gold btn-sm" data-act="${me ? 'gift-shop' : 'gift-to'}" data-u="${esc(username)}">${ico('gift')}${me ? "Do'kon" : "Sovg'a yuborish"}</button></div>
    <div class="pg-grid">${L.map(x => { const g = giftOf(x.gift); if (!g) return ''; const fromU = !x.anon || me ? S.users[x.from] : null; return `<button class="pg-card ${x.shown ? '' : 'hid'}" data-act="gift-open" data-iid="${esc(x.id)}">${giftArt(g, { size: 'md', anim: true, iid: x.id, up: !!x.up, badge: x.pinned ? ico('pin') : '' })}<b>${esc(g.name)}${x.up ? ` #${x.up.n}` : ''}</b><small>${fromU ? esc(fromU.name.split(' ')[0]) : (x.anon ? 'Yashirin' : '')}</small>${!x.shown ? `<span class="pg-hid">${ico('lock')}</span>` : ''}</button>`; }).join('')}</div>`;
}
act('gift-to', (el) => openGiftShop({ to: el.dataset.u }));

/* profil foni (sovg'adan): ega hali ham egami — tekshiriladi */
async function giftCoverHtml(username) {
  const p = getPerks(username);
  if (!p.giftBg || !p.giftBgG || !giftOf(p.giftBgG)) return '';
  const x = await getGiftInst(p.giftBg);
  if (!x || x.owner !== username || x.gift !== p.giftBgG) return '';
  const g = giftOf(x.gift);
  const { c, sym } = giftColors(g, x.id, !!x.up);
  return `<div class="gift-cover" style="--c1:${c[0]};--c2:${c[1]};--c3:${c[2]}"><svg class="gcv-pat" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" fill="${c[0]}">${giftPattern(sym, 10, 18)}</svg><div class="gcv-model">${giftModelHtml(g.model)}</div></div>`;
}
