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
  setInterval(() => { if (S.tab === 'home') $$('#feedList .post .time').forEach(el => { const p = POSTS[el.closest('.post').dataset.pid]; if (p) el.textContent = timeAgo(p.createdAt); }); }, 60000);

  if (opts.fresh) setTimeout(showWelcome, 500);
  else if (!getPrefs().askedNotif) setTimeout(askNotifications, 1800);
  if (PENDING_ROUTE) { routeTo(PENDING_ROUTE); PENDING_ROUTE = null; }
}

/* ---------------- birinchi kirish ---------------- */
function showWelcome() {
  const m = openModal(`<div class="psheet" style="--g:#3d8bff">
    <div class="big"><img src="./assets/logo.png" style="width:84px;height:84px;border-radius:22px" alt=""></div>
    <h3>Forum'ga xush kelibsiz, ${esc(S.me.name.split(' ')[0])}! 🎉</h3>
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
    if (DESKTOP) DESKTOP.notify({ title: 'Forum', body: 'Bildirishnomalar yoqildi ✅', force: true, silent: getPrefs().sound !== 'system' });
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
  DESKTOP.onUpdate((u) => {
    const t = $('#updTxt');
    if (u.status === 'available') {
      if (t) t.innerHTML = `Yangi versiya: <b>v${esc(u.latest)}</b> — <a href="#" data-act="ext" data-url="${esc(u.url)}">yuklab olish</a>`;
      toast(`Forum v${u.latest} chiqdi`, 'Yuklab olish uchun bosing', 'ok', () => openExternal(u.url));
    } else if (t) {
      t.textContent = u.status === 'latest' ? `Sizda eng so'nggi versiya ✓` : u.status === 'not-configured' ? 'GitHub repo hali sozlanmagan (electron/config.js)' : 'Tekshirib bo\'lmadi';
    }
  });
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
