/* =====================================================================
   Forum — Admin panel: himoya va boshqaruv (v1.4)
   • Qulf: admin panelga kirish uchun parol qayta so'raladi, 15 daqiqa
     harakatsizlikdan keyin panel o'zi qulflanadi. 5 marta xato → 60 soniya kutish.
   • Audit jurnali (adminLog): har bir admin amali yoziladi, o'chirib/tahrirlab bo'lmaydi.
   • Sovg'alar: do'konni ishga tushirish, narx/soni/sotuv holatini tahrirlash, bepul berish.
   • Boshqaruv: e'lon, texnik ishlar, funksiyalarni yoqish/o'chirish va
     "Kod" — butun ilova ko'rinishini o'zgartiruvchi maxsus CSS muharriri
     (tarixi bilan, bir bosishda orqaga qaytarish). Xavfsizlik uchun JavaScript emas,
     faqat CSS — admin akkaunti o'g'irlansa ham foydalanuvchilarga zararli kod yuborib bo'lmaydi.
   ===================================================================== */
const ADMS = { until: 0, fails: 0, waitUntil: 0, gq: '', gtier: 'all', glimit: 80, cancel: false, cssHist: null };
const ADM_IDLE = 15 * 60000;

function admUnlocked() { return isAdmin() && ADMS.until > now(); }
function admTouch() { if (admUnlocked()) ADMS.until = now() + ADM_IDLE; }
['click', 'keydown', 'input'].forEach(ev => document.addEventListener(ev, () => { if (S.tab === 'admin') admTouch(); }, true));
setInterval(() => {
  if (S.tab === 'admin' && ADMS.until && !admUnlocked() && !$('#admLock')) { ADMS.until = 0; go('admin', null, { noHistory: true }); toast('Admin panel qulflandi', "15 daqiqa harakatsizlik — xavfsizlik uchun", ''); }
}, 20000);

async function admLog(action, target, detail) {
  if (!isAdmin()) return;
  try {
    await db.collection('adminLog').add({ act: String(action).slice(0, 40), target: String(target || '').slice(0, 80), detail: String(detail || '').slice(0, 300), by: S.me.username, dev: typeof deviceId === 'function' ? deviceId() : '', ts: now() });
  } catch (e) { console.warn('adminLog', e); }
}

/* bekor qilingan tasdiqlashlar jurnalga yozilmasin */
const _confirmDialog = confirmDialog;
confirmDialog = async function (o) { const r = await _confirmDialog(o); if (!r) ADMS.cancel = true; return r; };
const ADM_LOGGED = { 'adm-wipe': "Barcha postlar o'chirildi", 'adm-seed': 'Arena masalalari yuklandi', 'adm-prob-del': "Masala o'chirildi", 'adm-cdel': "Musobaqa o'chirildi", 'adm-award': 'Musobaqa sovrinlari berildi', 'adm-tstatus': 'Murojaat holati', 'adm-reply': 'Murojaatga javob' };
function wrapAdminActions() {
  Object.keys(ADM_LOGGED).forEach(k => {
    const f = ACTIONS[k]; if (!f || f._wrapped) return;
    const w = async (el, ev) => {
      ADMS.cancel = false;
      await f(el, ev);
      if (!ADMS.cancel) admLog(k, (el.dataset && (el.dataset.u || el.dataset.id)) || '', ADM_LOGGED[k]);
    };
    w._wrapped = true; ACTIONS[k] = w;
  });
}

/* ---------------- qulf ekrani ---------------- */
function admLockHtml() {
  const wait = Math.max(0, Math.ceil((ADMS.waitUntil - now()) / 1000));
  return `<div class="col"><div class="adm-lock" id="admLock">
    <div class="al-ico">${ico('shield')}</div>
    <h2>Admin panel himoyalangan</h2>
    <p class="muted">Davom etish uchun parolingizni qayta kiriting. Panel 15 daqiqa harakatsizlikdan keyin o'zi qulflanadi, barcha amallar audit jurnaliga yoziladi.</p>
    <form id="admLockForm" autocomplete="off"><div class="inp-ico">${ico('lock')}<input id="admPass" type="password" placeholder="Parol" ${wait ? 'disabled' : ''} autofocus></div>
    <button class="btn btn-primary btn-lg btn-block" ${wait ? 'disabled' : ''}>${wait ? `${wait} soniya kuting` : 'Panelni ochish'}</button></form>
    <div class="al-foot">${ico('info')}<span>Bu sizning qurilmangiz emasmi? <a class="lnk" data-act="devices">Qurilmalarni tekshiring</a></span></div>
  </div></div>`;
}
function bindAdmLock(view) {
  const f = view.querySelector('#admLockForm'); if (!f) return;
  if (ADMS.waitUntil > now()) setTimeout(() => { if (S.tab === 'admin' && !admUnlocked()) go('admin', null, { noHistory: true }); }, ADMS.waitUntil - now() + 200);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (ADMS.waitUntil > now()) return;
    const pass = view.querySelector('#admPass').value;
    if (!pass) return;
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Tekshirilmoqda…';
    try {
      const cred = firebase.auth.EmailAuthProvider.credential(auth.currentUser.email, pass);
      await auth.currentUser.reauthenticateWithCredential(cred);
      ADMS.fails = 0; ADMS.until = now() + ADM_IDLE;
      admLog('unlock', '', 'Admin panel ochildi');
      go('admin', S.param, { noHistory: true });
    } catch (err) {
      ADMS.fails++;
      admLog('unlock-fail', '', 'Noto\'g\'ri parol (' + ADMS.fails + ')');
      if (ADMS.fails >= 5) { ADMS.waitUntil = now() + 60000; ADMS.fails = 0; }
      toast("Parol noto'g'ri", ADMS.waitUntil > now() ? "Ko'p urinish — 60 soniya kuting" : `Yana ${5 - ADMS.fails} ta urinish`, 'err');
      go('admin', S.param, { noHistory: true });
    }
  });
}
act('adm-lock', () => { ADMS.until = 0; admLog('lock', '', "Panel qo'lda qulflandi"); go('admin', null, { noHistory: true }); });

/* ======================= SOVG'ALAR ======================= */
function giftDefaults(g) { return [g.price, g.supply || 0, giftConv(g), giftUpg(g), 1]; }
async function admRenderGifts(box) {
  box.innerHTML = '<div class="skel-row" style="height:200px"></div>';
  const [cfg] = await Promise.all([loadGiftCfg(true), loadStock()]);
  const list0 = GIFTS.filter(g => ADMS.gtier === 'all' || g.tier === ADMS.gtier);
  const q = (ADMS.gq || '').toLowerCase();
  const list = list0.filter(g => !q || g.name.toLowerCase().includes(q) || g.id.toLowerCase().includes(q));
  const missing = cfg ? GIFTS.filter(g => !cfg[g.id]).length : GIFTS.length;
  const active = cfg ? Object.values(cfg).filter(v => v[4] === 1).length : 0;
  const tiers = [['all', 'Hammasi'], ...GIFT_TIERS.map(t => [t[0], t[1]])];
  box.innerHTML = `
    <div class="adm-card ${cfg ? '' : 'warn'}"><div class="ac-ico">${ico('gift')}</div><div class="grow">
      <b>${cfg ? `Do'kon ishlayapti — ${active} ta sovg'a sotuvda` : "Do'kon hali ishga tushirilmagan"}</b>
      <span>${cfg ? (missing ? `${missing} ta yangi sovg'a hali qo'shilmagan — "Yangilash" ni bosing.` : `Katalog: ${GIFTS.length} ta sovg'a. Narxlarni o'zgartirsangiz, darhol hammaga qo'llanadi.`) : `Bir bosishda ${GIFTS.length} ta sovg'a narxlari bilan yoqiladi. Keyin narxlarni xohlagancha o'zgartirasiz.`}</span></div>
      <button class="btn btn-primary" data-act="adm-gift-seed">${ico(cfg ? 'refresh' : 'bolt')}${cfg ? 'Yangilash' : 'Ishga tushirish'}</button>
      <button class="btn btn-gold" data-act="adm-gift-grant">${ico('gift')}Sovg'a berish</button></div>
    <div class="row gap wrap" style="margin:12px 0">
      <div class="search-big grow" style="margin:0">${ico('search')}<input id="admGq" placeholder="Sovg'a nomi yoki ID…" value="${esc(ADMS.gq)}"></div>
      <div class="seg">${tiers.map(([k, n]) => `<button class="${ADMS.gtier === k ? 'on' : ''}" data-act="adm-gtier" data-t="${k}">${esc(n)}</button>`).join('')}</div></div>
    <div class="adm-gifts">${list.slice(0, ADMS.glimit).map(g => admGiftRow(g, cfg)).join('')}</div>
    ${list.length > ADMS.glimit ? `<button class="btn btn-soft btn-block" data-act="adm-gmore">Yana ko'rsatish (${list.length - ADMS.glimit})</button>` : ''}
    ${!list.length ? emptyHtml('search', 'Topilmadi', '') : ''}`;
  const inp = box.querySelector('#admGq');
  inp.addEventListener('input', debounce(() => { ADMS.gq = inp.value.trim(); ADMS.glimit = 80; admRenderGifts(box).then(() => { const i = box.querySelector('#admGq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); }, 300));
}
function admGiftRow(g, cfg) {
  const c = (cfg && cfg[g.id]) || null;
  const v = c || giftDefaults(g);
  const st = GIFT.stock[g.id];
  const sold = st ? st.sold || 0 : 0;
  return `<div class="adm-gift ${c && c[4] !== 1 ? 'off' : ''}" data-g="${esc(g.id)}">
    ${giftArt(g, { size: 'sm' })}
    <div class="ag-meta"><b>${esc(g.name)}</b><span>${tierChip(g)} <code>${esc(g.id)}</code>${v[1] ? ` · ${sold}/${v[1]} sotilgan` : ''}${g.hidden ? ' · javob sovg\'asi' : ''}</span></div>
    <label class="ag-f"><span>Narx</span><input type="number" min="0" max="1000000" value="${v[0]}" data-k="0" ${g.id === 'alik' ? 'disabled' : ''}></label>
    <label class="ag-f"><span>Soni</span><input type="number" min="0" max="100000" value="${v[1]}" data-k="1" title="0 — cheksiz"></label>
    <label class="switch" title="Sotuvda"><input type="checkbox" data-k="4" ${v[4] === 1 ? 'checked' : ''}><i></i></label>
    <button class="btn btn-soft btn-sm" data-act="adm-gift-save" data-g="${esc(g.id)}" ${cfg ? '' : 'disabled'}>Saqlash</button>
  </div>`;
}
act('adm-gtier', (el) => { ADMS.gtier = el.dataset.t; ADMS.glimit = 80; admRender(); });
act('adm-gmore', () => { ADMS.glimit += 120; admRender(); });
act('adm-gift-seed', async () => {
  if (!admUnlocked()) return;
  const cfg = await loadGiftCfg(true) || {};
  const add = GIFTS.filter(g => !cfg[g.id]);
  const ok = await confirmDialog({ title: Object.keys(cfg).length ? `${add.length} ta yangi sovg'a qo'shilsinmi?` : "Sovg'alar do'koni ishga tushirilsinmi?", text: "Siz o'zgartirgan narxlar saqlanib qoladi. Cheklangan (VIP) sovg'alar uchun ombor hisoblagichi yaratiladi.", ok: 'Bajarish' });
  if (!ok) return;
  try {
    const p = {};
    GIFTS.forEach(g => { p[g.id] = cfg[g.id] || giftDefaults(g); });
    await db.collection('config').doc('gifts').set({ p, v: now() });
    await loadStock();
    const need = GIFTS.filter(g => p[g.id][1] > 0 && !GIFT.stock[g.id]);
    for (let i = 0; i < need.length; i += 400) {
      const b = db.batch();
      need.slice(i, i + 400).forEach(g => b.set(db.collection('giftStock').doc(g.id), { sold: 0, supply: p[g.id][1], last: '' }));
      await b.commit();
    }
    await loadGiftCfg(true); await loadStock();
    admLog('gifts-seed', '', `${add.length} ta sovg'a qo'shildi, ${need.length} ta ombor`);
    toast("Do'kon tayyor", `${GIFTS.length} ta sovg'a sotuvda`, 'ok');
    admRender();
  } catch (e) { console.warn(e); toast('Xatolik', 'firestore.rules yangilanganini tekshiring', 'err'); }
});
act('adm-gift-save', async (el) => {
  if (!admUnlocked()) return;
  const g = GIFT_MAP[el.dataset.g]; if (!g) return;
  const row = el.closest('.adm-gift');
  const cfg = await loadGiftCfg(true) || {};
  const old = cfg[g.id] || giftDefaults(g);
  const price = Math.max(0, Math.min(1000000, parseInt(row.querySelector('[data-k="0"]').value, 10) || 0));
  const supply = Math.max(0, Math.min(100000, parseInt(row.querySelector('[data-k="1"]').value, 10) || 0));
  const on = row.querySelector('[data-k="4"]').checked ? 1 : 0;
  if (g.id !== 'alik' && price < 1) return toast("Narx kamida 1 VC bo'lishi kerak", '', 'err');
  const st = GIFT.stock[g.id];
  if (supply && st && st.sold > supply) return toast(`Allaqachon ${st.sold} ta sotilgan`, "Soni undan kam bo'lishi mumkin emas", 'err');
  const gg = { ...g, price };
  const next = [g.id === 'alik' ? 0 : price, supply, giftConv(gg), giftUpg(gg), on];
  try {
    await db.collection('config').doc('gifts').update(new firebase.firestore.FieldPath('p', g.id), next);
    if (supply) await db.collection('giftStock').doc(g.id).set(st ? { supply } : { sold: 0, supply, last: '' }, { merge: true });
    else if (st && !st.sold) await db.collection('giftStock').doc(g.id).delete();
    await loadGiftCfg(true); await loadStock();
    admLog('gift-edit', g.id, `narx ${old[0]}→${next[0]}, soni ${old[1]}→${supply}, ${on ? 'sotuvda' : "o'chirilgan"}`);
    row.classList.toggle('off', !on);
    toast('Saqlandi', g.name, 'ok');
  } catch (e) { console.warn(e); toast('Xatolik', '', 'err'); }
});
act('adm-gift-grant', async () => {
  if (!admUnlocked()) return;
  const cfg = await loadGiftCfg(true);
  if (!cfg) return toast("Avval do'konni ishga tushiring", '', 'err');
  const to = await openPeoplePicker({ title: "Kimga sovg'a berasiz?", cta: 'Tanlash', self: true });
  if (!to) return;
  openGiftShop({ to });
  admLog('gift-grant', to, "Bepul sovg'a oynasi ochildi");
});

/* ======================= BOSHQARUV (e'lon, texnik ishlar, funksiyalar, kod) ======================= */
const ADM_FEATURES = [['gifts', "Sovg'alar do'koni", 'gift'], ['groupCalls', "Guruh ovozli/video chatlari", 'video'], ['calls', "Shaxsiy qo'ng'iroqlar", 'phone']];
async function admRenderConfig(box) {
  box.innerHTML = '<div class="skel-row" style="height:200px"></div>';
  let c = {};
  try { const s = await db.collection('config').doc('app').get(); c = s.exists ? s.data() : {}; } catch (e) {}
  try { const h = await db.collection('config').doc('cssHistory').get(); ADMS.cssHist = h.exists ? (h.data().list || []) : []; } catch (e) { ADMS.cssHist = []; }
  const a = c.announce || {}, m = c.maintenance || {}, f = c.features || {};
  box.innerHTML = `
    <div class="adm-sec"><h3>${ico('bell')}E'lon paneli</h3><p class="muted">Barcha foydalanuvchilarga ilova tepasida ko'rinadi. Har saqlaganda yopib qo'yganlarga ham qayta chiqadi.</p>
      <div class="row gap wrap"><label class="switch-row"><label class="switch"><input type="checkbox" id="anOn" ${a.on ? 'checked' : ''}><i></i></label>Yoqilgan</label>
      <div class="seg" id="anKind">${[['info', "Ma'lumot"], ['ok', 'Yangilik'], ['warn', 'Ogohlantirish'], ['danger', 'Muhim']].map(([k, n]) => `<button class="${(a.kind || 'info') === k ? 'on' : ''}" data-k="${k}">${n}</button>`).join('')}</div></div>
      <textarea id="anText" class="inp" rows="2" maxlength="400" placeholder="Masalan: Forum 1.4 chiqdi — guruh qo'ng'iroqlari va sovg'alar!">${esc(a.text || '')}</textarea>
      <div class="row gap"><div class="spacer"></div><button class="btn btn-primary btn-sm" data-act="adm-cfg-announce">Saqlash</button></div></div>

    <div class="adm-sec"><h3>${ico('settings')}Texnik ishlar rejimi</h3><p class="muted">Yoqilganda admindan boshqa hamma uchun ilova vaqtincha yopiladi.</p>
      <div class="row gap wrap"><label class="switch-row"><label class="switch"><input type="checkbox" id="mtOn" ${m.on ? 'checked' : ''}><i></i></label>Yoqilgan</label></div>
      <input id="mtText" class="inp" maxlength="200" placeholder="Forum tez orada qaytadi…" value="${esc(m.text || '')}">
      <div class="row gap"><div class="spacer"></div><button class="btn btn-danger btn-sm" data-act="adm-cfg-maint">Saqlash</button></div></div>

    <div class="adm-sec"><h3>${ico('sliders')}Funksiyalar</h3><p class="muted">Muammo chiqsa, bo'limni yangilanish chiqarmasdan darhol o'chirib qo'yishingiz mumkin.</p>
      ${ADM_FEATURES.map(([k, n, i]) => `<div class="set-row"><div class="s-ico">${ico(i)}</div><div class="s-txt"><b>${n}</b></div><label class="switch"><input type="checkbox" class="feat-cb" data-k="${k}" ${f[k] !== false ? 'checked' : ''}><i></i></label></div>`).join('')}</div>

    <div class="adm-sec"><h3>${ico('code')}Kod muharriri — ilova ko'rinishi (CSS)</h3>
      <p class="muted">Bu yerdagi CSS barcha foydalanuvchilarning ilovasiga darhol qo'llanadi: ranglar, o'lchamlar, bayramona bezaklar. Xavfsizlik uchun tashqi manzillar (<code>url()</code>, <code>@import</code>) avtomatik olib tashlanadi, JavaScript esa umuman qabul qilinmaydi.</p>
      <div class="code-ed"><div class="ce-lines" id="ceLines"></div><textarea id="cssEd" spellcheck="false" maxlength="20000" placeholder="/* misol */\n:root { --accent: #2f7bf6; }\n.rail-logo { filter: hue-rotate(20deg); }">${esc(c.css || '')}</textarea></div>
      <div class="row gap wrap"><span class="dim" id="cssInfo"></span><div class="spacer"></div>
        <button class="btn btn-soft btn-sm" data-act="adm-css-preview">${ico('eye')}Faqat menda sinash</button>
        <button class="btn btn-soft btn-sm" data-act="adm-css-hist">${ico('clock')}Tarix (${ADMS.cssHist.length})</button>
        <button class="btn btn-primary btn-sm" data-act="adm-css-save">${ico('check')}Hammaga qo'llash</button></div></div>`;
  box.querySelectorAll('.feat-cb').forEach(cb => cb.addEventListener('change', () => admCfgSet({ features: { [cb.dataset.k]: cb.checked } }, 'feature:' + cb.dataset.k)));
  box.querySelectorAll('#anKind button').forEach(b => b.addEventListener('click', () => box.querySelectorAll('#anKind button').forEach(x => x.classList.toggle('on', x === b))));
  const ed = box.querySelector('#cssEd'), ln = box.querySelector('#ceLines'), info = box.querySelector('#cssInfo');
  const upd = () => { const n = ed.value.split('\n').length; ln.innerHTML = Array.from({ length: n }, (_, i) => i + 1).join('<br>'); info.textContent = `${ed.value.length} / 20000 belgi`; };
  ed.addEventListener('input', upd); ed.addEventListener('scroll', () => { ln.scrollTop = ed.scrollTop; });
  ed.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); const s = ed.selectionStart; ed.setRangeText('  ', s, ed.selectionEnd, 'end'); upd(); } });
  upd();
}
async function admCfgSet(data, what) {
  if (!admUnlocked()) { toast('Panel qulflangan', '', 'err'); return false; }
  try { await db.collection('config').doc('app').set(data, { merge: true }); admLog('config', what, JSON.stringify(data).slice(0, 280)); toast('Saqlandi', '', 'ok'); return true; }
  catch (e) { console.warn(e); toast('Xatolik', 'firestore.rules ni tekshiring', 'err'); return false; }
}
act('adm-cfg-announce', () => {
  const on = $('#anOn').checked, text = $('#anText').value.trim(), kind = ($('#anKind .on') || {}).dataset?.k || 'info';
  if (on && !text) return toast("E'lon matnini yozing", '', 'err');
  admCfgSet({ announce: { on, text, kind, v: now() } }, 'announce');
});
act('adm-cfg-maint', async () => {
  const on = $('#mtOn').checked;
  if (on && !(await confirmDialog({ title: 'Texnik ishlar rejimi yoqilsinmi?', text: 'Admindan boshqa hech kim ilovadan foydalana olmaydi.', ok: 'Yoqish', danger: true }))) return;
  admCfgSet({ maintenance: { on, text: $('#mtText').value.trim() } }, 'maintenance');
});
act('adm-css-preview', () => {
  let st = $('#remoteCss');
  if (!st) { st = document.createElement('style'); st.id = 'remoteCss'; document.head.appendChild(st); }
  st.textContent = safeCss($('#cssEd').value);
  toast("Faqat sizda qo'llandi", "Ilovani qayta ochsangiz, saqlangan holatga qaytadi", '');
});
act('adm-css-save', async () => {
  const css = $('#cssEd').value;
  const clean = safeCss(css);
  if (clean !== css.slice(0, 20000) && !(await confirmDialog({ title: "Xavfli qismlar olib tashlanadi", text: "url(), @import yoki javascript: topildi — ular saqlanmaydi. Davom etilsinmi?", ok: 'Davom etish' }))) return;
  if (!(await confirmDialog({ title: "CSS hammaga qo'llansinmi?", text: "O'zgarish barcha foydalanuvchilarda bir necha soniyada ko'rinadi. Oldingi versiya tarixda saqlanadi.", ok: "Qo'llash" }))) return;
  try {
    const cur = await db.collection('config').doc('app').get();
    const prev = cur.exists ? cur.data().css || '' : '';
    const list = [{ css: prev, ts: now(), by: S.me.username }, ...(ADMS.cssHist || [])].filter((x, i, a) => i === 0 || x.css !== a[i - 1].css).slice(0, 10);
    await db.collection('config').doc('cssHistory').set({ list });
    ADMS.cssHist = list;
  } catch (e) {}
  if (await admCfgSet({ css: clean }, 'css')) admRender();
});
act('adm-css-hist', () => {
  const list = ADMS.cssHist || [];
  const m = openModal(`${modalHead('CSS tarixi')}<div class="modal-body">${list.length ? list.map((h, i) => `<div class="log-row"><div class="grow"><b>${new Date(h.ts).toLocaleString('uz-UZ')}</b><span class="dim">${h.css ? h.css.length + ' belgi' : "bo'sh"} · @${esc(h.by || '')}</span><pre class="ce-pre">${esc((h.css || '/* bo\'sh */').slice(0, 400))}</pre></div><button class="btn btn-soft btn-sm" data-i="${i}">Qaytarish</button></div>`).join('') : emptyHtml('clock', "Tarix bo'sh", '')}</div>`);
  m.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => { const h = list[+b.dataset.i]; closeModal(); const ed = $('#cssEd'); if (ed) { ed.value = h.css || ''; ed.dispatchEvent(new Event('input')); toast("Muharrirga qaytarildi", "Saqlash uchun \"Hammaga qo'llash\" ni bosing", ''); } }));
});

/* ======================= AUDIT JURNALI + XAVFSIZLIK HOLATI ======================= */
const AUDIT_TXT = { unlock: 'Panel ochildi', 'unlock-fail': "Noto'g'ri parol", lock: 'Panel qulflandi', perks: 'Foydalanuvchi huquqlari', config: 'Sozlamalar', 'gifts-seed': "Sovg'alar do'koni", 'gift-edit': "Sovg'a tahriri", 'gift-grant': "Sovg'a berish", 'post-del': "Post o'chirildi", ...Object.fromEntries(Object.entries(ADM_LOGGED).map(([k, v]) => [k, v])) };
async function admRenderAudit(box) {
  box.innerHTML = '<div class="skel-row" style="height:200px"></div>';
  let logs = [], sess = [];
  try { const qs = await db.collection('adminLog').orderBy('ts', 'desc').limit(200).get(); logs = qs.docs.map(d => d.data()); } catch (e) {}
  try { const qs = await sessCol().get(); sess = qs.docs.map(d => ({ id: d.id, ...d.data() })).filter(s => s.status !== 'terminated'); } catch (e) {}
  const fails = logs.filter(l => l.act === 'unlock-fail' && now() - l.ts < 86400000).length;
  const devs = new Set(logs.filter(l => l.act === 'unlock').map(l => l.dev)).size;
  const items = [
    [fails === 0, fails ? `Oxirgi 24 soatda ${fails} ta noto'g'ri parol urinishi` : "Oxirgi 24 soatda noto'g'ri parol kiritilmagan"],
    [sess.length <= 2, `Akkauntingiz ${sess.length} ta qurilmada ochiq`],
    [devs <= 2, `Panel ${devs} ta turli qurilmadan ochilgan`],
    [true, 'Yangi qurilmadan kirish kod bilan tasdiqlanadi'],
    [true, "Firestore qoidalari: admin huquqlari faqat server tomonida tekshiriladi"]
  ];
  box.innerHTML = `
    <div class="adm-sec"><h3>${ico('shield')}Xavfsizlik holati</h3>
      <div class="sec-checks">${items.map(([ok, t]) => `<div class="sc-row ${ok ? 'ok' : 'bad'}">${ico(ok ? 'check' : 'info')}<span>${esc(t)}</span></div>`).join('')}</div>
      <div class="row gap wrap" style="margin-top:12px"><button class="btn btn-soft btn-sm" data-act="devices">${ico('devices')}Qurilmalar</button><button class="btn btn-soft btn-sm" data-act="change-pass">${ico('key')}Parolni almashtirish</button><button class="btn btn-soft btn-sm" data-act="adm-lock">${ico('lock')}Panelni qulflash</button></div></div>
    <div class="adm-sec"><h3>${ico('activity')}Audit jurnali <span class="dim">— oxirgi ${logs.length} ta amal, o'chirib bo'lmaydi</span></h3>
      ${logs.length ? logs.map(l => `<div class="log-row ${l.act === 'unlock-fail' ? 'bad' : ''}"><div class="lr-ico">${ico(l.act.startsWith('unlock') || l.act === 'lock' ? 'lock' : l.act.startsWith('gift') ? 'gift' : l.act === 'config' ? 'sliders' : 'shield')}</div>
        <div class="grow"><b>${esc(AUDIT_TXT[l.act] || l.act)}${l.target ? ` · <span class="lnk-plain">${esc(l.target)}</span>` : ''}</b><span class="dim">${esc(l.detail || '')}</span></div>
        <span class="dim nowrap" title="Qurilma: ${esc(l.dev || '')}">${new Date(l.ts).toLocaleString('uz-UZ')}${l.dev && typeof deviceId === 'function' && l.dev !== deviceId() ? ' · boshqa qurilma' : ''}</span></div>`).join('') : emptyHtml('activity', "Jurnal bo'sh", "Admin amallari shu yerda ko'rinadi")}</div>`;
}
wrapAdminActions();
