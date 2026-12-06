/* =====================================================================
   Forum — xabarlar (Telegram uslubida): shaxsiy chatlar va guruhlar
   DM:     chats/{a__b}            + /messages
   Guruh:  groups/{id} = { id, name, bio, avatar, owner, admins[], members[],
                           lastMessage, lastTs, lastFrom, unread{}, typing{}, pinned }
                                   + /messages
   message = { from, type:'text'|'image'|'voice'|'video'|'file'|'audio'|'poll'|'location'|'contact'|'gift'|'call'|'system',
               content, ts, replyTo?, editedAt?, reactions?, fwd?, wave?, dur?, postShare?, call?,
               file?{name,size,mime}, poll?{q,opts[],multi,anon}, pv?{user:[i]}, loc?{lat,lng,label,approx},
               contact?, gift?{iid,gift,anon,msg} }
   Emoji'lar faqat SVG rasm sifatida chiqadi (emojiImg / twemoji).
   ===================================================================== */
const REACTIONS = [['heart', '\u2764\ufe0f'], ['like', '\ud83d\udc4d'], ['lol', '\ud83d\ude02'], ['fire', '\ud83d\udd25'], ['wow', '\ud83d\ude2e'], ['sad', '\ud83d\ude22'], ['pray', '\ud83e\udd32'], ['ok', '\ud83d\udc4c'], ['clap', '\ud83d\udc4f'], ['party', '\ud83c\udf89'], ['hundred', '\ud83d\udcaf'], ['eyes', '\ud83d\udc40']];
const REACT_MAP = Object.fromEntries(REACTIONS);
function reactImg(k) { return emojiImg(REACT_MAP[k] || '', 'r-emo'); }
function allowedReacts() {
  const g = activeGroup();
  if (!g || !g.reactions || g.reactions === 'all') return REACTIONS;
  if (g.reactions === 'none') return [];
  return REACTIONS.filter(([k]) => (g.reactSet || []).includes(k));
}
const CHAT = {
  dmRows: [], groupRows: [], rows: [], lastTsMap: {}, firstDm: true, firstGroup: true,
  active: null,            // { type:'dm'|'group', id }
  unsubMsgs: null, unsubDoc: null, unsubPres: null,
  msgs: [], seenIds: new Set(), limit: 80, doc: {},
  other: { online: false, ts: 0, typing: 0, seen: 0 },
  replyTo: null, editing: null, rec: null, filter: '', typingSentAt: 0, lastSent: {}
};
const isGroupKey = (k) => typeof k === 'string' && k.startsWith('g:');
function activeRef() {
  if (!CHAT.active) return null;
  return CHAT.active.type === 'group' ? db.collection('groups').doc(CHAT.active.id) : db.collection('chats').doc(pairKey(S.me.username, CHAT.active.id));
}
function activeGroup() { return CHAT.active && CHAT.active.type === 'group' ? CHAT.doc : null; }
function isGroupAdmin(g, u) { u = u || S.me.username; return !!g && (g.owner === u || (g.admins || []).includes(u)); }

/* ---------------- global tinglovchilar ---------------- */
function startChatsListener() {
  db.collection('chats').where('participants', 'array-contains', S.me.username).onSnapshot(async (qs) => {
    const rows = [], others = [];
    qs.forEach(d => {
      const c = d.data();
      const other = (c.participants || []).find(p => p !== S.me.username);
      if (!other) return;
      others.push(other);
      rows.push({ type: 'dm', key: d.id, id: other, c, unread: (c.unread && c.unread[S.me.username]) || 0 });
    });
    await getUsers(others);
    notifyNewRows(rows, CHAT.firstDm);
    CHAT.firstDm = false; CHAT.dmRows = rows; mergeRows();
  }, (e) => console.warn('chats', e));
  db.collection('groups').where('members', 'array-contains', S.me.username).onSnapshot(async (qs) => {
    const rows = [];
    qs.forEach(d => { const g = { id: d.id, ...d.data() }; rows.push({ type: 'group', key: 'g:' + d.id, id: d.id, c: g, unread: (g.unread && g.unread[S.me.username]) || 0 }); });
    notifyNewRows(rows, CHAT.firstGroup);
    CHAT.firstGroup = false; CHAT.groupRows = rows; mergeRows();
    if (activeGroup()) { const r = rows.find(x => x.id === CHAT.active.id); if (!r) { toast("Siz guruhdan chiqarildingiz", '', 'err'); CHAT.active = null; if (S.tab === 'messages') renderChatEmpty(); } }
  }, (e) => console.warn('groups', e));
}
function notifyNewRows(rows, first) {
  rows.forEach(r => {
    const prev = CHAT.lastTsMap[r.key];
    CHAT.lastTsMap[r.key] = r.c.lastTs || 0;
    if (first || !r.c.lastTs || r.c.lastFrom === S.me.username) return;
    if (prev !== undefined && r.c.lastTs <= prev) return;
    const viewing = S.tab === 'messages' && CHAT.active && CHAT.active.id === r.id && S.focused && document.hasFocus();
    if (viewing || !getPrefs().notifMsg || isChatMuted(r.key)) return;
    if (r.type === 'dm') {
      const u = S.users[r.id];
      notify({ title: u ? u.name : '@' + r.id, body: r.c.lastMessage || 'Yangi xabar', route: { type: 'chat', id: r.id }, kind: 'msg' });
    } else {
      const u = S.users[r.c.lastFrom];
      notify({ title: r.c.name || 'Guruh', body: `${u ? u.name.split(' ')[0] : r.c.lastFrom || ''}: ${r.c.lastMessage || 'Yangi xabar'}`, route: { type: 'group', id: r.id }, kind: 'msg' });
    }
  });
}
function mergeRows() {
  CHAT.rows = [...CHAT.dmRows, ...CHAT.groupRows].sort((a, b) => (b.c.lastTs || 0) - (a.c.lastTs || 0));
  const total = CHAT.rows.reduce((s, r) => s + (isChatMuted(r.key) ? 0 : r.unread), 0) + (typeof forumUnread === 'function' ? forumUnread() : 0);
  const cnt = $('#msgCnt');
  cnt.textContent = total > 99 ? '99+' : total; cnt.classList.toggle('hidden', !total);
  updateBadge(total);
  if (S.tab === 'messages') renderChatRows();
}

/* ---------------- ko'rinish ---------------- */
registerView('messages', {
  title: () => 'Xabarlar',
  wide: true,
  leave() { stopActiveChat(); },
  render(param, view) {
    if (!view.querySelector('.msgr')) {
      view.innerHTML = `<div class="msgr">
        <div class="msgr-list">
          <div class="msgr-list-head"><div class="row"><h1>Xabarlar</h1><div class="grow"></div>
            <button class="icon-btn" data-act="msgr-new" title="Yangi">${ico('edit')}</button></div>
            <div class="msgr-search">${ico('search')}<input id="chatFilter" placeholder="Suhbat, guruh yoki odam qidirish" spellcheck="false"></div></div>
          <div class="msgr-rows" id="chatRows"></div>
        </div>
        <div class="chat" id="chatPane"></div>
      </div>`;
      $('#chatFilter').addEventListener('input', debounce((e) => { CHAT.filter = e.target.value.trim().toLowerCase(); renderChatRows(); }, 150));
    }
    renderChatRows();
    if (param && typeof param === 'object') openChat(param.type, param.id);
    else if (param) openChat('dm', param);
    else if (CHAT.active && CHAT.active.type === 'forum') openForumChat();
    else if (CHAT.active) openChat(CHAT.active.type, CHAT.active.id, true);
    else renderChatEmpty();
  }
});
function renderChatEmpty() {
  const pane = $('#chatPane'); if (!pane) return;
  pane.innerHTML = `<div class="chat-empty"><div class="big-ico">${ico('chat')}</div><h3>Xabarlaringiz</h3><p>Do'stlaringiz va hamkasblaringizga yozing, guruh oching, qo'ng'iroq qiling.</p>
    <div class="row gap"><button class="btn btn-primary" data-act="new-chat">${ico('edit')}Yangi xabar</button><button class="btn btn-soft" data-act="new-group">${ico('users')}Guruh ochish</button></div></div>`;
}
function rowTitle(r) { return r.type === 'dm' ? (S.users[r.id] || { name: r.id }).name : (r.c.name || 'Guruh'); }
function groupAvatar(g, size) {
  const src = safeUrl(g && g.avatar);
  return `<div class="av ${size || ''} grp">${src ? `<img src="${esc(src)}" alt="">` : `<div class="av-in">${esc(initials(g ? g.name : 'G'))}</div>`}<span class="grp-badge">${ico('users')}</span></div>`;
}
async function renderChatRows() {
  const box = $('#chatRows'); if (!box) return;
  const f = CHAT.filter;
  let rows = CHAT.rows;
  if (f) rows = rows.filter(r => rowTitle(r).toLowerCase().includes(f) || (r.type === 'dm' && r.id.includes(f)));
  let tyExp = 0;
  let html = (!f && typeof forumRowHtml === 'function' ? forumRowHtml() : '') + rows.map(r => {
    const on = CHAT.active && CHAT.active.id === r.id && CHAT.active.type === r.type;
    const mineLast = r.c.lastFrom === S.me.username;
    let typing = '';
    if (r.c.typing) {
      const live = Object.entries(r.c.typing).filter(([u, ts]) => u !== S.me.username && ts && now() - ts < TYPING_TTL);
      const t = live.map(([u]) => u);
      live.forEach(([, ts]) => { const e = ts + TYPING_TTL; if (!tyExp || e < tyExp) tyExp = e; });
      if (t.length) typing = r.type === 'dm' ? 'yozmoqda' : `${(S.users[t[0]] || { name: t[0] }).name.split(' ')[0]} yozmoqda`;
    }
    const seen = r.type === 'dm' && mineLast && r.c.seen && r.c.seen[r.id] >= (r.c.lastTs || 0);
    const who = r.type === 'group' && r.c.lastFrom && !mineLast ? `<b class="who">${esc((S.users[r.c.lastFrom] || { name: r.c.lastFrom }).name.split(' ')[0])}:</b> ` : '';
    const av = r.type === 'dm' ? avatar(S.users[r.id] || { username: r.id, name: r.id }, '', { noLink: true }) : groupAvatar(r.c);
    const nm = r.type === 'dm' ? nameHtml(S.users[r.id] || { username: r.id, name: r.id }, { noBadgeLink: true }) : `<span class="name-wrap"><span class="nm">${esc(r.c.name || 'Guruh')}</span></span>`;
    const muted = isChatMuted(r.key);
    return `<div class="crow ${on ? 'on' : ''} ${muted ? 'muted' : ''}" data-act="open-chat" data-t="${r.type}" data-u="${esc(r.id)}">
      ${av}
      <div class="meta"><div class="top">${nm}${muted ? ico('bellOff', 'mute-i') : ''}<span class="when">${r.c.lastTs ? (now() - r.c.lastTs < 86400000 ? fmtTime(r.c.lastTs) : fmtDate(r.c.lastTs)) : ''}</span></div>
        <div class="last">${mineLast && !typing ? ico(seen ? 'checks' : 'check', 'tk' + (seen ? '' : ' unseen')) : ''}${typing ? `<span class="typing"><span class="typing-dots"><i></i><i></i><i></i></span>${esc(typing)}</span>` : `<span>${who}${esc(r.c.lastMessage || (r.type === 'group' ? 'Guruh yaratildi' : 'Suhbat boshlandi'))}</span>`}
        ${r.unread && !on ? `<span class="badge">${r.unread > 99 ? '99+' : r.unread}</span>` : ''}</div></div></div>`;
  }).join('');
  if (f) {
    try {
      const all = await loadAllUsers();
      const have = new Set(CHAT.dmRows.map(r => r.id));
      const more = all.filter(u => u.username !== S.me.username && !have.has(u.username) && !(S.blockedBy && S.blockedBy.has(u.username)) && (u.username.includes(f) || (u.handle || '').includes(f) || (u.name || '').toLowerCase().includes(f))).slice(0, 12);
      await ensurePerks(more.map(u => u.username));
      if (more.length) html += `<div class="sec-title" style="margin:14px 10px 6px;font-size:.85em;color:var(--muted)">Yangi suhbat</div>` + more.map(u => `<div class="crow" data-act="open-chat" data-t="dm" data-u="${esc(u.username)}">${avatar(u, '', { noLink: true })}<div class="meta"><div class="top">${nameHtml(u, { noBadgeLink: true })}</div><div class="last"><span>@${esc(handleOf(u))}${fieldLabel(u) ? ' · ' + esc(fieldLabel(u)) : ''}</span></div></div></div>`).join('');
    } catch (e) {}
    // ommaviy guruhlar (@manzil bo'yicha)
    try {
      const hq = normQ(f).replace(/[^a-z0-9_]/g, '');
      if (hq.length >= 2) {
        const FP = firebase.firestore.FieldPath.documentId();
        const hs = await db.collection('groupHandles').where(FP, '>=', hq).where(FP, '<', hq + '\uf8ff').limit(6).get();
        const mine = new Set(CHAT.groupRows.map(r => r.id));
        const L = hs.docs.map(d => ({ h: d.id, ...d.data() })).filter(x => !mine.has(x.g));
        if (L.length) html += `<div class="sec-title" style="margin:14px 10px 6px;font-size:.85em;color:var(--muted)">Ommaviy guruhlar</div>` + L.map(x => `<div class="crow" data-act="open-handle" data-h="${esc(x.h)}">${groupAvatar(x)}<div class="meta"><div class="top"><span class="name-wrap"><span class="nm">${esc(x.name || x.h)}</span></span></div><div class="last"><span>@${esc(x.h)}</span></div></div></div>`).join('');
      }
    } catch (e) {}
  }
  if (!html) html = `<div class="empty" style="padding:40px 10px">${ico('chat')}<h3>${f ? 'Topilmadi' : "Suhbatlar yo'q"}</h3><p>${f ? '' : "Biror profilga kirib “Xabar” tugmasini bosing yoki guruh oching."}</p></div>`;
  patchHtml(box, html);
  // "yozmoqda" muddati tugaganda ro'yxat o'zi yangilanadi (yangi xabar kelmasa ham)
  clearTimeout(CHAT.rowTyT);
  if (tyExp) CHAT.rowTyT = setTimeout(renderChatRows, Math.max(300, tyExp - now() + 60));
}
act('open-chat', (el) => { const t = el.dataset.t || 'dm'; if (S.tab !== 'messages') go('messages', { type: t, id: el.dataset.u }); else openChat(t, el.dataset.u); });
act('dm', (el) => go('messages', { type: 'dm', id: el.dataset.u }));
act('new-chat', async () => { const u = await openPeoplePicker({ title: 'Yangi xabar', multi: false }); if (u) openChat('dm', u); });
act('open-handle', (el) => openGroupByHandle(el.dataset.h));
act('msgr-new', (el) => showMenu(el, [
  { icon: 'edit', label: 'Yangi xabar', fn: () => ACTIONS['new-chat']() },
  { icon: 'users', label: 'Yangi guruh', fn: () => ACTIONS['new-group']() },
  { icon: 'link', label: "Havola orqali qo'shilish", fn: () => ACTIONS['join-code']() }
]));

/* ---------------- suhbatni ochish ---------------- */
function stopActiveChat() {
  [CHAT.unsubMsgs, CHAT.unsubDoc, CHAT.unsubPres].forEach(f => f && f());
  CHAT.unsubMsgs = CHAT.unsubDoc = CHAT.unsubPres = null;
  clearInterval(CHAT.statusTimer);
  if (CHAT.rec) stopRecording(true);
  pauseAllVoice();
}
async function openChat(type, id, force) {
  if (!id || (type === 'dm' && id === S.me.username)) return;
  if (!force && CHAT.active && CHAT.active.type === type && CHAT.active.id === id && CHAT.unsubMsgs) { renderChatRows(); return; }
  stopActiveChat();
  CHAT.active = { type, id }; CHAT.msgs = []; CHAT.seenIds = new Set(); CHAT.limit = 80; CHAT.doc = {};
  CHAT.replyTo = null; CHAT.editing = null; CHAT.other = { online: false, ts: 0, typing: 0, seen: 0 };
  S.param = { type, id };
  renderChatRows();
  const pane = $('#chatPane');
  let headAv, headName, headSub, headBtns;
  if (type === 'dm') {
    const u = await getUser(id); await ensurePerks([id]);
    if (!CHAT.active || CHAT.active.id !== id) return;
    if (!u) { pane.innerHTML = `<div class="chat-empty"><h3>Foydalanuvchi topilmadi</h3></div>`; return; }
    headAv = avatar(u, '', { noLink: true }); headName = nameHtml(u); headSub = `@${esc(handleOf(id))}`;
    headBtns = `<button class="icon-btn" data-act="call" data-video="0" title="Ovozli qo'ng'iroq">${ico('phone')}</button>
      <button class="icon-btn" data-act="call" data-video="1" title="Video qo'ng'iroq">${ico('video')}</button>
      <button class="icon-btn" data-act="user" data-u="${esc(id)}" title="Profil">${ico('user')}</button>`;
  } else {
    const snap = await db.collection('groups').doc(id).get().catch(() => null);
    if (!snap || !snap.exists) { pane.innerHTML = `<div class="chat-empty"><h3>Guruh topilmadi</h3></div>`; return; }
    CHAT.doc = { id, ...snap.data() };
    await getUsers(CHAT.doc.members || []);
    headAv = groupAvatar(CHAT.doc); headName = `<span class="name-wrap"><span class="nm">${esc(CHAT.doc.name)}</span></span>`; headSub = `${(CHAT.doc.members || []).length} a'zo`;
    headBtns = `<button class="icon-btn" data-act="gcall-start" data-video="0" title="Ovozli chat">${ico('phone')}</button>
      <button class="icon-btn" data-act="gcall-start" data-video="1" title="Video chat">${ico('video')}</button>
      <button class="icon-btn" data-act="group-info" title="Guruh ma'lumoti">${ico('info')}</button>`;
  }
  pane.innerHTML = `
    <div class="chat-head">${headAv}
      <div class="meta" data-act="${type === 'dm' ? 'user' : 'group-info'}" data-u="${esc(id)}"><div>${headName}</div><div class="st" id="chatSt">${headSub}</div></div>
      ${headBtns}
      <button class="icon-btn" data-act="chat-menu" title="Ko'proq">${ico('dots')}</button>
    </div>
    <div id="gcallBar"></div><div id="pinBar"></div>
    <div class="chat-msgs chat-bg-pattern" id="chatMsgs"><div class="load-more"><span class="spinner"></span></div></div>
    <div class="chat-input">
      <div id="replyBar"></div><div id="mentionPop"></div>
      <div class="ci-locked hidden" id="ciLocked"></div>
      <div class="ci-row" id="ciRow">
        <button class="icon-btn" id="ciAttach" title="Biriktirish">${ico('clip')}</button>
        <textarea id="ciText" rows="1" placeholder="${type === 'group' ? 'Guruhga yozing…' : 'Xabar yozing…'}" maxlength="4000"></textarea>
        <button class="icon-btn" id="ciEmoji" title="Emoji">${ico('smile')}</button>
        <button class="ci-send" id="ciSend" title="Ovozli xabar">${ico('mic')}</button>
      </div>
    </div>`;
  bindComposer();
  const ref = activeRef();
  if (type === 'dm') {
    try { await ref.set({ participants: [S.me.username, id].sort() }, { merge: true }); } catch (e) { console.warn(e); }
    if (!CHAT.active || CHAT.active.id !== id) return;
    CHAT.unsubPres = db.collection('presence').doc(id).onSnapshot(s => {
      const p = s.data();
      CHAT.other.online = !!(p && p.online && now() - p.ts < 45000);
      CHAT.other.ts = p ? p.ts : 0;
      renderChatStatus();
    }, () => {});
  }
  if (type === 'dm' && typeof renderGroupCallBar === 'function') renderGroupCallBar();
  CHAT.unsubDoc = ref.onSnapshot(s => {
    const d = s.data() || {};
    if (type === 'group') {
      const prevHist = CHAT.doc.history, prevJoin = (CHAT.doc.joinedAt || {})[S.me.username];
      CHAT.doc = { id, ...d };
      renderComposerLock();
      if (typeof renderGroupCallBar === 'function') renderGroupCallBar();
      if (CHAT.unsubMsgs && (prevHist !== d.history || prevJoin !== (d.joinedAt || {})[S.me.username])) subscribeMessages();
    }
    else {
      CHAT.doc = d;
      CHAT.other.typing = (d.typing && d.typing[id]) || 0;
      const seen = (d.seen && d.seen[id]) || 0;
      if (seen !== CHAT.other.seen) { CHAT.other.seen = seen; updateTicks(); }
    }
    renderPinBar(); renderChatStatus();
  }, () => {});
  CHAT.statusTimer = setInterval(renderChatStatus, 1000);
  subscribeMessages();
}
function bindComposer() {
  const ta = $('#ciText');
  const upd = () => { if (!CHAT.rec) $('#ciSend').innerHTML = ta.value.trim() || CHAT.editing ? ico(CHAT.editing ? 'check' : 'sendFill') : ico('mic'); };
  ta.addEventListener('input', () => { autoGrow(ta); upd(); sendTyping(); mentionSuggest(ta); });
  ta.addEventListener('keydown', (e) => {
    if (mentionKey(e, ta)) return;
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendCurrent(); }
    if (e.key === 'Escape' && (CHAT.replyTo || CHAT.editing)) { CHAT.replyTo = null; if (CHAT.editing) { CHAT.editing = null; ta.value = ''; } renderReplyBar(); upd(); }
    if (e.key === 'ArrowUp' && !ta.value) { const last = [...CHAT.msgs].reverse().find(m => m.from === S.me.username && m.type === 'text'); if (last) startEdit(last.id); }
  });
  ta.addEventListener('paste', (e) => {
    const files = Array.from(e.clipboardData.files || []);
    if (files.length) { e.preventDefault(); sendFiles(files.slice(0, 10)); }
  });
  const pane = $('#chatPane');
  pane.ondragover = (e) => e.preventDefault();
  pane.ondrop = (e) => { e.preventDefault(); const fl = Array.from(e.dataTransfer.files || []); if (fl.length) sendFiles(fl.slice(0, 10)); };
  $('#ciSend').addEventListener('click', () => {
    if (CHAT.rec) return stopRecording(false);
    if (ta.value.trim() || CHAT.editing) return sendCurrent();
    startRecording();
  });
  $('#ciEmoji').addEventListener('click', (e) => { e.stopPropagation(); emojiPicker(e.currentTarget, (em) => insertAtCursor(ta, em)); });
  $('#ciAttach').addEventListener('click', (e) => { e.stopPropagation(); openAttachMenu(e.currentTarget); });
  CHAT.updSendIcon = upd;
  renderComposerLock();
  setTimeout(() => ta.focus(), 50);
}
function subscribeMessages() {
  if (CHAT.unsubMsgs) CHAT.unsubMsgs();
  let first = true;
  const key = CHAT.active.type + ':' + CHAT.active.id;
  let q = activeRef().collection('messages');
  const jt = CHAT.active.type === 'group' ? groupJoinTs(CHAT.doc) : 0;
  if (jt) q = q.where('ts', '>=', jt);
  CHAT.unsubMsgs = q.orderBy('ts', 'asc').limitToLast(CHAT.limit).onSnapshot(async qs => {
    if (!CHAT.active || CHAT.active.type + ':' + CHAT.active.id !== key) return;
    const box = $('#chatMsgs'); if (!box) return;
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
    const prevH = box.scrollHeight, prevTop = box.scrollTop;
    const wasFirst = first;
    const cleared = ((CHAT.doc && CHAT.doc.cleared) || {})[S.me.username] || 0;
    CHAT.msgs = qs.docs.map(d => ({ id: d.id, ...d.data() })).filter(m => m.ts > cleared);
    if (CHAT.active.type === 'group') await getUsers([...new Set(CHAT.msgs.map(m => m.from))]);
    const newIds = new Set();
    CHAT.msgs.forEach(m => { if (!CHAT.seenIds.has(m.id)) { if (!wasFirst) newIds.add(m.id); CHAT.seenIds.add(m.id); } });
    renderMessages(newIds, qs.docs.length >= CHAT.limit);
    const lastMine = CHAT.msgs.length && CHAT.msgs[CHAT.msgs.length - 1].from === S.me.username && newIds.size;
    if (wasFirst || nearBottom || lastMine) box.scrollTop = box.scrollHeight;
    else if (CHAT.loadingOlder) box.scrollTop = prevTop + (box.scrollHeight - prevH);
    CHAT.loadingOlder = false;
    first = false;
    markSeen();
  }, (e) => { console.warn(e); const b = $('#chatMsgs'); if (b) b.innerHTML = '<div class="empty">Xabarlar yuklanmadi</div>'; });
}
function markSeen() {
  if (!CHAT.active || !(S.focused && document.hasFocus()) || S.tab !== 'messages') return;
  const row = CHAT.rows.find(r => r.type === CHAT.active.type && r.id === CHAT.active.id);
  if (CHAT.active.type === 'dm') {
    if (row && !row.unread && row.c.seen && row.c.seen[S.me.username] >= (row.c.lastTs || 0)) return;
    activeRef().set({ unread: { [S.me.username]: 0 }, seen: { [S.me.username]: now() } }, { merge: true }).catch(() => {});
  } else {
    if (row && !row.unread) return;
    activeRef().update({ ['unread.' + S.me.username]: 0 }).catch(() => {});
  }
}
const TYPING_TTL = 5500; // "yozmoqda" shuncha vaqt ko'rinib turadi (tarmoq kechikishida miltillamasligi uchun)
/* Holat qatori faqat matn o'zgarganda yangilanadi — "yozmoqda" nuqtalari uzluksiz, silliq aylanadi */
function setChatStatus(el, html, on) {
  const cls = 'st' + (on ? ' on' : '');
  if (el._h === html && el.className === cls) return;
  const was = el._h;
  el._h = html; el.className = cls; el.innerHTML = html;
  if (was !== undefined && el.animate) el.animate([{ opacity: 0, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
}
function renderChatStatus() {
  const el = $('#chatSt'); if (!el || !CHAT.active) return;
  const dots = '<span class="typing-dots"><i></i><i></i><i></i></span>';
  if (CHAT.active.type === 'group') {
    const g = CHAT.doc || {};
    const t = Object.entries(g.typing || {}).filter(([u, ts]) => u !== S.me.username && ts && now() - ts < TYPING_TTL).map(([u]) => (S.users[u] || { name: u }).name.split(' ')[0]);
    if (t.length) setChatStatus(el, `${dots}${esc(t.slice(0, 2).join(', '))}${t.length > 2 ? ` va yana ${t.length - 2}` : ''} yozmoqda`, true);
    else setChatStatus(el, esc(`${(g.members || []).length} a'zo`), false);
    return;
  }
  const o = CHAT.other;
  if (o.typing && now() - o.typing < TYPING_TTL) return setChatStatus(el, `${dots}yozmoqda`, true);
  const online = o.online && now() - o.ts < 45000;
  setChatStatus(el, esc(online ? 'onlayn' : lastSeenText(o.ts)), online);
}
function lastSeenText(ts) {
  if (!ts) return 'yaqinda faol edi';
  const d = now() - ts;
  if (d < 60000) return 'hozirgina onlayn edi';
  if (d < 3600000) return Math.floor(d / 60000) + ' daqiqa oldin faol edi';
  if (d < 86400000) return 'bugun ' + fmtTime(ts) + ' da faol edi';
  return fmtDate(ts) + ' da faol edi';
}
function sendTyping() {
  if (!CHAT.active || now() - CHAT.typingSentAt < 2200) return;
  CHAT.typingSentAt = now();
  const ref = activeRef();
  if (CHAT.active.type === 'group') ref.update({ ['typing.' + S.me.username]: now() }).catch(() => {});
  else ref.set({ typing: { [S.me.username]: now() } }, { merge: true }).catch(() => {});
}
function renderPinBar() {
  const bar = $('#pinBar'); if (!bar) return;
  const p = CHAT.doc && CHAT.doc.pinned;
  if (!p || !p.id) { bar.innerHTML = ''; return; }
  bar.innerHTML = `<div class="pin-bar" data-act="jump-msg" data-id="${esc(p.id)}">${ico('pin')}<div class="grow"><b>Mahkamlangan xabar</b><span>${esc(p.text || '')}</span></div>
    <button class="icon-btn" data-act="unpin" title="Olib tashlash">${ico('close')}</button></div>`;
}

/* ---------------- xabarlarni chizish ---------------- */
function msgPreview(m) {
  if (!m) return '';
  if (m.type === 'image') return 'Rasm';
  if (m.type === 'voice') return 'Ovozli xabar';
  if (m.type === 'video') return 'Video';
  if (m.type === 'file') return 'Fayl: ' + ((m.file && m.file.name) || '');
  if (m.type === 'audio') return 'Audio: ' + ((m.file && m.file.name) || '');
  if (m.type === 'poll') return "So'rovnoma: " + ((m.poll && m.poll.q) || '');
  if (m.type === 'location') return 'Joylashuv';
  if (m.type === 'contact') return 'Kontakt: @' + (m.contact || '');
  if (m.type === 'gift') return "Sovg'a" + (m.gift && m.gift.name ? ': ' + m.gift.name : '');
  if (m.type === 'call') return m.call && m.call.video ? "Video qo'ng'iroq" : "Qo'ng'iroq";
  if (m.type === 'system') return m.content || '';
  if (m.postShare) return 'Post';
  return m.content || '';
}
function renderMessages(newIds, hasMore) {
  const box = $('#chatMsgs'); if (!box) return;
  const isGroup = CHAT.active.type === 'group';
  if (!CHAT.msgs.length) {
    const title = isGroup ? CHAT.doc.name : (S.users[CHAT.active.id] || { name: CHAT.active.id }).name;
    box.innerHTML = `<div class="chat-empty"><div class="big-ico big-ico-glow">${ico('hand')}</div><h3>Salom bering!</h3><p>${esc(title)} bilan suhbatni boshlang. Salomlashuv sovg'asi bilan boshlash yanada yoqimli.</p>
      <div class="row gap wrap" style="justify-content:center">${['Assalomu alaykum!', 'Salom!', 'Tanishganimdan xursandman'].map(t => `<button class="btn btn-soft btn-sm" data-act="quick-msg" data-t="${esc(t)}">${esc(t)}</button>`).join('')}
      ${!isGroup ? `<button class="btn btn-gold btn-sm" data-act="gift-salom">${ico('gift')}Salom sovg'asi</button>` : ''}</div></div>`;
    return;
  }
  let html = hasMore ? `<div class="load-more"><button class="btn btn-soft btn-sm" data-act="older-msgs">Oldingi xabarlar</button></div>` : '';
  let lastDay = '';
  CHAT.msgs.forEach((m, i) => {
    const day = new Date(m.ts).toDateString();
    if (day !== lastDay) { html += `<div class="day-sep">${esc(dayLabel(m.ts))}</div>`; lastDay = day; }
    if (m.type === 'system') {
      html += m.welcome ? `<div class="welcome-msg" data-mid="${esc(m.id)}"><div class="wm-ico">${ico('smile')}</div><div class="bubble-text">${richText(m.content || '')}</div></div>` : `<div class="sys-msg" data-mid="${esc(m.id)}">${esc(m.content || '')}</div>`;
      return;
    }
    const prev = CHAT.msgs[i - 1], next = CHAT.msgs[i + 1];
    const grpStart = !prev || prev.from !== m.from || m.ts - prev.ts > 300000 || prev.type === 'system' || new Date(prev.ts).toDateString() !== day;
    const grpEnd = !next || next.from !== m.from || next.ts - m.ts > 300000 || next.type === 'system' || new Date(next.ts).toDateString() !== day;
    html += msgHtml(m, { grpStart, grpEnd, isNew: newIds.has(m.id), isGroup });
  });
  // o'zgarmagan xabarlar joyida qoladi: rasm/video qayta yuklanmaydi, effektlar uzilmaydi
  if (box.querySelector('.chat-empty')) box.innerHTML = '';
  patchHtml(box, html);
  bindVoicePlayers(box);
}
function msgHtml(m, o) {
  const mine = m.from === S.me.username;
  const seen = mine && !o.isGroup && CHAT.other.seen >= m.ts;
  const reacts = m.reactions ? Object.entries(m.reactions).filter(([k, v]) => REACT_MAP[k] && v && v.length) : [];
  let body = '';
  const role = o.isGroup ? gRole(CHAT.doc, m.from) : '';
  const sender = o.isGroup && !mine && o.grpStart ? `<div class="snd"><span data-act="user" data-u="${esc(m.from)}">${nameHtml(S.users[m.from] || { username: m.from, name: m.from }, { noBadgeLink: true })}</span>${role ? `<small class="snd-role">${role === 'Egasi' ? 'egasi' : 'admin'}</small>` : ''}</div>` : '';
  if (m.fwd) body += `<div class="fwd">${ico('repost')}Yuborilgan · <b>${esc(m.fwd.name || m.fwd.from)}</b></div>`;
  if (m.replyTo) {
    const who = m.replyTo.from === S.me.username ? 'Siz' : (S.users[m.replyTo.from] ? S.users[m.replyTo.from].name : m.replyTo.from);
    body += `<div class="q" data-act="jump-msg" data-id="${esc(m.replyTo.id)}"><b>${esc(who)}</b><span>${esc(m.replyTo.text || '')}</span></div>`;
  }
  const url = safeUrl(m.content);
  let kind = 'txt';
  if (m.type === 'image' && url) { kind = 'media'; body += `<img class="b-img" src="${esc(url)}" alt="" data-act="msg-img" data-url="${esc(url)}" loading="lazy">`; }
  else if (m.type === 'voice' && url) { kind = 'voice'; body += voiceHtml(m, url); }
  else if (m.type === 'video' && url) { kind = 'media'; body += `<div class="b-video"><video src="${esc(url)}" preload="metadata" playsinline controls></video></div>`; }
  else if (m.type === 'call') { kind = 'call'; body += callMsgHtml(m, mine); }
  else if (m.type === 'file' && url) { kind = 'file'; body += fileRowHtml(m); }
  else if (m.type === 'audio' && url) { kind = 'file'; body += audioHtml(m, url); }
  else if (m.type === 'poll' && m.poll) { kind = 'poll'; body += chatPollHtml(m); }
  else if (m.type === 'location' && m.loc) { kind = 'media'; body += locationHtml(m); }
  else if (m.type === 'contact' && m.contact) { kind = 'contact'; body += contactHtml(m); }
  else if (m.type === 'gift' && m.gift) { kind = 'gift'; body += typeof giftMsgHtml === 'function' ? giftMsgHtml(m, mine) : ''; }
  else if (m.postShare && POSTS[m.postShare]) {
    const p = POSTS[m.postShare]; const pu = S.users[p.author];
    body += `<div class="q" data-act="open-post-id" data-id="${esc(p.id)}"><b>${esc(pu ? pu.name : p.author)}</b><span>${esc((p.text || 'Rasm').slice(0, 120))}</span></div>`;
  } else if (m.postShare) {
    body += `<div class="q" data-act="open-post-id" data-id="${esc(m.postShare)}"><b>Post</b><span>Ochish uchun bosing</span></div>`;
    hydrateSharedPost(m.postShare);
  }
  if (m.caption && (m.type === 'image' || m.type === 'video' || m.type === 'file')) body += `<div class="bubble-text">${richText(m.caption)}</div>`;
  if (m.type === 'text' && m.content && !(m.postShare && /^forum:\/\/post\//.test(m.content))) body += `<div class="bubble-text">${richText(m.content)}</div>`;
  body += `<span class="meta">${m.editedAt ? 'tahrirlangan · ' : ''}${fmtTime(m.ts)}${mine ? `<span class="tk ${seen ? 'seen' : ''}" data-ts="${m.ts}">${ico(seen ? 'checks' : 'check')}</span>` : ''}</span>`;
  const av = o.isGroup && !mine ? (o.grpEnd ? avatar(S.users[m.from] || { username: m.from, name: m.from }, 'sm') : '<span class="av-sp"></span>') : '';
  return `<div class="msg ${mine ? 'me' : 'them'} ${o.grpEnd ? 'grp-end' : 'mid'} ${o.isNew ? 'new' : ''} ${reacts.length ? 'has-react' : ''} k-${kind}" data-mid="${esc(m.id)}">
    ${av}<div class="bubble">${sender}${body}</div>
    ${reacts.length ? `<div class="reacts">${reacts.map(([k, v]) => `<span class="react-pill ${v.includes(S.me.username) ? 'mine' : ''}" data-act="react" data-id="${esc(m.id)}" data-r="${k}" title="${esc(v.join(', '))}">${reactImg(k)}${v.length > 1 ? `<small>${v.length}</small>` : ''}</span>`).join('')}</div>` : ''}
  </div>`;
}
function callMsgHtml(m, mine) {
  const c = m.call || {};
  const missed = c.status === 'missed' || c.status === 'rejected' || c.status === 'cancelled';
  const label = c.video ? 'Video qo\'ng\'iroq' : 'Ovozli qo\'ng\'iroq';
  const sub = missed ? (mine ? (c.status === 'rejected' ? 'Rad etildi' : 'Javob berilmadi') : 'Javobsiz qo\'ng\'iroq') : `${mine ? 'Chiquvchi' : 'Kiruvchi'} · ${fmtDur(c.dur || 0)}`;
  return `<div class="call-msg ${missed ? 'missed' : ''}"><span class="cm-ico">${ico(c.video ? 'video' : 'phone')}</span><div><b>${label}</b><span>${esc(sub)}</span></div>
    ${CHAT.active && CHAT.active.type === 'dm' ? `<button class="icon-btn" data-act="call" data-video="${c.video ? 1 : 0}" title="Qayta qo'ng'iroq">${ico(c.video ? 'video' : 'phone')}</button>` : ''}</div>`;
}
function fmtDur(s) { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
const SHARED_LOADING = new Set();
async function hydrateSharedPost(id) {
  if (SHARED_LOADING.has(id)) return; SHARED_LOADING.add(id);
  try { const s = await db.collection('posts').doc(id).get(); if (s.exists) { POSTS[id] = { id, ...s.data() }; await getUsers([POSTS[id].author]); renderMessages(new Set(), CHAT.msgs.length >= CHAT.limit); } } catch (e) {}
}
function updateTicks() {
  $$('#chatMsgs .tk').forEach(el => {
    const seen = CHAT.other.seen >= +el.dataset.ts;
    if (seen && !el.classList.contains('seen')) { el.classList.add('seen'); el.innerHTML = ico('checks'); }
  });
}

/* ---------------- ovozli xabar pleyeri (Telegram uslubida) ---------------- */
function fakeWave(id, n) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return Array.from({ length: n }, (_, i) => { h = (h * 1103515245 + 12345) >>> 0; return 6 + (h % 22) * (0.55 + 0.45 * Math.sin(i / 3)); }); }
function voiceHtml(m, url) {
  const wave = (Array.isArray(m.wave) && m.wave.length ? m.wave : fakeWave(m.id, 40)).slice(0, 48);
  const max = Math.max(...wave, 1);
  return `<div class="voice" data-src="${esc(url)}" data-dur="${m.dur || 0}">
    <button class="vp-btn">${ico('play')}</button>
    <div class="vp-main"><div class="vp-wave">${wave.map(v => `<i style="height:${Math.max(12, Math.round(v / max * 100))}%"></i>`).join('')}</div>
      <div class="vp-row"><span class="vp-time">${m.dur ? fmtDur(m.dur) : '0:00'}</span><button class="vp-speed">1x</button></div></div></div>`;
}
let VOICE_CUR = null;
function pauseAllVoice() { if (VOICE_CUR) { VOICE_CUR.audio.pause(); VOICE_CUR = null; } }
function bindVoicePlayers(root) {
  $$('.voice', root).forEach(el => {
    if (el._bound) return; el._bound = true;
    const bars = $$('.vp-wave i', el), btn = el.querySelector('.vp-btn'), time = el.querySelector('.vp-time'), spd = el.querySelector('.vp-speed');
    let audio = null, dur = +el.dataset.dur || 0;
    const paint = (frac) => { const n = Math.round(frac * bars.length); bars.forEach((b, i) => b.classList.toggle('on', i < n)); };
    const ensure = () => {
      if (audio) return audio;
      audio = new Audio(el.dataset.src); audio.preload = 'metadata';
      audio.addEventListener('loadedmetadata', () => {
        if (!isFinite(audio.duration)) { audio.currentTime = 1e7; audio.addEventListener('timeupdate', function fix() { audio.removeEventListener('timeupdate', fix); dur = dur || audio.duration; audio.currentTime = 0; }); }
        else dur = dur || audio.duration;
      });
      audio.addEventListener('timeupdate', () => { if (dur && isFinite(dur)) { paint(audio.currentTime / dur); time.textContent = fmtDur(audio.currentTime); } });
      audio.addEventListener('ended', () => { btn.innerHTML = ico('play'); el.classList.remove('playing'); paint(0); time.textContent = fmtDur(dur); VOICE_CUR = null; });
      return audio;
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const a = ensure();
      if (a.paused) { if (VOICE_CUR && VOICE_CUR.audio !== a) { VOICE_CUR.audio.pause(); VOICE_CUR.el.classList.remove('playing'); VOICE_CUR.el.querySelector('.vp-btn').innerHTML = ico('play'); } a.play().catch(() => toast('Ovoz ijro etilmadi', '', 'err')); btn.innerHTML = ico('pause'); el.classList.add('playing'); VOICE_CUR = { audio: a, el }; }
      else { a.pause(); btn.innerHTML = ico('play'); el.classList.remove('playing'); }
    });
    el.querySelector('.vp-wave').addEventListener('click', (e) => {
      e.stopPropagation();
      const a = ensure(); const r = e.currentTarget.getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      if (dur && isFinite(dur)) { a.currentTime = frac * dur; paint(frac); }
    });
    spd.addEventListener('click', (e) => {
      e.stopPropagation();
      const rates = [1, 1.5, 2]; const a = ensure(); const nx = rates[(rates.indexOf(a.playbackRate) + 1) % rates.length];
      a.playbackRate = nx; spd.textContent = nx + 'x';
    });
  });
}

/* ---------------- o'ng tugma menyusi (Telegram kabi) ---------------- */
document.addEventListener('contextmenu', (e) => {
  const msgEl = e.target.closest('#chatMsgs .msg');
  if (!msgEl) return;
  if (e.target.closest('a, .codeblock pre') && window.getSelection && String(window.getSelection())) return;
  e.preventDefault();
  openMsgMenu(msgEl.dataset.mid, e.clientX, e.clientY);
});
document.addEventListener('dblclick', (e) => {
  const msgEl = e.target.closest('#chatMsgs .msg');
  if (!msgEl || e.target.closest('.voice, video, img, a, .codeblock')) return;
  if (window.getSelection) window.getSelection().removeAllRanges();
  ACTIONS['msg-reply']({ dataset: { id: msgEl.dataset.mid } });
});
function openMsgMenu(id, x, y) {
  const m = CHAT.msgs.find(z => z.id === id); if (!m || m.type === 'system') return;
  closeMenus();
  const mine = m.from === S.me.username;
  const g = activeGroup();
  const canDel = mine || (g && gRight(g, 'del'));
  const canPin = !g || gCan(g, 'pin');
  const items = [
    ['reply', 'Javob berish', 'msg-reply'],
    m.type === 'text' ? ['copy', 'Nusxalash', 'msg-copy'] : null,
    mine && m.type === 'text' && !m.postShare && !m.fwd ? ['edit', 'Tahrirlash', 'msg-edit'] : null,
    m.type !== 'gift' ? ['repost', 'Yuborish', 'msg-forward'] : null,
    canPin ? ['pin', CHAT.doc.pinned && CHAT.doc.pinned.id === id ? 'Mahkamlashni olish' : 'Mahkamlash', 'msg-pin'] : null,
    m.type === 'image' ? ['download', 'Rasmni ochish', 'msg-img-open'] : null,
    (m.type === 'file' || m.type === 'audio' || m.type === 'video' || m.type === 'image') && safeUrl(m.content) ? ['download', 'Yuklab olish', 'msg-download'] : null,
    g && !mine ? ['user', 'Shaxsiy xabar yozish', 'msg-dm'] : null,
    canDel ? ['trash', mine ? "O'chirish" : "O'chirish (admin)", 'msg-del', 1] : null
  ].filter(Boolean);
  const pop = document.createElement('div');
  pop.className = 'menu-pop ctx-menu';
  const reacts = allowedReacts();
  pop.innerHTML = `${reacts.length ? `<div class="ctx-reacts">${reacts.map(([k]) => `<button data-r="${k}" class="${m.reactions && (m.reactions[k] || []).includes(S.me.username) ? 'on' : ''}">${reactImg(k)}</button>`).join('')}</div>` : ''}
    ${items.map(([icn, label, a, danger]) => `<button class="${danger ? 'danger' : ''}" data-a="${a}">${ico(icn)}<span>${label}</span></button>`).join('')}`;
  pop.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const r = ev.target.closest('[data-r]'), b = ev.target.closest('[data-a]');
    closeMenus();
    if (r) toggleReaction(id, r.dataset.r);
    else if (b) ACTIONS[b.dataset.a]({ dataset: { id } });
  });
  document.body.appendChild(pop);
  const w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(10, Math.min(x, innerWidth - w - 10)) + 'px';
  pop.style.top = Math.max(50, Math.min(y, innerHeight - h - 10)) + 'px';
}
act('msg-download', (el) => {
  if (el.dataset.url) return downloadUrl(el.dataset.url, el.dataset.name || 'forum-fayl');
  const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (m) downloadUrl(m.content, (m.file && m.file.name) || 'forum-fayl');
});
act('msg-dm', (el) => { const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (m) openChat('dm', m.from); });
function downloadUrl(url, name) {
  const u = safeUrl(url); if (!u) return;
  fetch(u).then(r => r.blob()).then(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); })
    .catch(() => openExternal(u));
}
act('older-msgs', () => { CHAT.limit += 80; CHAT.loadingOlder = true; subscribeMessages(); });
act('quick-msg', (el) => sendText(el.dataset.t));
act('msg-img', (el) => lightbox([el.dataset.url]));
act('msg-img-open', (el) => { const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (m) lightbox([m.content]); });
act('open-post-id', (el) => go('post', el.dataset.id));
act('jump-msg', (el) => {
  const t = $(`#chatMsgs .msg[data-mid="${CSS.escape(el.dataset.id)}"]`);
  if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.remove('hl'); void t.offsetWidth; t.classList.add('hl'); }
  else toast('Xabar topilmadi', "U eski xabarlar orasida bo'lishi mumkin", '');
});
act('msg-copy', (el) => { const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (m) copyText(m.content, 'Nusxalandi'); });
act('msg-reply', (el) => {
  const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (!m) return;
  CHAT.editing = null;
  CHAT.replyTo = { id: m.id, from: m.from, text: msgPreview(m).slice(0, 120) };
  renderReplyBar(); $('#ciText') && $('#ciText').focus(); CHAT.updSendIcon && CHAT.updSendIcon();
});
act('msg-edit', (el) => startEdit(el.dataset.id));
function startEdit(id) {
  const m = CHAT.msgs.find(x => x.id === id); if (!m) return;
  CHAT.replyTo = null;
  CHAT.editing = { id: m.id, text: m.content };
  const ta = $('#ciText'); ta.value = m.content; autoGrow(ta); ta.focus();
  renderReplyBar(); CHAT.updSendIcon && CHAT.updSendIcon();
}
act('msg-del', async (el) => {
  const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (!m) return;
  const ok = await confirmDialog({ title: "Xabar o'chirilsinmi?", text: "Xabar hamma uchun o'chadi.", ok: "O'chirish", danger: true });
  if (!ok) return;
  try {
    await activeRef().collection('messages').doc(m.id).delete();
    if (m.storagePath && m.from === S.me.username) deleteBlob(m.storagePath);
    const g = activeGroup(); if (g && m.from !== S.me.username) groupLog(g.id, 'del', m.from, msgPreview(m).slice(0, 80));
  }
  catch (e) { toast('Xatolik', "O'chirilmadi", 'err'); }
});
act('msg-pin', async (el) => {
  const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (!m) return;
  const g = activeGroup();
  if (g && !gCan(g, 'pin')) return toast("Mahkamlash huquqingiz yo'q", '', 'err');
  const unpin = CHAT.doc.pinned && CHAT.doc.pinned.id === m.id;
  try {
    const val = unpin ? null : { id: m.id, text: msgPreview(m).slice(0, 100), from: m.from, by: S.me.username };
    if (g) { await activeRef().update({ pinned: val }); if (!unpin) groupLog(g.id, 'pin', m.from, msgPreview(m).slice(0, 80)); }
    else await activeRef().set({ pinned: val }, { merge: true });
  }
  catch (e) { toast('Xatolik', e.code === 'permission-denied' ? "Huquq yetarli emas" : '', 'err'); }
});
act('unpin', async () => {
  const g = activeGroup();
  if (g && !gCan(g, 'pin')) return toast("Mahkamlash huquqingiz yo'q", '', 'err');
  try { if (g) await activeRef().update({ pinned: null }); else await activeRef().set({ pinned: null }, { merge: true }); } catch (e) {}
});
act('react', (el) => toggleReaction(el.dataset.id, el.dataset.r));
async function toggleReaction(id, r) {
  const m = CHAT.msgs.find(x => x.id === id); if (!m || !REACT_MAP[r]) return;
  if (!allowedReacts().some(([k]) => k === r)) return toast("Bu guruhda bu reaksiya o'chirilgan", '', 'err');
  const has = m.reactions && m.reactions[r] && m.reactions[r].includes(S.me.username);
  const ref = activeRef().collection('messages').doc(id);
  try {
    const upd = { ['reactions.' + r]: has ? FV.arrayRemove(S.me.username) : FV.arrayUnion(S.me.username) };
    if (!has && m.reactions) Object.keys(m.reactions).forEach(k => { if (k !== r && (m.reactions[k] || []).includes(S.me.username)) upd['reactions.' + k] = FV.arrayRemove(S.me.username); });
    await ref.update(upd);
  } catch (e) { toast('Reaksiya qo\'yilmadi', '', 'err'); }
}
act('msg-forward', async (el) => {
  const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (!m) return;
  const list = CHAT.rows.slice(0, 30);
  const md = openModal(`${modalHead('Kimga yuborilsin?')}<div class="modal-body">${list.length ? list.map(r => `<div class="ucard">${r.type === 'dm' ? avatar(S.users[r.id] || { username: r.id, name: r.id }, '', { noLink: true }) : groupAvatar(r.c)}<div class="meta"><div><b>${esc(rowTitle(r))}</b></div><div class="uname">${r.type === 'dm' ? '@' + esc(r.id) : (r.c.members || []).length + " a'zo"}</div></div><button class="btn btn-primary btn-sm" data-t="${r.type}" data-to="${esc(r.id)}">Yuborish</button></div>`).join('') : emptyHtml('chat', "Suhbatlar yo'q", '')}</div>`);
  md.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-to]'); if (!b) return;
    b.disabled = true; b.textContent = 'Yuborildi';
    const copy = { type: m.type, content: m.content };
    ['storagePath', 'wave', 'dur', 'postShare', 'file', 'loc', 'contact', 'caption'].forEach(k => { if (m[k] != null) copy[k] = m[k]; });
    if (m.type === 'poll') { copy.poll = m.poll; }
    copy.fwd = m.fwd || { from: m.from, name: (S.users[m.from] || { name: m.from }).name };
    await pushMessage(copy, msgPreview(m), { type: b.dataset.t, id: b.dataset.to });
  });
});
act('chat-menu', (el) => {
  const g = activeGroup();
  const key = g ? 'g:' + g.id : pairKey(S.me.username, CHAT.active.id);
  const muted = isChatMuted(key);
  const items = [];
  if (!g) {
    const other = CHAT.active.id;
    const blocked = S.blocked.has(other);
    items.push({ icon: 'user', label: "Profilni ko'rish", fn: () => go('profile', other) });
    items.push({ icon: 'image', label: 'Media, fayllar va havolalar', fn: () => openDmInfo() });
    items.push({ icon: 'gift', label: "Sovg'a yuborish", fn: () => typeof openGiftShop === 'function' && openGiftShop({ to: other }) });
    items.push({ icon: 'search', label: 'Xabarlardan qidirish', fn: () => searchInChat() });
    items.push({ icon: muted ? 'bell' : 'bellOff', label: muted ? 'Ovozni yoqish' : "Ovozsiz qilish", fn: () => toggleChatMute(key) });
    items.push('-');
    items.push({ icon: 'eye', label: 'Tarixni tozalash (faqat men uchun)', fn: () => clearHistoryForMe() });
    items.push({ icon: 'trash', label: "Mening xabarlarimni o'chirish", danger: true, fn: () => clearMyMessages() });
    items.push({ icon: 'ban', label: blocked ? 'Blokdan chiqarish' : 'Bloklash', danger: !blocked, fn: () => toggleBlock(other) });
  } else {
    items.push({ icon: 'info', label: "Guruh ma'lumoti", fn: () => openGroupInfo() });
    if (isGroupAdmin(g)) items.push({ icon: 'settings', label: 'Guruhni boshqarish', fn: () => openGroupSettings() });
    if (gCan(g, 'invite') || gRight(g, 'invite')) items.push({ icon: 'userPlus', label: "A'zo qo'shish", fn: () => addMembersFlow(g) });
    items.push({ icon: 'search', label: 'Xabarlardan qidirish', fn: () => searchInChat() });
    items.push({ icon: muted ? 'bell' : 'bellOff', label: muted ? 'Ovozni yoqish' : "Ovozsiz qilish", fn: () => toggleChatMute(key) });
    items.push('-');
    items.push({ icon: 'logout', label: 'Guruhdan chiqish', danger: true, fn: () => leaveGroup() });
  }
  showMenu(el, items);
});
async function clearHistoryForMe() {
  const ok = await confirmDialog({ title: 'Tarix tozalansinmi?', text: "Xabarlar faqat sizda ko'rinmaydi, suhbatdoshingizda qoladi.", ok: 'Tozalash', danger: true });
  if (!ok) return;
  try { await activeRef().set({ cleared: { [S.me.username]: now() } }, { merge: true }); CHAT.doc.cleared = { ...(CHAT.doc.cleared || {}), [S.me.username]: now() }; subscribeMessages(); toast('Tozalandi', '', 'ok'); }
  catch (e) { toast('Xatolik', '', 'err'); }
}
async function toggleBlock(u) {
  const blocked = S.blocked.has(u);
  if (!blocked) {
    const ok = await confirmDialog({ title: `${(S.users[u] || { name: u }).name} bloklansinmi?`, text: "U sizga xabar yoza olmaydi, qo'ng'iroq qila olmaydi va sizni qidiruvda topa olmaydi. Istalgan payt blokdan chiqarishingiz mumkin.", ok: 'Bloklash', danger: true });
    if (!ok) return;
  }
  try {
    await db.collection('blocks').doc(S.me.username).set({ list: blocked ? FV.arrayRemove(u) : FV.arrayUnion(u) }, { merge: true });
    // juftlik yozuvi: bloklangan odam o'zini kim bloklaganini biladi (faqat o'zinikini) — qidiruvda yashirish uchun
    const pr = db.collection('blockpairs').doc(S.me.username + '_' + u);
    if (blocked) await pr.delete().catch(() => {}); else await pr.set({ by: S.me.username, to: u, ts: now() }).catch(() => {});
    blocked ? S.blocked.delete(u) : S.blocked.add(u);
    toast(blocked ? 'Blokdan chiqarildi' : 'Bloklandi', '', 'ok');
    renderComposerLock();
  } catch (e) { toast('Xatolik', '', 'err'); }
}
async function loadBlocks() {
  try { const s = await db.collection('blocks').doc(S.me.username).get(); S.blocked = new Set((s.data() || {}).list || []); } catch (e) { S.blocked = new Set(); }
  // meni kim bloklagan (qidiruv va profilda ular ko'rinmaydi)
  try {
    const qs = await db.collection('blockpairs').where('to', '==', S.me.username).get();
    S.blockedBy = new Set(qs.docs.map(d => d.data().by).filter(Boolean));
  } catch (e) { S.blockedBy = new Set(); }
  // eski bloklar uchun juftlik yozuvlarini bir marta yaratib qo'yamiz
  const k = 'forum_bp_sync_' + S.me.username;
  try { if (localStorage.getItem(k) === String(S.blocked.size)) return; } catch (e) {}
  try {
    await Promise.all([...S.blocked].map(u => db.collection('blockpairs').doc(S.me.username + '_' + u).set({ by: S.me.username, to: u, ts: now() })));
    try { localStorage.setItem(k, String(S.blocked.size)); } catch (e) {}
  } catch (e) {}
}
async function openDmInfo() {
  const other = CHAT.active.id; const u = S.users[other] || { username: other, name: other };
  const m = openModal(`${modalHead("Suhbat ma'lumoti")}<div class="modal-body gi">
    <div class="gi-head">${avatar(u, 'xl', { noLink: true })}<h2>${nameHtml(u)}</h2><p class="muted">@${esc(handleOf(other))}</p></div>
    <div class="tabs gi-tabs"><button data-t="media" class="on">Media</button><button data-t="files">Fayllar</button><button data-t="links">Havolalar</button><button data-t="voice">Ovozli</button></div>
    <div id="giBody"><div class="skel-row"></div></div></div>`, 'lg');
  let list = [];
  try { const qs = await activeRef().collection('messages').orderBy('ts', 'desc').limit(600).get(); list = qs.docs.map(d => ({ id: d.id, ...d.data() })); } catch (e) {}
  const body = m.querySelector('#giBody');
  const draw = (t) => { body.innerHTML = sharedMediaHtml(list, t); };
  m.querySelector('.gi-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; m.querySelectorAll('.gi-tabs button').forEach(x => x.classList.toggle('on', x === b)); draw(b.dataset.t); });
  draw('media');
}
async function searchInChat() {
  const md = openModal(`${modalHead('Xabarlardan qidirish')}<div class="modal-body"><input class="inp" id="csq" placeholder="So'z yozing…"><div id="csr" style="margin-top:10px"></div></div>`, 'sm');
  const inp = md.querySelector('#csq'); setTimeout(() => inp.focus(), 50);
  inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase();
    const hits = q ? CHAT.msgs.filter(m => m.type === 'text' && (m.content || '').toLowerCase().includes(q)).slice(-30).reverse() : [];
    md.querySelector('#csr').innerHTML = hits.map(m => `<div class="act" data-act="jump-close" data-id="${esc(m.id)}"><div class="body"><div class="txt"><b>${esc((S.users[m.from] || { name: m.from }).name)}</b> <span class="dim">${fmtDate(m.ts)} ${fmtTime(m.ts)}</span></div><div class="snip">${esc(m.content.slice(0, 120))}</div></div></div>`).join('') || (q ? '<p class="muted">Topilmadi</p>' : '');
  });
}
act('jump-close', (el) => { closeModal(); ACTIONS['jump-msg'](el); });
async function clearMyMessages() {
  const ok = await confirmDialog({ title: "O'z xabarlaringiz o'chirilsinmi?", text: "Shu suhbatda yuborgan (yuklangan) xabarlaringiz hamma uchun o'chadi.", ok: "O'chirish", danger: true });
  if (!ok) return;
  const ref = activeRef();
  const mine = CHAT.msgs.filter(m => m.from === S.me.username);
  for (let i = 0; i < mine.length; i += 400) {
    const b = db.batch();
    mine.slice(i, i + 400).forEach(m => b.delete(ref.collection('messages').doc(m.id)));
    await b.commit().catch(() => {});
  }
  toast('Tozalandi', '', 'ok');
}
function renderReplyBar() {
  const bar = $('#replyBar'); if (!bar) return;
  if (CHAT.editing) bar.innerHTML = `<div class="reply-bar">${ico('edit')}<div class="grow"><b>Tahrirlash</b><span>${esc(CHAT.editing.text)}</span></div><button class="icon-btn" data-act="cancel-reply">${ico('close')}</button></div>`;
  else if (CHAT.replyTo) {
    const who = CHAT.replyTo.from === S.me.username ? 'O\'zingizga' : (S.users[CHAT.replyTo.from] ? S.users[CHAT.replyTo.from].name : CHAT.replyTo.from);
    bar.innerHTML = `<div class="reply-bar">${ico('reply')}<div class="grow"><b>${esc(who)} — javob</b><span>${esc(CHAT.replyTo.text)}</span></div><button class="icon-btn" data-act="cancel-reply">${ico('close')}</button></div>`;
  } else bar.innerHTML = '';
}
act('cancel-reply', () => { if (CHAT.editing) { $('#ciText').value = ''; } CHAT.replyTo = null; CHAT.editing = null; renderReplyBar(); CHAT.updSendIcon && CHAT.updSendIcon(); });

/* ---------------- yuborish ---------------- */
async function sendCurrent() {
  const ta = $('#ciText'); if (!ta) return;
  const text = ta.value.trim();
  if (CHAT.editing) {
    const ed = CHAT.editing; CHAT.editing = null; ta.value = ''; autoGrow(ta); renderReplyBar(); CHAT.updSendIcon();
    if (!text || text === ed.text) return;
    try { await activeRef().collection('messages').doc(ed.id).update({ content: text.slice(0, 4000), editedAt: now() }); }
    catch (e) { toast('Tahrirlanmadi', '', 'err'); }
    return;
  }
  if (!text) return;
  ta.value = ''; autoGrow(ta); CHAT.updSendIcon();
  await sendText(text);
}
async function sendText(text, extra) {
  await pushMessage({ type: 'text', content: text.slice(0, 4000), ...(extra || {}) }, extra && extra.postShare ? 'Post' : text);
}
/* guruhda yuborishdan oldin: ruxsat, cheklov, sekin rejim (server qoidalari ham tekshiradi) */
function msgNeedPerm(msg) {
  if (['image', 'video', 'voice', 'file', 'audio'].includes(msg.type)) return 'media';
  if (msg.type === 'poll') return 'polls';
  if (msg.type === 'gift') return 'gifts';
  if (msg.type === 'text' && /https?:\/\//i.test(msg.content || '') && !msg.postShare) return 'links';
  return 'send';
}
const PERM_ERR = { send: 'Bu guruhda faqat adminlar yoza oladi', media: "Bu guruhda media yuborish o'chirilgan", polls: "Bu guruhda so'rovnoma yaratish o'chirilgan", gifts: "Bu guruhda sovg'a yuborish o'chirilgan", links: "Bu guruhda havola yuborish o'chirilgan" };
function groupSendCheck(g, msg) {
  if (!g || msg.type === 'system') return true;
  const r = gRestrictedUntil(g) - now();
  if (r > 0 && !isGroupAdmin(g)) { toast('Siz cheklangansiz', `${fmtDate(now() + r)} ${fmtTime(now() + r)} gacha yoza olmaysiz`, 'err'); return false; }
  const k = msgNeedPerm(msg);
  if (!gCan(g, k)) { toast(PERM_ERR[k], '', 'err'); return false; }
  if (g.slow && !isGroupAdmin(g)) {
    const mine = Math.max(CHAT.lastSent[g.id] || 0, ...CHAT.msgs.filter(m => m.from === S.me.username && m.type !== 'system').map(m => m.ts));
    const left = Math.ceil((mine + g.slow * 1000 - now()) / 1000);
    if (left > 0) { toast('Sekin rejim', `Keyingi xabar uchun ${left} soniya kuting`, 'err'); return false; }
  }
  return true;
}
/* to: { type:'dm'|'group', id } — bo'lmasa joriy suhbat */
async function pushMessage(msg, preview, to) {
  const target = to || CHAT.active; if (!target) return false;
  const data = { from: S.me.username, ts: now(), ...msg };
  if (target.type === 'group') {
    let g = CHAT.active && CHAT.active.type === 'group' && CHAT.active.id === target.id ? CHAT.doc : null;
    if (!g) { try { const sn = await db.collection('groups').doc(target.id).get(); g = { id: target.id, ...sn.data() }; } catch (e) {} }
    if (!groupSendCheck(g, data)) return false;
  } else if (S.blocked.has(target.id)) { toast('Siz bu foydalanuvchini bloklagansiz', 'Avval blokdan chiqaring', 'err'); return false; }
  if (!to && CHAT.replyTo) { data.replyTo = CHAT.replyTo; CHAT.replyTo = null; renderReplyBar(); }
  const last = String(preview || msgPreview(data)).slice(0, 140);
  try {
    if (target.type === 'group') {
      const ref = db.collection('groups').doc(target.id);
      let members = (CHAT.active && CHAT.active.id === target.id && CHAT.doc.members) || null;
      if (!members) { const s = await ref.get(); members = (s.data() || {}).members || []; }
      await ref.collection('messages').add(data);
      CHAT.lastSent[target.id] = data.ts;
      const upd = { lastMessage: last, lastTs: data.ts, lastFrom: S.me.username, ['typing.' + S.me.username]: 0 };
      members.filter(u => u !== S.me.username).forEach(u => { upd['unread.' + u] = FV.increment(1); });
      await ref.update(upd);
    } else {
      const ref = db.collection('chats').doc(pairKey(S.me.username, target.id));
      await ref.set({ participants: [S.me.username, target.id].sort() }, { merge: true });
      await ref.collection('messages').add(data);
      await ref.set({ lastMessage: last, lastTs: data.ts, lastFrom: S.me.username, typing: { [S.me.username]: 0 } }, { merge: true });
      await ref.update({ ['unread.' + target.id]: FV.increment(1) });
    }
    playSound('sent');
    return true;
  } catch (e) {
    console.error(e);
    if (e && e.code === 'permission-denied') toast('Xabar yuborilmadi', target.type === 'dm' ? "Foydalanuvchi xabarlarni cheklagan bo'lishi mumkin" : "Bu guruhda ruxsatingiz yo'q", 'err');
    else toast('Xabar yuborilmadi', 'Internetni tekshiring', 'err');
    return false;
  }
}
async function sendImage(file, target) {
  target = target || CHAT.active; if (!target) return;
  const tid = uploadToast('Rasm yuborilmoqda…');
  try {
    const c = await compressImage(file, 1920, 0.86);
    const up = await uploadBlob(c.blob, 'chat-images', 'jpg');
    await pushMessage({ type: 'image', content: up.url, storagePath: up.path, w: c.w, h: c.h }, 'Rasm', target);
  } catch (e) { toast('Rasm yuborilmadi', '', 'err'); }
  finally { uploadToastDone(tid); }
}
const MAX_FILE = 50 * 1024 * 1024;
function fmtSize(n) { n = +n || 0; return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB'; }
const UPLOADS = new Map();
function uploadToast(text) {
  const id = Math.random().toString(36).slice(2);
  const el = document.createElement('div'); el.className = 'toast up-toast'; el.innerHTML = `<div class="t-ico"><span class="spinner"></span></div><div><b>${esc(text)}</b></div>`;
  $('#toasts').appendChild(el); UPLOADS.set(id, el); return id;
}
function uploadToastDone(id) { const el = UPLOADS.get(id); if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 300); UPLOADS.delete(id); } }
/* istalgan fayllar: rasm → siqilgan rasm, video/audio → pleyer, qolgani → fayl */
async function sendFiles(files, opts) {
  const target = CHAT.active; if (!target) return;
  const g = activeGroup();
  if (g && !groupSendCheck(g, { type: 'file' })) return;
  for (const f of files) {
    if (f.size > MAX_FILE) { toast(`${f.name} juda katta`, `Eng ko'pi ${fmtSize(MAX_FILE)}`, 'err'); continue; }
    const asFile = opts && opts.asFile;
    if (!asFile && /^image\/(png|jpe?g|webp|bmp)$/i.test(f.type)) { await sendImage(f, target); continue; }
    const kind = !asFile && f.type.startsWith('video/') ? 'video' : !asFile && f.type.startsWith('audio/') ? 'audio' : 'file';
    const ext = (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin';
    const tid = uploadToast(`${f.name} yuklanmoqda…`);
    try {
      const up = await uploadBlob(f, kind === 'video' ? 'chat-video' : 'chat-files', ext);
      await pushMessage({ type: kind, content: up.url, storagePath: up.path, file: { name: f.name.slice(0, 120), size: f.size, mime: (f.type || '').slice(0, 80) } }, kind === 'video' ? 'Video' : (kind === 'audio' ? 'Audio: ' : 'Fayl: ') + f.name, target);
    } catch (e) { console.warn(e); toast(`${f.name} yuborilmadi`, 'Internet yoki fayl turini tekshiring', 'err'); }
    finally { uploadToastDone(tid); }
  }
}
function fileIcoKind(name, mime) {
  const e = String(name || '').split('.').pop().toLowerCase();
  if (/pdf/.test(e)) return ['PDF', '#e5484d'];
  if (/^(zip|rar|7z|tar|gz)$/.test(e)) return ['ZIP', '#f5a524'];
  if (/^(doc|docx|odt|rtf)$/.test(e)) return ['DOC', '#3d8bff'];
  if (/^(xls|xlsx|csv|ods)$/.test(e)) return ['XLS', '#2fd27a'];
  if (/^(ppt|pptx|key)$/.test(e)) return ['PPT', '#ff7a1a'];
  if (/^(js|ts|py|java|c|cpp|cs|go|rs|php|rb|html|css|json|kt|swift|dart|sql)$/.test(e)) return [e.toUpperCase().slice(0, 4), '#9b6bff'];
  if (/^audio/.test(mime || '')) return ['MP3', '#e05bd0'];
  return [e.toUpperCase().slice(0, 4) || 'FILE', '#7a8699'];
}
function fileRowHtml(m) {
  const f = m.file || {}; const [lbl, col] = fileIcoKind(f.name, f.mime);
  return `<div class="file-msg" data-act="msg-download" data-id="${esc(m.id)}" data-url="${esc(m.content)}" data-name="${esc(f.name || 'fayl')}"><span class="fm-ico" style="--fc:${col}">${esc(lbl)}</span><div class="fm-meta"><b>${esc(f.name || 'Fayl')}</b><span>${fmtSize(f.size)}${m.ts ? ' · ' + fmtDate(m.ts) : ''}</span></div>${ico('download', 'fm-dl')}</div>`;
}
act('file-dl', (el) => downloadUrl(el.dataset.url, el.dataset.name));
function audioHtml(m, url) {
  const f = m.file || {};
  return `<div class="audio-msg"><div class="am-head">${ico('music')}<div><b>${esc(f.name || 'Audio')}</b><span>${fmtSize(f.size)}</span></div></div><audio src="${esc(url)}" controls preload="metadata"></audio></div>`;
}
/* --- so'rovnoma --- */
function chatPollHtml(m) {
  const p = m.poll, pv = m.pv || {};
  const voters = Object.keys(pv);
  const counts = p.opts.map((_, i) => voters.filter(u => (pv[u] || []).includes(i)).length);
  const total = voters.length;
  const mineV = pv[S.me.username] || [];
  const voted = mineV.length > 0;
  return `<div class="poll-msg" data-mid="${esc(m.id)}"><div class="pm-q">${esc(p.q)}</div><div class="pm-sub">${p.anon ? 'Anonim' : 'Ochiq'} so'rovnoma${p.multi ? ' · bir nechta javob' : ''}</div>
    ${p.opts.map((o, i) => { const pc = total ? Math.round(counts[i] / total * 100) : 0; return `<button class="pm-opt ${mineV.includes(i) ? 'mine' : ''} ${voted ? 'show' : ''}" data-act="poll-vote" data-id="${esc(m.id)}" data-i="${i}"><span class="pm-bar" style="width:${voted ? pc : 0}%"></span><span class="pm-txt">${voted ? `<b>${pc}%</b>` : '<i class="pm-dot"></i>'}${esc(o)}</span>${mineV.includes(i) ? ico('check', 'pm-ck') : ''}</button>`; }).join('')}
    <div class="pm-foot"><span>${total} ta ovoz</span>${voted ? `<button data-act="poll-retract" data-id="${esc(m.id)}">Ovozni qaytarish</button>` : ''}${voted && !p.anon ? `<button data-act="poll-voters" data-id="${esc(m.id)}">Kim ovoz berdi</button>` : ''}</div></div>`;
}
act('poll-vote', async (el) => {
  const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (!m || !m.poll) return;
  const i = +el.dataset.i; const cur = (m.pv || {})[S.me.username] || [];
  let next;
  if (m.poll.multi) next = cur.includes(i) ? cur.filter(x => x !== i) : [...cur, i].sort();
  else { if (cur.length) return; next = [i]; }
  try { await activeRef().collection('messages').doc(m.id).update({ ['pv.' + S.me.username]: next.length ? next : FV.delete() }); }
  catch (e) { toast('Ovoz berilmadi', '', 'err'); }
});
act('poll-retract', async (el) => { try { await activeRef().collection('messages').doc(el.dataset.id).update({ ['pv.' + S.me.username]: FV.delete() }); } catch (e) {} });
act('poll-voters', async (el) => {
  const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (!m) return;
  const pv = m.pv || {}; await getUsers(Object.keys(pv));
  openModal(`${modalHead('Ovoz berganlar')}<div class="modal-body">${m.poll.opts.map((o, i) => { const L = Object.keys(pv).filter(u => pv[u].includes(i)); return `<div class="sec-title">${esc(o)} · ${L.length}</div>${L.map(u => `<div class="ucard">${avatar(S.users[u] || { username: u, name: u }, 'sm')}<div class="meta" data-act="user" data-u="${esc(u)}"><b>${esc(uName(u))}</b></div></div>`).join('') || '<p class="dim">—</p>'}`; }).join('')}</div>`, 'sm');
});
function openPollCreator() {
  const m = openModal(`${modalHead("Yangi so'rovnoma")}<div class="modal-body">
    <label class="fld"><span>Savol</span><input id="pq" maxlength="200" placeholder="Savol bering…"></label>
    <div class="fld"><span>Javob variantlari</span><div id="popts"></div><button class="btn btn-soft btn-sm" id="padd">${ico('plus')}Variant qo'shish</button></div>
    <div class="set-row" style="padding:8px 0;border:0"><div class="s-txt"><b>Anonim ovoz berish</b><span>Kim nimaga ovoz berganini hech kim ko'rmaydi</span></div><button class="switch on" id="pAnon"></button></div>
    <div class="set-row" style="padding:8px 0;border:0"><div class="s-txt"><b>Bir nechta javob</b><span>Bir nechta variantni tanlash mumkin</span></div><button class="switch" id="pMulti"></button></div>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="pOk">Yuborish</button></div>`, 'sm');
  const box = m.querySelector('#popts');
  const addOpt = (v) => { if (box.children.length >= 10) return toast("Ko'pi bilan 10 ta variant", '', 'err'); const d = document.createElement('div'); d.className = 'popt'; d.innerHTML = `<input class="inp" maxlength="100" placeholder="Variant ${box.children.length + 1}" value="${esc(v || '')}"><button class="icon-btn">${ico('close')}</button>`; d.querySelector('button').onclick = () => d.remove(); box.appendChild(d); };
  addOpt(); addOpt();
  m.querySelector('#padd').onclick = () => addOpt();
  ['#pAnon', '#pMulti'].forEach(id => m.querySelector(id).onclick = (e) => e.currentTarget.classList.toggle('on'));
  setTimeout(() => m.querySelector('#pq').focus(), 50);
  m.querySelector('#pOk').onclick = async () => {
    const q = m.querySelector('#pq').value.trim();
    const opts = [...box.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean);
    if (!q) return toast('Savol yozing', '', 'err');
    if (opts.length < 2) return toast('Kamida 2 ta variant', '', 'err');
    if (new Set(opts).size !== opts.length) return toast('Variantlar takrorlanmasin', '', 'err');
    const ok = await pushMessage({ type: 'poll', content: q.slice(0, 200), poll: { q: q.slice(0, 200), opts: opts.slice(0, 10).map(o => o.slice(0, 100)), anon: m.querySelector('#pAnon').classList.contains('on'), multi: m.querySelector('#pMulti').classList.contains('on') } }, "So'rovnoma: " + q);
    if (ok) closeModal();
  };
}
/* --- joylashuv --- */
function lonLatTile(lat, lng, z) {
  const n = 2 ** z, x = (lng + 180) / 360 * n, lr = lat * Math.PI / 180;
  const y = (1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n;
  return { x: Math.floor(x), y: Math.floor(y), fx: x % 1, fy: y % 1 };
}
function locationHtml(m) {
  const { lat, lng, label, approx } = m.loc; const z = approx ? 11 : 15;
  const t = lonLatTile(lat, lng, z);
  const tiles = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles.push(`<img src="https://tile.openstreetmap.org/${z}/${t.x + dx}/${t.y + dy}.png" style="left:${(dx + 1) * 256}px;top:${(dy + 1) * 256}px" loading="lazy" alt="">`);
  const url = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${z}/${lat}/${lng}`;
  return `<div class="loc-msg" data-act="ext" data-url="${esc(url)}"><div class="loc-map"><div class="loc-tiles" style="transform:translate(calc(-${(256 + t.fx * 256).toFixed(0)}px + 50%),calc(-${(256 + t.fy * 256).toFixed(0)}px + 50%))">${tiles.join('')}</div><span class="loc-pin">${ico('location')}</span>${approx ? '<span class="loc-acc"></span>' : ''}</div>
    <div class="loc-cap">${ico('location')}<div><b>${esc(label || 'Joylashuv')}</b><span>${approx ? 'Taxminiy joylashuv · ' : ''}${lat.toFixed(4)}, ${lng.toFixed(4)}</span></div></div></div>`;
}
async function ipLocate() {
  for (const u of ['https://ipwho.is/', 'https://ipapi.co/json/']) {
    try {
      const r = await fetch(u, { cache: 'no-store' }); const d = await r.json();
      const lat = +(d.latitude), lng = +(d.longitude);
      if (isFinite(lat) && isFinite(lng) && (lat || lng)) return { lat, lng, city: d.city || '', region: d.region || '', country: d.country || d.country_name || '' };
    } catch (e) {}
  }
  return null;
}
async function sendLocation() {
  const g = activeGroup(); if (g && !groupSendCheck(g, { type: 'location' })) return;
  const tid = uploadToast('Joylashuv aniqlanmoqda…');
  let loc = null;
  try {
    loc = await new Promise((res) => {
      if (!navigator.geolocation) return res(null);
      navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude, approx: p.coords.accuracy > 2000 }), () => res(null), { timeout: 7000, maximumAge: 60000 });
    });
  } catch (e) {}
  let label = '';
  if (!loc) { const ip = await ipLocate(); if (ip) { loc = { lat: ip.lat, lng: ip.lng, approx: true }; label = [ip.city, ip.country].filter(Boolean).join(', '); } }
  uploadToastDone(tid);
  if (!loc) return toast('Joylashuv aniqlanmadi', 'Internetni yoki joylashuv ruxsatini tekshiring', 'err');
  const m = openModal(`${modalHead('Joylashuvni yuborish')}<div class="modal-body">${locationHtml({ loc: { ...loc, label } })}
    <label class="fld" style="margin-top:12px"><span>Izoh (ixtiyoriy)</span><input id="locL" maxlength="80" value="${esc(label)}" placeholder="Masalan: IT Park, Toshkent"></label>
    ${loc.approx ? '<p class="dim" style="font-size:.85em">Kompyuterda GPS yo\'q, shuning uchun joylashuv internet manzili orqali taxminan aniqlandi.</p>' : ''}</div>
    <div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="locOk">${ico('send')}Yuborish</button></div>`, 'sm');
  m.querySelector('#locOk').onclick = async () => {
    const lb = m.querySelector('#locL').value.trim().slice(0, 80);
    if (await pushMessage({ type: 'location', content: lb, loc: { lat: +loc.lat.toFixed(5), lng: +loc.lng.toFixed(5), label: lb, approx: !!loc.approx } }, 'Joylashuv')) closeModal();
  };
}
/* --- kontakt --- */
function contactHtml(m) {
  const u = S.users[m.contact] || { username: m.contact, name: m.contact };
  if (!S.users[m.contact]) getUser(m.contact).then(x => { if (x) renderMessages(new Set(), CHAT.msgs.length >= CHAT.limit); }).catch(() => {});
  return `<div class="contact-msg">${avatar(u, '', { noLink: true })}<div class="cm-meta"><b>${esc(u.name)}</b><span>@${esc(handleOf(u))}</span></div>
    <div class="cm-btns"><button class="btn btn-soft btn-sm" data-act="user" data-u="${esc(u.username)}">Profil</button>${u.username !== S.me.username ? `<button class="btn btn-soft btn-sm" data-act="dm" data-u="${esc(u.username)}">Yozish</button>` : ''}</div></div>`;
}
async function sendContact() {
  const u = await openPeoplePicker({ title: 'Kontakt ulashish', multi: false, self: true });
  if (u) await pushMessage({ type: 'contact', content: '@' + u, contact: u }, 'Kontakt: @' + u);
}
/* --- kod --- */
function openCodeComposer() {
  const langs = [['js', 'JavaScript'], ['ts', 'TypeScript'], ['py', 'Python'], ['java', 'Java'], ['kt', 'Kotlin'], ['cpp', 'C++'], ['cs', 'C#'], ['go', 'Go'], ['php', 'PHP'], ['dart', 'Dart'], ['sql', 'SQL'], ['html', 'HTML'], ['css', 'CSS'], ['json', 'JSON'], ['sh', 'Bash'], ['txt', 'Matn']];
  const m = openModal(`${modalHead('Kod yuborish')}<div class="modal-body">
    <div class="fld"><span>Til</span><select id="cl" class="inp">${langs.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
    <label class="fld"><span>Kod</span><textarea id="cc" class="code-ta" spellcheck="false" placeholder="// kodingizni shu yerga joylang" style="min-height:220px"></textarea></label>
    <label class="fld"><span>Izoh (ixtiyoriy)</span><input id="cn" maxlength="300" placeholder="Masalan: shu xatoni qanday tuzatsam bo'ladi?"></label>
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="cOk">${ico('send')}Yuborish</button></div>`, 'lg');
  const ta = m.querySelector('#cc');
  ta.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); insertAtCursor(ta, '  '); } });
  setTimeout(() => ta.focus(), 50);
  m.querySelector('#cOk').onclick = async () => {
    const code = ta.value.replace(/\s+$/, ''); if (!code.trim()) return toast('Kod yozing', '', 'err');
    const note = m.querySelector('#cn').value.trim();
    const txt = (note ? note + '\n' : '') + '```' + m.querySelector('#cl').value + '\n' + code.replace(/```/g, '``​`') + '\n```';
    if (txt.length > 4000) return toast('Kod juda uzun', "4000 belgidan oshmasin — kattasini fayl sifatida yuboring", 'err');
    if (await pushMessage({ type: 'text', content: txt }, (note || 'Kod').slice(0, 100))) closeModal();
  };
}
/* --- kamera --- */
async function openCamera() {
  try { if (DESKTOP && DESKTOP.askMedia) await DESKTOP.askMedia('camera'); } catch (e) {}
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
  catch (e) { return toast('Kameraga ruxsat yo\'q', 'Tizim sozlamalaridan ruxsat bering', 'err'); }
  const stop = () => stream.getTracks().forEach(t => t.stop());
  const m = openModal(`${modalHead('Kamera')}<div class="modal-body cam-body"><video id="camV" autoplay playsinline muted></video><canvas id="camC" class="hidden"></canvas><img id="camI" class="hidden" alt=""></div>
    <div class="modal-foot"><button class="btn btn-soft hidden" id="camRe">Qayta olish</button><div class="grow"></div><button class="btn btn-primary" id="camShot">${ico('camera')}Suratga olish</button><button class="btn btn-primary hidden" id="camSend">${ico('send')}Yuborish</button></div>`, 'lg', stop);
  const v = m.querySelector('#camV'), c = m.querySelector('#camC'), img = m.querySelector('#camI');
  v.srcObject = stream;
  let blob = null;
  m.querySelector('#camShot').onclick = () => {
    c.width = v.videoWidth; c.height = v.videoHeight;
    const ctx = c.getContext('2d'); ctx.translate(c.width, 0); ctx.scale(-1, 1); ctx.drawImage(v, 0, 0);
    c.toBlob(b => { blob = b; img.src = URL.createObjectURL(b); img.classList.remove('hidden'); v.classList.add('hidden'); m.querySelector('#camShot').classList.add('hidden'); m.querySelector('#camSend').classList.remove('hidden'); m.querySelector('#camRe').classList.remove('hidden'); }, 'image/jpeg', 0.9);
  };
  m.querySelector('#camRe').onclick = () => { blob = null; img.classList.add('hidden'); v.classList.remove('hidden'); m.querySelector('#camShot').classList.remove('hidden'); m.querySelector('#camSend').classList.add('hidden'); m.querySelector('#camRe').classList.add('hidden'); };
  m.querySelector('#camSend').onclick = () => { if (!blob) return; const f = new File([blob], 'kamera.jpg', { type: 'image/jpeg' }); closeModal(); sendImage(f); };
}
/* --- biriktirish menyusi (Telegram'dagidek) --- */
function openAttachMenu(anchor) {
  closeMenus();
  const g = activeGroup();
  const items = [
    ['media', 'image', 'Rasm yoki video', '#3d8bff'],
    ['file', 'file', 'Fayl', '#2fb8ff'],
    ['camera', 'camera', 'Kamera', '#ff5d8f'],
    ['gift', 'gift', "Sovg'a", '#ffb020'],
    ['poll', 'poll', "So'rovnoma", '#f5a524'],
    ['location', 'location', 'Joylashuv', '#2fd27a'],
    ['contact', 'contact', 'Kontakt', '#9b6bff'],
    ['audio', 'music', 'Musiqa', '#e05bd0'],
    ['code', 'code', 'Kod', '#7a8699']
  ].filter(([k]) => !(g && k === 'poll' && !gCan(g, 'polls')) && !(g && k === 'gift' && !gCan(g, 'gifts')) && !(g && ['media', 'file', 'camera', 'audio'].includes(k) && !gCan(g, 'media')));
  const pop = document.createElement('div');
  pop.className = 'menu-pop attach-pop';
  pop.innerHTML = items.map(([k, i, l, c]) => `<button data-k="${k}"><span class="at-ico" style="--ac:${c}">${ico(i)}</span><span>${l}</span></button>`).join('');
  pop.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    e.stopPropagation(); closeMenus();
    const k = b.dataset.k;
    if (k === 'media') sendFiles((await pickFiles('image/*,video/*', true)).slice(0, 10));
    else if (k === 'file') sendFiles((await pickFiles('*/*', true)).slice(0, 10), { asFile: true });
    else if (k === 'audio') sendFiles((await pickFiles('audio/*', true)).slice(0, 10));
    else if (k === 'camera') openCamera();
    else if (k === 'poll') openPollCreator();
    else if (k === 'location') sendLocation();
    else if (k === 'contact') sendContact();
    else if (k === 'code') openCodeComposer();
    else if (k === 'gift') {
      if (typeof openGiftShop !== 'function') return;
      if (g) { const u = await openPeoplePicker({ title: "Kimga sovg'a?", multi: false, pool: (g.members || []).filter(x => x !== S.me.username) }); if (u) openGiftShop({ to: u, via: { type: 'group', id: g.id } }); }
      else openGiftShop({ to: CHAT.active.id });
    }
  });
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.max(10, r.left) + 'px';
  pop.style.top = Math.max(50, r.top - pop.offsetHeight - 8) + 'px';
}
/* --- kompozer: guruhda yozish huquqi bo'lmasa --- */
function renderComposerLock() {
  const lock = $('#ciLocked'), row = $('#ciRow'); if (!lock || !row || !CHAT.active) return;
  let msg = '';
  if (CHAT.active.type === 'group') {
    const g = CHAT.doc;
    const r = gRestrictedUntil(g);
    if (!isGroupAdmin(g) && r > now()) msg = `${ico('micOff')}Siz ${r > now() + 3e12 ? 'muddatsiz' : fmtDate(r) + ' ' + fmtTime(r) + ' gacha'} cheklangansiz`;
    else if (!gCan(g, 'send')) msg = `${ico('lock')}Bu guruhda faqat adminlar yoza oladi`;
  } else if (S.blocked.has(CHAT.active.id)) msg = `${ico('ban')}Siz bu foydalanuvchini bloklagansiz <button class="btn btn-soft btn-sm" data-act="unblock-cur">Blokdan chiqarish</button>`;
  lock.innerHTML = msg; lock.classList.toggle('hidden', !msg); row.classList.toggle('hidden', !!msg);
  const ta = $('#ciText');
  if (ta && CHAT.active.type === 'group' && CHAT.doc.slow && !isGroupAdmin(CHAT.doc)) ta.placeholder = `Sekin rejim: ${slowLabel(CHAT.doc.slow)}`;
}
act('unblock-cur', () => toggleBlock(CHAT.active.id));
/* --- @mention taklifi (guruhda) --- */
const MENT = { list: [], idx: 0, start: -1 };
function mentionSuggest(ta) {
  const pop = $('#mentionPop'); if (!pop) return;
  const g = activeGroup();
  const before = ta.value.slice(0, ta.selectionStart);
  const mm = before.match(/(^|\s)@([a-z0-9_]{0,20})$/i);
  if (!g || !mm) { pop.innerHTML = ''; MENT.list = []; return; }
  const q = normQ(mm[2]);
  MENT.start = before.length - mm[2].length - 1;
  MENT.list = (g.members || []).filter(u => u !== S.me.username).map(u => S.users[u] || { username: u, name: u })
    .map(u => ({ u, s: personScore(u, q) })).filter(x => !q || x.s > 0).sort((a, b) => b.s - a.s).slice(0, 6).map(x => x.u);
  MENT.idx = 0;
  drawMention();
}
function drawMention() {
  const pop = $('#mentionPop'); if (!pop) return;
  pop.innerHTML = MENT.list.length ? `<div class="mention-pop">${MENT.list.map((u, i) => `<button class="${i === MENT.idx ? 'on' : ''}" data-mi="${i}">${avatar(u, 'xs', { noLink: true })}<b>${esc(u.name)}</b><span>@${esc(handleOf(u))}</span></button>`).join('')}</div>` : '';
  pop.querySelectorAll('[data-mi]').forEach(b => b.addEventListener('mousedown', (e) => { e.preventDefault(); pickMention(+b.dataset.mi); }));
}
function pickMention(i) {
  const ta = $('#ciText'); const u = MENT.list[i]; if (!ta || !u) return;
  const end = ta.selectionStart;
  const hh = handleOf(u);
  ta.value = ta.value.slice(0, MENT.start) + '@' + hh + ' ' + ta.value.slice(end);
  ta.selectionStart = ta.selectionEnd = MENT.start + hh.length + 2;
  MENT.list = []; drawMention(); ta.focus(); CHAT.updSendIcon && CHAT.updSendIcon();
}
function mentionKey(e, ta) {
  if (!MENT.list.length) return false;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); MENT.idx = (MENT.idx + (e.key === 'ArrowDown' ? 1 : MENT.list.length - 1)) % MENT.list.length; drawMention(); return true; }
  if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickMention(MENT.idx); return true; }
  if (e.key === 'Escape') { MENT.list = []; drawMention(); return true; }
  return false;
}
async function sharePostToChat(postId) {
  const rows = CHAT.rows.slice(0, 20);
  const fol = [...S.following].filter(u => !rows.some(r => r.type === 'dm' && r.id === u)).slice(0, 20);
  await getUsers(fol);
  const targets = [...rows.map(r => ({ type: r.type, id: r.id, title: rowTitle(r), av: r.type === 'dm' ? avatar(S.users[r.id] || { username: r.id, name: r.id }, '', { noLink: true }) : groupAvatar(r.c) })),
    ...fol.map(u => ({ type: 'dm', id: u, title: (S.users[u] || { name: u }).name, av: avatar(S.users[u], '', { noLink: true }) }))];
  const m = openModal(`${modalHead('Xabarda yuborish')}<div class="modal-body">${targets.length ? targets.map(t => `<div class="ucard">${t.av}<div class="meta"><div><b>${esc(t.title)}</b></div></div><button class="btn btn-primary btn-sm" data-t="${t.type}" data-to="${esc(t.id)}">Yuborish</button></div>`).join('') : emptyHtml('chat', "Suhbatlar yo'q", "Avval kimgadir obuna bo'ling yoki yozing.")}</div>`);
  m.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-to]'); if (!b) return;
    b.disabled = true; b.textContent = 'Yuborildi';
    await pushMessage({ type: 'text', content: `forum://post/${postId}`, postShare: postId }, 'Post', { type: b.dataset.t, id: b.dataset.to });
  });
}

/* ---------------- ovozli xabar yozish (to'lqin bilan) ---------------- */
async function startRecording() {
  if (!window.MediaRecorder) return toast('Qo\'llab-quvvatlanmaydi', '', 'err');
  if (activeGroup() && !groupSendCheck(activeGroup(), { type: 'voice' })) return;
  try {
    if (DESKTOP && DESKTOP.askMedia) await DESKTOP.askMedia('microphone');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    // to'lqin (waveform) uchun ovoz balandligini yozib boramiz
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const an = ac.createAnalyser(); an.fftSize = 512;
    ac.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    const levels = [];
    CHAT.rec = { rec, stream, chunks, start: now(), target: CHAT.active, mime: rec.mimeType || mime, ac, levels };
    rec.start(250);
    const row = $('#ciRow');
    ['#ciEmoji', '#ciAttach', '#ciText'].forEach(s => row.querySelector(s).classList.add('hidden'));
    const ind = document.createElement('div'); ind.className = 'rec-ind'; ind.id = 'recInd';
    ind.innerHTML = `<i></i><span id="recT">0:00</span><div class="rec-wave" id="recWave"></div><span class="dim rec-cancel" id="recCancel">Bekor qilish</span>`;
    row.insertBefore(ind, $('#ciSend'));
    $('#recCancel').addEventListener('click', () => stopRecording(true));
    $('#ciSend').classList.add('rec'); $('#ciSend').innerHTML = ico('sendFill');
    CHAT.rec.timer = setInterval(() => {
      an.getByteTimeDomainData(buf);
      let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      const lvl = Math.min(1, Math.sqrt(sum / buf.length) * 4);
      levels.push(lvl);
      const w = $('#recWave'); if (w) { w.insertAdjacentHTML('beforeend', `<i style="height:${Math.max(10, lvl * 100)}%"></i>`); if (w.children.length > 60) w.firstChild.remove(); }
      const s = Math.floor((now() - CHAT.rec.start) / 1000);
      const t = $('#recT'); if (t) t.textContent = fmtDur(s);
      if (s >= 300) stopRecording(false);
    }, 100);
  } catch (e) { toast('Mikrofonga ruxsat yo\'q', 'Tizim sozlamalaridan ruxsat bering', 'err'); }
}
function compressWave(levels, n) {
  if (!levels.length) return [];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * levels.length / n), b = Math.max(a + 1, Math.floor((i + 1) * levels.length / n));
    let mx = 0; for (let j = a; j < b && j < levels.length; j++) mx = Math.max(mx, levels[j]);
    out.push(Math.round(mx * 31));
  }
  return out;
}
function stopRecording(cancel) {
  const r = CHAT.rec; if (!r) return;
  CHAT.rec = null;
  clearInterval(r.timer);
  const dur = (now() - r.start) / 1000;
  r.rec.onstop = async () => {
    r.stream.getTracks().forEach(t => t.stop());
    try { r.ac.close(); } catch (e) {}
    if (cancel || dur < 0.7) return;
    const blob = new Blob(r.chunks, { type: r.mime || 'audio/webm' });
    try {
      const up = await uploadBlob(blob, 'chat-voice', (r.mime || '').includes('mp4') ? 'm4a' : 'webm');
      await pushMessage({ type: 'voice', content: up.url, storagePath: up.path, dur: Math.round(dur * 10) / 10, wave: compressWave(r.levels, 40) }, 'Ovozli xabar', r.target);
    } catch (e) { toast('Ovozli xabar yuborilmadi', '', 'err'); }
  };
  try { r.rec.stop(); } catch (e) {}
  const row = $('#ciRow'); if (!row) return;
  $('#recInd') && $('#recInd').remove();
  ['#ciEmoji', '#ciAttach', '#ciText'].forEach(s => row.querySelector(s).classList.remove('hidden'));
  $('#ciSend').classList.remove('rec');
  CHAT.updSendIcon && CHAT.updSendIcon();
}
