/* =====================================================================
   Forum — faollik: like, javob, obuna, eslatma bildirishnomalari
   notifications/{username}/items/{id} = { type, from, postId?, snip?, ts, read }
   ===================================================================== */
const ACT = { items: [], first: true, filter: 'all', seenPostIds: new Set() };

function sendNotif(to, data, docId) {
  if (!to || !S.me || to === S.me.username) return;
  const col = db.collection('notifications').doc(to).collection('items');
  const ref = docId ? col.doc(docId) : col.doc();
  ref.set({ ...data, from: S.me.username, ts: now(), read: false }).catch(() => {});
}

function startActivityListener() {
  db.collection('notifications').doc(S.me.username).collection('items').orderBy('ts', 'desc').limit(80).onSnapshot(async (qs) => {
    const items = qs.docs.map(d => ({ id: d.id, ...d.data() }));
    await getUsers(items.map(i => i.from));
    const fresh = qs.docChanges().filter(c => c.type === 'added').map(c => ({ id: c.doc.id, ...c.doc.data() }));
    if (!ACT.first && getPrefs().notifAct) {
      fresh.filter(i => !i.read && now() - i.ts < 120000).slice(0, 3).forEach(i => {
        const u = S.users[i.from];
        notify({ title: u ? u.name : '@' + i.from, body: actText(i, true), route: i.postId ? { type: 'post', id: i.postId } : { type: 'u', id: i.from }, kind: 'notif' });
      });
    }
    ACT.first = false;
    ACT.items = items;
    const unread = items.filter(i => !i.read).length;
    $('#actDot').classList.toggle('hidden', !unread);
    if (S.tab === 'activity') renderActivityList();
  }, (e) => console.warn('activity', e));
}

/* obuna bo'lganlarning yangi postlari haqida bildirishnoma */
function startNewPostsListener() {
  let first = true;
  db.collection('posts').orderBy('createdAt', 'desc').limit(8).onSnapshot(async (qs) => {
    const mode = getPrefs().notifPost;
    qs.docChanges().forEach(async (ch) => {
      if (ch.type !== 'added') return;
      const p = { id: ch.doc.id, ...ch.doc.data() };
      if (first || ACT.seenPostIds.has(p.id)) { ACT.seenPostIds.add(p.id); return; }
      ACT.seenPostIds.add(p.id);
      if (p.author === S.me.username || now() - p.createdAt > 120000) return;
      if (mode === 'off' || (mode === 'following' && !S.following.has(p.author))) return;
      const u = await getUser(p.author);
      notify({ title: `${u ? u.name : '@' + p.author} yangi post joyladi`, body: (p.text || '🖼 Rasm').slice(0, 120), route: { type: 'post', id: p.id }, kind: 'post' });
    });
    first = false;
  }, () => {});
}

function actText(i, plain) {
  switch (i.type) {
    case 'like': return 'postingizni yoqtirdi' + (plain && i.snip ? ': ' + i.snip : '');
    case 'reply': return 'postingizga javob yozdi' + (plain && i.snip ? ': ' + i.snip : '');
    case 'mention': return 'sizni eslatib o\'tdi' + (plain && i.snip ? ': ' + i.snip : '');
    case 'follow': return 'sizga obuna bo\'ldi';
    case 'system': return i.snip || 'tizim xabari';
    default: return 'yangi faollik';
  }
}
const ACT_ICON = { like: 'heartFill', reply: 'reply', mention: 'at', follow: 'userPlus', system: 'gift' };

registerView('activity', {
  title: () => 'Faollik',
  render(_p, view) {
    view.innerHTML = `<div class="col"><div class="vhead"><h1>Faollik</h1><div class="spacer"></div><button class="btn btn-soft btn-sm" data-act="act-readall">${ico('checks')}Hammasini o'qilgan qilish</button></div>
      <div class="tabs" id="actTabs">${[['all', 'Hammasi'], ['follow', 'Obunalar'], ['reply', 'Javoblar'], ['like', 'Yoqtirishlar'], ['mention', 'Eslatmalar']].map(([k, t]) => `<button data-act="act-filter" data-f="${k}" class="${ACT.filter === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div id="actList"></div></div>`;
    renderActivityList();
    setTimeout(markActivityRead, 1500);
  }
});
act('act-filter', (el) => { ACT.filter = el.dataset.f; $$('#actTabs button').forEach(b => b.classList.toggle('on', b === el)); renderActivityList(); });
act('act-readall', () => markActivityRead(true));
function renderActivityList() {
  const box = $('#actList'); if (!box) return;
  let items = ACT.items;
  if (ACT.filter !== 'all') items = items.filter(i => i.type === ACT.filter);
  if (!items.length) { box.innerHTML = emptyHtml('heart', "Hozircha faollik yo'q", "Post yozing va odamlarga obuna bo'ling — yoqtirishlar, javoblar va obunalar shu yerda chiqadi."); return; }
  box.innerHTML = items.map(i => {
    const u = S.users[i.from] || { username: i.from, name: i.from };
    return `<div class="act ${i.read ? '' : 'unread'}" data-act="act-open" data-id="${esc(i.id)}">
      <div class="av-wrap">${avatar(u, '', { noLink: true })}<span class="act-badge ${esc(i.type)}">${ico(ACT_ICON[i.type] || 'bell')}</span></div>
      <div class="body"><div class="txt"><b>${esc(u.name)}</b> ${esc(actText(i))}</div>${i.snip && i.type !== 'system' ? `<div class="snip">${esc(i.snip)}</div>` : ''}</div>
      <span class="when">${timeAgo(i.ts)}</span>
      ${i.type === 'follow' && !S.following.has(i.from) ? `<button class="btn btn-primary btn-sm" data-act="follow" data-u="${esc(i.from)}">Javoban obuna</button>` : ''}
    </div>`;
  }).join('');
}
act('act-open', (el) => {
  const i = ACT.items.find(x => x.id === el.dataset.id); if (!i) return;
  if (i.type === 'system') go('premium');
  else if (i.postId) go('post', i.postId);
  else go('profile', i.from);
});
async function markActivityRead(all) {
  const unread = ACT.items.filter(i => !i.read).slice(0, 100);
  if (!unread.length) return;
  const b = db.batch();
  unread.forEach(i => b.update(db.collection('notifications').doc(S.me.username).collection('items').doc(i.id), { read: true }));
  try { await b.commit(); if (all) toast("Hammasi o'qildi", '', 'ok'); } catch (e) {}
}
