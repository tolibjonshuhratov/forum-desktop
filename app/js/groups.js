/* =====================================================================
   Forum — GURUHLAR (Telegram uslubida) va odam tanlagich
   groups/{g} = { id, name, bio, avatar, owner, admins[], adminRights{u:{...}},
                  members[], joinedAt{u:ts}, banned[], restricted{u:until},
                  type:'private'|'public', handle, perms{...}, slow,
                  reactions:'all'|'some'|'none', reactSet[], welcome{on,text},
                  history:'visible'|'hidden', lastMessage, lastTs, lastFrom,
                  unread{}, typing{}, pinned, createdAt }
   groups/{g}/log/{id}     — so'nggi amallar (faqat adminlar ko'radi)
   groupInvites/{code}     — taklif havolalari
   groupHandles/{handle}   — ommaviy guruh manzili (@handle) yagonaligi
   ===================================================================== */

/* ---------------- qidiruv: aniq va tez ---------------- */
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h' };
function normQ(s) {
  return String(s || '').toLowerCase().trim().replace(/^@+/, '')
    .replace(/[ʻʼ‘’`´]/g, "'")
    .replace(/[а-яёўқғҳ]/g, (c) => CYR[c] ?? c)
    .replace(/\s+/g, ' ');
}
function personScore(u, q) {
  if (!q) return 1;
  const un = normQ(handleOf(u)), nm = normQ(u.name), qq = q.replace(/'/g, '');
  const unp = un.replace(/'/g, ''), nmp = nm.replace(/'/g, '');
  if (unp === qq) return 100;
  if (unp.startsWith(qq)) return 80;
  if (nmp === qq) return 75;
  if (nmp.split(' ').some(w => w.startsWith(qq))) return 60;
  if (nmp.startsWith(qq)) return 58;
  if (unp.includes(qq)) return 40;
  if (nmp.includes(qq)) return 30;
  // bir nechta so'z: "ali val" → "Ali Valiyev"
  const parts = qq.split(' ').filter(Boolean);
  if (parts.length > 1 && parts.every(p => nmp.includes(p) || unp.includes(p))) return 25;
  return 0;
}
async function searchPeople(q, opts) {
  opts = opts || {};
  const ex = new Set(opts.exclude || []);
  const nq = normQ(q);
  let all = [];
  try { all = await loadAllUsers(); } catch (e) { console.warn('users', e); }
  let list = all.filter(u => u && u.username && !ex.has(u.username) && (opts.self || u.username !== S.me.username))
    .map(u => ({ u, s: personScore(u, nq) + (S.following.has(u.username) ? 6 : 0) }))
    .filter(x => x.s > (nq ? 6 : 0));
  // 2000 dan ortiq bo'lsa ham aniq username bilan topilsin
  if (nq && /^[a-z0-9_]{3,20}$/.test(nq) && !list.some(x => x.u.username === nq) && !ex.has(nq)) {
    const u = await getUser(nq).catch(() => null);
    if (u && u.username) list.push({ u, s: 100 });
  }
  list.sort((a, b) => b.s - a.s || String(a.u.name).localeCompare(String(b.u.name)));
  list = list.slice(0, opts.limit || 40).map(x => x.u);
  await ensurePerks(list.map(u => u.username)).catch(() => {});
  return list;
}
/* Tavsiya: obunalar, so'nggi suhbatdoshlar */
async function suggestedPeople(exclude) {
  const ex = new Set(exclude || []); ex.add(S.me.username);
  const recent = (CHAT.dmRows || []).slice().sort((a, b) => (b.c.lastTs || 0) - (a.c.lastTs || 0)).map(r => r.id);
  const ids = [...new Set([...recent, ...S.following])].filter(u => !ex.has(u)).slice(0, 60);
  await getUsers(ids);
  await ensurePerks(ids).catch(() => {});
  return ids.map(u => S.users[u]).filter(Boolean);
}

/* Odam tanlagich (bir yoki ko'p) — guruh ochish, a'zo qo'shish, admin tayinlash, yuborish */
function openPeoplePicker(o) {
  return new Promise((resolve) => {
    const st = { sel: [...(o.preselect || [])], q: '', done: false, pool: o.pool || null };
    const multi = o.multi !== false;
    const m = openModal(`${modalHead(o.title || 'Odam tanlash')}
      <div class="modal-body pp">
        <div class="pp-search">${ico('search')}<input id="ppq" placeholder="${esc(o.placeholder || 'Ism yoki @username')}" spellcheck="false" autocomplete="off"></div>
        ${multi ? '<div class="pp-chips" id="ppChips"></div>' : ''}
        ${o.note ? `<p class="pp-note">${esc(o.note)}</p>` : ''}
        <div id="ppList" class="pp-list"><div class="skel-row"></div><div class="skel-row"></div></div>
      </div>
      ${multi ? `<div class="modal-foot"><span class="grow dim" id="ppCnt"></span><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="ppOk">${esc(o.cta || 'Tayyor')}</button></div>` : ''}`, 'pp-modal', () => { if (!st.done) resolve(null); });
    const inp = m.querySelector('#ppq');
    const row = (u) => {
      const on = st.sel.includes(u.username);
      const tag = o.tag ? o.tag(u) : '';
      return `<div class="pp-row ${on ? 'on' : ''}" data-pick="${esc(u.username)}">${avatar(u, '', { noLink: true })}
        <div class="meta"><div>${nameHtml(u, { noBadgeLink: true })}</div><div class="uname">@${esc(handleOf(u))}${tag ? ' · ' + tag : (S.following.has(u.username) ? ' · obunangiz' : '')}</div></div>
        ${multi ? `<span class="pp-check">${ico('check')}</span>` : ico('chevR')}</div>`;
    };
    const drawChips = () => {
      if (!multi) return;
      m.querySelector('#ppChips').innerHTML = st.sel.map(u => `<span class="mchip" data-un="${esc(u)}">${avatar(S.users[u] || { username: u, name: u }, 'xs', { noLink: true })}<span>${esc((S.users[u] || { name: u }).name.split(' ')[0])}</span>${ico('close')}</span>`).join('');
      const c = m.querySelector('#ppCnt'); if (c) c.textContent = st.sel.length ? `${st.sel.length} ta tanlandi${o.max ? ' / ' + o.max : ''}` : '';
      const ok = m.querySelector('#ppOk'); if (ok) ok.disabled = !o.allowEmpty && !st.sel.length;
    };
    let seq = 0;
    const draw = async () => {
      const my = ++seq;
      const box = m.querySelector('#ppList');
      const q = inp.value;
      let html = '';
      if (st.pool) {
        await getUsers(st.pool);
        const nq = normQ(q);
        const list = st.pool.map(u => S.users[u] || { username: u, name: u }).filter(u => !(o.exclude || []).includes(u.username))
          .map(u => ({ u, s: personScore(u, nq) })).filter(x => !nq || x.s > 0).sort((a, b) => b.s - a.s).map(x => x.u);
        html = list.length ? list.map(row).join('') : '';
      } else if (!normQ(q)) {
        const sug = await suggestedPeople(o.exclude);
        if (my !== seq) return;
        const fol = sug.filter(u => S.following.has(u.username));
        const rec = sug.filter(u => !S.following.has(u.username));
        if (rec.length) html += `<div class="pp-sec">So'nggi suhbatlar</div>` + rec.map(row).join('');
        if (fol.length) html += `<div class="pp-sec">Obunalaringiz</div>` + fol.map(row).join('');
        if (!html) html = `<div class="pp-empty">${ico('search')}<b>Kimni qo'shmoqchisiz?</b><span>Ism yoki @username yozing — barcha foydalanuvchilar orasidan qidiramiz.</span></div>`;
      } else {
        const list = await searchPeople(q, { exclude: o.exclude });
        if (my !== seq) return;
        html = list.map(row).join('');
      }
      if (my !== seq) return;
      box.innerHTML = html || `<div class="pp-empty">${ico('search')}<b>Topilmadi</b><span>“${esc(q)}” bo'yicha hech kim yo'q. Username'ni to'liq yozib ko'ring.</span></div>`;
    };
    inp.addEventListener('input', debounce(draw, 120));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const f = m.querySelector('[data-pick]'); if (f) f.click(); } });
    m.querySelector('#ppList').addEventListener('click', (e) => {
      const r = e.target.closest('[data-pick]'); if (!r) return;
      const u = r.dataset.pick;
      if (!multi) { st.done = true; resolve(u); closeModal(); return; }
      if (st.sel.includes(u)) st.sel = st.sel.filter(x => x !== u);
      else { if (o.max && st.sel.length >= o.max) return toast(`Ko'pi bilan ${o.max} ta`, '', 'err'); st.sel.push(u); }
      r.classList.toggle('on', st.sel.includes(u));
      drawChips();
      if (inp.value) { inp.value = ''; draw(); inp.focus(); }
    });
    if (multi) {
      m.querySelector('#ppChips').addEventListener('click', (e) => { const c = e.target.closest('[data-un]'); if (!c) return; st.sel = st.sel.filter(x => x !== c.dataset.un); drawChips(); draw(); });
      m.querySelector('#ppOk').addEventListener('click', () => { st.done = true; resolve(st.sel.slice()); closeModal(); });
    }
    drawChips(); draw(); setTimeout(() => inp.focus(), 60);
  });
}

/* ---------------- huquqlar ---------------- */
const GRP_PERMS = [
  ['send', 'Xabar yuborish', 'chat'],
  ['media', 'Rasm, video, fayl, ovozli xabar', 'image'],
  ['links', 'Havola yuborish', 'link'],
  ['polls', "So'rovnoma yaratish", 'trend'],
  ['gifts', "Sovg'a yuborish", 'gift'],
  ['invite', "A'zo qo'shish", 'userPlus'],
  ['pin', 'Xabarni mahkamlash', 'pin'],
  ['info', "Guruh ma'lumotini o'zgartirish", 'edit']
];
const GRP_PERM_DEF = { send: true, media: true, links: true, polls: true, gifts: true, invite: false, pin: false, info: false };
const ADMIN_RIGHTS = [
  ['info', "Guruh ma'lumotini o'zgartirish", 'edit'],
  ['del', "Boshqalarning xabarini o'chirish", 'trash'],
  ['ban', 'A’zolarni cheklash va chiqarish', 'ban'],
  ['invite', "Taklif havolalari va a'zo qo'shish", 'link'],
  ['pin', 'Xabarlarni mahkamlash', 'pin'],
  ['calls', 'Ovozli chatlarni boshqarish', 'phone'],
  ['add', 'Yangi admin tayinlash', 'shield']
];
const ADMIN_RIGHT_DEF = { info: true, del: true, ban: true, invite: true, pin: true, calls: true, add: false };
const SLOW_OPTS = [[0, "O'chiq"], [10, '10s'], [30, '30s'], [60, '1d'], [300, '5d'], [900, '15d'], [3600, '1s']];
function slowLabel(s) { return !s ? "O'chiq" : s < 60 ? s + ' soniya' : s < 3600 ? (s / 60) + ' daqiqa' : (s / 3600) + ' soat'; }
function gPerm(g, k) { const p = (g && g.perms) || {}; return p[k] === undefined ? GRP_PERM_DEF[k] : !!p[k]; }
function gIsOwner(g, u) { return !!g && g.owner === (u || S.me.username); }
function gRight(g, k, u) {
  u = u || S.me.username;
  if (!g) return false;
  if (g.owner === u) return true;
  if (!(g.admins || []).includes(u)) return false;
  const r = (g.adminRights || {})[u] || {};
  return r[k] === undefined ? ADMIN_RIGHT_DEF[k] : !!r[k];
}
/* a'zo shu ishni qila oladimi (admin huquqi yoki umumiy ruxsat) */
const MEMBER_SEND = ['send', 'media', 'links', 'polls', 'gifts'];
function gCan(g, k, u) {
  u = u || S.me.username;
  if (!g) return false;
  if (isGroupAdmin(g, u)) return MEMBER_SEND.includes(k) ? true : gRight(g, k, u);
  if (MEMBER_SEND.includes(k)) {
    if (gRestrictedUntil(g, u) > now()) return false;
    if (k !== 'send' && !gPerm(g, 'send')) return false;
  }
  return gPerm(g, k);
}
function gRestrictedUntil(g, u) { return ((g && g.restricted) || {})[u || S.me.username] || 0; }
function gRole(g, u) { return u === g.owner ? 'Egasi' : (g.admins || []).includes(u) ? 'Admin' : ''; }

async function groupLog(gid, action, target, text) {
  try { await db.collection('groups').doc(gid).collection('log').add({ by: S.me.username, act: action, target: target || '', text: String(text || '').slice(0, 300), ts: now() }); } catch (e) {}
}
async function systemMsg(gid, text, extra) {
  try { await db.collection('groups').doc(gid).collection('messages').add({ from: S.me.username, type: 'system', content: String(text).slice(0, 300), ts: now(), ...(extra || {}) }); } catch (e) {}
}
const uName = (u) => (S.users[u] || { name: u }).name;
const uFirst = (u) => uName(u).split(' ')[0];

/* ---------------- yangi guruh: 1) a'zolar 2) nom ---------------- */
act('new-group', async () => {
  const members = await openPeoplePicker({ title: "Yangi guruh — a'zolar", cta: 'Keyingi', allowEmpty: true, max: 200, note: "Obuna bo'lgan va yozishgan odamlaringiz yuqorida. Istalgan foydalanuvchini qidirib topishingiz mumkin." });
  if (members) openGroupCreate(members);
});
function openGroupCreate(members) {
  const st = { avatar: null, type: 'private' };
  const m = openModal(`${modalHead('Yangi guruh')}<div class="modal-body">
    <div class="gc-top"><button class="gc-av" id="gAvBtn" title="Rasm">${ico('image')}</button>
      <div class="grow"><label class="fld"><span>Guruh nomi</span><input id="gName" maxlength="60" placeholder="Masalan: Frontend Uzbekistan"></label></div></div>
    <label class="fld"><span>Tavsif (ixtiyoriy)</span><textarea id="gBio" maxlength="300" placeholder="Guruh nima haqida?"></textarea></label>
    <div class="sec-title">${members.length ? `${members.length + 1} ta a'zo` : "A'zolar keyin qo'shiladi"}</div>
    <div class="gc-mem">${members.map(u => `<span class="mchip">${avatar(S.users[u] || { username: u, name: u }, 'xs', { noLink: true })}<span>${esc(uFirst(u))}</span></span>`).join('')}</div>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="gSave">Guruh ochish</button></div>`);
  m.querySelector('#gAvBtn').addEventListener('click', async () => {
    const [f] = await pickFiles('image/*'); if (!f) return;
    const c = await compressImage(f, 320, 0.82); st.avatar = c.dataUrl();
    m.querySelector('#gAvBtn').innerHTML = `<img src="${st.avatar}" alt="">`;
  });
  setTimeout(() => m.querySelector('#gName').focus(), 60);
  m.querySelector('#gSave').addEventListener('click', async () => {
    const name = m.querySelector('#gName').value.trim(); if (!name) return toast('Guruh nomini kiriting', '', 'err');
    const bio = m.querySelector('#gBio').value.trim();
    const btn = m.querySelector('#gSave'); btn.disabled = true;
    try {
      const ref = db.collection('groups').doc();
      const all = [S.me.username, ...members.filter(u => u !== S.me.username)];
      const t = now();
      await ref.set({
        id: ref.id, name: name.slice(0, 60), bio: bio.slice(0, 300), avatar: st.avatar, owner: S.me.username, admins: [S.me.username], adminRights: {},
        members: all, joinedAt: Object.fromEntries(all.map(u => [u, t])), banned: [], restricted: {},
        type: 'private', handle: '', perms: { ...GRP_PERM_DEF }, slow: 0, reactions: 'all', reactSet: [], welcome: { on: false, text: '' }, history: 'visible',
        createdAt: t, lastMessage: 'Guruh yaratildi', lastTs: t, lastFrom: null, unread: Object.fromEntries(all.map(u => [u, 0])), typing: {}, pinned: null
      });
      await systemMsg(ref.id, `${S.me.name} guruhni yaratdi`);
      groupLog(ref.id, 'create', '', name);
      closeModal(); go('messages', { type: 'group', id: ref.id });
    } catch (e) { console.error(e); btn.disabled = false; toast('Xatolik', 'Guruh yaratilmadi', 'err'); }
  });
}

/* ---------------- guruh profili (Telegram'dagi "Group Info") ---------------- */
act('group-info', () => openGroupInfo());
async function openGroupInfo(tab) {
  const g = activeGroup(); if (!g) return;
  await getUsers(g.members || []);
  await ensurePerks(g.members || []).catch(() => {});
  const admin = isGroupAdmin(g);
  const muted = isChatMuted('g:' + g.id);
  const callOn = g.call && g.call.active;
  const link = g.type === 'public' && g.handle ? `forum://g/${g.handle}` : '';
  const m = openModal(`${modalHead("Guruh", { right: admin ? `<button class="icon-btn" id="giSet" title="Boshqarish">${ico('settings')}</button>` : '<span style="width:38px"></span>' })}<div class="modal-body gi">
    <div class="gi-head">${groupAvatar(g, 'xl')}<h2>${esc(g.name)}</h2><p class="muted">${(g.members || []).length} a'zo${g.type === 'public' ? ' · ommaviy' : ''}</p></div>
    <div class="gi-acts">
      <button data-a="call">${ico('phone')}<span>${callOn ? "Qo'shilish" : 'Ovozli chat'}</span></button>
      <button data-a="video">${ico('video')}<span>Video chat</span></button>
      <button data-a="mute">${ico(muted ? 'bell' : 'bellOff')}<span>${muted ? 'Ovozni yoqish' : "Ovozsiz"}</span></button>
      <button data-a="search">${ico('search')}<span>Qidirish</span></button>
      ${gCan(g, 'invite') || gRight(g, 'invite') ? `<button data-a="add">${ico('userPlus')}<span>Qo'shish</span></button>` : ''}
    </div>
    ${g.bio || link ? `<div class="gi-card">${g.bio ? `<div class="gi-bio">${richText(g.bio)}</div><small>Tavsif</small>` : ''}
      ${link ? `<div class="gi-link" data-a="copylink"><b>@${esc(g.handle)}</b><small>Havola — nusxalash uchun bosing</small></div>` : ''}</div>` : ''}
    <div class="tabs gi-tabs">
      <button data-t="members" class="on">A'zolar</button><button data-t="media">Media</button><button data-t="files">Fayllar</button><button data-t="links">Havolalar</button><button data-t="voice">Ovozli</button>
    </div>
    <div id="giBody"></div>
    <div class="row gap" style="margin-top:16px"><button class="btn btn-danger grow" id="giLeave">${ico('logout')}Guruhdan chiqish</button></div>
  </div>`, 'lg');
  if (admin) m.querySelector('#giSet').addEventListener('click', () => { closeModal(); openGroupSettings(); });
  m.querySelector('#giLeave').addEventListener('click', () => { closeModal(); leaveGroup(); });
  m.querySelector('.gi-acts').addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'call' || a === 'video') { closeModal(); if (typeof gcallJoin === 'function') gcallJoin(g.id, a === 'video'); }
    else if (a === 'mute') { toggleChatMute('g:' + g.id); closeModal(); openGroupInfo(); }
    else if (a === 'search') { closeModal(); searchInChat(); }
    else if (a === 'add') { closeModal(); addMembersFlow(g); }
  });
  m.addEventListener('click', (e) => { const l = e.target.closest('[data-a="copylink"]'); if (l) copyText(link, 'Havola nusxalandi'); });
  const body = m.querySelector('#giBody');
  const tabs = m.querySelector('.gi-tabs');
  tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); drawTab(b.dataset.t); });
  let cache = null;
  const loadMsgs = async () => {
    if (cache) return cache;
    let q = db.collection('groups').doc(g.id).collection('messages');
    const jt = groupJoinTs(g); if (jt) q = q.where('ts', '>=', jt);
    const qs = await q.orderBy('ts', 'desc').limit(600).get();
    cache = qs.docs.map(d => ({ id: d.id, ...d.data() }));
    return cache;
  };
  const drawTab = async (t) => {
    if (t === 'members') return drawMembers();
    body.innerHTML = '<div class="skel-row"></div>';
    try {
      const list = await loadMsgs();
      body.innerHTML = sharedMediaHtml(list, t);
    } catch (e) { body.innerHTML = '<p class="muted">Yuklanmadi</p>'; }
  };
  const drawMembers = () => {
    const ord = (u) => u === g.owner ? 0 : (g.admins || []).includes(u) ? 1 : 2;
    const members = [...(g.members || [])].sort((a, b) => ord(a) - ord(b) || uName(a).localeCompare(uName(b)));
    body.innerHTML = `${members.length > 8 ? `<div class="pp-search sm">${ico('search')}<input id="giQ" placeholder="A'zolardan qidirish"></div>` : ''}<div id="giMem">${members.map(u => memberRow(g, u)).join('')}</div>`;
    const q = body.querySelector('#giQ');
    if (q) q.addEventListener('input', () => { const nq = normQ(q.value); body.querySelector('#giMem').innerHTML = members.filter(u => !nq || personScore(S.users[u] || { username: u, name: u }, nq) > 0).map(u => memberRow(g, u)).join(''); });
  };
  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-gm]'); if (!b) return; e.stopPropagation();
    memberMenu(g, b.dataset.gm, b);
  });
  drawTab(tab || 'members');
}
function memberRow(g, u) {
  const usr = S.users[u] || { username: u, name: u };
  const role = gRole(g, u);
  const r = gRestrictedUntil(g, u) > now();
  const canManage = u !== S.me.username && u !== g.owner && (gRight(g, 'ban') || (gIsOwner(g)) || (gRight(g, 'add') && (g.admins || []).includes(u)));
  return `<div class="ucard"><div class="av-wrap" data-act="user" data-u="${esc(u)}">${avatar(usr, '', { noLink: true })}</div><div class="meta" data-act="user" data-u="${esc(u)}"><div>${nameHtml(usr, { noBadgeLink: true })}</div>
    <div class="uname">@${esc(handleOf(u))}${role ? ` · <b class="role ${role === 'Egasi' ? 'own' : ''}">${role}</b>` : ''}${r ? ' · <b class="role muted-r">cheklangan</b>' : ''}</div></div>
    ${canManage ? `<button class="icon-btn" data-gm="${esc(u)}" title="Boshqarish">${ico('dots')}</button>` : ''}</div>`;
}
function groupJoinTs(g) { return g && g.history === 'hidden' && !isGroupAdmin(g) ? ((g.joinedAt || {})[S.me.username] || 0) : 0; }
function sharedMediaHtml(list, t) {
  if (t === 'media') {
    const L = list.filter(m => (m.type === 'image' || m.type === 'video') && safeUrl(m.content));
    return L.length ? `<div class="sm-grid">${L.map(m => m.type === 'image' ? `<img src="${esc(m.content)}" loading="lazy" data-act="msg-img" data-url="${esc(m.content)}">` : `<div class="sm-vid" data-act="open-video" data-url="${esc(m.content)}"><video src="${esc(m.content)}" preload="metadata"></video>${ico('play')}</div>`).join('')}</div>` : emptyHtml('image', "Media yo'q", "Guruhda yuborilgan rasm va videolar shu yerda chiqadi.");
  }
  if (t === 'files') {
    const L = list.filter(m => (m.type === 'file' || m.type === 'audio') && safeUrl(m.content));
    return L.length ? L.map(m => fileRowHtml(m)).join('') : emptyHtml('download', "Fayllar yo'q", '');
  }
  if (t === 'voice') {
    const L = list.filter(m => m.type === 'voice' && safeUrl(m.content));
    return L.length ? L.map(m => `<div class="sm-voice"><b>${esc(uName(m.from))}</b><span>${fmtDate(m.ts)} · ${fmtDur(m.dur || 0)}</span>${voiceHtml(m, m.content)}</div>`).join('') : emptyHtml('mic', "Ovozli xabarlar yo'q", '');
  }
  if (t === 'links') {
    const L = [];
    list.forEach(m => { if (m.type === 'text') (String(m.content || '').match(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g) || []).forEach(u => L.push({ u, m })); });
    return L.length ? L.slice(0, 200).map(({ u, m }) => `<div class="sm-link" data-act="ext" data-url="${esc(u)}">${ico('link')}<div class="grow"><b>${esc(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</b><span>${esc(u)}</span></div><small>${fmtDate(m.ts)}</small></div>`).join('') : emptyHtml('link', "Havolalar yo'q", '');
  }
  return '';
}
act('open-video', (el) => {
  const m = openModal(`${modalHead('Video')}<div class="modal-body" style="padding:0;background:#000"><video src="${esc(el.dataset.url)}" controls autoplay playsinline style="width:100%;max-height:70vh;display:block"></video></div>`, 'lg');
});
document.addEventListener('click', (e) => {
  const v = e.target.closest('.gi .voice'); if (v && !v._bound) bindVoicePlayers(v.parentElement);
}, true);

/* a'zo menyusi */
function memberMenu(g, u, anchor) {
  const isAdm = (g.admins || []).includes(u);
  const items = [];
  const ref = db.collection('groups').doc(g.id);
  if (gIsOwner(g) || (gRight(g, 'add') && !isAdm)) {
    items.push({ icon: 'shield', label: isAdm ? 'Admin huquqlarini tahrirlash' : 'Admin qilish', fn: () => editAdminRights(g, u) });
    if (isAdm) items.push({ icon: 'user', label: 'Adminlikdan olish', fn: async () => {
      const rights = { ...(g.adminRights || {}) }; delete rights[u];
      if (!(await gTry(ref.update({ admins: FV.arrayRemove(u), adminRights: rights })))) return;
      systemMsg(g.id, `${S.me.name} ${uName(u)} ni adminlikdan oldi`); groupLog(g.id, 'demote', u, ''); closeModal();
    } });
  }
  if ((gRight(g, 'ban') && !isAdm) || gIsOwner(g)) {
    const r = gRestrictedUntil(g, u) > now();
    if (r) items.push({ icon: 'mic', label: 'Cheklovni olib tashlash', fn: async () => { if (!(await gTry(ref.update({ ['restricted.' + u]: FV.delete() })))) return; groupLog(g.id, 'unrestrict', u, ''); systemMsg(g.id, `${uName(u)} ga yana yozishga ruxsat berildi`); closeModal(); } });
    else items.push({ icon: 'micOff', label: 'Yozishni cheklash…', fn: () => restrictMember(g, u) });
    items.push({ icon: 'logout', label: 'Guruhdan chiqarish', danger: true, fn: () => kickMember(g, u, false) });
    items.push({ icon: 'ban', label: 'Bloklash (qayta kira olmaydi)', danger: true, fn: () => kickMember(g, u, true) });
  }
  if (!items.length) return toast("Bu a'zoni boshqarish huquqingiz yo'q", '', 'err');
  showMenu(anchor, items);
}
function errToast(e) { console.warn(e); toast('Xatolik', e && e.code === 'permission-denied' ? "Huquqingiz yetarli emas" : "Amal bajarilmadi", 'err'); return false; }
async function gTry(p) { try { await p; return true; } catch (e) { return errToast(e); } }
async function restrictMember(g, u) {
  const opts = [[3600000, '1 soat'], [86400000, '1 kun'], [604800000, '1 hafta'], [2592000000, '30 kun'], [3153600000000, 'Muddatsiz']];
  const m = openModal(`${modalHead('Yozishni cheklash')}<div class="modal-body"><p class="muted" style="margin-bottom:12px"><b>${esc(uName(u))}</b> guruhda qolaveradi, lekin belgilangan muddatgacha xabar yoza olmaydi.</p>
    <div class="opt-list">${opts.map(([ms, l]) => `<button class="opt" data-ms="${ms}">${ico('clock')}<span>${l}</span></button>`).join('')}</div></div>`, 'sm');
  m.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ms]'); if (!b) return;
    const until = now() + Number(b.dataset.ms);
    try {
      await db.collection('groups').doc(g.id).update({ ['restricted.' + u]: until });
      systemMsg(g.id, `${S.me.name} ${uName(u)} ni ${b.textContent.trim()} ga cheklab qo'ydi`);
      groupLog(g.id, 'restrict', u, b.textContent.trim());
      closeModal(); closeModal(); toast('Cheklandi', '', 'ok');
    } catch (er) { errToast(er); }
  });
}
async function kickMember(g, u, ban) {
  const ok = await confirmDialog({ title: ban ? `${uName(u)} bloklansinmi?` : `${uName(u)} chiqarilsinmi?`, text: ban ? "Guruhdan chiqariladi va havola orqali ham qayta kira olmaydi." : "Keyinroq qayta qo'shish mumkin.", ok: ban ? 'Bloklash' : 'Chiqarish', danger: true });
  if (!ok) return;
  const upd = { members: FV.arrayRemove(u), admins: FV.arrayRemove(u), ['unread.' + u]: FV.delete() };
  if (ban) upd.banned = FV.arrayUnion(u);
  try {
    await db.collection('groups').doc(g.id).update(upd);
    systemMsg(g.id, `${S.me.name} ${uName(u)} ni guruhdan ${ban ? 'bloklab ' : ''}chiqardi`);
    groupLog(g.id, ban ? 'ban' : 'kick', u, '');
    closeModal();
  } catch (e) { errToast(e); }
}
async function editAdminRights(g, u) {
  const cur = { ...ADMIN_RIGHT_DEF, ...((g.adminRights || {})[u] || {}) };
  const canAdd = gIsOwner(g);
  const m = openModal(`${modalHead('Admin huquqlari')}<div class="modal-body">
    <div class="ucard" style="border:0;padding-top:0">${avatar(S.users[u] || { username: u, name: u }, '', { noLink: true })}<div class="meta"><b>${esc(uName(u))}</b><div class="uname">@${esc(handleOf(u))}</div></div></div>
    <div class="set-group flat">${ADMIN_RIGHTS.map(([k, l, i]) => (k === 'add' && !canAdd) ? '' : `<div class="set-row"><div class="s-ico">${ico(i)}</div><div class="s-txt"><b>${l}</b></div><button class="switch ${cur[k] ? 'on' : ''}" data-rk="${k}"></button></div>`).join('')}</div>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="arOk">Saqlash</button></div>`, 'sm');
  m.addEventListener('click', (e) => { const s = e.target.closest('[data-rk]'); if (!s) return; cur[s.dataset.rk] = !cur[s.dataset.rk]; s.classList.toggle('on', cur[s.dataset.rk]); });
  m.querySelector('#arOk').addEventListener('click', async () => {
    const isAdm = (g.admins || []).includes(u);
    if (!canAdd) cur.add = false;
    try {
      await db.collection('groups').doc(g.id).update({ admins: FV.arrayUnion(u), ['adminRights.' + u]: cur });
      if (!isAdm) systemMsg(g.id, `${S.me.name} ${uName(u)} ni admin qildi`);
      groupLog(g.id, isAdm ? 'rights' : 'promote', u, ADMIN_RIGHTS.filter(([k]) => cur[k]).map(([, l]) => l).join(', '));
      closeModal(); closeModal(); toast('Saqlandi', '', 'ok');
    } catch (e) { errToast(e); }
  });
}

/* a'zo qo'shish */
async function addMembersFlow(g) {
  if (!(gRight(g, 'invite') || gCan(g, 'invite'))) return toast("A'zo qo'shish huquqingiz yo'q", '', 'err');
  const list = await openPeoplePicker({ title: "A'zo qo'shish", cta: "Qo'shish", exclude: [...(g.members || [])], max: 100,
    tag: (u) => (g.banned || []).includes(u.username) ? '<b class="role muted-r">bloklangan</b>' : '' });
  if (!list || !list.length) return;
  const banned = list.filter(u => (g.banned || []).includes(u));
  if (banned.length && !gRight(g, 'ban')) return toast('Bloklangan foydalanuvchini faqat admin qo\'sha oladi', '', 'err');
  const t = now();
  const upd = { members: FV.arrayUnion(...list) };
  list.forEach(u => { upd['unread.' + u] = 0; upd['joinedAt.' + u] = t; });
  if (banned.length) upd.banned = FV.arrayRemove(...banned);
  try {
    await db.collection('groups').doc(g.id).update(upd);
    await getUsers(list);
    systemMsg(g.id, `${S.me.name} ${list.map(uName).join(', ')} ni guruhga qo'shdi`);
    groupLog(g.id, 'add', list.join(','), '');
    if (g.welcome && g.welcome.on && g.welcome.text) list.forEach(u => postWelcome(g, u));
    toast(`${list.length} ta a'zo qo'shildi`, '', 'ok');
  } catch (e) { errToast(e); }
}
function postWelcome(g, u) {
  const text = String(g.welcome.text || '').replace(/\{ism\}/gi, uName(u)).replace(/\{guruh\}/gi, g.name || '');
  return db.collection('groups').doc(g.id).collection('messages').add({ from: S.me.username, type: 'system', welcome: true, to: u, content: text.slice(0, 600), ts: now() + 1 }).catch(() => {});
}

/* ---------------- guruhni boshqarish (faqat adminlar) ---------------- */
async function openGroupSettings() {
  const g = activeGroup(); if (!g || !isGroupAdmin(g)) return;
  const owner = gIsOwner(g);
  const reactLabel = g.reactions === 'none' ? "O'chirilgan" : g.reactions === 'some' ? `${(g.reactSet || []).length} ta tanlangan` : 'Hammasi';
  const permOn = GRP_PERMS.filter(([k]) => gPerm(g, k)).length;
  const row = (id, icon, title, sub, show = true) => show ? `<div class="set-row click" data-gs="${id}"><div class="s-ico">${ico(icon)}</div><div class="s-txt"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>${ico('chevR')}</div>` : '';
  const m = openModal(`${modalHead('Guruhni boshqarish')}<div class="modal-body gs">
    <div class="gi-head sm">${groupAvatar(g, 'lg')}<h3>${esc(g.name)}</h3></div>
    <div class="set-group">
      ${row('info', 'edit', "Nom, rasm va tavsif", esc((g.bio || '').slice(0, 60)) || "Guruh ma'lumoti", gRight(g, 'info'))}
      ${row('type', 'globe', 'Guruh turi', g.type === 'public' ? `Ommaviy · @${esc(g.handle || '')}` : 'Shaxsiy — faqat taklif bilan', owner)}
      ${row('links', 'link', 'Taklif havolalari', 'Havola orqali qo\'shilish', gRight(g, 'invite'))}
    </div>
    <div class="set-group">
      ${row('reactions', 'heart', 'Reaksiyalar', reactLabel, gRight(g, 'info'))}
      ${row('welcome', 'smile', 'Xush kelibsiz xabari', g.welcome && g.welcome.on ? 'Yoqilgan' : "O'chiq", gRight(g, 'info'))}
      ${row('history', 'clock', "Yangi a'zolar uchun tarix", g.history === 'hidden' ? 'Yashirin' : "Ko'rinadi", gRight(g, 'info'))}
    </div>
    <div class="set-group">
      ${row('perms', 'lock', 'Ruxsatlar', `${permOn}/${GRP_PERMS.length} · sekin rejim: ${slowLabel(g.slow || 0)}`, gRight(g, 'ban') || owner)}
      ${row('admins', 'shield', 'Adminlar', `${(g.admins || []).length} ta`)}
      ${row('members', 'users', "A'zolar", `${(g.members || []).length} ta`)}
      ${row('banned', 'ban', "Qora ro'yxat", `${(g.banned || []).length} ta`, gRight(g, 'ban'))}
      ${row('log', 'terminal', "So'nggi amallar", 'Adminlar nima qilgani')}
    </div>
    ${owner ? `<div class="set-group"><div class="set-row click" data-gs="delete"><div class="s-ico" style="color:var(--danger)">${ico('trash')}</div><div class="s-txt"><b style="color:var(--danger)">Guruhni o'chirish</b><span>Hamma uchun butunlay o'chadi</span></div></div></div>` : ''}
  </div>`, '');
  m.addEventListener('click', (e) => {
    const r = e.target.closest('[data-gs]'); if (!r) return;
    const k = r.dataset.gs;
    const fn = { info: gsInfo, type: gsType, links: gsLinks, reactions: gsReactions, welcome: gsWelcome, history: gsHistory, perms: gsPerms, admins: gsAdmins, members: () => { closeModal(); openGroupInfo('members'); }, banned: gsBanned, log: gsLog, delete: gsDelete }[k];
    if (fn) fn(activeGroup());
  });
}
function reopenSettings() { closeModal(); setTimeout(openGroupSettings, 0); }
async function gUpdate(g, upd, logAct, logText, sys) {
  try {
    await db.collection('groups').doc(g.id).update(upd);
    Object.assign(CHAT.doc, Object.fromEntries(Object.entries(upd).filter(([k]) => !k.includes('.'))));
    if (logAct) groupLog(g.id, logAct, '', logText || '');
    if (sys) systemMsg(g.id, sys);
    toast('Saqlandi', '', 'ok');
    return true;
  } catch (e) { console.warn(e); toast('Saqlanmadi', e.code === 'permission-denied' ? "Huquqingiz yetarli emas" : 'Internetni tekshiring', 'err'); return false; }
}
function gsInfo(g) {
  const st = { avatar: g.avatar || null };
  const m = openModal(`${modalHead("Guruh ma'lumoti")}<div class="modal-body">
    <div class="gc-top"><button class="gc-av" id="gAvBtn">${st.avatar ? `<img src="${esc(st.avatar)}">` : ico('image')}</button>
    <div class="grow"><label class="fld"><span>Guruh nomi</span><input id="gName" maxlength="60" value="${esc(g.name)}"></label></div></div>
    <label class="fld"><span>Tavsif</span><textarea id="gBio" maxlength="300">${esc(g.bio || '')}</textarea></label>
    ${st.avatar ? `<button class="btn btn-soft btn-sm" id="gAvDel">${ico('trash')}Rasmni olib tashlash</button>` : ''}
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="gSave">Saqlash</button></div>`, 'sm');
  m.querySelector('#gAvBtn').addEventListener('click', async () => { const [f] = await pickFiles('image/*'); if (!f) return; const c = await compressImage(f, 320, 0.82); st.avatar = c.dataUrl(); m.querySelector('#gAvBtn').innerHTML = `<img src="${st.avatar}">`; });
  const del = m.querySelector('#gAvDel'); if (del) del.addEventListener('click', () => { st.avatar = null; m.querySelector('#gAvBtn').innerHTML = ico('image'); del.remove(); });
  m.querySelector('#gSave').addEventListener('click', async () => {
    const name = m.querySelector('#gName').value.trim(); if (!name) return toast('Nom kiriting', '', 'err');
    if (await gUpdate(g, { name: name.slice(0, 60), bio: m.querySelector('#gBio').value.trim().slice(0, 300), avatar: st.avatar }, 'info', name, `${S.me.name} guruh ma'lumotini yangiladi`)) { closeModal(); reopenSettings(); }
  });
}
function gsType(g) {
  const st = { type: g.type || 'private' };
  const m = openModal(`${modalHead('Guruh turi')}<div class="modal-body">
    <div class="opt-list">
      <button class="opt ${st.type === 'private' ? 'on' : ''}" data-ty="private">${ico('lock')}<div><b>Shaxsiy guruh</b><span>Faqat taklif havolasi yoki admin qo'shgan odamlar kiradi</span></div></button>
      <button class="opt ${st.type === 'public' ? 'on' : ''}" data-ty="public">${ico('globe')}<div><b>Ommaviy guruh</b><span>Qidiruvda chiqadi, istalgan foydalanuvchi qo'shila oladi</span></div></button>
    </div>
    <label class="fld" id="hWrap" style="margin-top:14px;${st.type === 'public' ? '' : 'display:none'}"><span>Ommaviy manzil</span><div class="inp-pre"><i>@</i><input id="gHandle" maxlength="32" value="${esc(g.handle || '')}" placeholder="frontend_uz" spellcheck="false"></div><small class="dim" id="hHint">5–32 belgi: lotin harflari, raqam va _</small></label>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="tSave">Saqlash</button></div>`, 'sm');
  m.addEventListener('click', (e) => { const b = e.target.closest('[data-ty]'); if (!b) return; st.type = b.dataset.ty; m.querySelectorAll('[data-ty]').forEach(x => x.classList.toggle('on', x === b)); m.querySelector('#hWrap').style.display = st.type === 'public' ? '' : 'none'; });
  m.querySelector('#tSave').addEventListener('click', async () => {
    const btn = m.querySelector('#tSave');
    const handle = m.querySelector('#gHandle').value.trim().toLowerCase().replace(/^@/, '');
    const ref = db.collection('groups').doc(g.id);
    try {
      btn.disabled = true;
      if (st.type === 'public') {
        if (!/^[a-z][a-z0-9_]{4,31}$/.test(handle)) { btn.disabled = false; return toast("Manzil noto'g'ri", "Harf bilan boshlansin, 5–32 belgi: a-z, 0-9, _", 'err'); }
        if (handle !== g.handle) {
          const ex = await db.collection('groupHandles').doc(handle).get();
          if (ex.exists && ex.data().g !== g.id) { btn.disabled = false; return toast('Bu manzil band', 'Boshqasini tanlang', 'err'); }
          if (await db.collection('users').doc(handle).get().then(s => s.exists).catch(() => false)) { btn.disabled = false; return toast('Bu manzil band', 'Shunday username bor', 'err'); }
          const b = db.batch();
          b.set(db.collection('groupHandles').doc(handle), { g: g.id, name: g.name, avatar: g.avatar || null, by: S.me.username, ts: now() });
          if (g.handle) b.delete(db.collection('groupHandles').doc(g.handle));
          b.update(ref, { type: 'public', handle });
          await b.commit();
        } else await ref.update({ type: 'public' });
      } else {
        const b = db.batch();
        if (g.handle) b.delete(db.collection('groupHandles').doc(g.handle));
        b.update(ref, { type: 'private', handle: '' });
        await b.commit();
      }
      groupLog(g.id, 'type', '', st.type === 'public' ? '@' + handle : 'shaxsiy');
      toast('Saqlandi', '', 'ok'); closeModal(); reopenSettings();
    } catch (e) { console.warn(e); btn.disabled = false; toast('Saqlanmadi', e.code === 'permission-denied' ? 'Huquq yetarli emas' : '', 'err'); }
  });
}
/* taklif havolalari */
function inviteLink(code) { return `forum://join/${code}`; }
function randCode(n) { const a = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint32Array(n)); return Array.from(r, x => a[x % a.length]).join(''); }
async function gsLinks(g) {
  const m = openModal(`${modalHead('Taklif havolalari')}<div class="modal-body"><p class="muted" style="margin-bottom:12px">Havolani olgan har bir Forum foydalanuvchisi guruhga qo'shila oladi. Muddat va odam soni chegarasini belgilashingiz mumkin. Bloklanganlar kira olmaydi.</p>
    <button class="btn btn-primary" id="lNew" style="width:100%">${ico('plus')}Yangi havola yaratish</button><div id="lList" style="margin-top:14px"><div class="skel-row"></div></div></div>`, '');
  const draw = async () => {
    const box = m.querySelector('#lList');
    try {
      const qs = await db.collection('groupInvites').where('g', '==', g.id).get();
      const L = qs.docs.map(d => ({ code: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt);
      box.innerHTML = L.length ? L.map(inv => {
        const dead = inv.revoked || (inv.expires && inv.expires < now()) || (inv.limit && inv.uses >= inv.limit);
        return `<div class="inv-row ${dead ? 'dead' : ''}"><div class="inv-ico">${ico('link')}</div><div class="grow"><b>${esc(inv.title || inviteLink(inv.code))}</b>
          <span>${inv.uses || 0} kishi qo'shildi${inv.limit ? ' / ' + inv.limit : ''} · ${inv.revoked ? 'bekor qilingan' : inv.expires ? (inv.expires < now() ? 'muddati tugagan' : fmtDate(inv.expires) + ' gacha') : 'muddatsiz'} · @${esc(handleOf(inv.by))}</span></div>
          ${dead ? '' : `<button class="icon-btn" data-copy="${esc(inv.code)}" title="Nusxalash">${ico('copy')}</button><button class="icon-btn" data-share="${esc(inv.code)}" title="Yuborish">${ico('send')}</button><button class="icon-btn" data-rev="${esc(inv.code)}" title="Bekor qilish">${ico('close')}</button>`}</div>`;
      }).join('') : `<p class="dim" style="text-align:center;padding:10px">Hali havola yo'q</p>`;
    } catch (e) { box.innerHTML = '<p class="muted">Yuklanmadi</p>'; }
  };
  m.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-copy]'), r = e.target.closest('[data-rev]'), s = e.target.closest('[data-share]');
    if (c) copyText(inviteLink(c.dataset.copy), 'Havola nusxalandi');
    if (s) { const to = await openPeoplePicker({ title: 'Havolani kimga yuborish', multi: false }); if (to) { await pushMessage({ type: 'text', content: `“${g.name}” guruhiga taklif: ${inviteLink(s.dataset.share)}` }, 'Guruhga taklif', { type: 'dm', id: to }); toast('Yuborildi', '', 'ok'); } }
    if (r) {
      if (!(await confirmDialog({ title: 'Havola bekor qilinsinmi?', text: "Bu havola orqali endi hech kim qo'shila olmaydi.", ok: 'Bekor qilish', danger: true, cancel: 'Yopish' }))) return;
      if (!(await gTry(db.collection('groupInvites').doc(r.dataset.rev).update({ revoked: true })))) return;
      groupLog(g.id, 'link-revoke', r.dataset.rev, ''); draw();
    }
  });
  m.querySelector('#lNew').addEventListener('click', () => {
    const md = openModal(`${modalHead('Yangi havola')}<div class="modal-body">
      <label class="fld"><span>Nomi (ixtiyoriy)</span><input id="iT" maxlength="40" placeholder="Masalan: Instagram uchun"></label>
      <div class="fld"><span>Amal qilish muddati</span><div class="seg wrap" id="iE">${[[3600000, '1 soat'], [86400000, '1 kun'], [604800000, '7 kun'], [0, 'Muddatsiz']].map(([v, l], i) => `<button data-v="${v}" class="${i === 3 ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="fld"><span>Odam soni chegarasi</span><div class="seg wrap" id="iL">${[[1, '1'], [10, '10'], [100, '100'], [0, 'Cheksiz']].map(([v, l], i) => `<button data-v="${v}" class="${i === 3 ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="iOk">Yaratish</button></div>`, 'sm');
    md.addEventListener('click', (e) => { const b = e.target.closest('.seg button'); if (!b) return; b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    md.querySelector('#iOk').addEventListener('click', async () => {
      const ex = Number(md.querySelector('#iE .on').dataset.v), lim = Number(md.querySelector('#iL .on').dataset.v);
      const code = randCode(10);
      try {
        await db.collection('groupInvites').doc(code).set({ g: g.id, name: g.name, avatar: g.avatar || null, by: S.me.username, title: md.querySelector('#iT').value.trim().slice(0, 40), createdAt: now(), expires: ex ? now() + ex : 0, limit: lim, uses: 0, revoked: false });
        groupLog(g.id, 'link-new', code, '');
        copyText(inviteLink(code), 'Havola yaratildi va nusxalandi');
        closeModal(); draw();
      } catch (e) { errToast(e); }
    });
  });
  draw();
}
function gsReactions(g) {
  const st = { mode: g.reactions || 'all', set: new Set(g.reactSet && g.reactSet.length ? g.reactSet : REACTIONS.map(r => r[0])) };
  const m = openModal(`${modalHead('Reaksiyalar')}<div class="modal-body">
    <div class="opt-list">${[['all', 'Barcha reaksiyalar', 'heart'], ['some', 'Faqat tanlanganlar', 'check'], ['none', "Reaksiyalar o'chirilgan", 'close']].map(([v, l, i]) => `<button class="opt ${st.mode === v ? 'on' : ''}" data-mo="${v}">${ico(i)}<span>${l}</span></button>`).join('')}</div>
    <div id="rsWrap" style="margin-top:14px;${st.mode === 'some' ? '' : 'display:none'}"><div class="sec-title">Ruxsat etilgan reaksiyalar</div><div class="rs-grid">${REACTIONS.map(([k]) => `<button class="${st.set.has(k) ? 'on' : ''}" data-rk="${k}">${reactImg(k)}</button>`).join('')}</div></div>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="rOk">Saqlash</button></div>`, 'sm');
  m.addEventListener('click', (e) => {
    const mo = e.target.closest('[data-mo]'), rk = e.target.closest('[data-rk]');
    if (mo) { st.mode = mo.dataset.mo; m.querySelectorAll('[data-mo]').forEach(x => x.classList.toggle('on', x === mo)); m.querySelector('#rsWrap').style.display = st.mode === 'some' ? '' : 'none'; }
    if (rk) { const k = rk.dataset.rk; st.set.has(k) ? st.set.delete(k) : st.set.add(k); rk.classList.toggle('on', st.set.has(k)); }
  });
  m.querySelector('#rOk').addEventListener('click', async () => {
    if (st.mode === 'some' && !st.set.size) return toast('Kamida bitta reaksiya tanlang', '', 'err');
    if (await gUpdate(g, { reactions: st.mode, reactSet: [...st.set] }, 'reactions', st.mode)) { closeModal(); reopenSettings(); }
  });
}
function gsWelcome(g) {
  const w = g.welcome || {};
  const st = { on: !!w.on };
  const m = openModal(`${modalHead('Xush kelibsiz xabari')}<div class="modal-body">
    <div class="set-row" style="padding:0 0 14px;border:0"><div class="s-txt"><b>Yangi a'zoni kutib olish</b><span>Kimdir qo'shilganda guruhda avtomatik chiqadi</span></div><button class="switch ${st.on ? 'on' : ''}" id="wSw"></button></div>
    <label class="fld"><span>Xabar matni</span><textarea id="wT" maxlength="600" placeholder="Assalomu alaykum, {ism}! {guruh} guruhiga xush kelibsiz. Qoidalar: …">${esc(w.text || '')}</textarea><small class="dim">{ism} — yangi a'zo ismi, {guruh} — guruh nomi. Guruh qoidalarini shu yerda yozing.</small></label>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="wOk">Saqlash</button></div>`, 'sm');
  m.querySelector('#wSw').addEventListener('click', (e) => { st.on = !st.on; e.currentTarget.classList.toggle('on', st.on); });
  m.querySelector('#wOk').addEventListener('click', async () => {
    const text = m.querySelector('#wT').value.trim();
    if (st.on && !text) return toast('Matn yozing', '', 'err');
    if (await gUpdate(g, { welcome: { on: st.on, text: text.slice(0, 600) } }, 'welcome', st.on ? 'yoqildi' : "o'chirildi")) { closeModal(); reopenSettings(); }
  });
}
function gsHistory(g) {
  const st = { h: g.history || 'visible' };
  const m = openModal(`${modalHead("Yangi a'zolar uchun tarix")}<div class="modal-body">
    <div class="opt-list"><button class="opt ${st.h === 'visible' ? 'on' : ''}" data-h="visible">${ico('eye')}<div><b>Ko'rinadi</b><span>Yangi a'zo avvalgi barcha xabarlarni o'qiy oladi</span></div></button>
    <button class="opt ${st.h === 'hidden' ? 'on' : ''}" data-h="hidden">${ico('lock')}<div><b>Yashirin</b><span>Yangi a'zo faqat qo'shilganidan keyingi xabarlarni ko'radi (server darajasida himoyalangan)</span></div></button></div>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="hOk">Saqlash</button></div>`, 'sm');
  m.addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (!b) return; st.h = b.dataset.h; m.querySelectorAll('[data-h]').forEach(x => x.classList.toggle('on', x === b)); });
  m.querySelector('#hOk').addEventListener('click', async () => { if (await gUpdate(g, { history: st.h }, 'history', st.h)) { closeModal(); reopenSettings(); } });
}
function gsPerms(g) {
  const st = { p: Object.fromEntries(GRP_PERMS.map(([k]) => [k, gPerm(g, k)])), slow: g.slow || 0 };
  const m = openModal(`${modalHead('Ruxsatlar')}<div class="modal-body">
    <div class="sec-title" style="margin-top:0">A'zolar nima qila oladi</div>
    <div class="set-group flat">${GRP_PERMS.map(([k, l, i]) => `<div class="set-row"><div class="s-ico">${ico(i)}</div><div class="s-txt"><b>${l}</b></div><button class="switch ${st.p[k] ? 'on' : ''}" data-pk="${k}"></button></div>`).join('')}</div>
    <div class="sec-title">Sekin rejim</div>
    <div class="seg wrap" id="slowSeg">${SLOW_OPTS.map(([v, l]) => `<button data-v="${v}" class="${st.slow === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <p class="dim" style="font-size:.85em;margin-top:8px">A'zolar har bir xabar orasida belgilangan vaqt kutadi. Adminlarga ta'sir qilmaydi.</p>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="pOk">Saqlash</button></div>`, '');
  m.addEventListener('click', (e) => {
    const s = e.target.closest('[data-pk]'), sl = e.target.closest('#slowSeg button');
    if (s) { const k = s.dataset.pk; st.p[k] = !st.p[k]; s.classList.toggle('on', st.p[k]); }
    if (sl) { st.slow = Number(sl.dataset.v); m.querySelectorAll('#slowSeg button').forEach(x => x.classList.toggle('on', x === sl)); }
  });
  m.querySelector('#pOk').addEventListener('click', async () => {
    const off = GRP_PERMS.filter(([k]) => !st.p[k]).map(([, l]) => l);
    if (await gUpdate(g, { perms: st.p, slow: st.slow }, 'perms', `o'chiq: ${off.join(', ') || '—'}; sekin rejim: ${slowLabel(st.slow)}`)) { closeModal(); reopenSettings(); }
  });
}
async function gsAdmins(g) {
  await getUsers(g.admins || []);
  const canAdd = gRight(g, 'add');
  const m = openModal(`${modalHead('Adminlar')}<div class="modal-body">
    ${canAdd ? `<button class="btn btn-primary" id="aAdd" style="width:100%;margin-bottom:10px">${ico('userPlus')}Admin qo'shish</button>` : ''}
    ${(g.admins || []).map(u => `<div class="ucard">${avatar(S.users[u] || { username: u, name: u }, '', { noLink: true })}<div class="meta"><b>${esc(uName(u))}</b><div class="uname">@${esc(handleOf(u))} · ${u === g.owner ? 'Egasi — barcha huquqlar' : ADMIN_RIGHTS.filter(([k]) => gRight(g, k, u)).length + ' ta huquq'}</div></div>
      ${u !== g.owner && (gIsOwner(g) || canAdd) && u !== S.me.username ? `<button class="icon-btn" data-gm="${esc(u)}">${ico('dots')}</button>` : ''}</div>`).join('')}
  </div>`, 'sm');
  const add = m.querySelector('#aAdd');
  if (add) add.addEventListener('click', async () => {
    const u = await openPeoplePicker({ title: 'Kimni admin qilasiz?', multi: false, pool: (g.members || []).filter(x => !(g.admins || []).includes(x)) });
    if (u) { closeModal(); editAdminRights(activeGroup(), u); }
  });
  m.addEventListener('click', (e) => { const b = e.target.closest('[data-gm]'); if (b) memberMenu(g, b.dataset.gm, b); });
}
async function gsBanned(g) {
  await getUsers(g.banned || []);
  const m = openModal(`${modalHead("Qora ro'yxat")}<div class="modal-body">${(g.banned || []).length ? (g.banned || []).map(u => `<div class="ucard">${avatar(S.users[u] || { username: u, name: u }, '', { noLink: true })}<div class="meta"><b>${esc(uName(u))}</b><div class="uname">@${esc(handleOf(u))}</div></div><button class="btn btn-soft btn-sm" data-unban="${esc(u)}">Blokdan chiqarish</button></div>`).join('') : emptyHtml('ban', "Ro'yxat bo'sh", "Bloklangan a'zolar havola orqali ham qayta kira olmaydi.")}</div>`, 'sm');
  m.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-unban]'); if (!b) return;
    if (!(await gTry(db.collection('groups').doc(g.id).update({ banned: FV.arrayRemove(b.dataset.unban) })))) return;
    groupLog(g.id, 'unban', b.dataset.unban, ''); b.closest('.ucard').remove();
  });
}
const LOG_TXT = { create: 'guruhni yaratdi', info: "ma'lumotni o'zgartirdi", type: "guruh turini o'zgartirdi", 'link-new': 'taklif havolasi yaratdi', 'link-revoke': 'havolani bekor qildi', reactions: "reaksiyalarni o'zgartirdi", welcome: 'xush kelibsiz xabarini sozladi', history: "tarix ko'rinishini o'zgartirdi", perms: "ruxsatlarni o'zgartirdi", promote: 'admin tayinladi', demote: 'adminlikdan oldi', rights: 'admin huquqlarini tahrirladi', restrict: 'yozishni chekladi', unrestrict: 'cheklovni olib tashladi', kick: 'guruhdan chiqardi', ban: 'blokladi', unban: 'blokdan chiqardi', add: "a'zo qo'shdi", join: "havola orqali qo'shildi", pin: 'xabarni mahkamladi', del: "xabarni o'chirdi", call: 'ovozli chat boshladi', 'call-end': 'ovozli chatni yakunladi', 'call-mute': "ovozli chatda mikrofonni o'chirdi", 'call-kick': 'ovozli chatdan chiqardi' };
async function gsLog(g) {
  const m = openModal(`${modalHead("So'nggi amallar")}<div class="modal-body"><div id="lgList"><div class="skel-row"></div><div class="skel-row"></div></div></div>`, '');
  try {
    const qs = await db.collection('groups').doc(g.id).collection('log').orderBy('ts', 'desc').limit(150).get();
    const L = qs.docs.map(d => d.data());
    await getUsers([...new Set(L.flatMap(x => [x.by, ...(String(x.target || '').split(',').filter(t => /^[a-z0-9_]{3,20}$/.test(t)))]))]);
    m.querySelector('#lgList').innerHTML = L.length ? L.map(x => {
      const tg = String(x.target || '').split(',').filter(t => S.users[t]).map(uName).join(', ');
      return `<div class="log-row">${avatar(S.users[x.by] || { username: x.by, name: x.by }, 'sm', { noLink: true })}<div class="grow"><b>${esc(uName(x.by))}</b> ${esc(LOG_TXT[x.act] || x.act)}${tg ? ` — <b>${esc(tg)}</b>` : ''}${x.text ? `<span>${esc(x.text)}</span>` : ''}</div><small>${fmtDate(x.ts)} ${fmtTime(x.ts)}</small></div>`;
    }).join('') : emptyHtml('terminal', "Hali amallar yo'q", "Adminlar qilgan o'zgarishlar shu yerda saqlanadi.");
  } catch (e) { m.querySelector('#lgList').innerHTML = '<p class="muted">Yuklanmadi</p>'; }
}
async function gsDelete(g) {
  const ok = await confirmDialog({ title: `“${g.name}” butunlay o'chirilsinmi?`, text: "Barcha a'zolar uchun o'chadi. Buni qaytarib bo'lmaydi.", ok: "O'chirish", danger: true });
  if (!ok) return;
  try {
    const b = db.batch();
    if (g.handle) b.delete(db.collection('groupHandles').doc(g.handle));
    b.delete(db.collection('groups').doc(g.id));
    await b.commit();
    closeModal(); CHAT.active = null; renderChatEmpty(); toast("Guruh o'chirildi", '', 'ok');
  } catch (e) { errToast(e); }
}

/* ---------------- chiqish ---------------- */
async function leaveGroup() {
  const g = activeGroup(); if (!g) return;
  const ref = db.collection('groups').doc(g.id);
  if (g.owner === S.me.username && (g.members || []).length > 1) {
    const others = (g.members || []).filter(u => u !== S.me.username);
    const heir = (g.admins || []).find(a => a !== S.me.username) || others[0];
    const ok = await confirmDialog({ title: 'Guruhdan chiqasizmi?', text: `Siz guruh egasisiz. Egalik ${uName(heir)} (@${esc(handleOf(heir))}) ga o'tadi.`, ok: 'Chiqish', danger: true });
    if (!ok) return;
    if (!(await gTry(ref.update({ owner: heir, admins: FV.arrayUnion(heir) })))) return;
  } else if (g.owner === S.me.username) {
    const ok = await confirmDialog({ title: 'Guruh o\'chirilsinmi?', text: "Guruhda sizdan boshqa hech kim yo'q.", ok: "O'chirish", danger: true });
    if (!ok) return;
    return gsDelete(g);
  } else {
    const ok = await confirmDialog({ title: 'Guruhdan chiqasizmi?', ok: 'Chiqish', danger: true });
    if (!ok) return;
  }
  try {
    await systemMsg(g.id, `${S.me.name} guruhdan chiqdi`);
    await ref.update({ members: FV.arrayRemove(S.me.username), admins: FV.arrayRemove(S.me.username) });
    CHAT.active = null; renderChatEmpty();
  } catch (e) { toast('Xatolik', '', 'err'); }
}

/* ---------------- havola orqali qo'shilish ---------------- */
async function joinByCode(code) {
  code = String(code || '').trim().replace(/^.*join\/?/, '').replace(/[^a-zA-Z0-9]/g, '');
  if (!code) return;
  let inv;
  try { const s = await db.collection('groupInvites').doc(code).get(); if (!s.exists) return toast('Havola topilmadi', "U bekor qilingan bo'lishi mumkin", 'err'); inv = s.data(); }
  catch (e) { return toast('Havola ochilmadi', '', 'err'); }
  if (inv.revoked || (inv.expires && inv.expires < now()) || (inv.limit && (inv.uses || 0) >= inv.limit)) return toast('Havola eskirgan', "Muddati tugagan yoki bekor qilingan", 'err');
  if (CHAT.groupRows.some(r => r.id === inv.g)) return go('messages', { type: 'group', id: inv.g });
  const ok = await confirmDialog({ title: `“${inv.name || 'Guruh'}” guruhiga qo'shilasizmi?`, text: `@${esc(handleOf(inv.by))} sizni taklif qilmoqda.`, ok: "Qo'shilish" });
  if (!ok) return;
  try {
    const gref = db.collection('groups').doc(inv.g);
    const b = db.batch();
    b.update(gref, { members: FV.arrayUnion(S.me.username), ['unread.' + S.me.username]: 0, ['joinedAt.' + S.me.username]: now(), joinCode: code });
    b.update(db.collection('groupInvites').doc(code), { uses: FV.increment(1) });
    await b.commit();
    await afterJoin(inv.g, 'join', code);
  } catch (e) { console.warn(e); toast("Qo'shilib bo'lmadi", e.code === 'permission-denied' ? "Siz bu guruhda bloklangansiz yoki havola eskirgan" : '', 'err'); }
}
async function joinPublic(gid, handle) {
  try {
    await db.collection('groups').doc(gid).update({ members: FV.arrayUnion(S.me.username), ['unread.' + S.me.username]: 0, ['joinedAt.' + S.me.username]: now(), joinCode: '' });
    await afterJoin(gid, 'join', '@' + handle);
  } catch (e) { toast("Qo'shilib bo'lmadi", e.code === 'permission-denied' ? "Siz bu guruhda bloklangansiz" : '', 'err'); }
}
async function afterJoin(gid, logAct, via) {
  await systemMsg(gid, `${S.me.name} guruhga qo'shildi`);
  groupLog(gid, logAct, S.me.username, via);
  try { const s = await db.collection('groups').doc(gid).get(); const g = { id: gid, ...s.data() }; if (g.welcome && g.welcome.on && g.welcome.text) await postWelcome(g, S.me.username); } catch (e) {}
  go('messages', { type: 'group', id: gid });
}
async function openGroupByHandle(handle) {
  handle = String(handle || '').toLowerCase().replace(/^@/, '');
  try {
    const h = await db.collection('groupHandles').doc(handle).get();
    if (!h.exists) return toast('Guruh topilmadi', '', 'err');
    const gid = h.data().g;
    if (CHAT.groupRows.some(r => r.id === gid)) return go('messages', { type: 'group', id: gid });
    const s = await db.collection('groups').doc(gid).get();
    const g = s.data() || {};
    const md = openModal(`${modalHead('Ommaviy guruh')}<div class="modal-body"><div class="gi-head">${groupAvatar(g, 'xl')}<h2>${esc(g.name || '')}</h2><p class="muted">@${esc(handle)} · ${(g.members || []).length} a'zo</p>${g.bio ? `<div class="gi-bio">${richText(g.bio)}</div>` : ''}</div>
      <button class="btn btn-primary btn-lg" id="jpOk" style="width:100%">${ico('userPlus')}Guruhga qo'shilish</button></div>`, 'sm');
    md.querySelector('#jpOk').addEventListener('click', () => { closeModal(); joinPublic(gid, handle); });
  } catch (e) { toast('Guruh ochilmadi', '', 'err'); }
}
act('join-code', () => {
  const m = openModal(`${modalHead("Havola orqali qo'shilish")}<div class="modal-body"><label class="fld"><span>Taklif havolasi yoki @manzil</span><input id="jc" placeholder="forum://join/… yoki @guruh_nomi" spellcheck="false"></label></div>
    <div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="jcOk">Davom etish</button></div>`, 'sm');
  const inp = m.querySelector('#jc'); setTimeout(() => inp.focus(), 50);
  const go2 = () => { const v = inp.value.trim(); closeModal(); if (/^@|forum:\/\/g\//.test(v)) openGroupByHandle(v.replace(/^forum:\/\/g\//, '')); else joinByCode(v); };
  m.querySelector('#jcOk').addEventListener('click', go2);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go2(); });
});
/* matndagi forum:// havolalar */
act('forum-link', (el) => {
  const u = String(el.dataset.href || '');
  const mm = u.match(/^forum:\/\/([a-z]+)\/([^\s/?#]+)/i); if (!mm) return;
  const [, t, id] = mm;
  if (t === 'join') joinByCode(id);
  else if (t === 'g') openGroupByHandle(id);
  else routeTo({ type: t, id: decodeURIComponent(id) });
});

/* ---------------- suhbat ovozini o'chirish (mahalliy) ---------------- */
function mutedSet() { return new Set(getPrefs().mutedChats || []); }
function isChatMuted(key) { return mutedSet().has(key); }
function toggleChatMute(key) {
  const s = mutedSet(); s.has(key) ? s.delete(key) : s.add(key);
  setPref('mutedChats', [...s]);
  toast(s.has(key) ? "Bildirishnomalar o'chirildi" : 'Bildirishnomalar yoqildi', '', 'ok');
  if (S.tab === 'messages') renderChatRows();
}
