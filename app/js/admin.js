/* =====================================================================
   Forum — Admin panel (faqat FORUM_CONFIG.adminEmail uchun).
   Admin: VC beradi, galochka beradi/oladi, post yozishni cheklaydi,
   istalgan postni tahrirlaydi/o'chiradi. Premiumni bevosita bermaydi
   (foydalanuvchi uni VC evaziga o'zi oladi). Shaxsiy chatlarga kirmaydi.
   Haqiqiy himoya — firestore.rules da.
   ===================================================================== */
const ADM = { tab: 'users', users: [], q: '', posts: [], loaded: false };

registerView('admin', {
  title: () => 'Admin panel',
  async render(param, view) {
    if (!isAdmin()) { view.innerHTML = `<div class="col">${emptyHtml('lock', "Ruxsat yo'q", '')}</div>`; return; }
    if (!admUnlocked()) { view.innerHTML = admLockHtml(); bindAdmLock(view); return; }
    if (param && param.q) { ADM.q = param.q; ADM.tab = 'users'; }
    view.innerHTML = `<div class="col">
      <div class="vhead"><h1>Admin panel</h1><div class="spacer"></div><button class="btn btn-soft btn-sm" data-act="adm-lock">${ico('lock')}Qulflash</button><button class="btn btn-soft btn-sm" data-act="adm-reload">${ico('refresh')}Yangilash</button></div>
      <div class="adm-banner">${ico('shield')}<div><b>Administrator rejimi</b><span>VC berish va olish, galochka, cheklash, postlar, Arena masalalari, musobaqalar va murojaatlar. Siz uchun barcha Premium imkoniyatlari bepul.</span></div></div>
      <div class="adm-stats" id="admStats">${'<div class="adm-stat skel-row" style="height:78px;margin:0"></div>'.repeat(6)}</div>
      <div class="tabs" id="admTabs"><button data-act="adm-tab" data-t="users" class="${ADM.tab === 'users' ? 'on' : ''}">${ico('users')}Foydalanuvchilar</button><button data-act="adm-tab" data-t="posts" class="${ADM.tab === 'posts' ? 'on' : ''}">${ico('edit')}Postlar</button><button data-act="adm-tab" data-t="arena" class="${ADM.tab === 'arena' ? 'on' : ''}">${ico('code')}Arena</button><button data-act="adm-tab" data-t="contests" class="${ADM.tab === 'contests' ? 'on' : ''}">${ico('trophy2')}Musobaqa</button><button data-act="adm-tab" data-t="support" class="${ADM.tab === 'support' ? 'on' : ''}">${ico('help')}Murojaatlar<span class="cnt-pill hidden" id="admSupCnt"></span></button><button data-act="adm-tab" data-t="gifts" class="${ADM.tab === 'gifts' ? 'on' : ''}">${ico('gift')}Sovg'alar</button><button data-act="adm-tab" data-t="config" class="${ADM.tab === 'config' ? 'on' : ''}">${ico('sliders')}Boshqaruv va kod</button><button data-act="adm-tab" data-t="audit" class="${ADM.tab === 'audit' ? 'on' : ''}">${ico('activity')}Xavfsizlik</button></div>
      <div class="search-big ${['users', 'posts'].includes(ADM.tab) ? '' : 'hidden'}" id="admSearchBox" style="margin-top:12px">${ico('search')}<input id="admSearch" placeholder="Ism, username, ID yoki post matni…" value="${esc(ADM.q)}" spellcheck="false"></div>
      <div id="admList"></div></div>`;
    $('#admSearch').addEventListener('input', debounce((e) => { ADM.q = e.target.value.trim().toLowerCase(); admRender(); }, 200));
    if (!ADM.loaded) await admLoad();
    admRender();
  }
});
act('adm-reload', async () => { ADM.loaded = false; await admLoad(); admRender(); toast('Yangilandi', '', 'ok'); });
act('adm-tab', (el) => { ADM.tab = el.dataset.t; $$('#admTabs button').forEach(b => b.classList.toggle('on', b === el)); const sb = $('#admSearchBox'); if (sb) sb.classList.toggle('hidden', !['users', 'posts'].includes(ADM.tab)); admRender(); });

async function admLoad() {
  const [us, ps, posts] = await Promise.all([
    db.collection('users').limit(2000).get(),
    db.collection('perks').limit(2000).get(),
    db.collection('posts').orderBy('createdAt', 'desc').limit(200).get()
  ]);
  ADM.users = us.docs.map(d => d.data());
  ADM.users.forEach(cacheUser);
  ps.forEach(d => { PERKS[d.id] = { ...d.data(), _t: now() }; });
  ADM.posts = posts.docs.map(d => ({ id: d.id, ...d.data() }));
  ADM.posts.forEach(p => { POSTS[p.id] = p; });
  ADM.loaded = true;
}
function admStats() {
  const el = $('#admStats'); if (!el) return;
  const prem = ADM.users.filter(u => premiumActive(getPerks(u.username))).length;
  const ver = ADM.users.filter(u => isVerified(u, getPerks(u.username))).length;
  const banned = ADM.users.filter(u => getPerks(u.username).banned).length;
  const vc = ADM.users.reduce((s, u) => s + (getPerks(u.username).vc || 0), 0);
  const today = ADM.posts.filter(p => now() - p.createdAt < 86400000).length;
  el.innerHTML = [['users', 'Foydalanuvchilar', ADM.users.length], ['edit', 'Bugungi postlar', today], ['crown', 'Premium', prem], ['shield', 'Galochka', ver], ['coin', 'Jami VC', vc.toLocaleString('uz-UZ')], ['ban', 'Cheklangan', banned]]
    .map(([i, t, v]) => `<div class="adm-stat"><b>${v}</b><span>${ico(i)}${t}</span></div>`).join('');
}
function admRender() {
  admStats();
  const box = $('#admList'); if (!box) return;
  const q = ADM.q;
  if (ADM.tab === 'users') {
    const list = ADM.users.filter(u => !q || (u.username || '').includes(q) || (u.name || '').toLowerCase().includes(q) || (u.id || '').toLowerCase().includes(q))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 120);
    box.innerHTML = list.length ? list.map(admUserHtml).join('') : emptyHtml('search', 'Topilmadi', '');
  } else if (ADM.tab === 'arena') { admRenderArena(box); }
  else if (ADM.tab === 'contests') { admRenderContests(box); }
  else if (ADM.tab === 'support') { admRenderSupport(box); }
  else if (ADM.tab === 'gifts') { admRenderGifts(box); }
  else if (ADM.tab === 'config') { admRenderConfig(box); }
  else if (ADM.tab === 'audit') { admRenderAudit(box); }
  else {
    const list = ADM.posts.filter(p => !q || (p.text || '').toLowerCase().includes(q) || p.author.includes(q)).slice(0, 120);
    box.innerHTML = list.length ? list.map(p => postHtml(p)).join('') : emptyHtml('edit', "Postlar yo'q", '');
  }
}
function admUserHtml(u) {
  const p = getPerks(u.username);
  const prem = premiumActive(p);
  const un = esc(u.username);
  return `<div class="adm-user" data-au="${un}">
    <div class="top">${avatar(u, '')}<div class="meta"><div>${nameHtml(u)}</div>
      <div class="uname">@${un} · ${esc(u.id || '')} · ${fmtNum(u.followersCount || 0)} obunachi · ${u.createdAt ? esc(fmtDate(u.createdAt)) : ''}</div>
      <div class="tags"><span class="chip">${ico('coin')}${(p.vc || 0).toLocaleString('uz-UZ')} VC</span>
        ${prem ? `<span class="chip prem">${ico('crown')}Premium · ${esc(fmtDate(p.premiumUntil))}</span>` : ''}
        ${p.verified ? `<span class="chip on-blue">${ico('check')}Galochka</span>` : ''}
        ${p.banned ? `<span class="chip on-red">${ico('ban')}Cheklangan</span>` : ''}
        ${fieldLabel(u) ? `<span class="chip">${esc(fieldLabel(u))}</span>` : ''}</div></div></div>
    <div class="acts">
      <input class="inp" type="number" placeholder="VC (±)" id="vc_${un}">
      <button class="btn btn-gold btn-sm" data-act="adm-vc" data-u="${un}">${ico('coin')}VC berish</button>
      <button class="btn btn-soft btn-sm" data-act="adm-verify" data-u="${un}">${ico('check')}${p.verified ? 'Galochkani olish' : 'Galochka berish'}</button>
      <button class="btn ${p.banned ? 'btn-soft' : 'btn-danger'} btn-sm" data-act="adm-ban" data-u="${un}">${ico('ban')}${p.banned ? 'Blokdan chiqarish' : 'Cheklash'}</button>
      <button class="btn btn-danger btn-sm" data-act="adm-wipe" data-u="${un}">${ico('trash')}Postlarini o'chirish</button>
      <button class="btn btn-ghost btn-sm" data-act="user" data-u="${un}">${ico('user')}Profil</button>
    </div></div>`;
}
async function admSetPerks(username, data) {
  if (!admUnlocked()) throw new Error('locked');
  await db.collection('perks').doc(username).set(data, { merge: true });
  const s = await db.collection('perks').doc(username).get();
  PERKS[username] = { ...(s.data() || {}), _t: now() };
  admLog('perks', username, JSON.stringify(data).slice(0, 280));
}
function admRefreshUser(username) {
  const el = $(`.adm-user[data-au="${CSS.escape(username)}"]`);
  const u = ADM.users.find(x => x.username === username) || S.users[username];
  if (el && u) { const t = document.createElement('div'); t.innerHTML = admUserHtml(u); el.replaceWith(t.firstElementChild); }
  admStats();
}
act('adm-vc', async (el) => {
  const username = el.dataset.u;
  const inp = $('#vc_' + CSS.escape(username));
  const amount = parseInt(inp && inp.value, 10);
  if (!amount) return toast('Miqdorni kiriting', 'Masalan: 500 yoki -100', 'err');
  const cur = getPerks(username).vc || 0;
  const next = Math.max(0, cur + amount);
  const ok = await confirmDialog({ title: `@${username}: ${amount > 0 ? '+' : ''}${amount} VC`, text: `Balans: ${cur} → ${next} VC`, ok: 'Tasdiqlash' });
  if (!ok) return;
  try {
    await admSetPerks(username, { vc: next });
    if (amount > 0) sendNotif(username, { type: 'system', snip: `Sizga ${amount} VC berildi! Premium bo'limida ishlating` });
    toast('Bajarildi', `@${username} balansi: ${next} VC`, 'ok');
    admRefreshUser(username);
  } catch (e) { toast('Xatolik', 'firestore.rules ni tekshiring', 'err'); }
});
act('adm-verify', async (el) => {
  const username = el.dataset.u;
  const v = !getPerks(username).verified;
  try {
    await admSetPerks(username, { verified: v });
    if (v) sendNotif(username, { type: 'system', snip: 'Akkauntingiz tasdiqlandi — galochka berildi' });
    toast('Bajarildi', v ? 'Galochka berildi' : 'Galochka olindi', 'ok');
    admRefreshUser(username);
  } catch (e) { toast('Xatolik', '', 'err'); }
});
act('adm-ban', (el) => adminToggleBan(el.dataset.u));
async function adminToggleBan(username) {
  if (!isAdmin()) return;
  await ensurePerks([username]);
  const v = !getPerks(username).banned;
  const ok = await confirmDialog({ title: v ? `@${username} cheklansinmi?` : `@${username} blokdan chiqarilsinmi?`, text: v ? "U post va javob yoza olmaydi (chat va o'qish ishlaydi)." : '', ok: v ? 'Cheklash' : 'Chiqarish', danger: v });
  if (!ok) return;
  try { await admSetPerks(username, { banned: v }); toast('Bajarildi', v ? 'Foydalanuvchi cheklandi' : 'Cheklov olindi', 'ok'); admRefreshUser(username); }
  catch (e) { toast('Xatolik', '', 'err'); }
}
act('adm-wipe', async (el) => {
  const username = el.dataset.u;
  const ok = await confirmDialog({ title: `@${username} ning barcha postlari o'chirilsinmi?`, text: "Bu amalni ortga qaytarib bo'lmaydi.", ok: "Hammasini o'chirish", danger: true });
  if (!ok) return;
  try {
    const qs = await db.collection('posts').where('author', '==', username).limit(500).get();
    const docs = qs.docs;
    for (let i = 0; i < docs.length; i += 400) { const b = db.batch(); docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
    docs.forEach(d => (d.data().images || []).forEach(im => deleteBlob(im.path)));
    ADM.posts = ADM.posts.filter(p => p.author !== username);
    toast("O'chirildi", `${docs.length} ta post`, 'ok');
    admStats();
  } catch (e) { toast('Xatolik', '', 'err'); }
});


/* ======================= ARENA (admin) ======================= */
async function admArenaLoad() {
  const qs = await db.collection('arenaProblems').limit(500).get();
  ADM.problems = qs.docs.map(d => unpackProblem(d.id, d.data())).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
async function admRenderArena(box) {
  box.innerHTML = '<div class="skel-row"></div>';
  await admArenaLoad();
  const q = ADM.q;
  const list = ADM.problems.filter(p => !q || (p.title || '').toLowerCase().includes(q) || (p.lang || '').includes(q));
  box.innerHTML = `<div class="row gap" style="margin:6px 0 14px;flex-wrap:wrap">
      <button class="btn btn-primary btn-sm" data-act="adm-prob" data-id="">${ico('plus')}Yangi masala</button>
      <button class="btn btn-soft btn-sm" data-act="adm-seed">${ico('download')}Boshlang'ich masalalarni yuklash (${ARENA_SEED.length})</button>
      <span class="dim">Jami: ${ADM.problems.length}</span></div>
    ${list.map(p => `<div class="adm-user"><div class="top"><span class="pr-ico">${ico((KINDS_A[p.kind] || KINDS_A.quiz).i)}</span><div class="meta"><b>${esc(p.title)}</b>
      <div class="tags"><span class="lv ${(LEVELS_A[p.level] || LEVELS_A.easy).c}">${(LEVELS_A[p.level] || LEVELS_A.easy).n}</span><span class="chip">${esc(LANGS_A[p.lang] || p.lang)}</span><span class="chip">${esc((KINDS_A[p.kind] || {}).n || p.kind)}</span><span class="chip">${p.points} ball</span>${p.reward ? `<span class="chip prem">${p.reward} VC</span>` : ''}${p.contest ? `<span class="chip on-blue">Musobaqa uchun</span>` : ''}${p.active === false ? '<span class="chip on-red">Yashirin</span>' : ''}</div></div>
      <button class="btn btn-soft btn-sm" data-act="adm-prob" data-id="${esc(p.id)}">${ico('edit')}Tahrirlash</button><button class="btn btn-danger btn-sm" data-act="adm-prob-del" data-id="${esc(p.id)}">${ico('trash')}</button></div></div>`).join('') || emptyHtml('code', "Masalalar yo'q", '"Boshlang\'ich masalalarni yuklash" ni bosing')}`;
}
act('adm-seed', async () => {
  const ok = await confirmDialog({ title: `${ARENA_SEED.length} ta masala yuklansinmi?`, text: "Mavjud bo'lsa — yangilanadi (javoblar ham).", ok: 'Yuklash' });
  if (!ok) return;
  try {
    for (let i = 0; i < ARENA_SEED.length; i += 200) {
      const b = db.batch();
      ARENA_SEED.slice(i, i + 200).forEach((p, j) => {
        const lv = LEVELS_A[p.level] || LEVELS_A.easy;
        const { answer, id, ...rest } = p;
        b.set(db.collection('arenaProblems').doc(id), packProblem({ ...rest, points: lv.pts, reward: lv.vc, active: true, createdAt: now() - (ARENA_SEED.length - i - j) * 1000 }));
        b.set(db.collection('arenaKeys').doc(id), { answer: p.kind === 'output' ? normAns(answer) : answer });
      });
      await b.commit();
    }
    ARENA.loaded = false; toast('Masalalar yuklandi', `${ARENA_SEED.length} ta`, 'ok'); admRender();
  } catch (e) { console.error(e); toast('Xatolik', e.code === 'permission-denied' ? 'firestore.rules yangilanganini tekshiring' : (e.message || '').slice(0, 120), 'err'); }
});
act('adm-prob-del', async (el) => {
  const ok = await confirmDialog({ title: "Masala o'chirilsinmi?", ok: "O'chirish", danger: true });
  if (!ok) return;
  try { const b = db.batch(); b.delete(db.collection('arenaProblems').doc(el.dataset.id)); b.delete(db.collection('arenaKeys').doc(el.dataset.id)); await b.commit(); ARENA.loaded = false; admRender(); } catch (e) { toast('Xatolik', '', 'err'); }
});
act('adm-prob', async (el) => {
  const id = el.dataset.id;
  const p = id ? (ADM.problems || []).find(x => x.id === id) || {} : { kind: 'quiz', level: 'easy', lang: 'js', options: ['', '', '', ''] };
  let key = '';
  if (id) { try { const k = await db.collection('arenaKeys').doc(id).get(); key = k.exists ? k.data().answer : ''; } catch (e) {} }
  const m = openModal(`${modalHead(id ? 'Masalani tahrirlash' : 'Yangi masala')}<div class="modal-body">
    <label class="fld"><span>Sarlavha</span><input id="apTitle" maxlength="80" value="${esc(p.title || '')}"></label>
    <div class="edit-grid">
      <label class="fld"><span>Turi</span><select id="apKind" class="sel-native">${Object.entries(KINDS_A).map(([k, v]) => `<option value="${k}" ${p.kind === k ? 'selected' : ''}>${v.n}</option>`).join('')}</select></label>
      <label class="fld"><span>Daraja</span><select id="apLevel" class="sel-native">${Object.entries(LEVELS_A).map(([k, v]) => `<option value="${k}" ${p.level === k ? 'selected' : ''}>${v.n} (${v.pts} ball${v.vc ? ', ' + v.vc + ' VC' : ''})</option>`).join('')}</select></label>
      <label class="fld"><span>Til</span><select id="apLang" class="sel-native">${Object.entries(LANGS_A).map(([k, v]) => `<option value="${k}" ${p.lang === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="fld"><span>Holat</span><select id="apActive" class="sel-native"><option value="1" ${p.active !== false ? 'selected' : ''}>Ko'rinadi</option><option value="0" ${p.active === false ? 'selected' : ''}>Yashirin</option></select></label>
    </div>
    <label class="fld"><span>Shart (kod bloklari uchun uchta teskari qo'shtirnoq ishlaydi)</span><textarea id="apBody" style="min-height:140px" class="mono">${esc(p.body || '')}</textarea></label>
    <div id="apKindBox"></div>
    <label class="fld"><span>Faqat musobaqa uchun (musobaqa ID, bo'sh — oddiy masala)</span><input id="apContest" value="${esc(p.contest || '')}" placeholder="bo'sh qoldiring"></label>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="apSave">Saqlash</button></div>`, 'lg');
  const kindBox = m.querySelector('#apKindBox');
  const drawKind = () => {
    const k = m.querySelector('#apKind').value;
    if (k === 'quiz') kindBox.innerHTML = `<div class="fld"><span>Variantlar (to'g'risini belgilang)</span>${[0, 1, 2, 3].map(i => `<div class="poll-in"><input type="radio" name="apOk" value="${i}" ${String(key) === String(i) ? 'checked' : ''}><input class="inp" data-opt="${i}" value="${esc((p.options || [])[i] || '')}" placeholder="Variant ${'ABCD'[i]}"></div>`).join('')}</div>`;
    else if (k === 'output') kindBox.innerHTML = `<label class="fld"><span>To'g'ri natija (aynan)</span><input id="apAns" class="inp mono" value="${esc(key)}"></label>`;
    else kindBox.innerHTML = `<div class="edit-grid"><label class="fld"><span>Funksiya nomi</span><input id="apFn" class="mono" value="${esc(p.fn || 'solve')}"></label><label class="fld"><span>Yakuniy argumentlar (JSON massiv)</span><input id="apFinal" class="mono" value="${esc(JSON.stringify(p.finalArgs || []))}"></label></div>
      <label class="fld"><span>Ochiq testlar (JSON: [{"args":[...],"expected":...}])</span><textarea id="apTests" class="mono" style="min-height:100px">${esc(JSON.stringify(p.tests || [], null, 1))}</textarea></label>
      <label class="fld"><span>Yakuniy argumentlar uchun kutilgan natija (JSON) — maxfiy</span><input id="apAns" class="inp mono" value="${esc(key)}" placeholder='masalan: 42 yoki [1,2] yoki "matn"'></label>`;
  };
  m.querySelector('#apKind').addEventListener('change', drawKind); drawKind();
  m.querySelector('#apSave').addEventListener('click', async () => {
    const kind = m.querySelector('#apKind').value, level = m.querySelector('#apLevel').value, lv = LEVELS_A[level];
    const data = { title: m.querySelector('#apTitle').value.trim(), kind, level, lang: m.querySelector('#apLang').value, body: m.querySelector('#apBody').value, points: lv.pts, reward: lv.vc, active: m.querySelector('#apActive').value === '1', contest: m.querySelector('#apContest').value.trim() || null, createdAt: p.createdAt || now() };
    if (!data.title) return toast('Sarlavha kerak', '', 'err');
    let answer = '';
    try {
      if (kind === 'quiz') { data.options = [0, 1, 2, 3].map(i => m.querySelector(`[data-opt="${i}"]`).value.trim()).filter(Boolean); const ch = m.querySelector('[name="apOk"]:checked'); if (!ch) return toast("To'g'ri variantni belgilang", '', 'err'); answer = ch.value; }
      else if (kind === 'output') { answer = normAns(m.querySelector('#apAns').value); if (!answer) return toast('Natijani kiriting', '', 'err'); }
      else { data.fn = m.querySelector('#apFn').value.trim() || 'solve'; data.tests = JSON.parse(m.querySelector('#apTests').value || '[]'); data.finalArgs = JSON.parse(m.querySelector('#apFinal').value || '[]'); answer = JSON.stringify(JSON.parse(m.querySelector('#apAns').value)); }
    } catch (e) { return toast("JSON noto'g'ri", e.message, 'err'); }
    try {
      const ref = id ? db.collection('arenaProblems').doc(id) : db.collection('arenaProblems').doc();
      const b = db.batch(); b.set(ref, packProblem(data)); b.set(db.collection('arenaKeys').doc(ref.id), { answer }); await b.commit();
      closeModal(); ARENA.loaded = false; toast('Saqlandi', '', 'ok'); admRender();
    } catch (e) { console.error(e); toast('Xatolik', '', 'err'); }
  });
});

/* ======================= MUSOBAQALAR (admin) ======================= */
async function admRenderContests(box) {
  box.innerHTML = '<div class="skel-row"></div>';
  const [cs] = await Promise.all([db.collection('contests').orderBy('startAt', 'desc').limit(30).get(), admArenaLoad()]);
  ADM.contests = cs.docs.map(d => ({ id: d.id, ...d.data() }));
  box.innerHTML = `<div class="row gap" style="margin:6px 0 14px"><button class="btn btn-primary btn-sm" data-act="adm-contest" data-id="">${ico('plus')}Yangi musobaqa</button></div>
    ${ADM.contests.map(c => { const st = now() < c.startAt ? ['Kutilmoqda', 'on-blue'] : now() <= c.endAt ? ['Jonli', 'on-green'] : ['Tugagan', '']; return `<div class="adm-user"><div class="top"><span class="pr-ico">${ico('trophy2')}</span><div class="meta"><b>${esc(c.title)}</b>
      <div class="tags"><span class="chip ${st[1]}">${st[0]}</span><span class="chip">${fmtDate(c.startAt)} ${fmtTime(c.startAt)} – ${fmtDate(c.endAt)} ${fmtTime(c.endAt)}</span><span class="chip">${(c.problems || []).length} masala</span><span class="chip prem">${(c.prizes || []).filter(Boolean).join(' / ')} VC</span>${c.awarded ? '<span class="chip on-green">Sovrinlar berildi</span>' : ''}</div></div></div>
      <div class="acts"><button class="btn btn-soft btn-sm" data-act="adm-contest" data-id="${esc(c.id)}">${ico('edit')}Tahrirlash</button><button class="btn btn-soft btn-sm" data-act="adm-cboard" data-id="${esc(c.id)}">${ico('trend')}Reyting</button>
      ${now() > c.endAt && !c.awarded ? `<button class="btn btn-gold btn-sm" data-act="adm-award" data-id="${esc(c.id)}">${ico('gift')}Sovrinlarni berish</button>` : ''}<button class="btn btn-danger btn-sm" data-act="adm-cdel" data-id="${esc(c.id)}">${ico('trash')}</button></div></div>`; }).join('') || emptyHtml('trophy2', "Musobaqalar yo'q", '')}`;
}
function dtLocal(ts) { const d = new Date(ts - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); }
act('adm-contest', (el) => {
  const id = el.dataset.id;
  const c = id ? ADM.contests.find(x => x.id === id) : { title: 'Haftalik Arena musobaqasi', desc: "Eng ko'p ball to'plagan 3 ishtirokchi VC yutadi!", startAt: now() + 86400000, endAt: now() + 86400000 + 2 * 3600000, problems: [], prizes: [100, 50, 25] };
  const probs = (ADM.problems || []);
  const m = openModal(`${modalHead(id ? 'Musobaqani tahrirlash' : 'Yangi musobaqa')}<div class="modal-body">
    <label class="fld"><span>Nomi</span><input id="acTitle" maxlength="80" value="${esc(c.title)}"></label>
    <label class="fld"><span>Tavsif</span><textarea id="acDesc" maxlength="500">${esc(c.desc || '')}</textarea></label>
    <div class="edit-grid"><label class="fld"><span>Boshlanishi</span><input type="datetime-local" id="acStart" value="${dtLocal(c.startAt)}"></label><label class="fld"><span>Tugashi</span><input type="datetime-local" id="acEnd" value="${dtLocal(c.endAt)}"></label></div>
    <div class="edit-grid"><label class="fld"><span>1-o'rin (VC)</span><input type="number" id="acP1" value="${(c.prizes || [])[0] || 0}"></label><label class="fld"><span>2-o'rin (VC)</span><input type="number" id="acP2" value="${(c.prizes || [])[1] || 0}"></label><label class="fld"><span>3-o'rin (VC)</span><input type="number" id="acP3" value="${(c.prizes || [])[2] || 0}"></label></div>
    <div class="fld"><span>Masalalar (${probs.length})</span><div class="pick-probs">${probs.map(p => `<label class="pp"><input type="checkbox" value="${esc(p.id)}" ${(c.problems || []).includes(p.id) ? 'checked' : ''}><span class="lv ${(LEVELS_A[p.level] || LEVELS_A.easy).c}">${(LEVELS_A[p.level] || LEVELS_A.easy).n}</span>${esc(p.title)}</label>`).join('') || '<p class="muted">Avval Arena tabida masala qo\'shing</p>'}</div></div>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="acSave">Saqlash</button></div>`, 'lg');
  m.querySelector('#acSave').addEventListener('click', async () => {
    const data = { title: m.querySelector('#acTitle').value.trim(), desc: m.querySelector('#acDesc').value.trim(), startAt: new Date(m.querySelector('#acStart').value).getTime(), endAt: new Date(m.querySelector('#acEnd').value).getTime(),
      prizes: ['#acP1', '#acP2', '#acP3'].map(s => Math.max(0, parseInt(m.querySelector(s).value, 10) || 0)), problems: $$('.pick-probs input:checked', m).map(i => i.value), awarded: c.awarded || false, createdAt: c.createdAt || now() };
    if (!data.title || !(data.endAt > data.startAt)) return toast("Nomi va vaqtlarni to'g'ri kiriting", '', 'err');
    if (!data.problems.length) return toast('Kamida bitta masala tanlang', '', 'err');
    try { await (id ? db.collection('contests').doc(id).set(data) : db.collection('contests').add(data)); closeModal(); toast('Saqlandi', '', 'ok'); admRender(); }
    catch (e) { console.error(e); toast('Xatolik', '', 'err'); }
  });
});
act('adm-cdel', async (el) => {
  const ok = await confirmDialog({ title: "Musobaqa o'chirilsinmi?", ok: "O'chirish", danger: true }); if (!ok) return;
  try { await db.collection('contests').doc(el.dataset.id).delete(); admRender(); } catch (e) { toast('Xatolik', '', 'err'); }
});
act('adm-cboard', (el) => { const c = ADM.contests.find(x => x.id === el.dataset.id); const m = openModal(`${modalHead(c.title + ' — reyting')}<div class="modal-body"><div id="acb"></div></div>`); loadContestBoard(c.id, m.querySelector('#acb')); });
act('adm-award', async (el) => {
  const c = ADM.contests.find(x => x.id === el.dataset.id); if (!c) return;
  const tmp = document.createElement('div');
  const rows = (await loadContestBoard(c.id, tmp)).filter(r => (r.score || 0) > 0).slice(0, 3);
  if (!rows.length) return toast("G'oliblar yo'q", "Hech kim ball to'plamagan", 'err');
  const ok = await confirmDialog({ title: 'Sovrinlar berilsinmi?', text: rows.map((r, i) => `${i + 1}. @${r.id} — ${c.prizes[i] || 0} VC`).join('   '), ok: 'Berish' });
  if (!ok) return;
  try {
    for (let i = 0; i < rows.length; i++) {
      const prize = c.prizes[i] || 0; if (!prize) continue;
      await db.collection('perks').doc(rows[i].id).set({ vc: FV.increment(prize) }, { merge: true });
      sendNotif(rows[i].id, { type: 'system', snip: ` "${c.title}" musobaqasida ${i + 1}-o'rin! Sizga ${prize} VC berildi.` });
    }
    await db.collection('contests').doc(c.id).update({ awarded: true, winners: rows.map(r => r.id) });
    toast('Sovrinlar berildi', '', 'ok'); admRender();
  } catch (e) { console.error(e); toast('Xatolik', '', 'err'); }
});

/* ======================= MUROJAATLAR (admin) ======================= */
async function admRenderSupport(box) {
  box.innerHTML = '<div class="skel-row"></div>';
  try {
    const qs = await db.collection('support').orderBy('createdAt', 'desc').limit(100).get();
    ADM.tickets = qs.docs.map(d => ({ id: d.id, ...d.data() }));
    const f = ADM.supFilter || 'active';
    const list = ADM.tickets.filter(t => f === 'all' || (f === 'active' ? t.status !== 'closed' : t.status === 'closed')).filter(t => !ADM.q || (t.message || '').toLowerCase().includes(ADM.q) || (t.username || '').includes(ADM.q));
    box.innerHTML = `<div class="field-filter">${[['active', 'Faol'], ['closed', 'Hal qilingan'], ['all', 'Hammasi']].map(([k, n]) => `<button class="${f === k ? 'on' : ''}" data-act="adm-supf" data-f="${k}">${n}</button>`).join('')}</div>` + (list.map(t => ticketHtml(t, true)).join('') || emptyHtml('help', "Murojaatlar yo'q", ''));
  } catch (e) { box.innerHTML = emptyHtml('wifiOff', 'Yuklanmadi', 'firestore.rules ni tekshiring'); }
}
act('adm-supf', (el) => { ADM.supFilter = el.dataset.f; admRender(); });
act('adm-reply', async (el) => {
  const t = (ADM.tickets || []).find(x => x.id === el.dataset.id); if (!t) return;
  const reply = $(`[data-reply="${CSS.escape(t.id)}"]`).value.trim(); if (!reply) return;
  try {
    await db.collection('support').doc(t.id).update({ reply: reply.slice(0, 2000), status: 'open', updatedAt: now() });
    if (t.username) sendNotif(t.username, { type: 'system', snip: `Murojaatingizga javob: ${reply.slice(0, 120)}` });
    toast('Javob yuborildi', '', 'ok'); admRender();
  } catch (e) { toast('Xatolik', '', 'err'); }
});
act('adm-tstatus', async (el) => {
  try { await db.collection('support').doc(el.dataset.id).update({ status: el.dataset.s, updatedAt: now() }); admRender(); } catch (e) { toast('Xatolik', '', 'err'); }
});

/* handles ro'yxatini to'ldirish: har bir eski akkaunt username'i band qilib qo'yiladi
   (shunda ro'yxatdan o'tishda "band" to'g'ri ko'rsatiladi). Admin kirganda kuniga 1 marta. */
async function backfillHandles() {
  if (!isAdmin()) return;
  const k = 'forum_handles_bf';
  try { if (now() - (+localStorage.getItem(k) || 0) < 864e5) return; } catch (e) {}
  try {
    const [us, hs] = await Promise.all([db.collection('users').limit(5000).get(), db.collection('handles').limit(10000).get()]);
    const have = new Set(hs.docs.map(d => d.id));
    const miss = us.docs.map(d => d.id).filter(id => /^[a-z0-9_]{3,20}$/.test(id) && !have.has(id));
    for (let i = 0; i < miss.length; i += 400) {
      const b = db.batch();
      miss.slice(i, i + 400).forEach(id => b.set(db.collection('handles').doc(id), { key: id, ts: now() }));
      await b.commit();
    }
    try { localStorage.setItem(k, String(now())); } catch (e) {}
    if (miss.length) console.info('[handles] to\'ldirildi:', miss.length);
  } catch (e) { console.warn('[handles]', e && e.message); }
}
