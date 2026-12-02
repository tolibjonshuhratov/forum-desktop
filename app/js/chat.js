/* =====================================================================
   Forum — shaxsiy xabarlar (Telegram uslubida). LinkTalk bilan bir xil
   ma'lumot tuzilmasi: chats/{a__b} va chats/{a__b}/messages
   message = { from, type:'text'|'image'|'voice'|'video', content, ts,
               storagePath?, replyTo?, editedAt?, reactions?, postShare? }
   ===================================================================== */
const REACTIONS = [['heart', '❤️'], ['like', '👍'], ['lol', '😂'], ['fire', '🔥'], ['wow', '😮'], ['sad', '😢']];
const REACT_MAP = Object.fromEntries(REACTIONS);
const CHAT = {
  rows: [], lastTsMap: {}, active: null, unsubMsgs: null, unsubDoc: null, unsubPres: null,
  msgs: [], seenIds: new Set(), limit: 80, other: { online: false, ts: 0, typing: 0, seen: 0 },
  replyTo: null, editing: null, rec: null, filter: '', typingSentAt: 0, firstList: true
};

/* ---------------- global: suhbatlar ro'yxati + bildirishnoma ---------------- */
function startChatsListener() {
  db.collection('chats').where('participants', 'array-contains', S.me.username).onSnapshot(async (qs) => {
    const rows = [];
    const others = [];
    qs.forEach(d => {
      const c = d.data();
      const other = (c.participants || []).find(p => p !== S.me.username);
      if (!other) return;
      others.push(other);
      rows.push({ key: d.id, other, c, unread: (c.unread && c.unread[S.me.username]) || 0 });
    });
    await getUsers(others);
    rows.sort((a, b) => (b.c.lastTs || 0) - (a.c.lastTs || 0));
    CHAT.rows = rows;
    rows.forEach(r => {
      const prev = CHAT.lastTsMap[r.key];
      CHAT.lastTsMap[r.key] = r.c.lastTs || 0;
      if (CHAT.firstList || !r.c.lastTs || r.c.lastFrom === S.me.username) return;
      if (prev !== undefined && r.c.lastTs <= prev) return;
      const viewing = S.tab === 'messages' && CHAT.active === r.other && S.focused && document.hasFocus();
      if (viewing) return;
      if (getPrefs().notifMsg) {
        const u = S.users[r.other];
        notify({ title: u ? u.name : '@' + r.other, body: r.c.lastMessage || 'Yangi xabar', route: { type: 'chat', id: r.other }, kind: 'msg' });
      }
    });
    CHAT.firstList = false;
    const total = rows.reduce((s, r) => s + r.unread, 0);
    const cnt = $('#msgCnt');
    cnt.textContent = total > 99 ? '99+' : total; cnt.classList.toggle('hidden', !total);
    updateBadge(total);
    if (S.tab === 'messages') renderChatRows();
  }, (e) => console.warn('chats', e));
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
          <div class="msgr-list-head"><h1>Xabarlar</h1>
            <div class="msgr-search">${ico('search')}<input id="chatFilter" placeholder="Suhbat yoki odam qidirish" spellcheck="false"></div></div>
          <div class="msgr-rows" id="chatRows"></div>
        </div>
        <div class="chat" id="chatPane"></div>
      </div>`;
      $('#chatFilter').addEventListener('input', debounce((e) => { CHAT.filter = e.target.value.trim().toLowerCase(); renderChatRows(); }, 150));
    }
    renderChatRows();
    if (param) openChat(param);
    else if (CHAT.active) openChat(CHAT.active);
    else renderChatEmpty();
  }
});
function renderChatEmpty() {
  $('#chatPane').innerHTML = `<div class="chat-empty"><div class="big-ico">${ico('chat')}</div><h3>Xabarlaringiz</h3><p>Do'stlaringiz va hamkasblaringizga shaxsiy xabar yozing.<br>Chapdan suhbatni tanlang yoki yangisini boshlang.</p>
    <button class="btn btn-primary" data-act="new-chat">${ico('edit')}Yangi xabar</button></div>`;
}
async function renderChatRows() {
  const box = $('#chatRows'); if (!box) return;
  const f = CHAT.filter;
  let rows = CHAT.rows;
  if (f) rows = rows.filter(r => { const u = S.users[r.other]; return r.other.includes(f) || (u && (u.name || '').toLowerCase().includes(f)); });
  let html = rows.map(r => {
    const u = S.users[r.other] || { username: r.other, name: r.other };
    const typing = r.c.typing && r.c.typing[r.other] && now() - r.c.typing[r.other] < 4000;
    const mineLast = r.c.lastFrom === S.me.username;
    const seen = mineLast && r.c.seen && r.c.seen[r.other] >= (r.c.lastTs || 0);
    return `<div class="crow ${CHAT.active === r.other ? 'on' : ''}" data-act="open-chat" data-u="${esc(r.other)}">
      ${avatar(u, '', { noLink: true })}
      <div class="meta"><div class="top">${nameHtml(u, { noBadgeLink: true })}<span class="when">${r.c.lastTs ? (now() - r.c.lastTs < 86400000 ? fmtTime(r.c.lastTs) : fmtDate(r.c.lastTs)) : ''}</span></div>
        <div class="last">${mineLast && !typing ? ico(seen ? 'checks' : 'check', 'tk' + (seen ? '' : ' unseen')) : ''}${typing ? '<span class="typing">yozmoqda…</span>' : `<span>${esc(r.c.lastMessage || 'Suhbat boshlandi')}</span>`}
        ${r.unread && CHAT.active !== r.other ? `<span class="badge">${r.unread > 99 ? '99+' : r.unread}</span>` : ''}</div></div></div>`;
  }).join('');
  if (f) {
    try {
      const all = await loadAllUsers();
      const have = new Set(CHAT.rows.map(r => r.other));
      const more = all.filter(u => u.username !== S.me.username && !have.has(u.username) && (u.username.includes(f) || (u.name || '').toLowerCase().includes(f))).slice(0, 12);
      await ensurePerks(more.map(u => u.username));
      if (more.length) html += `<div class="sec-title" style="margin:14px 10px 6px;font-size:.85em;color:var(--muted)">Yangi suhbat</div>` + more.map(u => `<div class="crow" data-act="open-chat" data-u="${esc(u.username)}">${avatar(u, '', { noLink: true })}<div class="meta"><div class="top">${nameHtml(u, { noBadgeLink: true })}</div><div class="last"><span>@${esc(u.username)}${fieldLabel(u) ? ' · ' + esc(fieldLabel(u)) : ''}</span></div></div></div>`).join('');
    } catch (e) {}
  }
  if (!html) html = `<div class="empty" style="padding:40px 10px">${ico('chat')}<h3>${f ? 'Topilmadi' : "Suhbatlar yo'q"}</h3><p>${f ? '' : "Biror profilga kirib “Xabar” tugmasini bosing."}</p></div>`;
  box.innerHTML = html;
}
act('open-chat', (el) => { if (S.tab !== 'messages') go('messages', el.dataset.u); else openChat(el.dataset.u); });
act('dm', (el) => go('messages', el.dataset.u));
act('new-chat', () => { const f = $('#chatFilter'); if (f) { f.focus(); } });

/* ---------------- suhbatni ochish ---------------- */
function stopActiveChat() {
  [CHAT.unsubMsgs, CHAT.unsubDoc, CHAT.unsubPres].forEach(f => f && f());
  CHAT.unsubMsgs = CHAT.unsubDoc = CHAT.unsubPres = null;
  clearInterval(CHAT.statusTimer);
  if (CHAT.rec) stopRecording(true);
}
async function openChat(other) {
  if (!other || other === S.me.username) return;
  const same = CHAT.active === other && CHAT.unsubMsgs;
  if (same) { renderChatRows(); return; }
  stopActiveChat();
  CHAT.active = other; CHAT.msgs = []; CHAT.seenIds = new Set(); CHAT.limit = 80;
  CHAT.replyTo = null; CHAT.editing = null; CHAT.other = { online: false, ts: 0, typing: 0, seen: 0 };
  S.param = other;
  renderChatRows();
  const u = await getUser(other);
  await ensurePerks([other]);
  if (CHAT.active !== other) return;
  if (!u) { $('#chatPane').innerHTML = `<div class="chat-empty"><h3>Foydalanuvchi topilmadi</h3></div>`; return; }
  const key = pairKey(S.me.username, other);
  const pane = $('#chatPane');
  pane.innerHTML = `
    <div class="chat-head">${avatar(u, '', { noLink: true })}
      <div class="meta" data-act="user" data-u="${esc(other)}"><div>${nameHtml(u)}</div><div class="st" id="chatSt">@${esc(other)}</div></div>
      <button class="icon-btn" data-act="user" data-u="${esc(other)}" title="Profil">${ico('user')}</button>
      <button class="icon-btn" data-act="chat-menu" data-u="${esc(other)}" title="Ko'proq">${ico('dots')}</button>
    </div>
    <div class="chat-msgs chat-bg-pattern" id="chatMsgs"><div class="load-more"><span class="spinner"></span></div></div>
    <div class="chat-input">
      <div id="replyBar"></div>
      <div class="ci-row" id="ciRow">
        <button class="icon-btn" id="ciEmoji" title="Emoji">${ico('smile')}</button>
        <button class="icon-btn" id="ciImg" title="Rasm yuborish">${ico('image')}</button>
        <textarea id="ciText" rows="1" placeholder="Xabar yozing…" maxlength="4000"></textarea>
        <button class="ci-send" id="ciSend" title="Ovozli xabar">${ico('mic')}</button>
      </div>
    </div>`;
  const ta = $('#ciText');
  const updSendIcon = () => { if (!CHAT.rec) $('#ciSend').innerHTML = ta.value.trim() || CHAT.editing ? ico(CHAT.editing ? 'check' : 'sendFill') : ico('mic'); };
  ta.addEventListener('input', () => { autoGrow(ta); updSendIcon(); sendTyping(); });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendCurrent(); }
    if (e.key === 'Escape' && (CHAT.replyTo || CHAT.editing)) { CHAT.replyTo = null; if (CHAT.editing) { CHAT.editing = null; ta.value = ''; } renderReplyBar(); updSendIcon(); }
    if (e.key === 'ArrowUp' && !ta.value) { const last = [...CHAT.msgs].reverse().find(m => m.from === S.me.username && m.type === 'text'); if (last) startEdit(last.id); }
  });
  ta.addEventListener('paste', (e) => {
    const files = Array.from(e.clipboardData.files || []).filter(f => f.type.startsWith('image/'));
    if (files.length) { e.preventDefault(); files.slice(0, 4).forEach(sendImage); }
  });
  pane.addEventListener('dragover', (e) => e.preventDefault());
  pane.addEventListener('drop', (e) => { e.preventDefault(); Array.from(e.dataTransfer.files || []).filter(f => f.type.startsWith('image/')).slice(0, 4).forEach(sendImage); });
  $('#ciSend').addEventListener('click', () => {
    if (CHAT.rec) return stopRecording(false);
    if (ta.value.trim() || CHAT.editing) return sendCurrent();
    startRecording();
  });
  $('#ciEmoji').addEventListener('click', (e) => { e.stopPropagation(); emojiPicker(e.currentTarget, (em) => insertAtCursor(ta, em)); });
  $('#ciImg').addEventListener('click', async () => (await pickFiles('image/*', true)).slice(0, 4).forEach(sendImage));
  CHAT.updSendIcon = updSendIcon;
  setTimeout(() => ta.focus(), 50);

  // suhbat hujjati (mavjud bo'lmasa yaratiladi — o'qish qoidalari uchun kerak)
  try { await db.collection('chats').doc(key).set({ participants: [S.me.username, other].sort() }, { merge: true }); } catch (e) { console.warn(e); }
  if (CHAT.active !== other) return;

  CHAT.unsubPres = db.collection('presence').doc(other).onSnapshot(s => {
    const p = s.data();
    CHAT.other.online = !!(p && p.online && now() - p.ts < 45000);
    CHAT.other.ts = p ? p.ts : 0;
    renderChatStatus();
  }, () => {});
  CHAT.unsubDoc = db.collection('chats').doc(key).onSnapshot(s => {
    const d = s.data() || {};
    CHAT.other.typing = (d.typing && d.typing[other]) || 0;
    const seen = (d.seen && d.seen[other]) || 0;
    if (seen !== CHAT.other.seen) { CHAT.other.seen = seen; updateTicks(); }
    renderChatStatus();
  }, () => {});
  CHAT.statusTimer = setInterval(renderChatStatus, 1500);
  subscribeMessages(key);
}
function subscribeMessages(key) {
  if (CHAT.unsubMsgs) CHAT.unsubMsgs();
  let first = true;
  CHAT.unsubMsgs = db.collection('chats').doc(key).collection('messages').orderBy('ts', 'asc').limitToLast(CHAT.limit).onSnapshot(qs => {
    const box = $('#chatMsgs'); if (!box) return;
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
    const prevH = box.scrollHeight, prevTop = box.scrollTop;
    const wasFirst = first;
    CHAT.msgs = qs.docs.map(d => ({ id: d.id, ...d.data() }));
    const newIds = new Set();
    CHAT.msgs.forEach(m => { if (!CHAT.seenIds.has(m.id)) { if (!wasFirst) newIds.add(m.id); CHAT.seenIds.add(m.id); } });
    renderMessages(newIds, qs.docs.length >= CHAT.limit);
    const lastMine = CHAT.msgs.length && CHAT.msgs[CHAT.msgs.length - 1].from === S.me.username && newIds.size;
    if (wasFirst || nearBottom || lastMine) box.scrollTop = box.scrollHeight;
    else if (CHAT.loadingOlder) box.scrollTop = prevTop + (box.scrollHeight - prevH);
    CHAT.loadingOlder = false;
    first = false;
    markSeen(key);
  }, (e) => { console.warn(e); const b = $('#chatMsgs'); if (b) b.innerHTML = '<div class="empty">Xabarlar yuklanmadi</div>'; });
}
function markSeen(key) {
  if (!(S.focused && document.hasFocus()) || S.tab !== 'messages') return;
  const row = CHAT.rows.find(r => r.key === key);
  if (row && !row.unread && row.c.seen && row.c.seen[S.me.username] >= (row.c.lastTs || 0)) return;
  db.collection('chats').doc(key).set({ unread: { [S.me.username]: 0 }, seen: { [S.me.username]: now() } }, { merge: true }).catch(() => {});
}
function renderChatStatus() {
  const el = $('#chatSt'); if (!el) return;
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
  db.collection('chats').doc(pairKey(S.me.username, CHAT.active)).set({ typing: { [S.me.username]: now() } }, { merge: true }).catch(() => {});
}

/* ---------------- xabarlarni chizish ---------------- */
function msgPreview(m) {
  if (!m) return '';
  if (m.type === 'image') return '🖼 Rasm';
  if (m.type === 'voice') return '🎤 Ovozli xabar';
  if (m.type === 'video') return '🎬 Video xabar';
  if (m.postShare) return '📝 Post';
  return m.content || '';
}
function renderMessages(newIds, hasMore) {
  const box = $('#chatMsgs'); if (!box) return;
  const other = S.users[CHAT.active] || { name: CHAT.active };
  if (!CHAT.msgs.length) {
    box.innerHTML = `<div class="chat-empty"><div class="big-ico" style="font-size:38px">👋</div><h3>Salom deng!</h3><p>${esc(other.name)} bilan suhbatni boshlang.</p>
      <div class="row gap">${['Salom! 👋', 'Assalomu alaykum!', 'Tanishganimdan xursandman 🙂'].map(t => `<button class="btn btn-soft btn-sm" data-act="quick-msg" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>`;
    return;
  }
  let html = hasMore ? `<div class="load-more"><button class="btn btn-soft btn-sm" data-act="older-msgs">Oldingi xabarlar</button></div>` : '';
  let lastDay = '';
  CHAT.msgs.forEach((m, i) => {
    const day = new Date(m.ts).toDateString();
    if (day !== lastDay) { html += `<div class="day-sep">${esc(dayLabel(m.ts))}</div>`; lastDay = day; }
    const next = CHAT.msgs[i + 1];
    const grpEnd = !next || next.from !== m.from || next.ts - m.ts > 300000 || new Date(next.ts).toDateString() !== day;
    html += msgHtml(m, { grpEnd, isNew: newIds.has(m.id) });
  });
  box.innerHTML = html;
  box.querySelectorAll('.msg.new').forEach(el => el.classList.add('anim'));
}
function msgHtml(m, o) {
  const mine = m.from === S.me.username;
  const seen = mine && CHAT.other.seen >= m.ts;
  const reacts = m.reactions ? Object.entries(m.reactions).filter(([k, v]) => REACT_MAP[k] && v && v.length) : [];
  let body = '';
  if (m.replyTo) {
    const who = m.replyTo.from === S.me.username ? 'Siz' : (S.users[m.replyTo.from] ? S.users[m.replyTo.from].name : m.replyTo.from);
    body += `<div class="q" data-act="jump-msg" data-id="${esc(m.replyTo.id)}"><b>${esc(who)}</b><span>${esc(m.replyTo.text || '')}</span></div>`;
  }
  const url = safeUrl(m.content);
  if (m.type === 'image' && url) body += `<img class="b-img" src="${esc(url)}" alt="" data-act="msg-img" data-url="${esc(url)}" loading="lazy">`;
  else if (m.type === 'voice' && url) body += `<audio src="${esc(url)}" controls preload="none"></audio>`;
  else if (m.type === 'video' && url) body += `<video src="${esc(url)}" controls playsinline preload="metadata"></video>`;
  else if (m.postShare && POSTS[m.postShare]) {
    const p = POSTS[m.postShare]; const pu = S.users[p.author];
    body += `<div class="q" data-act="open-post-id" data-id="${esc(p.id)}"><b>${esc(pu ? pu.name : p.author)}</b><span>${esc((p.text || '🖼 Rasm').slice(0, 120))}</span></div>`;
  } else if (m.postShare) {
    body += `<div class="q" data-act="open-post-id" data-id="${esc(m.postShare)}"><b>📝 Post</b><span>Ochish uchun bosing</span></div>`;
    hydrateSharedPost(m.postShare);
  }
  if (m.type === 'text' && m.content && !(m.postShare && /^forum:\/\/post\//.test(m.content))) body += `<span class="bubble-text">${richMsg(m.content)}</span>`;
  body += `<span class="meta">${m.editedAt ? 'tahrirlangan · ' : ''}${fmtTime(m.ts)}${mine ? `<span class="tk ${seen ? 'seen' : ''}" data-ts="${m.ts}">${ico(seen ? 'checks' : 'check')}</span>` : ''}</span>`;
  return `<div class="msg ${mine ? 'me' : 'them'} ${o.grpEnd ? 'grp-end' : 'mid'} ${o.isNew ? 'new' : ''} ${reacts.length ? 'has-react' : ''}" data-mid="${esc(m.id)}">
    <div class="bubble">${body}</div>
    ${reacts.length ? `<div class="reacts">${reacts.map(([k, v]) => `<span class="react-pill ${v.includes(S.me.username) ? 'mine' : ''}" data-act="react" data-id="${esc(m.id)}" data-r="${k}">${REACT_MAP[k]}${v.length > 1 ? `<small>${v.length}</small>` : ''}</span>`).join('')}</div>` : ''}
    <div class="msg-tools">
      <button data-act="react-pick" data-id="${esc(m.id)}" title="Reaksiya">${ico('smile')}</button>
      <button data-act="msg-reply" data-id="${esc(m.id)}" title="Javob">${ico('reply')}</button>
      ${m.type === 'text' ? `<button data-act="msg-copy" data-id="${esc(m.id)}" title="Nusxalash">${ico('copy')}</button>` : ''}
      ${mine && m.type === 'text' && !m.postShare ? `<button data-act="msg-edit" data-id="${esc(m.id)}" title="Tahrirlash">${ico('edit')}</button>` : ''}
      ${mine ? `<button data-act="msg-del" data-id="${esc(m.id)}" title="O'chirish">${ico('trash')}</button>` : ''}
    </div>
  </div>`;
}
function richMsg(t) {
  return esc(t).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, (m) => `<a href="#" data-act="ext" data-url="${m}">${m}</a>`)
    .replace(/forum:\/\/(post|u)\/([A-Za-z0-9_]+)/g, (m, t2, id) => `<a href="#" data-act="${t2 === 'post' ? 'open-post-id' : 'user'}" data-id="${id}" data-u="${id}">${m}</a>`);
}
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
act('older-msgs', () => { CHAT.limit += 80; CHAT.loadingOlder = true; subscribeMessages(pairKey(S.me.username, CHAT.active)); });
act('quick-msg', (el) => sendText(el.dataset.t));
act('msg-img', (el) => lightbox([el.dataset.url]));
act('open-post-id', (el) => go('post', el.dataset.id));
act('jump-msg', (el) => {
  const t = $(`#chatMsgs .msg[data-mid="${CSS.escape(el.dataset.id)}"]`);
  if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.remove('hl'); void t.offsetWidth; t.classList.add('hl'); }
});
act('msg-copy', (el) => { const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (m) copyText(m.content, 'Nusxalandi'); });
act('msg-reply', (el) => {
  const m = CHAT.msgs.find(x => x.id === el.dataset.id); if (!m) return;
  CHAT.editing = null;
  CHAT.replyTo = { id: m.id, from: m.from, text: msgPreview(m).slice(0, 120) };
  renderReplyBar(); $('#ciText').focus(); CHAT.updSendIcon && CHAT.updSendIcon();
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
  const ok = await confirmDialog({ title: "Xabar o'chirilsinmi?", text: "Xabar ikkala tomondan ham o'chadi.", ok: "O'chirish", danger: true });
  if (!ok) return;
  try { await db.collection('chats').doc(pairKey(S.me.username, CHAT.active)).collection('messages').doc(m.id).delete(); if (m.storagePath) deleteBlob(m.storagePath); }
  catch (e) { toast('Xatolik', "O'chirilmadi", 'err'); }
});
act('react-pick', (el) => {
  closeMenus();
  const pop = document.createElement('div');
  pop.className = 'menu-pop';
  pop.style.minWidth = '0'; pop.style.display = 'flex'; pop.style.gap = '2px';
  pop.innerHTML = REACTIONS.map(([k, e]) => `<button data-r="${k}" style="width:42px;height:42px;justify-content:center;font-size:22px;padding:0">${e}</button>`).join('');
  pop.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); closeMenus(); toggleReaction(el.dataset.id, b.dataset.r); });
  placePop(pop, el);
});
act('react', (el) => toggleReaction(el.dataset.id, el.dataset.r));
async function toggleReaction(id, r) {
  const m = CHAT.msgs.find(x => x.id === id); if (!m || !REACT_MAP[r]) return;
  const has = m.reactions && m.reactions[r] && m.reactions[r].includes(S.me.username);
  const ref = db.collection('chats').doc(pairKey(S.me.username, CHAT.active)).collection('messages').doc(id);
  try {
    const upd = { ['reactions.' + r]: has ? FV.arrayRemove(S.me.username) : FV.arrayUnion(S.me.username) };
    // bitta odam — bitta reaksiya
    if (!has && m.reactions) Object.keys(m.reactions).forEach(k => { if (k !== r && (m.reactions[k] || []).includes(S.me.username)) upd['reactions.' + k] = FV.arrayRemove(S.me.username); });
    await ref.update(upd);
  } catch (e) { toast('Reaksiya qo\'yilmadi', "firestore.rules yangilanganini tekshiring", 'err'); }
}
act('chat-menu', (el) => {
  const u = el.dataset.u;
  showMenu(el, [
    { icon: 'user', label: 'Profilni ko\'rish', fn: () => go('profile', u) },
    { icon: 'search', label: 'Xabarlardan qidirish', fn: () => searchInChat() },
    { icon: 'trash', label: 'Mening xabarlarimni tozalash', danger: true, fn: () => clearMyMessages() }
  ]);
});
async function searchInChat() {
  const q = prompt('Qidiriladigan so\'z:'); if (!q) return;
  const hit = [...CHAT.msgs].reverse().find(m => (m.content || '').toLowerCase().includes(q.toLowerCase()) && m.type === 'text');
  if (!hit) return toast('Topilmadi', `"${q}" yuklangan xabarlar orasida yo'q`, 'err');
  ACTIONS['jump-msg']({ dataset: { id: hit.id } });
}
async function clearMyMessages() {
  const ok = await confirmDialog({ title: "O'z xabarlaringiz o'chirilsinmi?", text: "Shu suhbatda yuborgan (yuklangan) xabarlaringiz ikkala tomondan o'chadi.", ok: "O'chirish", danger: true });
  if (!ok) return;
  const key = pairKey(S.me.username, CHAT.active);
  const mine = CHAT.msgs.filter(m => m.from === S.me.username);
  for (let i = 0; i < mine.length; i += 400) {
    const b = db.batch();
    mine.slice(i, i + 400).forEach(m => b.delete(db.collection('chats').doc(key).collection('messages').doc(m.id)));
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
    try { await db.collection('chats').doc(pairKey(S.me.username, CHAT.active)).collection('messages').doc(ed.id).update({ content: text.slice(0, 4000), editedAt: now() }); }
    catch (e) { toast('Tahrirlanmadi', "firestore.rules yangilanganini tekshiring", 'err'); }
    return;
  }
  if (!text) return;
  ta.value = ''; autoGrow(ta); CHAT.updSendIcon();
  await sendText(text);
}
async function sendText(text, extra) {
  await pushMessage({ type: 'text', content: text.slice(0, 4000), ...(extra || {}) }, extra && extra.postShare ? '📝 Post' : text);
}
async function pushMessage(msg, preview, toUser) {
  const other = toUser || CHAT.active; if (!other) return;
  const key = pairKey(S.me.username, other);
  const ref = db.collection('chats').doc(key);
  const data = { from: S.me.username, ts: now(), ...msg };
  if (!toUser && CHAT.replyTo) { data.replyTo = CHAT.replyTo; CHAT.replyTo = null; renderReplyBar(); }
  try {
    await ref.set({ participants: [S.me.username, other].sort() }, { merge: true });
    await ref.collection('messages').add(data);
    await ref.set({ lastMessage: String(preview || msgPreview(data)).slice(0, 140), lastTs: data.ts, lastFrom: S.me.username, typing: { [S.me.username]: 0 } }, { merge: true });
    await ref.update({ ['unread.' + other]: FV.increment(1) });
    playSound('sent');
  } catch (e) { console.error(e); toast('Xabar yuborilmadi', 'Internetni tekshiring', 'err'); }
}
async function sendImage(file) {
  const other = CHAT.active; if (!other) return;
  toast('Rasm yuborilmoqda…', '', '');
  try {
    const c = await compressImage(file, 1600, 0.84);
    const up = await uploadBlob(c.blob, 'chat-images', 'jpg');
    if (CHAT.active === other) await pushMessage({ type: 'image', content: up.url, storagePath: up.path }, '🖼 Rasm', other);
  } catch (e) { toast('Rasm yuborilmadi', '', 'err'); }
}
async function sharePostToChat(postId) {
  const recent = CHAT.rows.slice(0, 12).map(r => r.other);
  const fol = [...S.following].filter(u => !recent.includes(u)).slice(0, 20);
  const users = await getUsers([...recent, ...fol]);
  const m = openModal(`${modalHead('Xabarda yuborish')}<div class="modal-body">${users.length ? users.map(u => `<div class="ucard">${avatar(u, '', { noLink: true })}<div class="meta"><div>${nameHtml(u, { noBadgeLink: true })}</div><div class="uname">@${esc(u.username)}</div></div><button class="btn btn-primary btn-sm" data-to="${esc(u.username)}">Yuborish</button></div>`).join('') : emptyHtml('chat', "Suhbatlar yo'q", "Avval kimgadir obuna bo'ling yoki yozing.")}</div>`);
  m.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-to]'); if (!b) return;
    b.disabled = true; b.textContent = 'Yuborildi ✓';
    await pushMessage({ type: 'text', content: `forum://post/${postId}`, postShare: postId }, '📝 Post', b.dataset.to);
  });
}

/* ---------------- ovozli xabar ---------------- */
async function startRecording() {
  if (!window.MediaRecorder) return toast('Qo\'llab-quvvatlanmaydi', '', 'err');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    CHAT.rec = { rec, stream, chunks, start: now(), other: CHAT.active, mime: rec.mimeType || mime };
    rec.start();
    const row = $('#ciRow');
    row.querySelector('#ciEmoji').classList.add('hidden'); row.querySelector('#ciImg').classList.add('hidden'); row.querySelector('#ciText').classList.add('hidden');
    const ind = document.createElement('div'); ind.className = 'rec-ind'; ind.id = 'recInd';
    ind.innerHTML = `<i></i><span id="recT">0:00</span><span class="dim" style="font-weight:500;margin-left:auto;cursor:pointer" id="recCancel">Bekor qilish</span>`;
    row.insertBefore(ind, $('#ciSend'));
    $('#recCancel').addEventListener('click', () => stopRecording(true));
    $('#ciSend').classList.add('rec'); $('#ciSend').innerHTML = ico('sendFill');
    CHAT.rec.timer = setInterval(() => {
      const s = Math.floor((now() - CHAT.rec.start) / 1000);
      const t = $('#recT'); if (t) t.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      if (s >= 300) stopRecording(false);
    }, 250);
  } catch (e) { toast('Mikrofonga ruxsat yo\'q', 'Tizim sozlamalaridan ruxsat bering', 'err'); }
}
function stopRecording(cancel) {
  const r = CHAT.rec; if (!r) return;
  CHAT.rec = null;
  clearInterval(r.timer);
  r.rec.onstop = async () => {
    r.stream.getTracks().forEach(t => t.stop());
    if (cancel || now() - r.start < 700) return;
    const blob = new Blob(r.chunks, { type: r.mime || 'audio/webm' });
    try {
      const up = await uploadBlob(blob, 'chat-voice', (r.mime || '').includes('mp4') ? 'm4a' : 'webm');
      await pushMessage({ type: 'voice', content: up.url, storagePath: up.path }, '🎤 Ovozli xabar', r.other);
    } catch (e) { toast('Ovozli xabar yuborilmadi', '', 'err'); }
  };
  try { r.rec.stop(); } catch (e) {}
  const row = $('#ciRow'); if (!row) return;
  $('#recInd') && $('#recInd').remove();
  ['#ciEmoji', '#ciImg', '#ciText'].forEach(s => row.querySelector(s).classList.remove('hidden'));
  $('#ciSend').classList.remove('rec');
  CHAT.updSendIcon && CHAT.updSendIcon();
}
