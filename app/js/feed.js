/* =====================================================================
   Forum — lenta (Threads uslubida): postlar, rasm, havola, like,
   javoblar, saqlash, tahrirlash, o'chirish
   Firestore:
     posts/{id} = { author, text, images:[{url,path,w,h}], link, tags[], mentions[],
                    createdAt, editedAt, likesCount, repliesCount }
     posts/{id}/likes/{username}   posts/{id}/replies/{rid}
     users/{me}/saved/{postId}
   ===================================================================== */
const POSTS = {};            // id -> post
const LIKED = {};            // id -> bool
const SAVED = new Set();
const FEED = { tab: 'foryou', list: [], lastDoc: null, done: false, loading: false, pending: [], unsub: null, observer: null };

/* ---------------- post HTML ---------------- */
function postHtml(p, opts) {
  opts = opts || {};
  const u = S.users[p.author] || { username: p.author, name: p.author };
  const mine = S.me && p.author === S.me.username;
  const liked = !!LIKED[p.id];
  const saved = SAVED.has(p.id);
  const imgs = (p.images || []).filter(i => safeUrl(i.url));
  const long = !opts.big && p.text && p.text.length > 420;
  const text = long ? p.text.slice(0, 380) : p.text;
  const fl = fieldLabel(u);
  const link = p.link && safeUrl(p.link.url) ? p.link : null;
  return `<article class="post ${opts.big ? 'post-big' : 'clickable'}" data-pid="${esc(p.id)}" ${opts.big ? '' : `data-act="open-post" data-id="${esc(p.id)}"`}>
    <div class="post-left">${avatar(u, '', { follow: true })}${opts.line ? '<div class="post-line"></div>' : ''}</div>
    <div class="post-body" style="min-width:0">
      ${opts.big ? `<div class="big-head">${avatar(u, 'lg', { follow: true })}<div style="min-width:0;flex:1"><div class="post-head"><a href="#" data-act="user" data-u="${esc(u.username)}">${nameHtml(u)}</a><button class="icon-btn more" data-act="post-menu" data-id="${esc(p.id)}">${ico('dots')}</button></div><div class="post-field">@${esc(handleOf(u))}${fl ? ' · ' + esc(fl) : ''}</div></div></div>`
      : `<div class="post-head"><a href="#" data-act="user" data-u="${esc(u.username)}" style="min-width:0;display:flex">${nameHtml(u)}</a>${p.topic && IT_FIELD_MAP[p.topic] ? `<a href="#" class="post-topic" data-act="topic" data-t="${esc(p.topic)}">${ico('chevR')}${esc(IT_FIELD_MAP[p.topic].n)}</a>` : ''}<span class="time" title="${esc(new Date(p.createdAt).toLocaleString())}">${timeAgo(p.createdAt)}</span>${p.editedAt ? '<span class="edited">· tahrirlangan</span>' : ''}<button class="icon-btn more" data-act="post-menu" data-id="${esc(p.id)}">${ico('dots')}</button></div>
         ${fl ? `<div class="post-field">${esc(fl)}</div>` : ''}`}
      ${text ? `<div class="post-text">${rich(text)}${long ? `… <span class="more-txt">ko'proq</span>` : ''}</div>` : ''}
      ${imgs.length ? `<div class="post-imgs ${imgs.length === 1 ? 'one' : ''}">${imgs.map((im, i) => `<img src="${esc(safeUrl(im.url))}" loading="lazy" alt="" data-act="post-img" data-id="${esc(p.id)}" data-i="${i}" draggable="false">`).join('')}</div>` : ''}
      ${link ? linkCardHtml(link, !imgs.length && !!link.image) : ''}
      ${p.poll && p.poll.options ? pollHtml(p) : ''}
      ${p.quote ? (POSTS[p.quote] ? quoteCardHtml(POSTS[p.quote]) : (loadQuoted(p.quote, p.id), '<div class="quote-card skel-row" style="height:64px"></div>')) : ''}
      ${opts.big ? `<div class="post-date">${fmtTime(p.createdAt)} · ${fmtDate(p.createdAt, true)}${p.editedAt ? ' · tahrirlangan' : ''}</div>` : ''}
      <div class="post-actions">
        <button class="pa ${liked ? 'liked' : ''}" data-act="like" data-id="${esc(p.id)}" title="Yoqdi">${ico(liked ? 'heartFill' : 'heart')}<span>${p.likesCount ? fmtNum(p.likesCount) : ''}</span></button>
        <button class="pa" data-act="reply" data-id="${esc(p.id)}" title="Javob">${ico('reply')}<span>${p.repliesCount ? fmtNum(p.repliesCount) : ''}</span></button>
        <button class="pa" data-act="share-post" data-id="${esc(p.id)}" title="Ulashish">${ico('send')}</button>
        <button class="pa right ${saved ? 'saved' : ''}" data-act="save-post" data-id="${esc(p.id)}" title="Saqlash">${ico(saved ? 'bookmarkFill' : 'bookmark')}</button>
      </div>
    </div>
  </article>`;
}
function linkCardHtml(l, big) {
  const img = safeUrl(l.image);
  return `<div class="link-card ${big ? 'big' : ''}" data-act="ext" data-url="${esc(safeUrl(l.url))}">
    ${img ? `<div class="lc-img" style="background-image:url('${esc(img).replace(/'/g, '%27')}')"></div>` : ''}
    <div class="lc-body"><div class="lc-site">${ico('globe')}${esc(l.site || '')}</div>${l.title ? `<div class="lc-title">${esc(l.title)}</div>` : ''}${l.desc ? `<div class="lc-desc">${esc(l.desc)}</div>` : ''}</div>
  </div>`;
}
function emptyHtml(icon, title, text, btn) {
  return `<div class="empty">${ico(icon)}<h3>${esc(title)}</h3><p>${esc(text || '')}</p>${btn || ''}</div>`;
}
/* ko'rinib turgan post kartalarini yangilash (like/javob soni va h.k.) */
function refreshPostEls(id) {
  const p = POSTS[id]; if (!p) return;
  $$(`.post[data-pid="${CSS.escape(id)}"]`).forEach(el => {
    const big = el.classList.contains('post-big');
    const tmp = document.createElement('div');
    tmp.innerHTML = postHtml(p, { big, line: !!el.querySelector('.post-line') });
    const fresh = tmp.firstElementChild;
    fresh.style.animation = 'none';
    el.replaceWith(fresh);
  });
}

/* ---------------- so'rovnoma, iqtibos, mavzu ---------------- */
const MY_VOTE = {};
function pollHtml(p) {
  const counts = p.pollCounts || {};
  const total = p.poll.options.reduce((s, _, i) => s + (counts[i] || 0), 0);
  const mine = MY_VOTE[p.id];
  const voted = mine !== undefined && mine !== null;
  return `<div class="poll ${voted ? 'voted' : ''}">${p.poll.options.map((o, i) => {
    const n = counts[i] || 0, pct = total ? Math.round(n / total * 100) : 0;
    return `<button class="poll-opt ${mine === i ? 'mine' : ''}" ${voted ? '' : `data-act="vote" data-id="${esc(p.id)}" data-i="${i}"`}>
      <span class="poll-bar" style="width:${voted ? pct : 0}%"></span><span class="poll-t">${esc(o)}</span>${voted ? `<b>${pct}%</b>` : ''}${mine === i ? ico('check') : ''}</button>`;
  }).join('')}<div class="poll-meta">${fmtNum(total)} ovoz${voted ? '' : " · ovoz berish uchun tanlang"}</div></div>`;
}
async function hydrateVotes(ids) {
  const need = ids.filter(id => POSTS[id] && POSTS[id].poll && MY_VOTE[id] === undefined);
  await Promise.all(need.map(async id => {
    try { const s = await db.collection('posts').doc(id).collection('votes').doc(S.me.username).get(); MY_VOTE[id] = s.exists ? s.data().opt : null; }
    catch (e) { MY_VOTE[id] = null; }
  }));
  need.filter(id => MY_VOTE[id] !== null).forEach(refreshPostEls);
}
act('vote', async (el) => {
  const id = el.dataset.id, i = +el.dataset.i; const p = POSTS[id]; if (!p || MY_VOTE[id] != null) return;
  MY_VOTE[id] = i; p.pollCounts = { ...(p.pollCounts || {}), [i]: ((p.pollCounts || {})[i] || 0) + 1 }; refreshPostEls(id);
  try {
    const ref = db.collection('posts').doc(id);
    const b = db.batch();
    b.set(ref.collection('votes').doc(S.me.username), { opt: i, ts: now() });
    b.update(ref, { ['pollCounts.' + i]: FV.increment(1) });
    await b.commit();
  } catch (e) { MY_VOTE[id] = null; p.pollCounts[i] = Math.max(0, p.pollCounts[i] - 1); refreshPostEls(id); toast('Ovoz berilmadi', '', 'err'); }
});
function quoteCardHtml(q, noAct) {
  const u = S.users[q.author] || { username: q.author, name: q.author };
  const img = (q.images || []).find(i => safeUrl(i.url));
  return `<div class="quote-card" ${noAct ? '' : `data-act="open-post-id" data-id="${esc(q.id)}"`}>
    <div class="qc-head">${avatar(u, 'xs', { noLink: true })}<b>${esc(u.name)}</b><span class="dim">@${esc(handleOf(u))} · ${timeAgo(q.createdAt)}</span></div>
    ${q.text ? `<div class="qc-text">${esc(q.text.slice(0, 280))}${q.text.length > 280 ? '…' : ''}</div>` : ''}
    ${img ? `<img src="${esc(safeUrl(img.url))}" alt="" loading="lazy">` : ''}</div>`;
}
const QUOTE_LOADING = new Set();
async function loadQuoted(qid, parentId) {
  if (QUOTE_LOADING.has(qid)) return; QUOTE_LOADING.add(qid);
  try {
    const s = await db.collection('posts').doc(qid).get();
    POSTS[qid] = s.exists ? { id: qid, ...s.data() } : { id: qid, author: '', text: "Post o'chirilgan", createdAt: 0 };
    if (s.exists) await getUsers([POSTS[qid].author]);
  } catch (e) {}
  setTimeout(() => refreshPostEls(parentId), 0);
}
act('topic', (el) => go('search', { topic: el.dataset.t }));
act('quote-post', (el) => openComposer({ quote: el.dataset.id }));

/* ---------------- like va saqlanganlar holati ---------------- */
async function hydrateLikes(ids) {
  if (!S.me) return;
  const need = ids.filter(id => LIKED[id] === undefined);
  if (!need.length) return;
  await Promise.all(need.map(async id => {
    try { const s = await db.collection('posts').doc(id).collection('likes').doc(S.me.username).get(); LIKED[id] = s.exists; }
    catch (e) { LIKED[id] = false; }
  }));
  need.filter(id => LIKED[id]).forEach(refreshPostEls);
}
async function loadSaved() {
  try {
    const qs = await db.collection('users').doc(S.me.username).collection('saved').limit(500).get();
    qs.forEach(d => SAVED.add(d.id));
  } catch (e) {}
}

/* ---------------- BOSH SAHIFA ---------------- */
registerView('home', {
  title: () => 'Bosh sahifa',
  render(_p, view) {
    if (view.dataset.ready === '1' && view.querySelector('#feedList')) { return; }
    view.dataset.ready = '1';
    view.innerHTML = `<div class="col">
      <div class="vhead"><h1>${FEED.tab === 'following' ? 'Obunalar' : FEED.tab === 'trend' ? 'Trend' : 'Siz uchun'}</h1><div class="spacer"></div>
        <button class="icon-btn" data-act="feed-refresh" title="Yangilash">${ico('refresh')}</button></div>
      <div class="tabs" id="feedTabs">
        <button data-act="feed-tab" data-tab="foryou" class="${FEED.tab === 'foryou' ? 'on' : ''}">${ico('sparkle')}Siz uchun</button>
        <button data-act="feed-tab" data-tab="following" class="${FEED.tab === 'following' ? 'on' : ''}">${ico('users')}Obunalar</button>
        <button data-act="feed-tab" data-tab="trend" class="${FEED.tab === 'trend' ? 'on' : ''}">${ico('trend')}Trend</button>
      </div>
      <div class="composer-card" data-act="compose">${avatar(S.me, '', { noLink: true })}<div class="ph">Nima yangiliklar, ${esc((S.me.name || '').split(' ')[0])}?</div><button class="btn btn-ghost">Post</button></div>
      <div id="newPill"></div>
      <div id="feedList"></div>
      <div class="load-more" id="feedMore"></div>
    </div>`;
    hydrateIcons(view);
    loadFeed(true);
  }
});
act('feed-tab', (el) => {
  FEED.tab = el.dataset.tab;
  const v = $('#view-home'); v.dataset.ready = '0';
  VIEWS.home.render(null, v);
});
act('feed-refresh', () => { const v = $('#view-home'); v.scrollTop = 0; loadFeed(true); });
act('show-new', () => {
  const list = $('#feedList'); if (!list) return;
  FEED.pending.sort((a, b) => b.createdAt - a.createdAt).forEach(p => { if (!FEED.list.find(x => x.id === p.id)) FEED.list.unshift(p); });
  FEED.pending = [];
  $('#newPill').innerHTML = '';
  renderFeedList();
  $('#view-home').scrollTo({ top: 0, behavior: 'smooth' });
});

async function loadFeed(reset) {
  if (FEED.loading) return;
  const list = $('#feedList'); if (!list) return;
  if (reset) {
    FEED.list = []; FEED.lastDoc = null; FEED.done = false; FEED.pending = [];
    if (FEED.unsub) { FEED.unsub(); FEED.unsub = null; }
    list.innerHTML = '<div class="skel-row" style="height:120px"></div><div class="skel-row" style="height:120px"></div><div class="skel-row" style="height:120px"></div>';
    $('#newPill').innerHTML = '';
  }
  FEED.loading = true;
  $('#feedMore').innerHTML = reset ? '' : '<span class="spinner"></span>';
  try {
    let posts = [];
    if (FEED.tab === 'foryou') {
      let q = db.collection('posts').orderBy('createdAt', 'desc').limit(20);
      if (FEED.lastDoc) q = q.startAfter(FEED.lastDoc);
      const qs = await q.get();
      if (qs.docs.length) FEED.lastDoc = qs.docs[qs.docs.length - 1];
      if (qs.docs.length < 20) FEED.done = true;
      posts = qs.docs.map(d => ({ id: d.id, ...d.data() }));
      if (reset) startFeedLive();
    } else if (FEED.tab === 'following') {
      const authors = [...S.following, S.me.username];
      const chunks = []; for (let i = 0; i < authors.length; i += 10) chunks.push(authors.slice(i, i + 10));
      const res = await Promise.all(chunks.slice(0, 10).map(c => db.collection('posts').where('author', 'in', c).limit(60).get()));
      res.forEach(qs => qs.forEach(d => posts.push({ id: d.id, ...d.data() })));
      posts.sort((a, b) => b.createdAt - a.createdAt);
      posts = posts.slice(0, 80);
      FEED.done = true;
    } else {
      const qs = await db.collection('posts').orderBy('createdAt', 'desc').limit(200).get();
      const weekAgo = now() - 7 * 86400000;
      posts = qs.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => p.createdAt > weekAgo);
      const score = p => (p.likesCount || 0) * 2 + (p.repliesCount || 0) * 3 + Math.max(0, 24 - (now() - p.createdAt) / 3600000) * 0.15;
      posts.sort((a, b) => score(b) - score(a));
      posts = posts.slice(0, 40);
      FEED.done = true;
    }
    posts.forEach(p => { POSTS[p.id] = p; });
    await getUsers(posts.map(p => p.author));
    if (reset) FEED.list = posts; else FEED.list.push(...posts.filter(p => !FEED.list.find(x => x.id === p.id)));
    renderFeedList();
    hydrateLikes(posts.map(p => p.id)); hydrateVotes(posts.map(p => p.id));
  } catch (e) {
    console.error(e);
    list.innerHTML = emptyHtml('wifiOff', "Lenta yuklanmadi", "Internetni tekshiring yoki qayta urinib ko'ring.", `<button class="btn btn-soft" style="margin-top:14px" data-act="feed-refresh">Qayta urinish</button>`);
  } finally {
    FEED.loading = false;
    const more = $('#feedMore');
    if (more) more.innerHTML = FEED.done && FEED.list.length ? '<span class="dim">Hammasi shu</span>' : '';
    setupInfinite();
  }
}
function renderFeedList() {
  const list = $('#feedList'); if (!list) return;
  if (!FEED.list.length) {
    list.innerHTML = FEED.tab === 'following'
      ? emptyHtml('users', "Hali obunalar yo'q", "Qiziq odamlarga obuna bo'ling — ularning postlari shu yerda chiqadi.", `<button class="btn btn-primary" style="margin-top:16px" data-act="nav" data-tab="search">Odamlarni topish</button>`)
      : emptyHtml('sparkle', "Hali postlar yo'q", 'Birinchi bo\'lib fikringizni ulashing!', `<button class="btn btn-primary" style="margin-top:16px" data-act="compose">Post yozish</button>`);
    return;
  }
  list.innerHTML = FEED.list.map(p => postHtml(p)).join('');
}
function setupInfinite() {
  const more = $('#feedMore'); if (!more) return;
  if (FEED.observer) FEED.observer.disconnect();
  if (FEED.done) return;
  FEED.observer = new IntersectionObserver((ents) => { if (ents[0].isIntersecting) loadFeed(false); }, { root: $('#view-home'), rootMargin: '600px' });
  FEED.observer.observe(more);
}
function startFeedLive() {
  let first = true;
  FEED.unsub = db.collection('posts').orderBy('createdAt', 'desc').limit(15).onSnapshot(async (qs) => {
    if (first) { first = false; return; }
    for (const ch of qs.docChanges()) {
      const p = { id: ch.doc.id, ...ch.doc.data() };
      if (ch.type === 'removed') {
        // limit oynasidan chiqqanlar ham "removed" bo'ladi — rostdan o'chirilganini tekshiramiz
        try { const s = await db.collection('posts').doc(p.id).get(); if (s.exists) continue; } catch (e) { continue; }
        FEED.list = FEED.list.filter(x => x.id !== p.id);
        delete POSTS[p.id];
        $$(`.post[data-pid="${CSS.escape(p.id)}"]`).forEach(el => el.remove());
        continue;
      }
      POSTS[p.id] = p;
      if (ch.type === 'modified') { const i = FEED.list.findIndex(x => x.id === p.id); if (i >= 0) FEED.list[i] = p; refreshPostEls(p.id); continue; }
      if (ch.type === 'added' && !FEED.list.find(x => x.id === p.id) && !FEED.pending.find(x => x.id === p.id)) {
        if (FEED.list.length && p.createdAt < FEED.list[FEED.list.length - 1].createdAt) continue;
        await getUsers([p.author]);
        if (p.author === S.me.username) { FEED.list.unshift(p); renderFeedList(); }
        else { FEED.pending.push(p); renderNewPill(); }
      }
    }
  }, (e) => console.warn('feed live', e));
}
function renderNewPill() {
  const el = $('#newPill'); if (!el || !FEED.pending.length) return;
  const authors = [...new Set(FEED.pending.map(p => p.author))].slice(0, 3);
  el.innerHTML = `<button class="new-pill" data-act="show-new"><span class="stack">${authors.map(a => avatar(S.users[a], 'xs', { noLink: true })).join('')}</span>${FEED.pending.length} ta yangi post ↑</button>`;
}

/* ---------------- post harakatlari ---------------- */
act('open-post', (el, e) => {
  if (e.target.closest('a, button, img, .link-card, .av')) return;
  if (window.getSelection && String(window.getSelection()).length > 2) return;
  go('post', el.dataset.id);
});
act('post-img', (el) => {
  const p = POSTS[el.dataset.id]; if (!p) return;
  lightbox((p.images || []).map(i => i.url), +el.dataset.i);
});
act('reply', (el) => go('post', { id: el.dataset.id, focus: true }));
act('like', async (el) => {
  const id = el.dataset.id; const p = POSTS[id]; if (!p) return;
  const was = !!LIKED[id];
  LIKED[id] = !was;
  p.likesCount = Math.max(0, (p.likesCount || 0) + (was ? -1 : 1));
  refreshPostEls(id);
  const postRef = db.collection('posts').doc(id);
  const likeRef = postRef.collection('likes').doc(S.me.username);
  try {
    const b = db.batch();
    if (was) b.delete(likeRef); else b.set(likeRef, { ts: now() });
    b.update(postRef, { likesCount: FV.increment(was ? -1 : 1) });
    await b.commit();
    if (!was && p.author !== S.me.username) sendNotif(p.author, { type: 'like', postId: id, snip: (p.text || '').slice(0, 80) }, `like_${id}_${S.me.username}`);
  } catch (e) {
    LIKED[id] = was; p.likesCount = Math.max(0, (p.likesCount || 0) + (was ? 1 : -1)); refreshPostEls(id);
    toast('Xatolik', "Amal bajarilmadi", 'err');
  }
});
act('save-post', async (el) => {
  const id = el.dataset.id;
  const ref = db.collection('users').doc(S.me.username).collection('saved').doc(id);
  const was = SAVED.has(id);
  if (was) SAVED.delete(id); else SAVED.add(id);
  refreshPostEls(id);
  try { if (was) await ref.delete(); else { await ref.set({ ts: now() }); toast('Saqlandi', 'Profil → Saqlanganlar bo\'limida', 'ok'); } }
  catch (e) { if (was) SAVED.add(id); else SAVED.delete(id); refreshPostEls(id); }
});
act('share-post', (el) => {
  const id = el.dataset.id; const p = POSTS[id];
  showMenu(el, [
    { icon: 'repost', label: 'Iqtibos bilan ulashish', fn: () => openComposer({ quote: id }) },
    { icon: 'chat', label: 'Xabarda yuborish', fn: () => sharePostToChat(id) },
    { icon: 'link', label: 'Havolani nusxalash', fn: () => copyText(`forum://post/${id}`, 'Havola nusxalandi') },
    { icon: 'copy', label: 'Matnni nusxalash', fn: () => copyText(p ? p.text || '' : '', 'Matn nusxalandi') }
  ]);
});
act('post-menu', (el) => {
  const id = el.dataset.id; const p = POSTS[id]; if (!p) return;
  const mine = p.author === S.me.username;
  const items = [];
  if (mine || isAdmin()) {
    items.push({ icon: 'edit', label: mine ? 'Tahrirlash' : 'Tahrirlash (admin)', fn: () => openComposer({ edit: p }) });
    items.push({ icon: 'trash', label: mine ? "O'chirish" : "O'chirish (admin)", danger: true, fn: () => deletePost(id) });
    items.push('-');
  }
  items.push({ icon: 'link', label: 'Havolani nusxalash', fn: () => copyText(`forum://post/${id}`, 'Havola nusxalandi') });
  items.push({ icon: 'copy', label: 'Matnni nusxalash', fn: () => copyText(p.text || '', 'Matn nusxalandi') });
  if (!mine) items.push({ icon: 'user', label: `@${handleOf(p.author)} profili`, fn: () => go('profile', p.author) });
  if (isAdmin() && !mine) items.push({ icon: 'ban', label: 'Muallifni bloklash', danger: true, fn: () => adminToggleBan(p.author) });
  showMenu(el, items);
});
async function copyText(t, msg) {
  try { await navigator.clipboard.writeText(t); toast(msg || 'Nusxalandi', '', 'ok'); } catch (e) { toast('Nusxalab bo\'lmadi', '', 'err'); }
}
async function deletePost(id) {
  const p = POSTS[id];
  const ok = await confirmDialog({ title: "Post o'chirilsinmi?", text: "Bu amalni ortga qaytarib bo'lmaydi.", ok: "O'chirish", danger: true });
  if (!ok) return;
  try {
    await db.collection('posts').doc(id).delete();
    if (p && p.author === S.me.username) db.collection('users').doc(S.me.username).update({ postsCount: FV.increment(-1) }).catch(() => {});
    (p && p.images || []).forEach(im => deleteBlob(im.path));
    FEED.list = FEED.list.filter(x => x.id !== id);
    delete POSTS[id];
    $$(`.post[data-pid="${CSS.escape(id)}"]`).forEach(el => el.remove());
    toast("O'chirildi", '', 'ok');
    if (S.tab === 'post') goBack();
  } catch (e) { toast('Xatolik', "Post o'chirilmadi", 'err'); }
}

/* ---------------- yangi post / tahrirlash oynasi ---------------- */
act('compose', () => openComposer());
function openComposer(opts) {
  opts = opts || {};
  if ($('#cmpText')) { $('#cmpText').focus(); return; }
  if (getPerks(S.me.username).banned) { toast('Post yozish cheklangan', 'Akkauntingiz administrator tomonidan cheklangan.', 'err'); return; }
  const edit = opts.edit || null;
  const st = {
    images: edit ? (edit.images || []).map(i => ({ ...i, existing: true })) : [],  // {file, preview} yoki {url,path,existing}
    link: edit ? edit.link || null : null,
    linkDismissed: null,
    busy: false,
    poll: edit && edit.poll ? null : null,
    topic: edit ? edit.topic || '' : (opts.topic || ''),
    quote: edit ? edit.quote || null : (opts.quote || null)
  };
  const author = edit ? (S.users[edit.author] || S.me) : S.me;
  const m = openModal(`${modalHead(edit ? 'Postni tahrirlash' : 'Yangi post')}
    <div class="modal-body">
      <div class="cmp">
        ${avatar(author, '', { noLink: true })}
        <div style="min-width:0">
          <div class="cmp-who"><b>${nameHtml(author, { noBadgeLink: true })}</b><button class="cmp-topic" id="cmpTopic">${ico('chevR')}<span></span></button></div>
          <textarea id="cmpText" maxlength="${FORUM_CONFIG.postMaxLen}" placeholder="Nima yangiliklar? #teg va @username ishlating…">${edit ? esc(edit.text || '') : ''}</textarea>
          <div class="cmp-imgs" id="cmpImgs"></div>
          <div class="cmp-link" id="cmpLink"></div>
          <div class="cmp-poll" id="cmpPollBox"></div>
          <div id="cmpQuote"></div>
          <div class="cmp-tools">
            <button class="icon-btn" id="cmpImgBtn" title="Rasm qo'shish (4 tagacha)">${ico('image')}</button>
            <button class="icon-btn" id="cmpEmoji" title="Emoji">${ico('smile')}</button>
            <button class="icon-btn" id="cmpHash" title="Teg">${ico('hash')}</button>
            <button class="icon-btn" id="cmpCode" title="Kod bloki">${ico('code')}</button>
            <button class="icon-btn" id="cmpPoll" title="So'rovnoma">${ico('menu')}</button>
            <span class="cmp-count" id="cmpCount"></span>
          </div>
        </div>
      </div>
    </div>
    <div class="modal-foot"><span class="cmp-hint" style="margin-right:auto;align-self:center">Rasm, matn, havola · video yo'q · Ctrl+Enter</span>
      <button class="btn btn-primary" id="cmpPost">${edit ? 'Saqlash' : 'Joylash'}</button></div>`, 'lg');
  const ta = m.querySelector('#cmpText');
  const drawImgs = () => {
    m.querySelector('#cmpImgs').innerHTML = st.images.map((im, i) => `<div class="cmp-img"><img src="${esc(im.preview || safeUrl(im.url))}" alt=""><button data-i="${i}" title="Olib tashlash">${ico('close')}</button></div>`).join('');
    m.querySelector('#cmpImgBtn').disabled = st.images.length >= FORUM_CONFIG.postMaxImages;
    drawLink(); validate();
  };
  const drawLink = () => {
    const box = m.querySelector('#cmpLink');
    box.innerHTML = st.link && !st.images.length ? `<button class="x" title="Olib tashlash">${ico('close')}</button>${linkCardHtml(st.link, !!st.link.image)}` : '';
    const x = box.querySelector('.x');
    if (x) x.addEventListener('click', () => { st.linkDismissed = st.link.url; st.link = null; drawLink(); });
    box.querySelectorAll('.link-card').forEach(c => c.removeAttribute('data-act'));
  };
  const validate = () => {
    const len = ta.value.length;
    const c = m.querySelector('#cmpCount');
    const left = FORUM_CONFIG.postMaxLen - len;
    c.textContent = len > FORUM_CONFIG.postMaxLen * 0.7 ? left : '';
    c.className = 'cmp-count' + (left < 0 ? ' bad' : left < 100 ? ' warn' : '');
    const pollBad = st.poll && st.poll.filter(o => o.trim()).length < 2;
    m.querySelector('#cmpPost').disabled = st.busy || (!ta.value.trim() && !st.images.length) || left < 0 || pollBad;
  };
  const fetchPreview = debounce(async () => {
    const url = firstUrl(ta.value);
    if (!url || !DESKTOP) { if (!url) { st.link = null; drawLink(); } return; }
    if (st.link && st.link.url === url) return;
    if (st.linkDismissed === url) return;
    const r = await DESKTOP.linkPreview(url).catch(() => null);
    if (r && firstUrl(ta.value) === url) { st.link = r; drawLink(); }
  }, 700);
  const addFiles = async (files) => {
    for (const f of files) {
      if (!f.type.startsWith('image/')) { toast('Faqat rasm', "Video va boshqa fayllar qo'llab-quvvatlanmaydi", 'err'); continue; }
      if (st.images.length >= FORUM_CONFIG.postMaxImages) { toast('Ko\'pi bilan 4 ta rasm', '', 'err'); break; }
      if (f.size > 25 * 1024 * 1024) { toast('Rasm juda katta', '25 MB dan kichik bo\'lsin', 'err'); continue; }
      st.images.push({ file: f, preview: URL.createObjectURL(f) });
    }
    drawImgs();
  };
  ta.addEventListener('input', () => { autoGrow(ta); validate(); fetchPreview(); });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); m.querySelector('#cmpPost').click(); } });
  ta.addEventListener('paste', (e) => {
    const files = Array.from(e.clipboardData.files || []).filter(f => f.type.startsWith('image/'));
    if (files.length) { e.preventDefault(); addFiles(files); }
  });
  m.addEventListener('dragover', (e) => { e.preventDefault(); });
  m.addEventListener('drop', (e) => { e.preventDefault(); addFiles(Array.from(e.dataTransfer.files || [])); });
  m.querySelector('#cmpImgs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]'); if (!b) return;
    st.images.splice(+b.dataset.i, 1); drawImgs();
  });
  m.querySelector('#cmpImgBtn').addEventListener('click', async () => addFiles(await pickFiles('image/*', true)));
  m.querySelector('#cmpEmoji').addEventListener('click', (e) => { e.stopPropagation(); emojiPicker(e.currentTarget, (em) => insertAtCursor(ta, em)); });
  m.querySelector('#cmpHash').addEventListener('click', () => insertAtCursor(ta, (ta.value && !/\s$/.test(ta.value) ? ' ' : '') + '#'));
  m.querySelector('#cmpCode').addEventListener('click', (e) => {
    e.stopPropagation();
    showMenu(e.currentTarget, ['js', 'py', 'ts', 'java', 'cpp', 'go', 'html', 'css', 'sql', 'sh'].map(l => ({ icon: 'code', label: CODE_LANGS[l], fn: () => {
      const pre = ta.value && !ta.value.endsWith('\n') ? '\n' : '';
      insertAtCursor(ta, `${pre}\`\`\`${l}\n\n\`\`\`\n`);
      ta.selectionStart = ta.selectionEnd = ta.value.lastIndexOf('\n```') ; ta.focus();
    } })));
  });
  m.querySelector('#cmpPoll').addEventListener('click', () => { st.poll = st.poll ? null : ['', '']; drawPoll(); validate(); });
  m.querySelector('#cmpPost').addEventListener('click', async () => {
    if (st.busy) return;
    st.busy = true; validate();
    const btn = m.querySelector('#cmpPost'); btn.innerHTML = '<span class="spinner"></span>';
    try {
      if (edit) await savePostEdit(edit, ta.value.trim(), st);
      else await createPost(ta.value.trim(), st);
      closeModal();
    } catch (e) {
      console.error(e);
      toast('Xatolik', e && e.code === 'permission-denied' ? 'Ruxsat yo\'q (akkaunt cheklangan bo\'lishi mumkin)' : 'Post joylanmadi. Qayta urinib ko\'ring.', 'err');
      st.busy = false; btn.textContent = edit ? 'Saqlash' : 'Joylash'; validate();
    }
  });
  drawImgs(); autoGrow(ta);
  if (opts.text) { ta.value = opts.text; validate(); }
  // mavzu (topic)
  const drawTopic = () => { const f = IT_FIELD_MAP[st.topic]; m.querySelector('#cmpTopic span').textContent = f ? f.n : 'Mavzu tanlash'; m.querySelector('#cmpTopic').classList.toggle('set', !!f); };
  m.querySelector('#cmpTopic').addEventListener('click', (e) => {
    e.stopPropagation();
    showMenu(e.currentTarget, [{ icon: 'close', label: 'Mavzusiz', fn: () => { st.topic = ''; drawTopic(); } }, '-', ...IT_FIELDS.map(f => ({ icon: 'hash', label: f.n, fn: () => { st.topic = f.id; drawTopic(); } }))]);
  });
  drawTopic();
  // so'rovnoma
  function drawPoll() {
    const box = m.querySelector('#cmpPollBox');
    if (!st.poll) { box.innerHTML = ''; return; }
    box.innerHTML = st.poll.map((o, i) => `<div class="poll-in"><input maxlength="60" data-i="${i}" placeholder="Variant ${i + 1}" value="${esc(o)}">${st.poll.length > 2 ? `<button class="icon-btn" data-rm="${i}">${ico('close')}</button>` : ''}</div>`).join('')
      + `<div class="row gap" style="margin-top:6px">${st.poll.length < 4 ? `<button class="btn btn-soft btn-sm" data-add="1">${ico('plus')}Variant</button>` : ''}<button class="btn btn-ghost btn-sm" data-off="1">So'rovnomani olib tashlash</button></div>`;
  }
  m.querySelector('#cmpPollBox').addEventListener('input', (e) => { const i = e.target.dataset.i; if (i != null) { st.poll[+i] = e.target.value; validate(); } });
  m.querySelector('#cmpPollBox').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.add) st.poll.push(''); else if (b.dataset.off) st.poll = null; else if (b.dataset.rm != null) st.poll.splice(+b.dataset.rm, 1);
    drawPoll(); validate();
  });
  // iqtibos
  if (st.quote && POSTS[st.quote]) m.querySelector('#cmpQuote').innerHTML = quoteCardHtml(POSTS[st.quote], true);
  setTimeout(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = ta.value.length; }, 60);
  if (edit && edit.link) drawLink();
}
async function uploadPostImages(st) {
  const out = [];
  for (const im of st.images) {
    if (im.existing) { out.push({ url: im.url, path: im.path || null, w: im.w || 0, h: im.h || 0 }); continue; }
    const c = await compressImage(im.file, 1800, 0.86);
    const up = await uploadBlob(c.blob, 'forum-posts', 'jpg');
    out.push({ url: up.url, path: up.path, w: c.w, h: c.h });
  }
  return out;
}
async function createPost(text, st) {
  const images = await uploadPostImages(st);
  const data = {
    author: S.me.username, text: text.slice(0, FORUM_CONFIG.postMaxLen), images,
    link: !images.length && st.link ? cleanLink(st.link) : null,
    topic: st.topic || '', quote: st.quote || null,
    poll: st.poll ? { options: st.poll.map(o => o.trim()).filter(Boolean).slice(0, 4) } : null,
    pollCounts: st.poll ? Object.fromEntries(st.poll.map(o => o.trim()).filter(Boolean).slice(0, 4).map((_, i) => [String(i), 0])) : null,
    tags: extractTags(text), mentions: (await getUsers(extractMentions(text).filter(u => u !== S.me.username))).map(u => u.username),
    createdAt: now(), editedAt: null, likesCount: 0, repliesCount: 0
  };
  const ref = await db.collection('posts').add(data);
  POSTS[ref.id] = { id: ref.id, ...data };
  db.collection('users').doc(S.me.username).update({ postsCount: FV.increment(1) }).catch(() => {});
  data.mentions.forEach(u => sendNotif(u, { type: 'mention', postId: ref.id, snip: text.slice(0, 80) }));
  if (S.tab === 'home' && FEED.tab !== 'trend' && !FEED.list.find(x => x.id === ref.id)) { FEED.list.unshift(POSTS[ref.id]); renderFeedList(); }
  playSound('sent');
  toast('Post joylandi', '', 'ok', () => go('post', ref.id));
}
async function savePostEdit(p, text, st) {
  const images = await uploadPostImages(st);
  const removed = (p.images || []).filter(o => !images.find(n => n.url === o.url));
  const upd = { text: text.slice(0, FORUM_CONFIG.postMaxLen), images, link: !images.length && st.link ? cleanLink(st.link) : null, tags: extractTags(text), topic: st.topic || '', editedAt: now() };
  await db.collection('posts').doc(p.id).update(upd);
  removed.forEach(im => deleteBlob(im.path));
  Object.assign(POSTS[p.id] || {}, upd);
  refreshPostEls(p.id);
  toast('Saqlandi', '', 'ok');
}
function cleanLink(l) {
  return { url: safeUrl(l.url), site: String(l.site || '').slice(0, 80), title: String(l.title || '').slice(0, 200), desc: String(l.desc || '').slice(0, 300), image: safeUrl(l.image) || '' };
}

/* ---------------- POST SAHIFASI (javoblar bilan) ---------------- */
let POST_UNSUB = [];
registerView('post', {
  title: () => 'Post',
  leave() { POST_UNSUB.forEach(f => f()); POST_UNSUB = []; },
  async render(param, view) {
    POST_UNSUB.forEach(f => f()); POST_UNSUB = [];
    const id = typeof param === 'object' ? param.id : param;
    const focus = typeof param === 'object' && param.focus;
    view.innerHTML = `<div class="col"><div class="vhead">${backBtn()}<h1>Post</h1></div><div id="postBox"><div class="skel-row" style="height:200px"></div></div>
      <div id="replyBox"></div><div class="replies-title hidden" id="repTitle">Javoblar</div><div id="repList"></div></div>`;
    hydrateIcons(view);
    let firstRender = true;
    POST_UNSUB.push(db.collection('posts').doc(id).onSnapshot(async (s) => {
      if (!s.exists) { $('#postBox').innerHTML = emptyHtml('info', 'Post topilmadi', "U o'chirilgan bo'lishi mumkin."); $('#replyBox').innerHTML = ''; return; }
      const p = { id: s.id, ...s.data() }; POSTS[id] = p;
      await getUsers([p.author]);
      await hydrateLikes([id]); await hydrateVotes([id]);
      $('#postBox').innerHTML = postHtml(p, { big: true });
      if (firstRender) {
        firstRender = false;
        $('#replyBox').innerHTML = `<div class="reply-box">${avatar(S.me, 'sm', { noLink: true })}<textarea id="repText" rows="1" maxlength="500" placeholder="@${esc(handleOf(p.author))} ga javob yozing…"></textarea><button class="btn btn-primary btn-sm" id="repSend" disabled style="margin-top:6px">Javob</button></div>`;
        const ta = $('#repText'), btn = $('#repSend');
        ta.addEventListener('input', () => { autoGrow(ta); btn.disabled = !ta.value.trim(); });
        ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || !e.shiftKey)) { e.preventDefault(); btn.click(); } });
        btn.addEventListener('click', async () => {
          const t = ta.value.trim(); if (!t) return;
          if (getPerks(S.me.username).banned) return toast('Cheklangan', 'Akkauntingiz cheklangan.', 'err');
          btn.disabled = true; ta.value = ''; autoGrow(ta);
          try {
            const b = db.batch();
            b.set(db.collection('posts').doc(id).collection('replies').doc(), { author: S.me.username, text: t.slice(0, 500), createdAt: now() });
            b.update(db.collection('posts').doc(id), { repliesCount: FV.increment(1) });
            await b.commit();
            playSound('sent');
            if (p.author !== S.me.username) sendNotif(p.author, { type: 'reply', postId: id, snip: t.slice(0, 80) });
            getUsers(extractMentions(t).filter(u => u !== S.me.username && u !== p.author)).then(us => us.forEach(u => sendNotif(u.username, { type: 'mention', postId: id, snip: t.slice(0, 80) })));
          } catch (e) { ta.value = t; toast('Xatolik', 'Javob yuborilmadi', 'err'); }
        });
        if (focus) setTimeout(() => ta.focus(), 100);
      }
    }));
    POST_UNSUB.push(db.collection('posts').doc(id).collection('replies').orderBy('createdAt', 'asc').limit(300).onSnapshot(async (qs) => {
      const reps = qs.docs.map(d => ({ id: d.id, ...d.data() }));
      await getUsers(reps.map(r => r.author));
      $('#repTitle').classList.toggle('hidden', !reps.length);
      $('#repTitle').textContent = `Javoblar · ${reps.length}`;
      $('#repList').innerHTML = reps.map(r => replyHtml(r, id)).join('');
    }));
  }
});
function replyHtml(r, postId) {
  const u = S.users[r.author] || { username: r.author, name: r.author };
  const p = POSTS[postId];
  const canDel = r.author === S.me.username || isAdmin() || (p && p.author === S.me.username);
  return `<article class="post" data-rid="${esc(r.id)}">
    <div class="post-left">${avatar(u, 'sm')}</div>
    <div style="min-width:0"><div class="post-head"><a href="#" data-act="user" data-u="${esc(u.username)}" style="min-width:0;display:flex">${nameHtml(u)}</a><span class="time">${timeAgo(r.createdAt)}</span>
      ${canDel ? `<button class="icon-btn more" data-act="del-reply" data-post="${esc(postId)}" data-id="${esc(r.id)}" title="O'chirish">${ico('trash')}</button>` : ''}</div>
      <div class="post-text">${rich(r.text)}</div></div></article>`;
}
act('del-reply', async (el) => {
  const ok = await confirmDialog({ title: "Javob o'chirilsinmi?", ok: "O'chirish", danger: true });
  if (!ok) return;
  try {
    const b = db.batch();
    b.delete(db.collection('posts').doc(el.dataset.post).collection('replies').doc(el.dataset.id));
    b.update(db.collection('posts').doc(el.dataset.post), { repliesCount: FV.increment(-1) });
    await b.commit();
  } catch (e) { toast('Xatolik', "O'chirilmadi", 'err'); }
});

/* ---------------- o'ng panel: tavsiyalar ---------------- */
async function loadSuggestions() {
  const box = $('#suggestList'); if (!box) return;
  try {
    const qs = await db.collection('users').orderBy('followersCount', 'desc').limit(25).get();
    let list = qs.docs.map(d => d.data()).filter(u => u.username !== S.me.username && !S.following.has(u.username));
    // o'z sohasidagilar oldinda
    list.sort((a, b) => ((b.field === S.me.field) - (a.field === S.me.field)) || ((b.followersCount || 0) - (a.followersCount || 0)));
    list = list.slice(0, 5);
    list.forEach(cacheUser);
    await ensurePerks(list.map(u => u.username));
    box.innerHTML = list.length ? list.map(u => `<div class="sugg">${avatar(u, '')}
      <div class="sugg-meta" data-act="user" data-u="${esc(u.username)}"><div class="nm-line">${nameHtml(u)}</div><div class="sugg-sub">${esc(fieldLabel(u) || '@' + u.username)}</div><div class="sugg-f">${fmtNum(u.followersCount || 0)} obunachi</div></div>
      <button class="btn btn-ghost btn-sm" data-act="follow" data-u="${esc(u.username)}">Obuna</button></div>`).join('')
      : '<p class="muted" style="padding:6px 0 12px;font-size:.9em">Hozircha tavsiya yo\'q</p>';
  } catch (e) { box.innerHTML = '<p class="muted" style="padding:6px 0 12px;font-size:.9em">Yuklanmadi</p>'; }
}
function renderAsidePremium() {
  const el = $('#asidePrem'); if (!el) return;
  const prem = iAmPremium();
  const ba = prem && userBg(S.me.username) ? userBgAttr(S.me.username) : bgAttr(prem ? 'aurora' : 'sp-stars-royal');
  el.className = 'aside-prem ' + ba.cls;
  el.setAttribute('style', ba.style);
  el.innerHTML = `${ba.fx}<div class="ap-emojis">${['crown', 'phoenix', 'islam_crescentStar_gold'].map(id => emojiSvg(id)).join('')}</div>
    <h4>${ico('crown')} ${prem ? 'Premium faol' : 'Forum Premium'}</h4>
    <p>${prem ? (isAdmin() ? "Administrator · barcha imkoniyatlar cheksiz" : `${fmtDate(myPerks().premiumUntil, true)} gacha · ko'rinishingizni sozlang`) : "Noyob emoji, animatsion fonlar, ism effektlari, avatar halqalari va sovg'alar"}</p>
    <div class="ap-cta">${prem ? `<span class="ap-on">${ico('check')}Faol</span>` : `<span class="ap-buy">${ico('crown')}Premium olish</span>`}<span class="ap-gift" data-act="gift-shop">${ico('gift')}Sovg'alar</span></div>`;
}

/* ---------------- QIDIRUV ---------------- */
const SEARCH = { q: '', field: '', tag: null, all: null };
registerView('search', {
  title: () => 'Qidiruv',
  async render(param, view) {
    SEARCH.topic = param && param.topic || null;
    if (param && param.tag) { SEARCH.tag = param.tag; SEARCH.q = '#' + param.tag; }
    else if (param && param.q != null) { SEARCH.q = param.q; SEARCH.tag = null; }
    view.innerHTML = `<div class="col"><div class="vhead"><h1>Qidiruv</h1></div>
      <div class="search-big">${ico('search')}<input id="searchInput" placeholder="Odamlar, #teglar, username yoki ID" value="${esc(SEARCH.q)}" spellcheck="false"></div>
      <div class="field-filter" id="fieldFilter"><button class="${!SEARCH.field ? 'on' : ''}" data-act="sfield" data-id="">Hammasi</button>${IT_FIELDS.map(f => `<button class="${SEARCH.field === f.id ? 'on' : ''}" data-act="sfield" data-id="${f.id}">${fieldIcon(f.id)}${esc(f.n)}</button>`).join('')}</div>
      <div id="searchRes"></div></div>`;
    const inp = $('#searchInput');
    inp.addEventListener('input', debounce(() => { SEARCH.q = inp.value.trim(); SEARCH.tag = SEARCH.q.startsWith('#') ? SEARCH.q.slice(1).toLowerCase() : null; runSearch(); }, 250));
    setTimeout(() => inp.focus(), 60);
    runSearch();
  }
});
act('sfield', (el) => { SEARCH.field = el.dataset.id; $$('#fieldFilter button').forEach(b => b.classList.toggle('on', b === el)); runSearch(); });
async function loadAllUsers(force) {
  if (SEARCH.all && !force && now() - SEARCH.allT < 120000) return SEARCH.all;
  const qs = await db.collection('users').limit(2000).get();
  // ba'zi eski hujjatlarda username/name bo'lmasligi mumkin — qidiruv yiqilmasin
  SEARCH.all = qs.docs.map(d => { const u = d.data() || {}; return { ...u, username: String(u.username || d.id), name: String(u.name || u.username || d.id) }; }); SEARCH.allT = now();
  SEARCH.all.forEach(cacheUser);
  return SEARCH.all;
}
async function runSearch() {
  const box = $('#searchRes'); if (!box) return;
  if (SEARCH.topic) return searchTopic(SEARCH.topic, box);
  if (SEARCH.tag) return searchTag(SEARCH.tag, box);
  box.innerHTML = '<div class="skel-row"></div><div class="skel-row"></div>';
  try {
    const all = await loadAllUsers();
    const q = SEARCH.q.toLowerCase().replace(/^@/, '');
    // meni bloklaganlar qidiruvda umuman chiqmaydi
    let list = all.filter(u => u.username !== S.me.username && !(S.blockedBy && S.blockedBy.has(u.username)));
    if (SEARCH.field) list = list.filter(u => u.field === SEARCH.field);
    if (q) list = list.filter(u => (u.username || '').includes(q) || (u.handle || '').includes(q) || (u.name || '').toLowerCase().includes(q) || (u.id || '').toLowerCase().includes(q) || (u.skills || []).some(s => s.toLowerCase().includes(q)));
    list.sort((a, b) => (b.followersCount || 0) - (a.followersCount || 0));
    list = list.slice(0, 40);
    await ensurePerks(list.map(u => u.username));
    let tagsHtml = '';
    if (!q && !SEARCH.field) {
      const tags = await trendingTags();
      if (tags.length) tagsHtml = `<div class="sec-title">Trend teglar</div><div class="tag-cloud">${tags.map(([t, n]) => `<button data-act="tag" data-tag="${esc(t)}">#${esc(t)}<small>${n}</small></button>`).join('')}</div><div class="sec-title">Odamlar</div>`;
    }
    box.innerHTML = tagsHtml + (list.length ? list.map(userCardHtml).join('') : emptyHtml('search', 'Hech kim topilmadi', "Boshqa so'z bilan qidirib ko'ring."));
  } catch (e) { box.innerHTML = emptyHtml('wifiOff', 'Qidiruv ishlamadi', 'Internetni tekshiring.'); }
}
let TAGS_CACHE = null;
async function trendingTags() {
  if (TAGS_CACHE && now() - TAGS_CACHE.t < 300000) return TAGS_CACHE.list;
  const qs = await db.collection('posts').orderBy('createdAt', 'desc').limit(200).get();
  const cnt = {};
  qs.forEach(d => (d.data().tags || []).forEach(t => { cnt[t] = (cnt[t] || 0) + 1; }));
  const list = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 14);
  TAGS_CACHE = { t: now(), list };
  return list;
}
async function searchTag(tag, box) {
  box.innerHTML = '<div class="skel-row" style="height:120px"></div>';
  try {
    const qs = await db.collection('posts').where('tags', 'array-contains', tag).limit(80).get();
    const posts = qs.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt);
    posts.forEach(p => { POSTS[p.id] = p; });
    await getUsers(posts.map(p => p.author));
    box.innerHTML = `<div class="sec-title">#${esc(tag)} · ${posts.length} ta post</div>` + (posts.length ? posts.map(p => postHtml(p)).join('') : emptyHtml('hash', 'Bu teg bilan post yo\'q', 'Birinchi bo\'lib yozing!', `<button class="btn btn-primary" style="margin-top:14px" data-act="compose-tag" data-tag="${esc(tag)}">#${esc(tag)} bilan yozish</button>`));
    hydrateLikes(posts.map(p => p.id)); hydrateVotes(posts.map(p => p.id));
  } catch (e) { box.innerHTML = emptyHtml('wifiOff', 'Yuklanmadi', ''); }
}
async function searchTopic(t, box) {
  const f = IT_FIELD_MAP[t];
  box.innerHTML = '<div class="skel-row" style="height:120px"></div>';
  try {
    const qs = await db.collection('posts').where('topic', '==', t).limit(80).get();
    const posts = qs.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt);
    posts.forEach(p => { POSTS[p.id] = p; });
    await getUsers(posts.map(p => p.author));
    box.innerHTML = `<div class="sec-title">${f ? fieldIcon(f.id) + ' ' + esc(f.n) : esc(t)} · ${posts.length} ta post <button class="btn btn-ghost btn-sm" style="margin-left:8px" data-act="nav" data-tab="search">Tozalash</button></div>` + (posts.length ? posts.map(p => postHtml(p)).join('') : emptyHtml('hash', "Bu mavzuda post yo'q", "Birinchi bo'lib yozing!", `<button class="btn btn-primary" style="margin-top:14px" data-act="compose-topic" data-t="${esc(t)}">Yozish</button>`));
    hydrateLikes(posts.map(p => p.id)); hydrateVotes(posts.map(p => p.id));
  } catch (e) { box.innerHTML = emptyHtml('wifiOff', 'Yuklanmadi', ''); }
}
act('compose-topic', (el) => openComposer({ topic: el.dataset.t }));
act('compose-tag', (el) => openComposer({ text: ' #' + el.dataset.tag }));
function userCardHtml(u) {
  const following = S.following.has(u.username);
  return `<div class="ucard">${avatar(u, 'lg')}
    <div class="meta" data-act="user" data-u="${esc(u.username)}"><div>${nameHtml(u)}</div><div class="uname">@${esc(handleOf(u))}${fieldLabel(u) ? ' · ' + esc(fieldLabel(u)) : ''}</div>
      ${u.bio ? `<div class="bio-s">${esc(u.bio)}</div>` : ''}<div class="fol">${fmtNum(u.followersCount || 0)} obunachi</div></div>
    ${u.username !== S.me.username ? `<button class="btn btn-sm ${following ? 'following' : 'btn-primary'}" data-act="follow" data-u="${esc(u.username)}">${following ? "Obunadasiz" : "Obuna bo'lish"}</button>` : ''}
  </div>`;
}
