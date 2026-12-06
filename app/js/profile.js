/* =====================================================================
   Forum — profil: ko'rinish, tahrirlash, obuna, obunachilar ro'yxati
   ===================================================================== */
const PROF = { username: null, tab: 'posts', posts: [] };
const WORK_STATUS = {
  open: { n: 'Ishga ochiq', c: 'on-green', i: 'briefcase' },
  freelance: { n: 'Frilans buyurtma oladi', c: 'on-blue', i: 'zap' },
  hiring: { n: 'Xodim qidiryapti', c: 'prem', i: 'users' },
  closed: { n: 'Hozir band', c: '', i: 'lock' }
};

registerView('profile', {
  title: (u) => (S.me && u === S.me.username) ? 'Profilim' : '@' + handleOf(u || ''),
  async render(username, view) {
    PROF.username = username;
    if (PROF.lastUser !== username) PROF.tab = 'posts';
    PROF.lastUser = username;
    view.innerHTML = `<div class="col"><div class="vhead">${S.history.length && username !== S.me.username ? backBtn() : ''}<h1>${username === S.me.username ? 'Profil' : ''}</h1></div><div id="profBox"><div class="prof-cover"></div><div class="skel-row" style="height:180px;margin-top:20px"></div></div></div>`;
    hydrateIcons(view);
    let u = await getUser(username, true);
    // meni bloklagan foydalanuvchi menga umuman ko'rinmaydi
    if (u && S.me && u.username !== S.me.username && S.blockedBy && S.blockedBy.has(u.username)) u = null;
    if (!u) { $('#profBox').innerHTML = emptyHtml('user', 'Foydalanuvchi topilmadi', `@${esc(username)} mavjud emas.`); return; }
    if (u.username !== username) { username = u.username; PROF.username = username; PROF.lastUser = username; }
    if (username === S.me.username) S.me = { ...S.me, ...u };
    PERKS[username] && (PERKS[username]._t = 0);
    await ensurePerks([username]);
    if (S.tab !== 'profile' || PROF.username !== username) return;
    renderProfile(u);
    loadProfileTab();
  }
});

function profileCompleteness(u) {
  const checks = [!!u.avatar, !!(u.bio && u.bio.length > 5), !!u.field, !!u.location, !!u.website, (u.skills || []).length >= 2];
  return Math.round(checks.filter(Boolean).length / checks.length * 100);
}
function ringSvg(pct) {
  const r = 24, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 56 56"><circle cx="28" cy="28" r="${r}" fill="none" stroke="var(--line)" stroke-width="5"/><circle cx="28" cy="28" r="${r}" fill="none" stroke="var(--green)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}" transform="rotate(-90 28 28)"/><text x="28" y="32.5" text-anchor="middle" font-size="13" font-weight="800" fill="currentColor">${pct}%</text></svg>`;
}

function renderProfile(u) {
  const box = $('#profBox'); if (!box) return;
  const me = u.username === S.me.username;
  const p = getPerks(u.username);
  const prem = premiumActive(p);
  const bg = userBg(u.username);
  const following = S.following.has(u.username);
  const fl = u.field && IT_FIELD_MAP[u.field] ? IT_FIELD_MAP[u.field] : null;
  const pct = me ? profileCompleteness(u) : 100;
  const web = safeUrl(u.website && !/^https?:/i.test(u.website) ? 'https://' + u.website : u.website);
  box.innerHTML = `
    ${(() => { const ba = userBgAttr(u.username); return `<div class="prof-cover ${ba.cls}" id="profCover" style="${ba.style}">${ba.fx}</div>`; })()}
    <div class="prof-top">
      ${avatar(u, 'xl', { noLink: true })}
      <div class="prof-btns">
        ${me ? `<button class="btn btn-ghost" data-act="edit-profile">${ico('edit')}Profilni tahrirlash</button><button class="btn btn-soft" data-act="share-profile" data-u="${esc(u.username)}" title="Ulashish">${ico('share')}</button>`
             : `<button class="btn ${following ? 'following' : 'btn-primary'}" data-act="follow" data-u="${esc(u.username)}" id="profFollowBtn">${following ? 'Obunadasiz' : "Obuna bo'lish"}</button>
                <button class="btn btn-soft" data-act="dm" data-u="${esc(u.username)}">${ico('chat')}Xabar</button>
                <button class="btn btn-soft" data-act="gift-to" data-u="${esc(u.username)}" title="Sovg'a yuborish" style="padding:0 11px">${ico('gift')}</button>
                <button class="btn btn-soft" data-act="prof-menu" data-u="${esc(u.username)}" style="padding:0 11px">${ico('dots')}</button>`}
      </div>
    </div>
    <div class="prof-info">
      <div class="prof-name">${nameHtml(u, { spark: true })}</div>
      <div class="prof-handle"><span>@${esc(handleOf(u))}</span><span class="dim">·</span><span class="dim selectable">ID: ${esc(u.id || '—')}</span></div>
      <div class="prof-chips">
        ${fl ? `<span class="chip chip-field">${fieldIcon(fl.id)}${esc(fl.n)}</span>` : ''}
        ${u.level && LEVEL_MAP[u.level] ? `<span class="chip">${ico('briefcase')}${esc(LEVEL_MAP[u.level].n)}</span>` : ''}
        ${u.workStatus && WORK_STATUS[u.workStatus] ? `<span class="chip work ${WORK_STATUS[u.workStatus].c}">${u.workStatus === 'open' ? '<i class="pulse-dot"></i>' : ico(WORK_STATUS[u.workStatus].i)}${esc(WORK_STATUS[u.workStatus].n)}</span>` : ''}
        ${prem ? `<span class="chip prem" data-act="psheet" data-kind="emoji" data-u="${esc(u.username)}" style="cursor:pointer">${ico('crown')}Premium</span>` : ''}
        ${p.banned ? `<span class="chip on-red">${ico('ban')}Cheklangan</span>` : ''}
      </div>
      ${u.bio ? `<div class="prof-bio rich">${rich(u.bio)}</div>` : (me ? `<div class="prof-bio dim">Bio qo'shilmagan</div>` : '')}
      <div class="prof-meta">
        ${u.location ? `<span>${ico('pin')}${esc(u.location)}</span>` : ''}
        ${web ? `<a href="#" data-act="ext" data-url="${esc(web)}">${ico('link')}${esc(web.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 40))}</a>` : ''}
        ${u.contact ? `<a href="#" data-act="ext" data-url="${esc('https://t.me/' + u.contact.replace(/^@/, '').replace(/[^A-Za-z0-9_]/g, ''))}">${ico('send')}${esc(u.contact)}</a>` : ''}
        ${u.createdAt ? `<span>${ico('calendar')}${esc(fmtDate(u.createdAt, true))} dan beri</span>` : ''}
      </div>
      ${(u.skills || []).length ? `<div class="prof-skills">${u.skills.slice(0, 16).map(s => `<span class="skill">${esc(s)}</span>`).join('')}</div>` : ''}
      <div class="prof-stats">
        <button data-act="flist" data-u="${esc(u.username)}" data-kind="followers"><b id="profFollowers">${fmtNum(u.followersCount || 0)}</b><span>obunachi</span></button>
        <button data-act="flist" data-u="${esc(u.username)}" data-kind="following"><b>${fmtNum(u.followingCount || 0)}</b><span>obuna</span></button>
        <button data-act="prof-tab" data-tab="posts"><b id="profPostCnt">${fmtNum(u.postsCount || 0)}</b><span>post</span></button>
      </div>
      <div id="profMutual"></div>
      ${me && pct < 100 ? `<div class="complete-card">${ringSvg(pct)}<div class="grow"><b>Profilingizni to'ldiring</b><span>Avatar, bio, joylashuv, sayt va ko'nikmalar — sizni topish osonlashadi</span></div><button class="btn btn-primary btn-sm" data-act="edit-profile">To'ldirish</button></div>` : ''}
    </div>
    <div class="tabs" style="margin-top:14px" id="profTabs">
      <button data-act="prof-tab" data-tab="posts" class="${PROF.tab === 'posts' ? 'on' : ''}">Postlar</button>
      <button data-act="prof-tab" data-tab="media" class="${PROF.tab === 'media' ? 'on' : ''}">Rasmlar</button>
      <button data-act="prof-tab" data-tab="gifts" class="${PROF.tab === 'gifts' ? 'on' : ''}">Sovg'alar</button>
      ${me ? `<button data-act="prof-tab" data-tab="saved" class="${PROF.tab === 'saved' ? 'on' : ''}">Saqlanganlar</button>` : ''}
    </div>
    <div id="profContent"><div class="skel-row" style="height:120px"></div></div>`;
  if (!me) loadMutual(u.username);
  giftCoverHtml(u.username).then(h => { const c = $('#profCover'); if (h && c && PROF.username === u.username) { c.className = 'prof-cover gift-bg'; c.removeAttribute('style'); c.innerHTML = h; } }).catch(() => {});
}
async function loadMutual(username) {
  try {
    const qs = await db.collection('users').doc(username).collection('followers').limit(200).get();
    const mutual = qs.docs.map(d => d.id).filter(x => S.following.has(x)).slice(0, 3);
    if (!mutual.length || PROF.username !== username) return;
    const us = await getUsers(mutual);
    $('#profMutual').innerHTML = `<div class="prof-followed-by"><span class="stack">${us.map(x => avatar(x, 'xs', { noLink: true })).join('')}</span><span style="margin-left:6px">${us.map(x => esc(x.name.split(' ')[0])).join(', ')} obuna bo'lgan</span></div>`;
  } catch (e) {}
}
act('prof-tab', (el) => { PROF.tab = el.dataset.tab; $$('#profTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === PROF.tab)); loadProfileTab(); });

async function loadProfileTab() {
  const box = $('#profContent'); if (!box) return;
  const username = PROF.username;
  box.innerHTML = '<div class="skel-row" style="height:120px"></div><div class="skel-row" style="height:120px"></div>';
  if (PROF.tab === 'gifts') { const h = await profileGiftsHtml(username); if (PROF.username === username && PROF.tab === 'gifts') box.innerHTML = h; return; }
  try {
    let posts;
    if (PROF.tab === 'saved') {
      const qs = await db.collection('users').doc(S.me.username).collection('saved').orderBy('ts', 'desc').limit(60).get();
      const docs = await Promise.all(qs.docs.map(d => db.collection('posts').doc(d.id).get().catch(() => null)));
      posts = docs.filter(s => s && s.exists).map(s => ({ id: s.id, ...s.data() }));
    } else {
      const qs = await db.collection('posts').where('author', '==', username).limit(150).get();
      posts = qs.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt);
      const cnt = $('#profPostCnt'); if (cnt) cnt.textContent = fmtNum(posts.length);
      if (username === S.me.username && (S.me.postsCount || 0) !== posts.length) {
        db.collection('users').doc(username).update({ postsCount: posts.length }).catch(() => {});
      }
    }
    if (PROF.username !== username) return;
    posts.forEach(p => { POSTS[p.id] = p; });
    await getUsers(posts.map(p => p.author));
    if (PROF.tab === 'media') {
      const imgs = [];
      posts.forEach(p => (p.images || []).forEach((im, i) => { if (safeUrl(im.url)) imgs.push({ p, im, i }); }));
      box.innerHTML = imgs.length ? `<div class="media-grid">${imgs.map(x => `<img src="${esc(safeUrl(x.im.url))}" loading="lazy" data-act="post-img" data-id="${esc(x.p.id)}" data-i="${x.i}" alt="">`).join('')}</div>`
        : emptyHtml('image', "Rasmlar yo'q", '');
      return;
    }
    if (!posts.length) {
      box.innerHTML = PROF.tab === 'saved' ? emptyHtml('bookmark', "Saqlangan postlar yo'q", "Postdagi saqlash tugmasini bosib saqlang.")
        : username === S.me.username ? emptyHtml('edit', "Hali post yo'q", 'Birinchi postingizni yozing!', `<button class="btn btn-primary" style="margin-top:14px" data-act="compose">Post yozish</button>`)
        : emptyHtml('edit', "Hali post yo'q", '');
      return;
    }
    box.innerHTML = posts.map(p => postHtml(p)).join('');
    hydrateLikes(posts.map(p => p.id)); hydrateVotes(posts.map(p => p.id));
  } catch (e) { console.error(e); box.innerHTML = emptyHtml('wifiOff', 'Yuklanmadi', ''); }
}

/* ---------------- obuna ---------------- */
act('follow', async (el) => {
  const target = el.dataset.u;
  if (!target || target === S.me.username || el.dataset.busy) return;
  el.dataset.busy = '1';
  const was = S.following.has(target);
  if (was) {
    const ok = await confirmDialog({ title: `@${esc(handleOf(target))} obunasini bekor qilasizmi?`, ok: 'Bekor qilish', cancel: 'Yo\'q', danger: true });
    if (!ok) { delete el.dataset.busy; return; }
  }
  const fRef = db.collection('users').doc(target).collection('followers').doc(S.me.username);
  const gRef = db.collection('users').doc(S.me.username).collection('following').doc(target);
  const tRef = db.collection('users').doc(target);
  const mRef = db.collection('users').doc(S.me.username);
  try {
    const b = db.batch();
    if (was) {
      b.delete(fRef); b.delete(gRef);
      b.update(tRef, { followersCount: FV.increment(-1) });
      b.update(mRef, { followingCount: FV.increment(-1) });
    } else {
      b.set(fRef, { ts: now() }); b.set(gRef, { ts: now() });
      b.update(tRef, { followersCount: FV.increment(1) });
      b.update(mRef, { followingCount: FV.increment(1) });
    }
    await b.commit();
    if (was) S.following.delete(target); else S.following.add(target);
    const tu = S.users[target]; if (tu) tu.followersCount = Math.max(0, (tu.followersCount || 0) + (was ? -1 : 1));
    S.me.followingCount = Math.max(0, (S.me.followingCount || 0) + (was ? -1 : 1));
    if (!was) { sendNotif(target, { type: 'follow' }, `follow_${S.me.username}`); toast(`@${handleOf(target)} ga obuna bo'ldingiz`, '', 'ok'); }
    refreshFollowUi(target);
  } catch (e) { console.error(e); toast('Xatolik', 'Obuna amalga oshmadi', 'err'); }
  delete el.dataset.busy;
});
function refreshFollowUi(target) {
  const following = S.following.has(target);
  $$(`[data-act="follow"][data-u="${CSS.escape(target)}"]`).forEach(b => {
    if (b.classList.contains('av-follow')) { if (following) b.remove(); return; }
    b.classList.toggle('following', following);
    b.classList.toggle('btn-primary', !following);
    if (b.closest('.sugg')) { b.classList.remove('btn-primary', 'following'); b.classList.add('btn-ghost'); b.textContent = following ? 'Obunadasiz' : 'Obuna'; }
    else b.textContent = following ? 'Obunadasiz' : "Obuna bo'lish";
  });
  const fc = $('#profFollowers');
  if (fc && PROF.username === target && S.users[target]) fc.textContent = fmtNum(S.users[target].followersCount || 0);
}

/* obunachilar / obunalar ro'yxati */
act('flist', async (el) => {
  const username = el.dataset.u, kind = el.dataset.kind;
  const m = openModal(`${modalHead(kind === 'followers' ? 'Obunachilar' : 'Obunalar')}<div class="modal-body" id="flBody"><div class="skel-row"></div><div class="skel-row"></div></div>`);
  try {
    const qs = await db.collection('users').doc(username).collection(kind).orderBy('ts', 'desc').limit(200).get();
    const us = await getUsers(qs.docs.map(d => d.id));
    m.querySelector('#flBody').innerHTML = us.length ? us.map(userCardHtml).join('') : emptyHtml('users', "Ro'yxat bo'sh", '');
    m.querySelectorAll('[data-act="user"]').forEach(x => x.addEventListener('click', () => closeModal(), { capture: true }));
  } catch (e) { m.querySelector('#flBody').innerHTML = emptyHtml('wifiOff', 'Yuklanmadi', ''); }
});
act('share-profile', (el) => copyText(`forum://u/${el.dataset.u}`, 'Profil havolasi nusxalandi'));
act('prof-menu', (el) => {
  const u = el.dataset.u;
  const items = [
    { icon: 'link', label: 'Profil havolasini nusxalash', fn: () => copyText(`forum://u/${u}`, 'Nusxalandi') },
    { icon: 'copy', label: 'Username nusxalash', fn: () => copyText('@' + u, 'Nusxalandi') }
  ];
  if (isAdmin()) {
    items.push('-');
    items.push({ icon: 'shield', label: 'Admin panelda ochish', fn: () => go('admin', { q: u }) });
    items.push({ icon: 'ban', label: getPerks(u).banned ? 'Blokdan chiqarish' : 'Post yozishni cheklash', danger: !getPerks(u).banned, fn: () => adminToggleBan(u) });
  }
  showMenu(el, items);
});

/* ---------------- profilni tahrirlash ---------------- */
act('edit-profile', () => openEditProfile());
function openEditProfile() {
  const u = S.me;
  const st = { avatar: u.avatar || null, skills: [...(u.skills || [])] };
  const m = openModal(`${modalHead('Profilni tahrirlash')}
    <div class="modal-body">
      <div class="edit-av"><div id="edAv">${avatar({ ...u, avatar: st.avatar }, 'lg', { noLink: true })}</div>
        <div class="row gap"><button class="btn btn-soft btn-sm" id="edAvBtn">${ico('image')}Rasm tanlash</button>${st.avatar ? `<button class="btn btn-danger btn-sm" id="edAvDel">O'chirish</button>` : ''}</div></div>
      <label class="fld"><span>Ism</span><input id="edName" maxlength="40" value="${esc(u.name || '')}"></label>
      <label class="fld"><span>Username</span><div class="inp-at"><b>@</b><input id="edUser" maxlength="20" spellcheck="false" autocomplete="off" value="${esc(handleOf(u))}"></div><small class="fld-hint" id="edUserHint">Lotin harf, raqam va "_" (3–20 belgi). Band bo'lmagan username tanlang.</small></label>
      <label class="fld"><span>Bio <small class="dim" id="edBioCnt"></small></span><textarea id="edBio" maxlength="200" placeholder="O'zingiz haqingizda qisqacha…">${esc(u.bio || '')}</textarea></label>
      <div class="edit-grid">
        <label class="fld"><span>IT soha</span><select id="edField" class="sel-native">${IT_FIELDS.map(f => `<option value="${f.id}" ${u.field === f.id ? 'selected' : ''}>${esc(f.n)}</option>`).join('')}</select></label>
        <label class="fld"><span>Daraja</span><select id="edLevel" class="sel-native">${LEVELS.map(l => `<option value="${l.id}" ${u.level === l.id ? 'selected' : ''}>${esc(l.n)}</option>`).join('')}</select></label>
        <label class="fld"><span>Ish holati</span><select id="edWork" class="sel-native"><option value="">Ko'rsatilmasin</option>${Object.entries(WORK_STATUS).map(([k, w]) => `<option value="${k}" ${u.workStatus === k ? 'selected' : ''}>${esc(w.n)}</option>`).join('')}</select></label>
        <label class="fld"><span>Telegram / aloqa</span><input id="edContact" maxlength="40" placeholder="@username" value="${esc(u.contact || '')}"></label>
        <label class="fld"><span>Joylashuv</span><input id="edLoc" maxlength="40" placeholder="Toshkent, O'zbekiston" value="${esc(u.location || '')}"></label>
        <label class="fld"><span>Sayt / GitHub</span><input id="edWeb" maxlength="100" placeholder="github.com/username" value="${esc(u.website || '')}"></label>
      </div>
      <div class="fld"><span>Ko'nikmalar <small class="dim">(Enter bilan qo'shing, 12 tagacha)</small></span><div class="skill-input" id="edSkills"></div></div>
      <div class="set-row click" data-act="nav" data-tab="premium" style="border:1px solid var(--line);border-radius:14px;margin-top:6px">
        <div class="s-ico">${ico('palette')}</div><div class="s-txt"><b>Profil foni, emoji va effektlar</b><span>Klassik fonlar bepul, qolganlari — Premium</span></div>${ico('chevR')}</div>
    </div>
    <div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="edSave">Saqlash</button></div>`, 'lg');
  const drawSkills = () => {
    const box = m.querySelector('#edSkills');
    box.innerHTML = st.skills.map((s, i) => `<span class="skill" data-i="${i}" title="O'chirish">${esc(s)} ×</span>`).join('') + (st.skills.length < 12 ? '<input id="edSkillIn" placeholder="masalan: React, Python, Figma">' : '');
    const inp = box.querySelector('#edSkillIn');
    if (inp) inp.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ',') && inp.value.trim()) {
        e.preventDefault();
        const v = inp.value.trim().replace(/,/g, '').slice(0, 24);
        if (v && !st.skills.some(s => s.toLowerCase() === v.toLowerCase())) st.skills.push(v);
        drawSkills(); const ni = m.querySelector('#edSkillIn'); if (ni) ni.focus();
      } else if (e.key === 'Backspace' && !inp.value && st.skills.length) { st.skills.pop(); drawSkills(); const ni = m.querySelector('#edSkillIn'); if (ni) ni.focus(); }
    });
  };
  m.querySelector('#edSkills').addEventListener('click', (e) => { const s = e.target.closest('.skill'); if (s) { st.skills.splice(+s.dataset.i, 1); drawSkills(); } });
  drawSkills();
  const bio = m.querySelector('#edBio');
  const bioCnt = () => { m.querySelector('#edBioCnt').textContent = `${bio.value.length}/200`; };
  bio.addEventListener('input', bioCnt); bioCnt();
  const drawAv = () => { m.querySelector('#edAv').innerHTML = avatar({ ...u, avatar: st.avatar }, 'lg', { noLink: true }); };
  m.querySelector('#edAvBtn').addEventListener('click', async () => {
    const [f] = await pickFiles('image/*'); if (!f) return;
    try { const c = await compressImage(f, 400, 0.82); st.avatar = c.dataUrl(); drawAv(); } catch (e) { toast('Rasm ochilmadi', '', 'err'); }
  });
  const del = m.querySelector('#edAvDel'); if (del) del.addEventListener('click', () => { st.avatar = null; drawAv(); del.remove(); });
  // username: yozish davomida tekshiriladi (yashil — bo'sh, qizil — xato yoki band)
  const uIn = m.querySelector('#edUser'), uHint = m.querySelector('#edUserHint');
  const curHandle = handleOf(u);
  st.handleOk = true;
  const checkHandle = debounce(async () => {
    const v = uIn.value;
    const r = await checkUsernameFree(v, u.username);
    if (uIn.value !== v) return;
    st.handleOk = r.ok || v === curHandle;
    uHint.textContent = v === curHandle ? 'Hozirgi username' : r.text;
    uHint.className = 'fld-hint ' + (v === curHandle ? '' : r.ok ? 'ok' : r.wait ? '' : 'bad');
    const wr = uIn.closest('.inp-at'); wr.classList.toggle('inp-bad', v !== curHandle && !r.ok && !r.wait); wr.classList.toggle('inp-ok', v !== curHandle && !!r.ok);
  }, 400);
  uIn.addEventListener('input', () => {
    const c = uIn.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (c !== uIn.value) uIn.value = c;
    st.handleOk = false; uHint.textContent = 'Tekshirilmoqda…'; uHint.className = 'fld-hint';
    checkHandle();
  });
  m.querySelector('#edSave').addEventListener('click', async () => {
    const name = m.querySelector('#edName').value.trim();
    if (!name) return toast("Ism bo'sh bo'lmasin", '', 'err');
    const pending = m.querySelector('#edSkillIn');
    if (pending && pending.value.trim() && st.skills.length < 12) st.skills.push(pending.value.trim().slice(0, 24));
    const upd = {
      name: name.slice(0, 40), bio: bio.value.trim().slice(0, 200), avatar: st.avatar,
      field: m.querySelector('#edField').value, level: m.querySelector('#edLevel').value,
      location: m.querySelector('#edLoc').value.trim().slice(0, 40), website: m.querySelector('#edWeb').value.trim().slice(0, 100),
      skills: st.skills.slice(0, 12),
      workStatus: m.querySelector('#edWork').value, contact: m.querySelector('#edContact').value.trim().slice(0, 40)
    };
    const newHandle = uIn.value.trim();
    if (newHandle !== curHandle && !st.handleOk) return toast('Username mos emas', uHint.textContent || 'Boshqa username tanlang', 'err');
    const btn = m.querySelector('#edSave'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    try {
      if (newHandle !== curHandle) { await changeHandle(newHandle); upd.handle = newHandle; }
      await db.collection('users').doc(S.me.username).update(upd);
      Object.assign(S.me, upd); cacheUser(S.me);
      closeModal(); toast('Profil yangilandi', '', 'ok');
      if (S.tab === 'profile') go('profile', S.me.username, { noHistory: true });
    } catch (e) {
      console.error(e); btn.disabled = false; btn.textContent = 'Saqlash';
      if (e && e.message === 'handle-taken') { st.handleOk = false; uHint.textContent = 'Bu username band'; uHint.className = 'fld-hint bad'; toast('Bu username band', 'Boshqasini tanlang', 'err'); }
      else toast('Xatolik', 'Saqlanmadi', 'err');
    }
  });
}

/* ---- username: tekshirish va o'zgartirish ---- */
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const RESERVED_HANDLES = new Set(['admin', 'forum', 'support', 'yordam', 'moderator', 'system', 'tizim', 'root', 'null', 'undefined']);
// natija: { ok, text, wait }
async function checkUsernameFree(v, myKey) {
  v = String(v || '').toLowerCase();
  if (!v) return { ok: false, text: 'Username kiriting' };
  if (v.length < 3) return { ok: false, text: 'Kamida 3 ta belgi bo\'lsin' };
  if (!USERNAME_RE.test(v)) return { ok: false, text: 'Faqat lotin harf, raqam va "_" (3–20 belgi)' };
  if (RESERVED_HANDLES.has(v) && v !== myKey) return { ok: false, text: 'Bu username band' };
  try {
    const h = await db.collection('handles').doc(v).get();
    if (h.exists) return (myKey && h.data().key === myKey) ? { ok: true, text: `@${v} — sizniki` } : { ok: false, text: 'Bu username band' };
    if (S.me) {
      // eski akkauntlar handles ro'yxatida hali bo'lmasligi mumkin — users ni ham tekshiramiz
      const u = await db.collection('users').doc(v).get();
      if (u.exists && v !== myKey) return { ok: false, text: 'Bu username band' };
    }
    return { ok: true, text: `@${v} — bo'sh` };
  } catch (e) { return { ok: false, wait: true, text: 'Tekshirib bo\'lmadi — internetni tekshiring' }; }
}
async function changeHandle(h) {
  const key = S.me.username, old = S.me.handle || key;
  if (!USERNAME_RE.test(h)) throw new Error('bad-handle');
  const hRef = db.collection('handles').doc(h);
  const uRef = db.collection('users').doc(key);
  await db.runTransaction(async (tx) => {
    const hs = await tx.get(hRef);
    if (hs.exists && hs.data().key !== key) throw new Error('handle-taken');
    if (h !== key) {
      const us = await tx.get(db.collection('users').doc(h));
      if (us.exists) throw new Error('handle-taken');
    }
    if (!hs.exists) tx.set(hRef, { key, ts: now() });
    tx.update(uRef, { handle: h });
    if (old !== key && old !== h) tx.delete(db.collection('handles').doc(old));
  });
  if (old !== key) delete HANDLE_KEY[old];
  if (h !== key) HANDLE_KEY[h] = key;
  S.me.handle = h;
}
/* har bir foydalanuvchi o'z asl username'ini handles ro'yxatiga yozib qo'yadi (bir marta) */
async function ensureMyHandle() {
  if (!S.me) return;
  const k = 'forum_handle_ok_' + S.me.username;
  try { if (localStorage.getItem(k)) return; } catch (e) {}
  try {
    const r = db.collection('handles').doc(S.me.username);
    const s = await r.get();
    if (!s.exists) await r.set({ key: S.me.username, ts: now() });
    try { localStorage.setItem(k, '1'); } catch (e) {}
  } catch (e) {}
}
