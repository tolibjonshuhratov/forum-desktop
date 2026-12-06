/* =====================================================================
   Forum — ishga tushirish: auth holati, tinglovchilar, desktop
   integratsiyasi, klaviatura yorliqlari
   ===================================================================== */
(function initShell() {
  document.body.classList.add('plat-' + (DESKTOP ? DESKTOP.platform : 'web'));
  applyPrefs();
  hydrateIcons();
  initAuthUi();
  updateOnline();
  $('#asideSearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') { go('search', { q: e.target.value.trim() }); e.target.value = ''; } });
  if (DESKTOP) DESKTOP.info().then(i => { $('#appVer').textContent = 'v' + i.version; });
  else $('#appVer').textContent = 'web';
})();

function hideSplash() { const s = $('#splash'); if (!s) return; s.classList.add('out'); setTimeout(() => s.remove(), 450); }

auth.onAuthStateChanged(async (fbUser) => {
  if (S.booted || REGISTERING) return;
  if (!fbUser) {
    $('#auth').classList.remove('hidden');
    hideSplash();
    setTimeout(() => $('#loginUser') && $('#loginUser').focus(), 300);
    return;
  }
  const username = fbUser.email.replace(FORUM_CONFIG.emailSuffix, '');
  try {
    const snap = await db.collection('users').doc(username).get();
    if (!snap.exists) { await auth.signOut(); $('#auth').classList.remove('hidden'); hideSplash(); return; }
    await startApp(snap.data());
  } catch (e) {
    console.error(e);
    $('#auth').classList.remove('hidden'); hideSplash();
    $('#loginErr').textContent = "Ulanib bo'lmadi. Internetni tekshiring.";
  }
});

async function startApp(user, opts) {
  if (S.booted) return;
  S.booted = true;
  opts = opts || {};
  S.me = user; cacheUser(user);
  applyPrefs();
  $('#auth').classList.add('hidden');
  $('#app').classList.remove('hidden');
  if (isAdmin()) $('#railAdmin').classList.remove('hidden');

  // obunalar, saqlanganlar, perks
  try { const fs = await db.collection('users').doc(user.username).collection('following').limit(2000).get(); fs.forEach(d => S.following.add(d.id)); } catch (e) {}
  loadSaved();
  loadBlocks();
  ensureMyHandle();
  if (isAdmin()) setTimeout(backfillHandles, 8000);
  db.collection('perks').doc(user.username).onSnapshot((s) => {
    const prev = myPerks();
    PERKS[user.username] = { ...(s.exists ? s.data() : {}), _t: now() };
    const changed = JSON.stringify({ ...prev, _t: 0 }) !== JSON.stringify({ ...PERKS[user.username], _t: 0 });
    if (!changed) return;
    renderAsidePremium();
    if (S.tab === 'premium') renderPremium(null, true);
  }, () => {});
  await ensurePerks([user.username]);

  // onlayn holat
  const pres = () => db.collection('presence').doc(user.username).set({ online: true, ts: now() }).catch(() => {});
  pres(); setInterval(pres, 20000);
  addEventListener('beforeunload', () => { db.collection('presence').doc(user.username).set({ online: false, ts: now() }); });

  go('home', null, { noHistory: true });
  hideSplash();
  loadSuggestions();
  renderAsidePremium();
  startChatsListener();
  startActivityListener();
  startNewPostsListener();
  startCallsListener();
  startContestWatcher();
  startSecurity(opts).catch(e => console.warn('security', e));
  renderBannedBanner();
  setInterval(() => { if (S.tab === 'home') $$('#feedList .post .time').forEach(el => { const p = POSTS[el.closest('.post').dataset.pid]; if (p) el.textContent = timeAgo(p.createdAt); }); }, 60000);

  if (opts.fresh) setTimeout(showWelcome, 500);
  else if (!getPrefs().askedNotif) setTimeout(askNotifications, 1800);
  if (PENDING_ROUTE) { routeTo(PENDING_ROUTE); PENDING_ROUTE = null; }
}

/* ---------------- birinchi kirish ---------------- */
function showWelcome() {
  const m = openModal(`<div class="psheet" style="--g:#3d8bff">
    <div class="big"><img src="./assets/logo.png" style="width:84px;height:84px;border-radius:22px" alt=""></div>
    <h3>Forum'ga xush kelibsiz, ${esc(S.me.name.split(' ')[0])}!</h3>
    <p>Profilingizni to'ldiring — bio, avatar, ko'nikmalar va joylashuv. Shunda hamkasblaringiz sizni osonroq topadi.</p>
    <div class="perks-mini"><div>${ico('edit')}Post yozing</div><div>${ico('userPlus')}Obuna bo'ling</div><div>${ico('chat')}Yozishing</div></div>
    <div class="row gap"><button class="btn btn-soft btn-lg" id="wLater">Keyinroq</button><button class="btn btn-primary btn-lg" id="wGo">Profilni to'ldirish</button></div></div>`, 'sm', () => setTimeout(askNotifications, 600));
  m.querySelector('#wLater').addEventListener('click', () => closeModal());
  m.querySelector('#wGo').addEventListener('click', () => { closeModal(); openEditProfile(); });
}
function askNotifications() {
  if (getPrefs().askedNotif || $('#modals .modal-bg')) return;
  const m = openModal(`<div class="psheet" style="--g:#2fd27a">
    <div class="big">${ico('bell')}</div>
    <h3>Bildirishnomalar yoqilsinmi?</h3>
    <p>Kimdir sizga yozsa, obuna bo'lganlaringiz post joylasa yoki postingizni yoqtirsa — ovozli bildirishnoma olasiz. Keyin Sozlamalardan o'zgartirishingiz mumkin.</p>
    <div class="row gap"><button class="btn btn-soft btn-lg" id="nNo">Yo'q</button><button class="btn btn-primary btn-lg" id="nYes">Ha, yoqilsin</button></div></div>`, 'sm');
  m.querySelector('.big .ico').style.cssText = 'width:64px;height:64px;color:var(--green)';
  m.querySelector('#nNo').addEventListener('click', () => {
    const p = getPrefs(); p.askedNotif = true; p.notifMsg = false; p.notifPost = 'off'; p.notifAct = false; p.sound = 'off';
    localStorage.setItem(prefKey(), JSON.stringify(p)); closeModal();
  });
  m.querySelector('#nYes').addEventListener('click', async () => {
    setPref('askedNotif', true);
    closeModal();
    if (!DESKTOP && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
    // macOS birinchi bildirishnomada ruxsat so'raydi — shuning uchun darhol bitta yuboramiz
    if (DESKTOP) DESKTOP.notify({ title: 'Forum', body: 'Bildirishnomalar yoqildi', force: true, silent: getPrefs().sound !== 'system' });
    playSound('notif');
  });
}

/* ---------------- desktop integratsiyasi ---------------- */
let PENDING_ROUTE = null;
if (DESKTOP) {
  DESKTOP.onNavigate((route) => { if (S.booted) routeTo(route); else PENDING_ROUTE = route; });
  DESKTOP.onAction(({ action, payload }) => {
    if (!S.booted) return;
    if (action === 'compose') { closeModal(); openComposer(); }
    else if (action === 'nav') go(payload);
  });
  DESKTOP.onSettings((s) => { S.desktopSettings = s; if (S.tab === 'settings') renderSettings(); });
  DESKTOP.getSettings().then(s => { S.desktopSettings = s; });
  DESKTOP.onFocus((f) => {
    S.focused = f;
    if (f && S.tab === 'messages' && CHAT.active) markSeen(pairKey(S.me.username, CHAT.active));
  });
  DESKTOP.onSystemTheme(() => applyPrefs());
  DESKTOP.onResume(() => { if (S.me) db.collection('presence').doc(S.me.username).set({ online: true, ts: now() }).catch(() => {}); });
  DESKTOP.onUpdate((u) => { S.update = u; renderUpdateUi(u); });
  DESKTOP.onLiveReady((info) => onLiveUpdate(info || {}));
  setTimeout(() => DESKTOP.updateState && DESKTOP.updateState().then(st => { if (st && st.shell) { S.update = st.shell; renderUpdateUi(st.shell, true); } }), 3000);
} else {
  addEventListener('focus', () => { S.focused = true; });
  addEventListener('blur', () => { S.focused = false; });
}

/* ---------------- klaviatura yorliqlari ---------------- */
document.addEventListener('keydown', (e) => {
  if (!S.booted) return;
  const mod = e.metaKey || e.ctrlKey;
  if (!mod) return;
  const k = e.key.toLowerCase();
  const tabs = { '1': 'home', '2': 'search', '3': 'activity', '4': 'messages', '5': 'profile', '6': 'premium' };
  if (k === 'n') { e.preventDefault(); openComposer(); }
  else if (k === 'k') { e.preventDefault(); go('search'); }
  else if (k === ',') { e.preventDefault(); go('settings'); }
  else if (tabs[k] && !e.shiftKey && !e.altKey) { e.preventDefault(); go(tabs[k]); }
});

/* ---------------- jonli yangilanish: muhim — o'zi, dizayn — so'raladi ---------------- */
const LIVE_UPD = { lastInput: Date.now(), timer: null, asked: null };
['keydown', 'mousedown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, () => { LIVE_UPD.lastInput = Date.now(); }, { passive: true, capture: true }));
async function liveUpdateType(info) {
  if (info.type) return info;
  // eski ilova qobig'i turini yubormaydi — saytdagi manifestdan o'qiymiz
  try {
    const i = await DESKTOP.info();
    const r = await fetch(`${i.site}/live/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
    const m = await r.json();
    return { ...info, type: m.type === 'important' ? 'important' : 'design', note: m.note || '' };
  } catch (e) { return { ...info, type: 'design' }; }
}
function busyForReload() {
  if ((typeof CALL !== 'undefined' && CALL.id) || (typeof GC !== 'undefined' && GC.gid)) return true;   // qo'ng'iroq ketyapti
  const typed = [...document.querySelectorAll('#modals textarea, #modals input[type="text"], #modals input:not([type]), #ciText, #repText')]
    .some(el => el.offsetParent && String(el.value || '').trim().length > 0);
  return typed;   // yozilayotgan matn yo'qolmasin
}
async function onLiveUpdate(raw) {
  const info = await liveUpdateType(raw);
  if (info.type === 'important') {
    // so'ramasdan: foydalanuvchi 20 soniya hech narsa qilmasa (va yozayotgan/gaplashayotgan bo'lmasa) qo'llanadi
    clearInterval(LIVE_UPD.timer);
    LIVE_UPD.timer = setInterval(() => {
      if (Date.now() - LIVE_UPD.lastInput < 20000 || busyForReload()) return;
      clearInterval(LIVE_UPD.timer);
      DESKTOP.applyLive();
    }, 3000);
    return;
  }
  if (LIVE_UPD.asked === info.version) return;
  LIVE_UPD.asked = info.version;
  const m = openModal(`<div class="psheet upd-sheet" style="--g:#8f6bff">
    <div class="big upd-ico">${ico('sparkles')}</div>
    <h3>Yangi ko'rinish tayyor</h3>
    <p>${info.note ? esc(info.note) + '. ' : ''}Forum dizayni yangilandi. Hozir yangilaysizmi? "Keyinroq" desangiz — keyingi safar ochganingizda o'zi yangi bo'ladi.</p>
    <div class="row gap"><button class="btn btn-soft btn-lg" data-act="close-modal">Keyinroq</button><button class="btn btn-primary btn-lg" id="liveGo">${ico('refresh')}Yangilash</button></div></div>`, 'sm');
  m.querySelector('#liveGo').addEventListener('click', () => DESKTOP.applyLive());
}
function showInstallingOverlay(u) {
  if ($('#updInstalling')) return;
  const el = document.createElement('div');
  el.id = 'updInstalling'; el.className = 'upd-installing';
  el.innerHTML = `<div class="ui-card"><img src="./assets/logo.png" alt=""><h3>Muhim yangilanish o'rnatilmoqda</h3><p>Forum v${esc(u.latest || '')} — bir necha soniyadan keyin o'zi qayta ochiladi.</p><div class="splash-bar"><span></span></div></div>`;
  document.body.appendChild(el);
}

/* ---------------- yangilanish oynasi ---------------- */
let UPDATE_PROMPTED = null;
function updateRowText(u) {
  if (!u) return "Yangilanishlarni tekshirish";
  if (u.status === 'downloading') return `v${esc(u.latest)} yuklanmoqda… ${u.progress || 0}%`;
  if (u.status === 'ready') return u.type === 'important' ? `v${esc(u.latest)} tayyor — keyingi ochilishda o'zi o'rnatiladi (yoki hozir "Yangilash")` : `v${esc(u.latest)} tayyor — o'rnatish uchun "Yangilash" ni bosing`;
  if (u.status === 'installing') return `v${esc(u.latest)} o'rnatilmoqda…`;
  if (u.status === 'latest') return "Sizda eng so'nggi versiya";
  if (u.status === 'not-configured') return 'GitHub repo sozlanmagan (electron/config.js)';
  if (u.status === 'error') return "Tekshirib bo'lmadi, keyinroq qayta urinadi";
  return 'Yangilanishlarni tekshirish';
}
function renderUpdateUi(u, silent) {
  if (u && u.status === 'installing') { showInstallingOverlay(u); return; }
  { const ov = $('#updInstalling'); if (ov) ov.remove(); }
  const t = $('#updTxt'); if (t) t.innerHTML = updateRowText(u);
  const b = $('#updBtn');
  if (b) { b.textContent = u && u.status === 'ready' ? 'Yangilash' : 'Tekshirish'; b.dataset.act = u && u.status === 'ready' ? 'install-update' : 'check-update'; b.className = 'btn btn-sm ' + (u && u.status === 'ready' ? 'btn-primary' : 'btn-soft'); }
  if (u && u.status === 'ready' && UPDATE_PROMPTED !== u.latest && S.booted) {
    UPDATE_PROMPTED = u.latest;
    if (u.type === 'important') toast(`Forum v${u.latest} yuklab olindi`, "Muhim yangilanish — keyingi ochilishda o'zi o'rnatiladi", 'ok');
    else showUpdateModal(u);
  }
}
function showUpdateModal(u) {
  const m = openModal(`<div class="psheet" style="--g:#3d8bff">
    <div class="big"><img src="./assets/logo.png" style="width:84px;height:84px;border-radius:22px" alt=""></div>
    <h3>Forum v${esc(u.latest)} tayyor</h3>
    <p>Yangi versiya yuklab olindi. "Yangilash" ni bossangiz, Forum yopiladi, yangilanadi va o'zi qayta ochiladi. Ma'lumotlaringiz saqlanib qoladi.</p>
    <div class="row gap"><button class="btn btn-soft btn-lg" data-act="close-modal">Keyinroq</button><button class="btn btn-primary btn-lg" id="updGo">${ico('download')}Yangilash</button></div></div>`, 'sm');
  m.querySelector('#updGo').addEventListener('click', async () => {
    const btn = m.querySelector('#updGo'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    const ok = await DESKTOP.installUpdate();
    if (!ok) { btn.disabled = false; btn.textContent = 'Yangilash'; toast("O'rnatib bo'lmadi", "Diskdagi bo'sh joyni tekshiring yoki saytdan qayta yuklab oling", 'err'); }
  });
}
act('install-update', () => { if (S.update && S.update.status === 'ready') showUpdateModal(S.update); });

/* cheklangan (bloklangan) akkaunt uchun ogohlantirish */
function renderBannedBanner() {
  const show = () => {
    const banned = !!myPerks().banned;
    let el = $('#bannedBar');
    if (!banned) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'bannedBar'; document.body.appendChild(el); }
    el.innerHTML = `${ico('ban')}<span><b>Akkauntingiz cheklangan.</b> Post va javob yoza olmaysiz. Xato deb hisoblasangiz — murojaat qiling.</span><button class="btn btn-sm btn-primary" data-act="support" data-cat="blocked">Yordam markazi</button>`;
  };
  show(); setInterval(show, 15000);
}
