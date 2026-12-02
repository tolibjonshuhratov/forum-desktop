/* =====================================================================
   Forum — Premium sahifasi: tariflar (VC evaziga), emoji status,
   profil fonlari, ism effektlari, avatar halqalari, jonli ko'rinish
   ===================================================================== */
const PREM = { emojiCat: 'classic', bgCat: 'classic', preview: {}, busy: false };

registerView('premium', {
  title: () => 'Premium',
  render(_p, view) { renderPremium(view); }
});
function renderPremium(view, keepScroll) {
  view = view || $('#view-premium');
  const scroll = keepScroll ? view.scrollTop : 0;
  const p = myPerks();
  const prem = premiumActive(p);
  const vc = p.vc || 0;
  const daysLeft = prem ? Math.ceil((p.premiumUntil - now()) / 86400000) : 0;
  const lock = prem ? '' : `<span class="lock-pill">${ico('lock')}Premium</span>`;
  view.innerHTML = `<div class="col">
    <div class="prem-hero">
      <div class="prem-orb">${emojiSvg('crown')}</div>
      <h1>Forum <span>Premium</span></h1>
      <p>${prem ? 'Rahmat! Siz Premium a\'zosiz — quyida ko\'rinishingizni xohlaganingizcha sozlang.' : "Profilingizni boshqalardan ajrating: noyob animatsion emoji, 30+ fon, ism effektlari va avatar halqalari."}</p>
      <div class="prem-status">
        <span class="prem-pill gold">${vcIco()} ${vc.toLocaleString('uz-UZ')} VC</span>
        <span class="prem-pill">${prem ? `${ico('crown')}Faol · ${daysLeft} kun qoldi` : `${ico('lock')}Premium faol emas`}</span>
      </div>
      ${prem ? (() => { const plan = guessPlanLength(p); const pct = Math.max(3, Math.min(100, (p.premiumUntil - now()) / (plan * 86400000) * 100)); return `<div class="prem-active-card"><div class="row"><span>Amal qilish muddati</span><b>${esc(fmtDate(p.premiumUntil, true))} gacha</b></div><div class="prem-progress"><span style="width:${pct}%"></span></div></div>`; })() : ''}
    </div>

    <div class="prem-preview"><div id="ppCard"></div></div>

    <div class="prem-sec">
      <h2>${ico('zap')} Tariflar</h2>
      <p class="sub">${prem ? "Premium hozir faol. Muddat tugagach shu yerdan qayta yangilashingiz mumkin." : 'Premium VC (virtual coin) evaziga olinadi. VC ni administrator beradi.'}</p>
      <div class="plans">${FORUM_CONFIG.plans.map(pl => {
        const can = !prem && vc >= pl.price;
        const label = prem ? 'Faol' : vc >= pl.price ? 'Sotib olish' : 'VC yetarli emas';
        return `<div class="plan ${pl.hot ? 'hot' : ''} ${prem ? 'disabled' : ''}">
          ${pl.hot ? '<div class="tag">Ommabop</div>' : ''}
          <div class="t">${esc(pl.title)}</div><div class="s">${esc(pl.sub)}</div>
          <div class="p">${ico('coin')}${pl.price.toLocaleString('uz-UZ')} <small>VC</small></div>
          <button class="btn ${can ? 'btn-gold' : 'btn-soft'}" ${prem ? 'disabled' : ''} data-act="buy-plan" data-k="${pl.key}">${label}</button>
        </div>`;
      }).join('')}</div>
    </div>

    <div class="prem-sec">
      <h2>${ico('star')} Nimalar kiradi</h2>
      <table class="cmp-table" style="margin-top:12px">
        <tr><th>Imkoniyat</th><th>Bepul</th><th>Premium</th></tr>
        ${[['Post, rasm, havola, chat', 1, 1], [`Klassik profil fonlari (${FREE_BGS.length} ta)`, 1, 1], [`Emoji status (${EMOJI_DEFS.length} ta, animatsion)`, 0, 1], [`Premium fonlar (${BACKGROUNDS.length - FREE_BGS.length} ta, animatsion)`, 0, 1], [`Ism effekti (${NAME_FX.length} xil)`, 0, 1], [`Avatar halqasi (${RINGS.length} xil)`, 0, 1], ['Profilda "Premium" belgisi', 0, 1]]
          .map(([t, a, b]) => `<tr><td>${esc(t)}</td><td class="${a ? 'yes' : 'no'}">${ico(a ? 'check' : 'close')}</td><td class="pcol ${b ? 'yes' : 'no'}">${ico(b ? 'check' : 'close')}</td></tr>`).join('')}
      </table>
    </div>

    <div class="prem-sec">
      <h2>${ico('smile')} Emoji status ${lock}</h2>
      <p class="sub">Ismingiz yonida hamma joyda ko'rinadi. Boshqalar uni bosganda Premium haqida bilib oladi.</p>
      <div class="cat-tabs">${EMOJI_CATS.map(([k, t]) => `<button class="${k === PREM.emojiCat ? 'on' : ''}" data-act="pcat" data-w="emoji" data-k="${k}">${t}</button>`).join('')}</div>
      <div class="pe-grid">
        <button class="pe-cell ${!p.emoji ? 'sel' : ''}" data-act="pset" data-key="emoji" data-v="" title="Yo'q">${ico('ban')}</button>
        ${EMOJI_DEFS.filter(e => e.cat === PREM.emojiCat).map(e => `<button class="pe-cell ${p.emoji === e.id ? 'sel' : ''}" data-act="pset" data-key="emoji" data-v="${e.id}" title="${esc(e.n)}">${emojiSvg(e.id)}${prem ? '' : `<span class="lk">${ico('lock')}</span>`}</button>`).join('')}
      </div>
    </div>

    <div class="prem-sec">
      <h2>${ico('palette')} Profil foni</h2>
      <p class="sub">Klassik fonlar hamma uchun bepul. Animatsion fonlar — Premium.</p>
      <div class="cat-tabs">${BG_CATS.map(([k, t]) => `<button class="${k === PREM.bgCat ? 'on' : ''}" data-act="pcat" data-w="bg" data-k="${k}">${t}</button>`).join('')}</div>
      <div class="bg-grid">
        ${PREM.bgCat === 'classic' ? `<button class="bg-cell none ${!p.bg ? 'sel' : ''}" data-act="pset" data-key="bg" data-v="">Fonsiz</button>` : ''}
        ${BACKGROUNDS.filter(b => b.cat === PREM.bgCat).map(b => { const ba = bgAttr(b.id); return `<button class="bg-cell ${ba.cls} ${p.bg === b.id ? 'sel' : ''}" style="${ba.style}" data-act="pset" data-key="bg" data-v="${b.id}">${ba.fx}${b.free ? '<span class="free">Bepul</span>' : (prem ? '' : `<span class="lk">${ico('lock')}</span>`)}<span>${esc(b.n)}</span></button>`; }).join('')}
      </div>
    </div>

    <div class="prem-sec">
      <h2>${ico('type')} Ism effekti ${lock}</h2>
      <p class="sub">Ismingiz animatsion gradient bilan yonadi — lenta, chat va profilda.</p>
      <div class="fx-grid">
        <button class="fx-cell ${!p.nameFx ? 'sel' : ''}" data-act="pset" data-key="nameFx" data-v="">Oddiy</button>
        ${NAME_FX.map(f => `<button class="fx-cell ${p.nameFx === f.id ? 'sel' : ''}" data-act="pset" data-key="nameFx" data-v="${f.id}">${(() => { const fa = fxAttr(f.id); return `<span class="name-wrap${fa.cls}"${fa.style}><span class="nm">${esc(f.n)}</span></span>`; })()}${prem ? '' : `<span class="lk">${ico('lock')}</span>`}</button>`).join('')}
      </div>
    </div>

    <div class="prem-sec">
      <h2>${ico('sparkle')} Avatar halqasi ${lock}</h2>
      <p class="sub">Avataringiz atrofida aylanuvchi rangli halqa.</p>
      <div class="fx-grid">
        <button class="fx-cell ${!p.ring ? 'sel' : ''}" data-act="pset" data-key="ring" data-v="">${avatar(S.me, '', { noLink: true, noRing: true })}Yo'q</button>
        ${RINGS.map(r => `<button class="fx-cell ${p.ring === r.id ? 'sel' : ''}" data-act="pset" data-key="ring" data-v="${r.id}">${avatarWithRing(S.me, r.id)}${esc(r.n)}${prem ? '' : `<span class="lk">${ico('lock')}</span>`}</button>`).join('')}
      </div>
    </div>

    <div class="prem-sec prem-faq">
      <h2>${ico('info')} Savollar</h2>
      <details style="margin-top:12px"><summary>VC qanday olinadi?</summary><p>Hozircha VC ni Forum administratori beradi (tanlovlar, faollik, hamkorlik uchun). Administratorga yozishingiz mumkin.</p>
        <button class="btn btn-soft btn-sm" style="margin-top:10px" data-act="dm" data-u="${esc(adminUsername())}">${ico('chat')}Administratorga yozish</button></details>
      <details><summary>Premium tugasa nima bo'ladi?</summary><p>Emoji, premium fon, ism effekti va halqa vaqtincha yashiriladi, lekin tanlovlaringiz saqlanib qoladi — qayta Premium olsangiz avtomatik qaytadi. Klassik fonlar doim bepul.</p></details>
      <details><summary>Premium faol bo'lganda yana sotib olsa bo'ladimi?</summary><p>Yo'q — ikki marta pul (VC) yechilmasligi uchun Premium faol paytida tariflar yopiq. Muddat tugagach qayta yangilaysiz.</p></details>
      <details><summary>LinkTalk bilan bog'liqmi?</summary><p>Ha, akkaunt va Premium umumiy: LinkTalk'da olingan Premium Forum'da ham amal qiladi.</p></details>
    </div>
  </div>`;
  renderPreviewCard();
  view.scrollTop = scroll;
}
function guessPlanLength(p) {
  const left = (p.premiumUntil - now()) / 86400000;
  return left > 30 ? 365 : left > 7 ? 30 : 7;
}
function avatarWithRing(u, ring) { return avatar(u, '', { noLink: true, ring }); }
function renderPreviewCard() {
  const box = $('#ppCard'); if (!box) return;
  const real = myPerks();
  const pv = { ...real, ...PREM.preview };
  const prem = premiumActive(real);
  // vaqtinchalik ko'rinish uchun PERKS ni almashtirib chizamiz
  const backup = PERKS[S.me.username];
  PERKS[S.me.username] = { ...pv, premiumUntil: Math.max(real.premiumUntil || 0, Object.keys(PREM.preview).length ? now() + 60000 : 0), _t: now() };
  const bg = pv.bg && BG_MAP[pv.bg] ? pv.bg : '';
  const isPreview = Object.keys(PREM.preview).length > 0 && !prem;
  const ba = bgAttr(bg);
  box.className = `pp-card ${ba.cls}`;
  box.setAttribute('style', ba.style);
  box.innerHTML = `${ba.fx}${avatar(S.me, '', { noLink: true }).replace('class="av ', 'class="av lg ')}
    <div style="min-width:0"><div class="nm-big">${nameHtml(S.me, { noBadgeLink: true })}</div><div class="sub">@${esc(S.me.username)}${fieldLabel(S.me) ? ' · ' + esc(fieldLabel(S.me)) : ''}</div></div>
    ${isPreview ? `<span class="pp-note">${ico('eye')}Ko'rinish (sinov)</span>` : prem ? `<span class="pp-note">${ico('crown')}Premium</span>` : ''}`;
  PERKS[S.me.username] = backup;
}
act('pcat', (el) => { if (el.dataset.w === 'emoji') PREM.emojiCat = el.dataset.k; else PREM.bgCat = el.dataset.k; renderPremium(null, true); });
act('pset', async (el) => {
  const key = el.dataset.key, v = el.dataset.v;
  const p = myPerks();
  const prem = premiumActive(p);
  const free = key === 'bg' ? (!v || FREE_BGS.includes(v)) : !v;
  if (!prem && !free) {
    PREM.preview[key] = v;
    renderPreviewCard();
    $('#view-premium').scrollTo({ top: $('.prem-preview').offsetTop - 10, behavior: 'smooth' });
    toast('Bu Premium imkoniyat', "Yuqorida qanday ko'rinishini ko'ring. Ishlatish uchun Premium oling.", '');
    return;
  }
  if (PREM.busy) return;
  PREM.busy = true;
  delete PREM.preview[key];
  try {
    await db.collection('perks').doc(S.me.username).set({ [key]: v }, { merge: true });
    PERKS[S.me.username] = { ...myPerks(), [key]: v, _t: now() };
    renderPremium(null, true);
    renderAsidePremium();
  } catch (e) { console.error(e); toast('Saqlanmadi', "firestore.rules yangilanganini tekshiring", 'err'); }
  PREM.busy = false;
});
act('buy-plan', async (el) => {
  const pl = FORUM_CONFIG.plans.find(x => x.key === el.dataset.k); if (!pl) return;
  const p = myPerks();
  if (premiumActive(p)) return toast('Premium allaqachon faol', `${fmtDate(p.premiumUntil, true)} gacha amal qiladi`, '');
  if ((p.vc || 0) < pl.price) {
    const ok = await confirmDialog({ title: 'VC yetarli emas', text: `${pl.title} uchun ${pl.price} VC kerak, sizda ${(p.vc || 0)} VC bor. VC ni administrator beradi.`, ok: 'Administratorga yozish', cancel: 'Yopish' });
    if (ok) go('messages', adminUsername());
    return;
  }
  const ok = await confirmDialog({ title: `${pl.title} Premium`, text: `Balansingizdan ${pl.price} VC yechiladi. Davom etasizmi?`, ok: 'Sotib olish' });
  if (!ok) return;
  const ref = db.collection('perks').doc(S.me.username);
  try {
    await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const d = s.exists ? s.data() : {};
      if (premiumActive(d)) throw new Error('active');
      if ((d.vc || 0) < pl.price) throw new Error('no-vc');
      tx.update(ref, { vc: (d.vc || 0) - pl.price, premiumUntil: now() + pl.days * 86400000 });
    });
    PREM.preview = {};
    celebrate();
    toast('Premium faollashdi! 🎉', `${pl.title} — ko'rinishingizni sozlang`, 'ok');
  } catch (e) {
    if (e.message === 'active') toast('Premium allaqachon faol', '', '');
    else if (e.message === 'no-vc') toast('VC yetarli emas', '', 'err');
    else toast('Xatolik', "Sotib olib bo'lmadi. Qayta urinib ko'ring.", 'err');
  }
});
function celebrate() {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:150;overflow:hidden';
  const colors = ['#ffd24a', '#ff7a1a', '#b26bff', '#3d8bff', '#2fd27a', '#ff3a5c'];
  for (let i = 0; i < 90; i++) {
    const s = document.createElement('i');
    const x = Math.random() * 100, d = 1.6 + Math.random() * 1.6, r = Math.random() * 720;
    s.style.cssText = `position:absolute;left:${x}%;top:-20px;width:${6 + Math.random() * 6}px;height:${10 + Math.random() * 8}px;background:${colors[i % colors.length]};border-radius:2px;opacity:.95;transform:rotate(${r}deg);transition:transform ${d}s cubic-bezier(.2,.6,.4,1), top ${d}s cubic-bezier(.3,.6,.5,1), opacity ${d}s;`;
    wrap.appendChild(s);
    requestAnimationFrame(() => requestAnimationFrame(() => { s.style.top = (70 + Math.random() * 40) + '%'; s.style.transform = `translateX(${(Math.random() - .5) * 300}px) rotate(${r + 720}deg)`; s.style.opacity = '0'; }));
  }
  document.body.appendChild(wrap);
  playSound('post');
  setTimeout(() => wrap.remove(), 3600);
}
