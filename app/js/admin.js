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
    if (param && param.q) { ADM.q = param.q; ADM.tab = 'users'; }
    view.innerHTML = `<div class="col">
      <div class="vhead"><h1>Admin panel</h1><div class="spacer"></div><button class="btn btn-soft btn-sm" data-act="adm-reload">${ico('refresh')}Yangilash</button></div>
      <div class="adm-banner">${ico('shield')}<div><b>Administrator rejimi</b><span>VC va galochka berish, postlarni boshqarish, foydalanuvchini cheklash. Premium faqat VC orqali sotib olinadi.</span></div></div>
      <div class="adm-stats" id="admStats">${'<div class="adm-stat skel-row" style="height:78px;margin:0"></div>'.repeat(6)}</div>
      <div class="tabs" id="admTabs"><button data-act="adm-tab" data-t="users" class="${ADM.tab === 'users' ? 'on' : ''}">${ico('users')}Foydalanuvchilar</button><button data-act="adm-tab" data-t="posts" class="${ADM.tab === 'posts' ? 'on' : ''}">${ico('edit')}Postlar</button></div>
      <div class="search-big" style="margin-top:12px">${ico('search')}<input id="admSearch" placeholder="Ism, username, ID yoki post matni…" value="${esc(ADM.q)}" spellcheck="false"></div>
      <div id="admList"></div></div>`;
    $('#admSearch').addEventListener('input', debounce((e) => { ADM.q = e.target.value.trim().toLowerCase(); admRender(); }, 200));
    if (!ADM.loaded) await admLoad();
    admRender();
  }
});
act('adm-reload', async () => { ADM.loaded = false; await admLoad(); admRender(); toast('Yangilandi', '', 'ok'); });
act('adm-tab', (el) => { ADM.tab = el.dataset.t; $$('#admTabs button').forEach(b => b.classList.toggle('on', b === el)); admRender(); });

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
  } else {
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
  await db.collection('perks').doc(username).set(data, { merge: true });
  const s = await db.collection('perks').doc(username).get();
  PERKS[username] = { ...(s.data() || {}), _t: now() };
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
    if (amount > 0) sendNotif(username, { type: 'system', snip: `Sizga ${amount} VC berildi! Premium bo'limida ishlating 🎁` });
    toast('Bajarildi', `@${username} balansi: ${next} VC`, 'ok');
    admRefreshUser(username);
  } catch (e) { toast('Xatolik', 'firestore.rules ni tekshiring', 'err'); }
});
act('adm-verify', async (el) => {
  const username = el.dataset.u;
  const v = !getPerks(username).verified;
  try {
    await admSetPerks(username, { verified: v });
    if (v) sendNotif(username, { type: 'system', snip: 'Akkauntingiz tasdiqlandi — galochka berildi ✅' });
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
