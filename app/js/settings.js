/* =====================================================================
   Forum — sozlamalar: ko'rinish, bildirishnoma va ovoz, desktop,
   akkaunt (parol), ilova haqida
   ===================================================================== */
registerView('settings', {
  title: () => 'Sozlamalar',
  async render(_p, view) { renderSettings(view); }
});
function seg(key, opts, cur) {
  return `<div class="seg">${opts.map(([v, label, icon]) => `<button class="${cur === v ? 'on' : ''}" data-act="pref" data-k="${key}" data-v="${v}">${icon ? ico(icon) : ''}${esc(label)}</button>`).join('')}</div>`;
}
function sw(on, act2, key) { return `<button class="switch ${on ? 'on' : ''}" data-act="${act2}" data-k="${key}"></button>`; }
async function renderSettings(view) {
  view = view || $('#view-settings');
  const p = getPrefs();
  const ds = DESKTOP ? (S.desktopSettings || await DESKTOP.getSettings()) : null;
  const info = DESKTOP ? await DESKTOP.info() : { version: 'web', platform: 'web' };
  const isWin = info.platform === 'win32';
  view.innerHTML = `<div class="col"><div class="vhead"><h1>Sozlamalar</h1></div>
    <div class="set-group"><h4>Ko'rinish</h4>
      <div class="set-row"><div class="s-ico">${ico('moon')}</div><div class="s-txt"><b>Mavzu</b><span>Qorong'i, yorug' yoki tizimga moslashuvchi</span></div>${seg('theme', [['dark', "Qorong'i", 'moon'], ['light', "Yorug'", 'sun'], ['system', 'Tizim', 'monitor']], p.theme)}</div>
      <div class="set-row"><div class="s-ico">${ico('type')}</div><div class="s-txt"><b>Matn o'lchami</b><span>Butun ilova bo'ylab</span></div>${seg('fsize', [['sm', 'Kichik'], ['md', "O'rta"], ['lg', 'Katta']], p.fsize)}</div>
      <div class="set-row"><div class="s-ico">${ico('layers')}</div><div class="s-txt"><b>Shisha dizayn (Liquid Glass)</b><span>Shaffof, xira (blur) panellar va jonli fon. Kompyuter sekin bo'lsa — o'chiring</span></div>${sw(p.glass !== false, 'pref-sw', 'glass')}</div>
      <div class="set-row click" data-act="nav" data-tab="premium"><div class="s-ico">${ico('palette')}</div><div class="s-txt"><b>Profil foni va effektlar</b><span>Emoji status, fon, ism effekti, avatar halqasi</span></div>${ico('chevR')}</div>
    </div>
    <div class="set-group"><h4>Bildirishnomalar</h4>
      <div class="set-row"><div class="s-ico">${ico('chat')}</div><div class="s-txt"><b>Yangi xabarlar</b><span>Kimdir sizga yozganda</span></div>${sw(p.notifMsg, 'pref-sw', 'notifMsg')}</div>
      <div class="set-row"><div class="s-ico">${ico('edit')}</div><div class="s-txt"><b>Yangi postlar</b><span>Kimdir post joylaganda</span></div>${seg('notifPost', [['following', 'Obunalarim'], ['all', 'Hamma'], ['off', "O'chiq"]], p.notifPost)}</div>
      <div class="set-row"><div class="s-ico">${ico('heart')}</div><div class="s-txt"><b>Faollik</b><span>Like, javob, obuna, eslatma</span></div>${sw(p.notifAct, 'pref-sw', 'notifAct')}</div>
      <div class="set-row"><div class="s-ico">${ico('bell')}</div><div class="s-txt"><b>Ovoz</b><span>Bildirishnoma kelganda chalinadigan ovoz</span></div>${seg('sound', [['forum', 'Forum ovozi'], ['system', 'Tizim ovozi'], ['off', "O'chiq"]], p.sound)}</div>
      <div class="set-row click" data-act="test-notif"><div class="s-ico">${ico('zap')}</div><div class="s-txt"><b>Sinab ko'rish</b><span>Namuna bildirishnoma yuborish (3 soniyadan keyin)</span></div>${ico('chevR')}</div>
      ${DESKTOP ? `<div class="set-row"><div class="s-ico">${ico('bellOff')}</div><div class="s-txt"><b>Bezovta qilmaslik</b><span>Barcha tizim bildirishnomalarini vaqtincha o'chirish</span></div>${sw(ds.muted, 'desk-sw', 'muted')}</div>` : ''}
    </div>
    ${DESKTOP ? `<div class="set-group"><h4>Desktop</h4>
      <div class="set-row"><div class="s-ico">${ico('zap')}</div><div class="s-txt"><b>Kompyuter yonganda ishga tushsin</b><span>Forum fonda ochilib, xabarlarni darhol yetkazadi</span></div>${sw(ds.launchAtLogin, 'desk-sw', 'launchAtLogin')}</div>
      ${isWin ? `<div class="set-row"><div class="s-ico">${ico('monitor')}</div><div class="s-txt"><b>Yopganda trayda qolsin</b><span>Oyna yopilsa ham bildirishnomalar keladi</span></div>${sw(ds.closeToTray, 'desk-sw', 'closeToTray')}</div>` : `<div class="set-row"><div class="s-ico">${ico('monitor')}</div><div class="s-txt"><b>Menu bar</b><span>Forum yuqoridagi menu bar'da doim mavjud — oynani yopsangiz ham xabarlar keladi</span></div></div>`}
      <div class="set-row"><div class="s-ico">${ico('download')}</div><div class="s-txt"><b>Versiya ${esc(info.version)}</b><span id="updTxt">${updateRowText(S.update)}</span></div><button class="btn btn-soft btn-sm" id="updBtn" data-act="check-update">Tekshirish</button></div>
    </div>` : ''}
    <div class="set-group"><h4>Akkaunt</h4>
      <div class="set-row click" data-act="edit-profile"><div class="s-ico">${ico('user')}</div><div class="s-txt"><b>Profilni tahrirlash</b><span>@${esc(handleOf(S.me))} · ${esc(S.me.id || '')}</span></div>${ico('chevR')}</div>
      <div class="set-row click" data-act="devices"><div class="s-ico">${ico('devices')}</div><div class="s-txt"><b>Qurilmalar</b><span>Akkauntingiz qaysi qurilmalarda ochiq — begonasini chiqaring</span></div>${ico('chevR')}</div>
      <div class="set-row click" data-act="change-pass"><div class="s-ico">${ico('lock')}</div><div class="s-txt"><b>Parolni o'zgartirish</b><span>Joriy parolingiz kerak bo'ladi</span></div>${ico('chevR')}</div>
      <div class="set-row click" data-act="support"><div class="s-ico">${ico('help')}</div><div class="s-txt"><b>Yordam markazi</b><span>Muammo, blok, taklif — administratorga murojaat</span></div>${ico('chevR')}</div>
      <div class="set-row click" data-act="logout"><div class="s-ico" style="color:var(--danger)">${ico('logout')}</div><div class="s-txt"><b style="color:var(--danger)">Chiqish</b><span>Akkauntdan chiqish</span></div></div>
    </div>
    <p class="dim" style="text-align:center;font-size:.82em;margin-top:20px">Forum ${esc(info.version)} · O'zbekistonda yaratilgan</p>
  </div>`;
  if (DESKTOP) renderUpdateUi(S.update, true);
}
act('pref', (el) => { setPref(el.dataset.k, el.dataset.v); renderSettings(); });
act('pref-sw', (el) => { const k = el.dataset.k; setPref(k, !getPrefs()[k]); renderSettings(); });
act('desk-sw', async (el) => {
  const k = el.dataset.k;
  const cur = (S.desktopSettings || await DESKTOP.getSettings())[k];
  S.desktopSettings = await DESKTOP.setSetting(k, !cur);
  renderSettings();
});
act('test-notif', () => {
  toast('3 soniyadan keyin…', 'Oynani boshqa joyga o\'tkazib ko\'ring', '');
  setTimeout(() => { const f = S.focused; S.focused = false; notify({ title: 'Forum', body: 'Bildirishnomalar ishlayapti!', kind: 'msg', route: { type: 'activity' } }); S.focused = f; }, 3000);
});
act('check-update', async () => {
  const t = $('#updTxt'); if (t) t.textContent = 'Tekshirilmoqda…';
  await DESKTOP.checkUpdate();
});
act('logout', () => doLogout());
act('change-pass', () => {
  const m = openModal(`${modalHead("Parolni o'zgartirish")}<div class="modal-body">
    <label class="fld"><span>Joriy parol</span><input type="password" id="cpOld"></label>
    <label class="fld"><span>Yangi parol</span><input type="password" id="cpNew" placeholder="Kamida 6 belgi"></label>
    <label class="fld"><span>Yangi parol (takror)</span><input type="password" id="cpNew2"></label>
    <div class="form-err" id="cpErr"></div></div>
    <div class="modal-foot"><button class="btn btn-soft" data-act="close-modal">Bekor qilish</button><button class="btn btn-primary" id="cpSave">Saqlash</button></div>`, 'sm');
  m.querySelector('#cpSave').addEventListener('click', async () => {
    const o = m.querySelector('#cpOld').value, n = m.querySelector('#cpNew').value, n2 = m.querySelector('#cpNew2').value;
    const err = m.querySelector('#cpErr'); err.textContent = '';
    if (n.length < 6) return (err.textContent = "Yangi parol kamida 6 belgi bo'lsin.");
    if (n !== n2) return (err.textContent = 'Parollar mos emas.');
    try {
      const cred = firebase.auth.EmailAuthProvider.credential(auth.currentUser.email, o);
      await auth.currentUser.reauthenticateWithCredential(cred);
      await auth.currentUser.updatePassword(n);
      closeModal(); toast("Parol o'zgartirildi", '', 'ok');
    } catch (e) { err.textContent = friendlyAuthError(e); }
  });
});
