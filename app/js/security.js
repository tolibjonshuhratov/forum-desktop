/* =====================================================================
   Forum — XAVFSIZLIK: qurilmalar va yangi qurilma tasdig'i (Telegram kabi)
   users/{u}/sessions/{deviceId} = { device, os, app, ip, loc, createdAt, lastActive,
                                    status:'active'|'pending'|'terminated', codeHash, by }
   users/{u}/inbox/{id}          = "Forum" xizmat chati xabarlari (kod, ogohlantirish)
   Jarayon:
     1) Yangi qurilmada kirilsa va boshqa faol qurilma bo'lsa — yangi qurilma "kutish"
        holatiga o'tadi, 5 xonali kod yaratiladi.
     2) Eski qurilmalarda "Forum" chatiga kod + ma'lumot (qurilma, joy, vaqt) keladi,
        tepada "Yangi qurilma ulandi — bu sizmisiz?" banneri chiqadi.
     3) "Ha" — qurilma ruxsat oladi. "Yo'q" — qurilma darhol akkauntdan chiqariladi.
        Yangi qurilmada kodni kiritish ham ruxsat beradi.
   Eslatma: to'liq server darajasidagi majburlash uchun Cloud Functions kerak; shu sabab
   "Yo'q" bosilganda parolni almashtirish ham taklif qilinadi (barcha tokenlar bekor bo'ladi).
   ===================================================================== */
const SEC = { sid: null, unsubMine: null, unsubAll: null, sessions: [], pendingShown: new Set(), hb: null, inboxUnsub: null, inbox: [], cfgUnsub: null, cfg: {} };
const PENDING_TTL = 15 * 60000;
function deviceId() {
  try {
    let id = localStorage.getItem('forum_device_id');
    if (!id || !/^[A-Za-z0-9]{20}$/.test(id)) { id = randCode(20); localStorage.setItem('forum_device_id', id); }
    return id;
  } catch (e) { return SEC.sid || (SEC.sid = randCode(20)); }
}
async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
}
async function deviceInfo() {
  let host = '', osName = '', app = 'web';
  try {
    if (DESKTOP) {
      const i = await DESKTOP.info(); app = i.version;
      if (DESKTOP.device) { const d = await DESKTOP.device(); host = d.host || ''; osName = d.os || ''; }
    }
  } catch (e) {}
  if (!osName) {
    const ua = navigator.userAgent;
    osName = /Windows NT 10/.test(ua) ? 'Windows 10/11' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : 'Noma\'lum';
  }
  return { device: host || (DESKTOP ? 'Forum Desktop' : 'Brauzer'), os: osName, app };
}
const sessCol = () => db.collection('users').doc(S.me.username).collection('sessions');
const inboxCol = () => db.collection('users').doc(S.me.username).collection('inbox');
function sessLabel(s) { return `${s.device || 'Qurilma'} · ${s.os || ''}`; }
function sessWhere(s) { return [s.loc, s.ip].filter(Boolean).join(' · ') || "Joylashuv noma'lum"; }

async function startSecurity(opts) {
  SEC.sid = deviceId();
  startInbox();
  startRemoteConfig();
  const ref = sessCol().doc(SEC.sid);
  let mine = null;
  try { const s = await ref.get(); mine = s.exists ? s.data() : null; } catch (e) { console.warn('session', e); return; }
  const info = await deviceInfo();
  if (!mine || mine.status === 'terminated') {
    // boshqa faol qurilmalar bormi?
    let others = [];
    try { const qs = await sessCol().where('status', '==', 'active').get(); others = qs.docs.filter(d => d.id !== SEC.sid && now() - (d.data().lastActive || 0) < 30 * 864e5); } catch (e) {}
    const geo = await ipLocate().catch(() => null);
    const base = { ...info, ip: '', loc: geo ? [geo.city, geo.country].filter(Boolean).join(', ') : '', createdAt: now(), lastActive: now() };
    try { const r = await fetch('https://ipwho.is/?fields=ip', { cache: 'no-store' }); const j = await r.json(); if (j && j.ip) base.ip = String(j.ip).slice(0, 45); } catch (e) {}
    if (!others.length || opts.fresh) {
      await ref.set({ ...base, status: 'active', codeHash: '' }).catch(() => {});
    } else {
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 90000 + 10000);
      const codeHash = await sha256(code + ':' + SEC.sid);
      await ref.set({ ...base, status: 'pending', codeHash, tries: 0 }).catch(() => {});
      await inboxCol().add({
        kind: 'login', sid: SEC.sid, code, ts: now(), read: false,
        text: `Akkauntingizga yangi qurilmadan kirildi.\n\nQurilma: ${sessLabel(base)}\nJoylashuv: ${sessWhere(base)}\nVaqt: ${fmtDate(now(), true)} ${fmtTime(now())}\n\nTasdiqlash kodi: ${code}\n\nAgar bu siz bo'lmasangiz — “Yo'q, bu men emas” tugmasini bosing va parolingizni darhol almashtiring. Kodni hech kimga bermang, Forum xodimlari ham uni so'ramaydi.`
      }).catch(() => {});
      showPendingLock(base);
    }
  } else {
    ref.update({ lastActive: now(), app: info.app, os: info.os, device: info.device }).catch(() => {});
    if (mine.status === 'pending') showPendingLock(mine);
  }
  // o'z sessiyamni kuzatish: chiqarib yuborilsam — chiqaman
  SEC.unsubMine = ref.onSnapshot(s => {
    const d = s.data();
    if (!s.exists || (d && d.status === 'terminated')) return kickedOut();
    if (d && d.status === 'active') hidePendingLock();
  }, () => {});
  // boshqa qurilmalar (yangi ulanishlar uchun banner)
  SEC.unsubAll = sessCol().onSnapshot(qs => {
    SEC.sessions = qs.docs.map(d => ({ id: d.id, ...d.data() }));
    const me = SEC.sessions.find(x => x.id === SEC.sid);
    if (!me || me.status !== 'active') return;
    SEC.sessions.filter(x => x.id !== SEC.sid && x.status === 'pending' && now() - (x.createdAt || 0) < PENDING_TTL).forEach(showNewDeviceBanner);
    SEC.sessions.filter(x => x.status !== 'pending').forEach(x => { const b = document.querySelector(`.newdev-banner[data-sid="${x.id}"]`); if (b) b.remove(); });
    if (S.tab === 'settings' && $('#devList')) drawDevices();
  }, () => {});
  SEC.hb = setInterval(() => ref.update({ lastActive: now() }).catch(() => {}), 5 * 60000);
}
async function kickedOut() {
  if (SEC.kicked) return; SEC.kicked = true;
  try { localStorage.removeItem('forum_device_id'); } catch (e) {}
  const o = document.createElement('div'); o.className = 'sec-lock';
  o.innerHTML = `<div class="sl-card"><div class="sl-ico red">${ico('lock')}</div><h2>Bu qurilma chiqarildi</h2><p>Akkaunt egasi boshqa qurilmadan bu qurilmani chiqarib yubordi. Agar bu siz bo'lsangiz — qaytadan kiring.</p></div>`;
  document.body.appendChild(o);
  try { await auth.signOut(); } catch (e) {}
  setTimeout(() => location.reload(), 2600);
}

/* ---------------- yangi qurilma: kutish ekrani ---------------- */
function showPendingLock(s) {
  if ($('#secLock')) return;
  const o = document.createElement('div'); o.className = 'sec-lock'; o.id = 'secLock';
  o.innerHTML = `<div class="sl-card"><div class="sl-ico">${ico('devices')}</div><h2>Kirishni tasdiqlang</h2>
    <p>Xavfsizlik uchun bu yangi qurilmani tasdiqlash kerak. Boshqa qurilmangizdagi Forum'da <b>“Forum”</b> chatiga 5 xonali kod yuborildi va tepada “Bu sizmisiz?” degan xabar chiqdi.</p>
    <div class="sl-code"><input id="slCode" inputmode="numeric" maxlength="5" placeholder="• • • • •" autocomplete="one-time-code"></div>
    <div class="sl-err" id="slErr"></div>
    <button class="btn btn-primary btn-lg" id="slOk" style="width:100%">Tasdiqlash</button>
    <p class="dim sl-hint">Boshqa qurilmada “Ha, bu men” bosilsa ham avtomatik ochiladi.</p>
    <button class="btn btn-ghost" id="slOut">${ico('logout')}Chiqish</button></div>`;
  document.body.appendChild(o);
  const inp = o.querySelector('#slCode'); setTimeout(() => inp.focus(), 100);
  inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 5); if (inp.value.length === 5) o.querySelector('#slOk').click(); });
  o.querySelector('#slOut').onclick = async () => { await sessCol().doc(SEC.sid).delete().catch(() => {}); await auth.signOut(); location.reload(); };
  o.querySelector('#slOk').onclick = async () => {
    const code = inp.value.trim(); const err = o.querySelector('#slErr');
    if (code.length !== 5) { err.textContent = '5 xonali kodni kiriting'; return; }
    const ref = sessCol().doc(SEC.sid);
    const snap = await ref.get().catch(() => null); const d = snap && snap.data();
    if (!d) return kickedOut();
    if ((d.tries || 0) >= 5) { err.textContent = "Juda ko'p urinish. Boshqa qurilmadan tasdiqlang yoki qayta kiring."; return; }
    if (now() - (d.createdAt || 0) > PENDING_TTL) { err.textContent = "Kod muddati tugadi. Chiqib, qayta kiring."; return; }
    const h = await sha256(code + ':' + SEC.sid);
    if (h !== d.codeHash) { await ref.update({ tries: (d.tries || 0) + 1 }).catch(() => {}); err.textContent = `Kod noto'g'ri. ${4 - (d.tries || 0)} ta urinish qoldi.`; inp.value = ''; return; }
    await ref.update({ status: 'active', codeHash: '', by: 'code' }).catch(() => {});
    hidePendingLock();
  };
}
function hidePendingLock() { const o = $('#secLock'); if (o) { o.remove(); toast('Qurilma tasdiqlandi', 'Xush kelibsiz!', 'ok'); } }

/* ---------------- eski qurilma: "Bu sizmisiz?" banneri ---------------- */
function showNewDeviceBanner(s) {
  if (SEC.pendingShown.has(s.id) && document.querySelector(`.newdev-banner[data-sid="${s.id}"]`)) return;
  SEC.pendingShown.add(s.id);
  let box = $('#secBanners');
  if (!box) { box = document.createElement('div'); box.id = 'secBanners'; document.body.appendChild(box); }
  const el = document.createElement('div'); el.className = 'newdev-banner'; el.dataset.sid = s.id;
  el.innerHTML = `<div class="nb-ico">${ico('devices')}</div><div class="grow"><b>Yangi qurilma ulandi — bu sizmisiz?</b>
    <span>${esc(sessLabel(s))} · ${esc(sessWhere(s))} · ${fmtTime(s.createdAt || now())}</span></div>
    <button class="btn btn-primary btn-sm" data-nb="yes">Ha, bu men</button><button class="btn btn-danger btn-sm" data-nb="no">Yo'q, chiqarish</button>`;
  box.appendChild(el);
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-nb]'); if (!b) return;
    if (b.dataset.nb === 'yes') { await sessCol().doc(s.id).update({ status: 'active', codeHash: '', by: SEC.sid }).catch(() => {}); el.remove(); toast('Qurilmaga ruxsat berildi', '', 'ok'); }
    else { await terminateSession(s.id); el.remove(); suggestPasswordChange(); }
  });
  if (DESKTOP) DESKTOP.notify({ title: 'Forum — yangi qurilma', body: `${sessLabel(s)} akkauntingizga kirmoqchi. Bu sizmisiz?`, force: true });
  playSound('msg');
}
async function terminateSession(sid) {
  try { await sessCol().doc(sid).update({ status: 'terminated', codeHash: '', endedAt: now(), by: SEC.sid }); toast('Qurilma chiqarildi', '', 'ok'); }
  catch (e) { toast('Xatolik', '', 'err'); }
}
async function suggestPasswordChange() {
  const ok = await confirmDialog({ title: 'Parolni hozir almashtiring', text: "Kimdir parolingizni bilib olgan bo'lishi mumkin. Parolni almashtirsangiz, begona qurilmadagi kirish ham butunlay bekor bo'ladi.", ok: 'Parolni almashtirish', cancel: 'Keyinroq' });
  if (ok && ACTIONS['change-pass']) ACTIONS['change-pass']();
}

/* ---------------- qurilmalar ro'yxati (sozlamalar) ---------------- */
act('devices', () => {
  openModal(`${modalHead('Qurilmalar')}<div class="modal-body"><div id="devList"></div></div>`, '');
  drawDevices();
});
function drawDevices() {
  const box = $('#devList'); if (!box) return;
  const L = SEC.sessions.filter(s => s.status !== 'terminated').sort((a, b) => (b.id === SEC.sid) - (a.id === SEC.sid) || (b.lastActive || 0) - (a.lastActive || 0));
  const cur = L.find(s => s.id === SEC.sid);
  const others = L.filter(s => s.id !== SEC.sid);
  const row = (s, me) => `<div class="dev-row"><div class="dev-ico">${ico(/mac|ios/i.test(s.os) ? 'monitor' : 'devices')}</div><div class="grow"><b>${esc(sessLabel(s))}${me ? ' <span class="chip on-green">shu qurilma</span>' : s.status === 'pending' ? ' <span class="chip on-red">tasdiqlanmagan</span>' : ''}</b>
    <span>Forum ${esc(s.app || '')} · ${esc(sessWhere(s))}</span><span>${me ? 'Hozir faol' : 'Oxirgi faollik: ' + (now() - (s.lastActive || 0) < 600000 ? 'hozirgina' : fmtDate(s.lastActive, true) + ' ' + fmtTime(s.lastActive))}</span></div>
    ${me ? '' : `<button class="btn btn-soft btn-sm" data-term="${esc(s.id)}">Chiqarish</button>`}</div>`;
  box.innerHTML = `<div class="sec-title" style="margin-top:0">Joriy qurilma</div>${cur ? row(cur, true) : ''}
    ${others.length ? `<button class="btn btn-danger" id="devAll" style="width:100%;margin:12px 0">${ico('logout')}Boshqa barcha qurilmalarni chiqarish</button><div class="sec-title">Faol qurilmalar · ${others.length}</div>${others.map(s => row(s, false)).join('')}` : '<p class="dim" style="margin-top:12px">Boshqa qurilmalar yo\'q.</p>'}
    <p class="dim" style="font-size:.84em;margin-top:14px">Yangi qurilmadan kirilganda bu yerga va “Forum” chatiga xabar keladi. Tanimagan qurilmani chiqaring va parolni almashtiring.</p>`;
  box.onclick = async (e) => {
    const t = e.target.closest('[data-term]');
    if (t) { if (await confirmDialog({ title: 'Qurilma chiqarilsinmi?', ok: 'Chiqarish', danger: true })) terminateSession(t.dataset.term); }
    if (e.target.closest('#devAll')) {
      if (!(await confirmDialog({ title: 'Barcha boshqa qurilmalar chiqarilsinmi?', text: 'Faqat shu qurilma qoladi.', ok: 'Chiqarish', danger: true }))) return;
      for (const s of others) await sessCol().doc(s.id).update({ status: 'terminated', endedAt: now(), by: SEC.sid }).catch(() => {});
      toast('Boshqa qurilmalar chiqarildi', '', 'ok');
    }
  };
}

/* ---------------- "Forum" xizmat chati ---------------- */
function startInbox() {
  SEC.inboxUnsub = inboxCol().orderBy('ts', 'desc').limit(50).onSnapshot(qs => {
    const prev = new Set(SEC.inbox.map(x => x.id));
    SEC.inbox = qs.docs.map(d => ({ id: d.id, ...d.data() })).reverse();
    const fresh = SEC.inbox.filter(x => !prev.has(x.id) && !x.read && x.sid !== SEC.sid);
    if (prev.size && fresh.length) fresh.forEach(x => notify({ title: 'Forum', body: x.kind === 'login' ? 'Yangi qurilmadan kirish — kod va ma\'lumot' : String(x.text || '').slice(0, 100), route: { type: 'forum' }, kind: 'msg' }));
    if (typeof mergeRows === 'function') mergeRows();
    if (CHAT.active && CHAT.active.type === 'forum') renderForumChat();
  }, () => {});
}
function forumUnread() { return SEC.inbox.filter(x => !x.read && x.sid !== SEC.sid).length; }
function forumRowHtml() {
  if (!SEC.inbox.length) return '';
  const last = SEC.inbox[SEC.inbox.length - 1];
  const on = CHAT.active && CHAT.active.type === 'forum';
  const un = forumUnread();
  return `<div class="crow forum-row ${on ? 'on' : ''}" data-act="open-forum-chat"><div class="av forum-av"><img src="./assets/logo.png" alt=""></div>
    <div class="meta"><div class="top"><span class="name-wrap"><span class="nm">Forum</span>${checkSvg(null, true)}</span><span class="when">${fmtTime(last.ts)}</span></div>
    <div class="last"><span>${esc(last.kind === 'login' ? 'Yangi qurilmadan kirish' : String(last.text || '').split('\n')[0])}</span>${un && !on ? `<span class="badge">${un}</span>` : ''}</div></div></div>`;
}
act('open-forum-chat', () => { if (S.tab !== 'messages') go('messages'); setTimeout(openForumChat, 0); });
function openForumChat() {
  stopActiveChat();
  CHAT.active = { type: 'forum', id: 'forum' };
  renderChatRows();
  renderForumChat();
  SEC.inbox.filter(x => !x.read).forEach(x => inboxCol().doc(x.id).update({ read: true }).catch(() => {}));
}
function renderForumChat() {
  const pane = $('#chatPane'); if (!pane) return;
  pane.innerHTML = `<div class="chat-head"><div class="av forum-av"><img src="./assets/logo.png" alt=""></div><div class="meta"><div><span class="name-wrap"><span class="nm">Forum</span>${checkSvg(null, true)}</span></div><div class="st">rasmiy xizmat xabarlari</div></div>
    <button class="icon-btn" data-act="devices" title="Qurilmalar">${ico('devices')}</button></div>
    <div class="chat-msgs chat-bg-pattern" id="chatMsgs">${SEC.inbox.map(x => {
      const s = SEC.sessions.find(z => z.id === x.sid);
      const pend = s && s.status === 'pending' && now() - (s.createdAt || 0) < PENDING_TTL && x.sid !== SEC.sid;
      return `<div class="msg them grp-end"><div class="bubble forum-bubble">${x.kind === 'login' ? `<div class="fb-title">${ico('lock')}Kirish kodi</div>` : ''}<div class="bubble-text">${esc(x.text || '').replace(/\n/g, '<br>').replace(/Tasdiqlash kodi: (\d{5})/, (m, c) => `Tasdiqlash kodi: <b class="fb-code">${c}</b>`)}</div>
        ${pend ? `<div class="fb-btns"><button class="btn btn-primary btn-sm" data-fb="yes" data-sid="${esc(x.sid)}">Ha, bu men</button><button class="btn btn-danger btn-sm" data-fb="no" data-sid="${esc(x.sid)}">Yo'q, bu men emas</button></div>` : s && x.kind === 'login' ? `<div class="fb-state">${s.status === 'active' ? 'Ruxsat berilgan' : s.status === 'terminated' ? 'Chiqarib yuborilgan' : 'Muddati tugagan'}</div>` : ''}
        <span class="meta">${fmtDate(x.ts)} ${fmtTime(x.ts)}</span></div></div>`;
    }).join('') || '<div class="chat-empty"><p>Xabarlar yo\'q</p></div>'}</div>
    <div class="chat-input"><div class="ci-locked">${ico('shield')}Bu rasmiy xizmat chati — javob yozib bo'lmaydi</div></div>`;
  const box = $('#chatMsgs'); box.scrollTop = box.scrollHeight;
  box.onclick = async (e) => {
    const b = e.target.closest('[data-fb]'); if (!b) return;
    if (b.dataset.fb === 'yes') { await sessCol().doc(b.dataset.sid).update({ status: 'active', codeHash: '', by: SEC.sid }).catch(() => {}); toast('Ruxsat berildi', '', 'ok'); }
    else { await terminateSession(b.dataset.sid); suggestPasswordChange(); }
    renderForumChat();
  };
}

/* ---------------- masofaviy sozlamalar (admin boshqaradi) ---------------- */
function startRemoteConfig() {
  SEC.cfgUnsub = db.collection('config').doc('app').onSnapshot(s => { SEC.cfg = s.exists ? s.data() : {}; applyRemoteConfig(); }, () => {});
}
function featureOn(k) { const f = (SEC.cfg && SEC.cfg.features) || {}; return f[k] !== false; }
function safeCss(css) {
  return String(css || '').slice(0, 20000).replace(/@import[^;]*;?/gi, '').replace(/url\s*\(/gi, 'none(').replace(/expression\s*\(/gi, 'none(').replace(/<\/?style/gi, '').replace(/javascript:/gi, '');
}
function applyRemoteConfig() {
  const c = SEC.cfg || {};
  // e'lon
  let an = $('#announceBar');
  const a = c.announce || {};
  const dismissed = (() => { try { return localStorage.getItem('forum_ann_hide') === String(a.v || ''); } catch (e) { return false; } })();
  if (a.on && a.text && !dismissed) {
    const kind = ['info', 'ok', 'warn', 'danger'].includes(a.kind) ? a.kind : 'info';
    const label = { info: "E'lon", ok: 'Yangilik', warn: 'Diqqat', danger: 'Muhim' }[kind];
    const icon = { info: 'bell', ok: 'sparkles', warn: 'info', danger: 'shield' }[kind];
    const text = String(a.text).slice(0, 400);
    const key = kind + '|' + text;
    if (!an) {
      an = document.createElement('div'); an.id = 'announceBar'; $('#main').prepend(an);
      // panel balandligi o'zgarsa (uzun matn, oyna kengligi) — sahifa shunga mos suriladi
      if (window.ResizeObserver) { an._ro = new ResizeObserver(() => { if (an.isConnected) document.body.style.setProperty('--ann-h', an.offsetHeight + 'px'); }); an._ro.observe(an); }
    }
    if (an._key !== key) {
      an._key = key;
      an.className = 'k-' + kind;
      an.innerHTML = `<div class="ann-card"><span class="ann-ico">${ico(icon)}</span><div class="ann-body"><small>${label}</small><span>${richInline(text)}</span></div><button class="ann-x" id="annX" title="Yopish">${ico('close')}</button></div>`;
      const card = an.querySelector('.ann-card'), sp = an.querySelector('.ann-body span');
      requestAnimationFrame(() => { if (sp.scrollHeight > sp.clientHeight + 2) card.classList.add('long'); });
      an.querySelector('.ann-body').onclick = (e) => { if (e.target.closest('a')) return; if (card.classList.contains('long')) card.classList.toggle('open'); };
      an.querySelector('#annX').onclick = () => {
        try { localStorage.setItem('forum_ann_hide', String(a.v || '')); } catch (e) {}
        an.classList.add('leaving');
        setTimeout(() => { if (an._ro) an._ro.disconnect(); an.remove(); document.body.classList.remove('has-ann'); document.body.style.removeProperty('--ann-h'); }, 240);
      };
    }
    document.body.style.setProperty('--ann-h', (an.offsetHeight || 64) + 'px');
    document.body.classList.add('has-ann');
  } else { if (an) { if (an._ro) an._ro.disconnect(); an.remove(); } document.body.classList.remove('has-ann'); document.body.style.removeProperty('--ann-h'); }
  // texnik ishlar
  let mt = $('#maintLock');
  const m = c.maintenance || {};
  if (m.on && !isAdmin()) {
    if (!mt) { mt = document.createElement('div'); mt.id = 'maintLock'; mt.className = 'sec-lock'; document.body.appendChild(mt); }
    mt.innerHTML = `<div class="sl-card"><div class="sl-ico">${ico('settings')}</div><h2>Texnik ishlar olib borilmoqda</h2><p>${esc(m.text || "Forum tez orada qaytadi. Noqulaylik uchun uzr so'raymiz.")}</p></div>`;
  } else if (mt) mt.remove();
  // maxsus CSS (xavfsiz: tashqi manzil va skriptlarsiz)
  let st = $('#remoteCss');
  if (c.css) { if (!st) { st = document.createElement('style'); st.id = 'remoteCss'; document.head.appendChild(st); } st.textContent = safeCss(c.css); }
  else if (st) st.remove();
}
