/* =====================================================================
   Forum — xabarlar (Telegram uslubida): shaxsiy chatlar va guruhlar
   DM:     chats/{a__b}            + /messages
   Guruh:  groups/{id} = { id, name, bio, avatar, owner, admins[], members[],
                           lastMessage, lastTs, lastFrom, unread{}, typing{}, pinned }
                                   + /messages
   message = { from, type:'text'|'image'|'voice'|'video'|'call'|'system', content, ts,
               replyTo?, editedAt?, reactions?, fwd?, wave?, dur?, postShare?, call? }
   ===================================================================== */
const REACTIONS = [['heart', '❤️'], ['like', '👍'], ['lol', '😂'], ['fire', '🔥'], ['wow', '😮'], ['sad', '😢'], ['pray', '🤲'], ['ok', '👌']];
const REACT_MAP = Object.fromEntries(REACTIONS);
const CHAT = {
  dmRows: [], groupRows: [], rows: [], lastTsMap: {}, firstDm: true, firstGroup: true,
  active: null,            // { type:'dm'|'group', id }
  unsubMsgs: null, unsubDoc: null, unsubPres: null,
  msgs: [], seenIds: new Set(), limit: 80, doc: {},
  other: { online: false, ts: 0, typing: 0, seen: 0 },
  replyTo: null, editing: null, rec: null, filter: '', typingSentAt: 0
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
    if (viewing || !getPrefs().notifMsg) return;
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
  const total = CHAT.rows.reduce((s, r) => s + r.unread, 0);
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
            <button class="icon-btn" data-act="new-group" title="Yangi guruh">${ico('users')}</button></div>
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
  let html = rows.map(r => {
    const on = CHAT.active && CHAT.active.id === r.id && CHAT.active.type === r.type;
    const mineLast = r.c.lastFrom === S.me.username;
    let typing = '';
    if (r.c.typing) {
      const t = Object.entries(r.c.typing).filter(([u, ts]) => u !== S.me.username && ts && now() - ts < 4000).map(([u]) => u);
      if (t.length) typing = r.type === 'dm' ? 'yozmoqda…' : `${(S.users[t[0]] || { name: t[0] }).name.split(' ')[0]} yozmoqda…`;
    }
    const seen = r.type === 'dm' && mineLast && r.c.seen && r.c.seen[r.id] >= (r.c.lastTs || 0);
    const who = r.type === 'group' && r.c.lastFrom && !mineLast ? `<b class="who">${esc((S.users[r.c.lastFrom] || { name: r.c.lastFrom }).name.split(' ')[0])}:</b> ` : '';
    const av = r.type === 'dm' ? avatar(S.users[r.id] || { username: r.id, name: r.id }, '', { noLink: true }) : groupAvatar(r.c);
    const nm = r.type === 'dm' ? nameHtml(S.users[r.id] || { username: r.id, name: r.id }, { noBadgeLink: true }) : `<span class="name-wrap"><span class="nm">${esc(r.c.name || 'Guruh')}</span></span>`;
    return `<div class="crow ${on ? 'on' : ''}" data-act="open-chat" data-t="${r.type}" data-u="${esc(r.id)}">
      ${av}
      <div class="meta"><div class="top">${nm}<span class="when">${r.c.lastTs ? (now() - r.c.lastTs < 86400000 ? fmtTime(r.c.lastTs) : fmtDate(r.c.lastTs)) : ''}</span></div>
        <div class="last">${mineLast && !typing ? ico(seen ? 'checks' : 'check', 'tk' + (seen ? '' : ' unseen')) : ''}${typing ? `<span class="typing">${esc(typing)}</span>` : `<span>${who}${esc(r.c.lastMessage || (r.type === 'group' ? 'Guruh yaratildi' : 'Suhbat boshlandi'))}</span>`}
        ${r.unread && !on ? `<span class="badge">${r.unread > 99 ? '99+' : r.unread}</span>` : ''}</div></div></div>`;
  }).join('');
  if (f) {
    try {
      const all = await loadAllUsers();
      const have = new Set(CHAT.dmRows.map(r => r.id));
      const more = all.filter(u => u.username !== S.me.username && !have.has(u.username) && (u.username.includes(f) || (u.name || '').toLowerCase().includes(f))).slice(0, 12);
      await ensurePerks(more.map(u => u.username));
      if (more.length) html += `<div class="sec-title" style="margin:14px 10px 6px;font-size:.85em;color:var(--muted)">Yangi suhbat</div>` + more.map(u => `<div class="crow" data-act="open-chat" data-t="dm" data-u="${esc(u.username)}">${avatar(u, '', { noLink: true })}<div class="meta"><div class="top">${nameHtml(u, { noBadgeLink: true })}</div><div class="last"><span>@${esc(u.username)}${fieldLabel(u) ? ' · ' + esc(fieldLabel(u)) : ''}</span></div></div></div>`).join('');
    } catch (e) {}
  }
  if (!html) html = `<div class="empty" style="padding:40px 10px">${ico('chat')}<h3>${f ? 'Topilmadi' : "Suhbatlar yo'q"}</h3><p>${f ? '' : "Biror profilga kirib “Xabar” tugmasini bosing yoki guruh oching."}</p></div>`;
  box.innerHTML = html;
}
act('open-chat', (el) => { const t = el.dataset.t || 'dm'; if (S.tab !== 'messages') go('messages', { type: t, id: el.dataset.u }); else openChat(t, el.dataset.u); });
act('dm', (el) => go('messages', { type: 'dm', id: el.dataset.u }));
act('new-chat', () => { const f = $('#chatFilter'); if (f) f.focus(); });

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
    headAv = avatar(u, '', { noLink: true }); headName = nameHtml(u); headSub = `@${esc(id)}`;
    headBtns = `<button class="icon-btn" data-act="call" data-video="0" title="Ovozli qo'ng'iroq">${ico('phone')}</button>
      <button class="icon-btn" data-act="call" data-video="1" title="Video qo'ng'iroq">${ico('video')}</button>
      <button class="icon-btn" data-act="user" data-u="${esc(id)}" title="Profil">${ico('user')}</button>`;
  } else {
    const snap = await db.collection('groups').doc(id).get().catch(() => null);
    if (!snap || !snap.exists) { pane.innerHTML = `<div class="chat-empty"><h3>Guruh topilmadi</h3></div>`; return; }
    CHAT.doc = { id, ...snap.data() };
    await getUsers(CHAT.doc.members || []);
    headAv = groupAvatar(CHAT.doc); headName = `<span class="name-wrap"><span class="nm">${esc(CHAT.doc.name)}</span></span>`; headSub = `${(CHAT.doc.members || []).length} a'zo`;
    headBtns = `<button class="icon-btn" data-act="group-info" title="Guruh ma'lumoti">${ico('info')}</button>`;
  }
  pane.innerHTML = `
    <div class="chat-head">${headAv}
      <div class="meta" data-act="${type === 'dm' ? 'user' : 'group-info'}" data-u="${esc(id)}"><div>${headName}</div><div class="st" id="chatSt">${headSub}</div></div>
      ${headBtns}
      <button class="icon-btn" data-act="chat-menu" title="Ko'proq">${ico('dots')}</button>
    </div>
    <div id="pinBar"></div>
    <div class="chat-msgs chat-bg-pattern" id="chatMsgs"><div class="load-more"><span class="spinner"></span></div></div>
    <div class="chat-input">
      <div id="replyBar"></div>
      <div class="ci-row" id="ciRow">
        <button class="icon-btn" id="ciEmoji" title="Emoji">${ico('smile')}</button>
        <button class="icon-btn" id="ciImg" title="Rasm yuborish">${ico('image')}</button>
        <textarea id="ciText" rows="1" placeholder="${type === 'group' ? 'Guruhga yozing…' : 'Xabar yozing…'}" maxlength="4000"></textarea>
        <button class="icon-btn" id="ciCode" title="Kod">${ico('code')}</button>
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
  CHAT.unsubDoc = ref.onSnapshot(s => {
    const d = s.data() || {};
    if (type === 'group') { CHAT.doc = { id, ...d }; }
    else {
      CHAT.doc = d;
      CHAT.other.typing = (d.typing && d.typing[id]) || 0;
      const seen = (d.seen && d.seen[id]) || 0;
      if (seen !== CHAT.other.seen) { CHAT.other.seen = seen; updateTicks(); }
    }
    renderPinBar(); renderChatStatus();
  }, () => {});
  CHAT.statusTimer = setInterval(renderChatStatus, 1500);
  subscribeMessages();
}
function bindComposer() {
  const ta = $('#ciText');
  const upd = () => { if (!CHAT.rec) $('#ciSend').innerHTML = ta.value.trim() || CHAT.editing ? ico(CHAT.editing ? 'check' : 'sendFill') : ico('mic'); };
  ta.addEventListener('input', () => { autoGrow(ta); upd(); sendTyping(); });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendCurrent(); }
    if (e.key === 'Escape' && (CHAT.replyTo || CHAT.editing)) { CHAT.replyTo = null; if (CHAT.editing) { CHAT.editing = null; ta.value = ''; } renderReplyBar(); upd(); }
    if (e.key === 'ArrowUp' && !ta.value) { const last = [...CHAT.msgs].reverse().find(m => m.from === S.me.username && m.type === 'text'); if (last) startEdit(last.id); }
  });
  ta.addEventListener('paste', (e) => {
    const files = Array.from(e.clipboardData.files || []).filter(f => f.type.startsWith('image/'));
    if (files.length) { e.preventDefault(); files.slice(0, 4).forEach(sendImage); }
  });
  const pane = $('#chatPane');
  pane.ondragover = (e) => e.preventDefault();
  pane.ondrop = (e) => { e.preventDefault(); Array.from(e.dataTransfer.files || []).filter(f => f.type.startsWith('image/')).slice(0, 4).forEach(sendImage); };
  $('#ciSend').addEventListener('click', () => {
    if (CHAT.rec) return stopRecording(false);
    if (ta.value.trim() || CHAT.editing) return sendCurrent();
    startRecording();
  });
  $('#ciEmoji').addEventListener('click', (e) => { e.stopPropagation(); emojiPicker(e.currentTarget, (em) => insertAtCursor(ta, em)); });
  $('#ciImg').addEventListener('click', async () => (await pickFiles('image/*', true)).slice(0, 4).forEach(sendImage));
  $('#ciCode').addEventListener('click', () => { insertAtCursor(ta, (ta.value && !ta.value.endsWith('\n') ? '\n' : '') + '```js\n\n```'); ta.selectionStart = ta.selectionEnd = ta.value.length - 4; autoGrow(ta); upd(); });
  CHAT.updSendIcon = upd;
  setTimeout(() => ta.focus(), 50);
}
function subscribeMessages() {
  if (CHAT.unsubMsgs) CHAT.unsubMsgs();
  let first = true;
  const key = CHAT.active.type + ':' + CHAT.active.id;
  CHAT.unsubMsgs = activeRef().collection('messages').orderBy('ts', 'asc').limitToLast(CHAT.limit).onSnapshot(async qs => {
    if (!CHAT.active || CHAT.active.type + ':' + CHAT.active.id !== key) return;
    const box = $('#chatMsgs'); if (!box) return;
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
    const prevH = box.scrollHeight, prevTop = box.scrollTop;
    const wasFirst = first;
    CHAT.msgs = qs.docs.map(d => ({ id: d.id, ...d.data() }));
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
function renderChatStatus() {
  const el = $('#chatSt'); if (!el || !CHAT.active) return;
  if (CHAT.active.type === 'group') {
    const g = CHAT.doc;
    const t = Object.entries(g.typing || {}).filter(([u, ts]) => u !== S.me.username && ts && now() - ts < 3500).map(([u]) => (S.users[u] || { name: u }).name.split(' ')[0]);
    if (t.length) { el.innerHTML = `<span class="typing-dots"><i></i><i></i><i></i></span>${esc(t.slice(0, 2).join(', '))} yozmoqda`; el.className = 'st on'; }
    else { el.textContent = `${(g.members || []).length} a'zo`; el.className = 'st'; }
    return;
  }
  const o = CHAT.other;
  if (o.typing && now() - o.typing < 3500) { el.innerHTML = '<span class="typing-dots"><i></i><i></i><i></i></span>yozmoqda'; el.className = 'st on'; return; }
  const online = o.online && now() - o.ts < 45000;
  el.className = 'st' + (online ? ' on' : '');
  el.textContent = online ? 'onlayn' : lastSeenText(o.ts);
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
  if (m.type === 'image') return '🖼 Rasm';
  if (m.type === 'voice') return '🎤 Ovozli xabar';
  if (m.type === 'video') return '🎬 Video';
  if (m.type === 'call') return m.call && m.call.video ? '📹 Video qo\'ng\'iroq' : '📞 Qo\'ng\'iroq';
  if (m.type === 'system') return m.content || '';
  if (m.postShare) return '📝 Post';
  return m.content || '';
}
function renderMessages(newIds, hasMore) {
  const box = $('#chatMsgs'); if (!box) return;
  const isGroup = CHAT.active.type === 'group';
  if (!CHAT.msgs.length) {
    const title = isGroup ? CHAT.doc.name : (S.users[CHAT.active.id] || { name: CHAT.active.id }).name;
    box.innerHTML = `<div class="chat-empty"><div class="big-ico emo-big">👋</div><h3>Salom deng!</h3><p>${esc(title)} bilan suhbatni boshlang.</p>
      <div class="row gap">${['Assalomu alaykum!', 'Salom! 👋', 'Tanishganimdan xursandman 🙂'].map(t => `<button class="btn btn-soft btn-sm" data-act="quick-msg" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>`;
    return;
  }
  let html = hasMore ? `<div class="load-more"><button class="btn btn-soft btn-sm" data-act="older-msgs">Oldingi xabarlar</button></div>` : '';
  let lastDay = '';
  CHAT.msgs.forEach((m, i) => {
    const day = new Date(m.ts).toDateString();
    if (day !== lastDay) { html += `<div class="day-sep">${esc(dayLabel(m.ts))}</div>`; lastDay = day; }
    if (m.type === 'system') { html += `<div class="sys-msg" data-mid="${esc(m.id)}">${esc(m.content || '')}</div>`; return; }
    const prev = CHAT.msgs[i - 1], next = CHAT.msgs[i + 1];
    const grpStart = !prev || prev.from !== m.from || m.ts - prev.ts > 300000 || prev.type === 'system' || new Date(prev.ts).toDateString() !== day;
    const grpEnd = !next || next.from !== m.from || next.ts - m.ts > 300000 || next.type === 'system' || new Date(next.ts).toDateString() !== day;
    html += msgHtml(m, { grpStart, grpEnd, isNew: newIds.has(m.id), isGroup });
  });
  box.innerHTML = html;
  bindVoicePlayers(box);
}
function msgHtml(m, o) {
  const mine = m.from === S.me.username;
  const seen = mine && !o.isGroup && CHAT.other.seen >= m.ts;
  const reacts = m.reactions ? Object.entries(m.reactions).filter(([k, v]) => REACT_MAP[k] && v && v.length) : [];
  let body = '';
  const sender = o.isGroup && !mine && o.grpStart ? `<div class="snd" data-act="user" data-u="${esc(m.from)}">${nameHtml(S.users[m.from] || { username: m.from, name: m.from }, { noBadgeLink: true })}</div>` : '';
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
  else if (m.postShare && POSTS[m.postShare]) {
    const p = POSTS[m.postShare]; const pu = S.users[p.author];
    body += `<div class="q" data-act="open-post-id" data-id="${esc(p.id)}"><b>${esc(pu ? pu.name : p.author)}</b><span>${esc((p.text || '🖼 Rasm').slice(0, 120))}</span></div>`;
  } else if (m.postShare) {
    body += `<div class="q" data-act="open-post-id" data-id="${esc(m.postShare)}"><b>📝 Post</b><span>Ochish uchun bosing</span></div>`;
    hydrateSharedPost(m.postShare);
  }
  if (m.type === 'text' && m.content && !(m.postShare && /^forum:\/\/post\//.test(m.content))) body += `<div class="bubble-text">${richText(m.content)}</div>`;
  body += `<span class="meta">${m.editedAt ? 'tahrirlangan · ' : ''}${fmtTime(m.ts)}${mine ? `<span class="tk ${seen ? 'seen' : ''}" data-ts="${m.ts}">${ico(seen ? 'checks' : 'check')}</span>` : ''}</span>`;
  const av = o.isGroup && !mine ? (o.grpEnd ? avatar(S.users[m.from] || { username: m.from, name: m.from }, 'sm') : '<span class="av-sp"></span>') : '';
  return `<div class="msg ${mine ? 'me' : 'them'} ${o.grpEnd ? 'grp-end' : 'mid'} ${o.isNew ? 'new' : ''} ${reacts.length ? 'has-react' : ''} k-${kind}" data-mid="${esc(m.id)}">
    ${av}<div class="bubble">${sender}${body}</div>
    ${reacts.length ? `<div class="reacts">${reacts.map(([k, v]) => `<span class="react-pill ${v.includes(S.me.username) ? 'mine' : ''}" data-act="react" data-id="${esc(m.id)}" data-r="${k}" title="${esc(v.join(', '))}">${REACT_MAP[k]}${v.length > 1 ? `<small>${v.length}</small>` : ''}</span>`).join('')}</div>` : ''}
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
  const canDel = mine || (g && isGroupAdmin(g));
  const items = [
    ['reply', 'Javob berish', 'msg-reply'],
    m.type === 'text' ? ['copy', 'Nusxalash', 'msg-copy'] : null,
    mine && m.type === 'text' && !m.postShare && !m.fwd ? ['edit', 'Tahrirlash', 'msg-edit'] : null,
    ['repost', 'Yuborish', 'msg-forward'],
    ['pin', CHAT.doc.pinned && CHAT.doc.pinned.id === id ? 'Mahkamlashni olish' : 'Mahkamlash', 'msg-pin'],
    m.type === 'image' ? ['download', 'Rasmni ochish', 'msg-img-open'] : null,
    canDel ? ['trash', mine ? "O'chirish" : "O'chirish (admin)", 'msg-del', 1] : null
  ].filter(Boolean);
  const pop = document.createElement('div');
  pop.className = 'menu-pop ctx-menu';
  pop.innerHTML = `<div class="ctx-reacts">${REACTIONS.map(([k, e]) => `<button data-r="${k}" class="${m.reactions && (m.reactions[k] || []).includes(S.me.username) ? 'on' : ''}">${e}</button>`).join('')}</div>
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
  emojify(pop);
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
  try { await activeRef().collection('messages').doc(m.id).delete(); if (m.storagePath && m.from === S.me.username) deleteBlob(m.storagePath); }
  catch (e) { toast('Xatolik', "O'chirilmadi", 'err'); }
});
act('msg-pin', async (el) => {
  const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (!m) return;
  const g = activeGroup();
  if (g && !isGroupAdmin(g)) return toast('Faqat guruh adminlari mahkamlaydi', '', 'err');
  const unpin = CHAT.doc.pinned && CHAT.doc.pinned.id === m.id;
  try { await activeRef().set({ pinned: unpin ? null : { id: m.id, text: msgPreview(m).slice(0, 100), from: m.from, by: S.me.username } }, { merge: true }); }
  catch (e) { toast('Xatolik', '', 'err'); }
});
act('unpin', async () => {
  const g = activeGroup();
  if (g && !isGroupAdmin(g)) return toast('Faqat guruh adminlari', '', 'err');
  try { await activeRef().set({ pinned: null }, { merge: true }); } catch (e) {}
});
act('react', (el) => toggleReaction(el.dataset.id, el.dataset.r));
async function toggleReaction(id, r) {
  const m = CHAT.msgs.find(x => x.id === id); if (!m || !REACT_MAP[r]) return;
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
    b.disabled = true; b.textContent = 'Yuborildi ✓';
    const copy = { type: m.type, content: m.content };
    ['storagePath', 'wave', 'dur', 'postShare'].forEach(k => { if (m[k] != null) copy[k] = m[k]; });
    copy.fwd = m.fwd || { from: m.from, name: (S.users[m.from] || { name: m.from }).name };
    await pushMessage(copy, msgPreview(m), { type: b.dataset.t, id: b.dataset.to });
  });
});
act('chat-menu', (el) => {
  const g = activeGroup();
  const items = [];
  if (!g) items.push({ icon: 'user', label: "Profilni ko'rish", fn: () => go('profile', CHAT.active.id) });
  else items.push({ icon: 'info', label: "Guruh ma'lumoti", fn: () => openGroupInfo() });
  items.push({ icon: 'search', label: 'Xabarlardan qidirish', fn: () => searchInChat() });
  if (!g) items.push({ icon: 'trash', label: 'Mening xabarlarimni tozalash', danger: true, fn: () => clearMyMessages() });
  else items.push({ icon: 'logout', label: 'Guruhdan chiqish', danger: true, fn: () => leaveGroup() });
  showMenu(el, items);
});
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
  await pushMessage({ type: 'text', content: text.slice(0, 4000), ...(extra || {}) }, extra && extra.postShare ? '📝 Post' : text);
}
/* to: { type:'dm'|'group', id } — bo'lmasa joriy suhbat */
async function pushMessage(msg, preview, to) {
  const target = to || CHAT.active; if (!target) return;
  const data = { from: S.me.username, ts: now(), ...msg };
  if (!to && CHAT.replyTo) { data.replyTo = CHAT.replyTo; CHAT.replyTo = null; renderReplyBar(); }
  const last = String(preview || msgPreview(data)).slice(0, 140);
  try {
    if (target.type === 'group') {
      const ref = db.collection('groups').doc(target.id);
      let members = (CHAT.active && CHAT.active.id === target.id && CHAT.doc.members) || null;
      if (!members) { const s = await ref.get(); members = (s.data() || {}).members || []; }
      await ref.collection('messages').add(data);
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
  } catch (e) { console.error(e); toast('Xabar yuborilmadi', 'Internetni tekshiring', 'err'); }
}
async function sendImage(file) {
  const target = CHAT.active; if (!target) return;
  toast('Rasm yuborilmoqda…', '', '');
  try {
    const c = await compressImage(file, 1600, 0.84);
    const up = await uploadBlob(c.blob, 'chat-images', 'jpg');
    await pushMessage({ type: 'image', content: up.url, storagePath: up.path }, '🖼 Rasm', target);
  } catch (e) { toast('Rasm yuborilmadi', '', 'err'); }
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
    b.disabled = true; b.textContent = 'Yuborildi ✓';
    await pushMessage({ type: 'text', content: `forum://post/${postId}`, postShare: postId }, '📝 Post', { type: b.dataset.t, id: b.dataset.to });
  });
}

/* ---------------- ovozli xabar yozish (to'lqin bilan) ---------------- */
async function startRecording() {
  if (!window.MediaRecorder) return toast('Qo\'llab-quvvatlanmaydi', '', 'err');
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
    ['#ciEmoji', '#ciImg', '#ciText', '#ciCode'].forEach(s => row.querySelector(s).classList.add('hidden'));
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
      await pushMessage({ type: 'voice', content: up.url, storagePath: up.path, dur: Math.round(dur * 10) / 10, wave: compressWave(r.levels, 40) }, '🎤 Ovozli xabar', r.target);
    } catch (e) { toast('Ovozli xabar yuborilmadi', '', 'err'); }
  };
  try { r.rec.stop(); } catch (e) {}
  const row = $('#ciRow'); if (!row) return;
  $('#recInd') && $('#recInd').remove();
  ['#ciEmoji', '#ciImg', '#ciText', '#ciCode'].forEach(s => row.querySelector(s).classList.remove('hidden'));
  $('#ciSend').classList.remove('rec');
  CHAT.updSendIcon && CHAT.updSendIcon();
}

/* ---------------- GURUHLAR ---------------- */
act('new-group', () => openGroupEditor());
function openGroupEditor(g) {
  const st = { avatar: g ? g.avatar || null : null, members: g ? [] : [] };
  const m = openModal(`${modalHead(g ? 'Guruhni tahrirlash' : 'Yangi guruh')}<div class="modal-body">
    <div class="edit-av"><div id="gAv">${groupAvatar({ name: g ? g.name : 'G', avatar: st.avatar }, 'lg')}</div><button class="btn btn-soft btn-sm" id="gAvBtn">${ico('image')}Rasm</button></div>
    <label class="fld"><span>Guruh nomi</span><input id="gName" maxlength="60" placeholder="Masalan: Frontend Uzbekistan" value="${esc(g ? g.name : '')}"></label>
    <label class="fld"><span>Tavsif</span><textarea id="gBio" maxlength="300" placeholder="Guruh haqida…">${esc(g ? g.bio || '' : '')}</textarea></label>
    ${g ? '' : `<div class="fld"><span>A'zolar</span><input class="inp" id="gSearch" placeholder="Ism yoki username…"><div id="gRes" class="pick-res"></div><div id="gChips" class="member-chips"></div></div>`}
  </div><div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="gSave">${g ? 'Saqlash' : 'Guruh ochish'}</button></div>`);
  m.querySelector('#gAvBtn').addEventListener('click', async () => {
    const [f] = await pickFiles('image/*'); if (!f) return;
    const c = await compressImage(f, 300, 0.8); st.avatar = c.dataUrl();
    m.querySelector('#gAv').innerHTML = groupAvatar({ name: m.querySelector('#gName').value || 'G', avatar: st.avatar }, 'lg');
  });
  if (!g) {
    const drawChips = () => { m.querySelector('#gChips').innerHTML = st.members.map(u => `<span class="mchip" data-u="${esc(u)}">${avatar(S.users[u], 'xs', { noLink: true })}${esc((S.users[u] || { name: u }).name)} ×</span>`).join(''); };
    m.querySelector('#gChips').addEventListener('click', (e) => { const c = e.target.closest('.mchip'); if (c) { st.members = st.members.filter(x => x !== c.dataset.u); drawChips(); } });
    m.querySelector('#gSearch').addEventListener('input', debounce(async (e) => {
      const q = e.target.value.trim().toLowerCase(); const res = m.querySelector('#gRes');
      if (!q) { res.innerHTML = ''; return; }
      const all = await loadAllUsers();
      const list = all.filter(u => u.username !== S.me.username && !st.members.includes(u.username) && (u.username.includes(q) || (u.name || '').toLowerCase().includes(q))).slice(0, 8);
      res.innerHTML = list.map(u => `<div class="crow" data-pick="${esc(u.username)}">${avatar(u, 'sm', { noLink: true })}<div class="meta"><b>${esc(u.name)}</b><div class="dim">@${esc(u.username)}</div></div></div>`).join('');
    }, 200));
    m.querySelector('#gRes').addEventListener('click', (e) => { const r = e.target.closest('[data-pick]'); if (!r) return; st.members.push(r.dataset.pick); m.querySelector('#gRes').innerHTML = ''; m.querySelector('#gSearch').value = ''; drawChips(); });
  }
  m.querySelector('#gSave').addEventListener('click', async () => {
    const name = m.querySelector('#gName').value.trim(); if (!name) return toast('Guruh nomini kiriting', '', 'err');
    const bio = m.querySelector('#gBio').value.trim();
    const btn = m.querySelector('#gSave'); btn.disabled = true;
    try {
      if (g) {
        await db.collection('groups').doc(g.id).update({ name: name.slice(0, 60), bio: bio.slice(0, 300), avatar: st.avatar });
        await systemMsg(g.id, `${S.me.name} guruh ma'lumotini yangiladi`);
        closeModal(); toast('Saqlandi', '', 'ok');
      } else {
        const ref = db.collection('groups').doc();
        const members = [S.me.username, ...st.members];
        await ref.set({ id: ref.id, name: name.slice(0, 60), bio: bio.slice(0, 300), avatar: st.avatar, owner: S.me.username, admins: [S.me.username], members, createdAt: now(), lastMessage: 'Guruh yaratildi', lastTs: now(), lastFrom: null, unread: Object.fromEntries(members.map(u => [u, 0])), typing: {}, pinned: null });
        await systemMsg(ref.id, `${S.me.name} guruhni yaratdi`);
        closeModal(); go('messages', { type: 'group', id: ref.id });
      }
    } catch (e) { console.error(e); btn.disabled = false; toast('Xatolik', 'Guruh saqlanmadi', 'err'); }
  });
}
async function systemMsg(gid, text) {
  try { await db.collection('groups').doc(gid).collection('messages').add({ from: S.me.username, type: 'system', content: text, ts: now() }); } catch (e) {}
}
act('group-info', () => openGroupInfo());
async function openGroupInfo() {
  const g = activeGroup(); if (!g) return;
  await getUsers(g.members || []);
  const admin = isGroupAdmin(g), owner = g.owner === S.me.username;
  const role = (u) => u === g.owner ? 'Egasi' : (g.admins || []).includes(u) ? 'Admin' : '';
  const members = [...(g.members || [])].sort((a, b) => (role(b) ? 1 : 0) - (role(a) ? 1 : 0));
  const m = openModal(`${modalHead("Guruh ma'lumoti", { right: admin ? `<button class="icon-btn" id="giEdit" title="Tahrirlash">${ico('edit')}</button>` : '<span style="width:38px"></span>' })}<div class="modal-body">
    <div class="gi-head">${groupAvatar(g, 'xl')}<h2>${esc(g.name)}</h2><p class="muted">${(g.members || []).length} a'zo</p>${g.bio ? `<div class="gi-bio">${richText(g.bio)}</div>` : ''}</div>
    ${admin ? `<button class="set-row click" id="giAdd" style="width:100%;border:1px solid var(--line);border-radius:14px">${ico('userPlus')}<div class="s-txt"><b>A'zo qo'shish</b></div></button>` : ''}
    <div class="sec-title">A'zolar</div>
    <div id="giMembers">${members.map(u => { const usr = S.users[u] || { username: u, name: u }; return `<div class="ucard">${avatar(usr, '')}<div class="meta" data-act="user" data-u="${esc(u)}"><div>${nameHtml(usr, { noBadgeLink: true })}</div><div class="uname">@${esc(u)}${role(u) ? ` · <b class="role">${role(u)}</b>` : ''}</div></div>
      ${admin && u !== S.me.username && u !== g.owner ? `<button class="icon-btn" data-gm="${esc(u)}">${ico('dots')}</button>` : ''}</div>`; }).join('')}</div>
    <div class="row gap" style="margin-top:16px"><button class="btn btn-danger grow" id="giLeave">${ico('logout')}Guruhdan chiqish</button>${owner ? `<button class="btn btn-danger" id="giDel">${ico('trash')}O'chirish</button>` : ''}</div>
  </div>`);
  if (admin) m.querySelector('#giEdit').addEventListener('click', () => { closeModal(); openGroupEditor(g); });
  if (admin) m.querySelector('#giAdd').addEventListener('click', () => { closeModal(); addMembersModal(g); });
  m.querySelector('#giLeave').addEventListener('click', () => { closeModal(); leaveGroup(); });
  if (owner) m.querySelector('#giDel').addEventListener('click', async () => {
    const ok = await confirmDialog({ title: "Guruh butunlay o'chirilsinmi?", text: "Barcha a'zolar uchun o'chadi.", ok: "O'chirish", danger: true });
    if (!ok) return;
    try { await db.collection('groups').doc(g.id).delete(); closeModal(); CHAT.active = null; renderChatEmpty(); toast("Guruh o'chirildi", '', 'ok'); } catch (e) { toast('Xatolik', '', 'err'); }
  });
  m.querySelector('#giMembers').addEventListener('click', (e) => {
    const b = e.target.closest('[data-gm]'); if (!b) return; e.stopPropagation();
    const u = b.dataset.gm; const isAdm = (g.admins || []).includes(u);
    const items = [];
    if (owner) items.push({ icon: 'shield', label: isAdm ? 'Adminlikdan olish' : 'Admin qilish', fn: async () => { await db.collection('groups').doc(g.id).update({ admins: isAdm ? FV.arrayRemove(u) : FV.arrayUnion(u) }); systemMsg(g.id, `${S.me.name} ${(S.users[u] || { name: u }).name} ni ${isAdm ? 'adminlikdan oldi' : 'admin qildi'}`); closeModal(); } });
    items.push({ icon: 'ban', label: 'Guruhdan chiqarish', danger: true, fn: async () => { await db.collection('groups').doc(g.id).update({ members: FV.arrayRemove(u), admins: FV.arrayRemove(u) }); systemMsg(g.id, `${S.me.name} ${(S.users[u] || { name: u }).name} ni guruhdan chiqardi`); closeModal(); } });
    showMenu(b, items);
  });
}
async function addMembersModal(g) {
  const m = openModal(`${modalHead("A'zo qo'shish")}<div class="modal-body"><input class="inp" id="amq" placeholder="Ism yoki username…"><div id="amr" style="margin-top:8px"></div></div>`, 'sm');
  const inp = m.querySelector('#amq'); setTimeout(() => inp.focus(), 50);
  inp.addEventListener('input', debounce(async () => {
    const q = inp.value.trim().toLowerCase(); const all = await loadAllUsers();
    const list = all.filter(u => !(g.members || []).includes(u.username) && (!q || u.username.includes(q) || (u.name || '').toLowerCase().includes(q))).slice(0, 12);
    m.querySelector('#amr').innerHTML = list.map(u => `<div class="ucard">${avatar(u, 'sm', { noLink: true })}<div class="meta"><b>${esc(u.name)}</b><div class="dim">@${esc(u.username)}</div></div><button class="btn btn-primary btn-sm" data-add="${esc(u.username)}">Qo'shish</button></div>`).join('');
  }, 200));
  m.querySelector('#amr').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    b.disabled = true;
    try { await db.collection('groups').doc(g.id).update({ members: FV.arrayUnion(b.dataset.add), ['unread.' + b.dataset.add]: 0 }); b.textContent = "Qo'shildi ✓"; systemMsg(g.id, `${S.me.name} ${(S.users[b.dataset.add] || { name: b.dataset.add }).name} ni qo'shdi`); }
    catch (er) { b.disabled = false; toast('Xatolik', '', 'err'); }
  });
}
async function leaveGroup() {
  const g = activeGroup(); if (!g) return;
  if (g.owner === S.me.username && (g.members || []).length > 1) {
    const heir = (g.admins || []).find(a => a !== S.me.username) || g.members.find(u => u !== S.me.username);
    const ok = await confirmDialog({ title: 'Guruhdan chiqasizmi?', text: `Siz guruh egasisiz. Egalik @${heir} ga o'tadi.`, ok: 'Chiqish', danger: true });
    if (!ok) return;
    await db.collection('groups').doc(g.id).update({ owner: heir, admins: FV.arrayUnion(heir) }).catch(() => {});
  } else {
    const ok = await confirmDialog({ title: 'Guruhdan chiqasizmi?', ok: 'Chiqish', danger: true });
    if (!ok) return;
  }
  try {
    await systemMsg(g.id, `${S.me.name} guruhdan chiqdi`);
    await db.collection('groups').doc(g.id).update({ members: FV.arrayRemove(S.me.username), admins: FV.arrayRemove(S.me.username) });
    CHAT.active = null; renderChatEmpty();
  } catch (e) { toast('Xatolik', '', 'err'); }
}
