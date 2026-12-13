/* =====================================================================
   Forum — kirish va ro'yxatdan o'tish (2 qadam: ma'lumot → IT soha)
   ===================================================================== */
const IT_FIELDS = [
  { id: 'frontend', n: 'Frontend', e: '🎨' }, { id: 'backend', n: 'Backend', e: '⚙️' },
  { id: 'fullstack', n: 'Fullstack', e: '🧩' }, { id: 'mobile', n: 'Mobile', e: '📱' },
  { id: 'design', n: 'UI/UX dizayn', e: '🖌️' }, { id: 'devops', n: 'DevOps / Cloud', e: '☁️' },
  { id: 'data', n: 'Data Science', e: '📊' }, { id: 'ai', n: 'AI / ML', e: '🤖' },
  { id: 'security', n: 'Kiberxavfsizlik', e: '🛡️' }, { id: 'qa', n: 'QA / Test', e: '🧪' },
  { id: 'gamedev', n: 'GameDev', e: '🎮' }, { id: 'embedded', n: 'Embedded / IoT', e: '🔌' },
  { id: 'pm', n: 'Product / PM', e: '📋' }, { id: 'student', n: 'Talaba', e: '🎓' },
  { id: 'other', n: 'Boshqa', e: '✨' }
];
const IT_FIELD_MAP = Object.fromEntries(IT_FIELDS.map(f => [f.id, f]));
/* IT soha belgilari — o'zimizning SVG (emoji emas): rangli shisha plitka + oq chiziqli belgi */
const FIELD_ICONS = {
  frontend: ['#ff7a59', '#ff3d7f', '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 8.5h18"/><path d="m10 12.5-2.2 2.2 2.2 2.2M14 12.5l2.2 2.2-2.2 2.2"/>'],
  backend: ['#3d8bff', '#6c4dff', '<rect x="4" y="3.5" width="16" height="7" rx="2"/><rect x="4" y="13.5" width="16" height="7" rx="2"/><path d="M8 7h.01M8 17h.01M12 7h4M12 17h4"/>'],
  fullstack: ['#2fd27a', '#0fb5a6', '<path d="m12 3 9 4.5-9 4.5-9-4.5z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>'],
  mobile: ['#34c3ff', '#2f6bff', '<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18.5h3"/>'],
  design: ['#ff5fd2', '#a24dff', '<path d="M14.5 4.5 19.5 9.5 10 19l-5.5 1 1-5.5z"/><path d="m12.5 6.5 5 5"/><circle cx="8.6" cy="15.4" r="1"/>'],
  devops: ['#5ec8ff', '#3d7bff', '<path d="M7 18.5a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 8.6a4 4 0 0 1-.5 9.9z"/><path d="m10 13.5 2-2 2 2M12 11.5v5"/>'],
  data: ['#ffb02e', '#ff6a3d', '<path d="M4 20h16"/><path d="M7 16.5v-4M12 16.5V7M17 16.5v-7"/>'],
  ai: ['#8f6bff', '#d14dff', '<rect x="6" y="6" width="12" height="12" rx="2.5"/><path d="M9.5 2.5v3.5M14.5 2.5v3.5M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5"/><path d="m12 9 .9 2.1L15 12l-2.1.9L12 15l-.9-2.1L9 12l2.1-.9z"/>'],
  security: ['#2fd27a', '#159a5a', '<path d="M12 2.8 19.5 5.6v5.6c0 4.7-3.2 8.3-7.5 9.9-4.3-1.6-7.5-5.2-7.5-9.9V5.6z"/><rect x="9" y="10.5" width="6" height="5" rx="1"/><path d="M10.2 10.5V9a1.8 1.8 0 0 1 3.6 0v1.5"/>'],
  qa: ['#ffd23f', '#ff9a1f', '<path d="M9.5 3h5M10.5 3v5.5L5.3 17.6A2.3 2.3 0 0 0 7.3 21h9.4a2.3 2.3 0 0 0 2-3.4L13.5 8.5V3"/><path d="M7.6 14.5h8.8"/>'],
  gamedev: ['#ff4d5e', '#c23dff', '<path d="M7.5 8h9a4.5 4.5 0 0 1 4.4 5.4l-.8 3.6a2.2 2.2 0 0 1-3.8 1L14.5 16h-5l-1.8 2a2.2 2.2 0 0 1-3.8-1l-.8-3.6A4.5 4.5 0 0 1 7.5 8z"/><path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01"/>'],
  embedded: ['#20c997', '#1c7ed6', '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5"/><circle cx="12" cy="12" r="1.6"/>'],
  pm: ['#7c8cff', '#4d5dff', '<rect x="5" y="4" width="14" height="17" rx="2.2"/><path d="M9 4V3h6v1"/><path d="m8.5 10 1.3 1.3L12 9M8.5 15.5l1.3 1.3L12 14.5M14 10.5h2M14 16h2"/>'],
  student: ['#3d8bff', '#22c1c3', '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3v-4"/><path d="M21.5 9.5v5"/>'],
  other: ['#ffb02e', '#ff5fd2', '<path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18.5l-1.8-5.9L4.5 10.8 10.2 9z"/><path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>']
};
function fieldIcon(id, cls) {
  const f = FIELD_ICONS[id] || FIELD_ICONS.other;
  return `<span class="fi ${cls || ''}" style="--fa:${f[0]};--fb:${f[1]}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${f[2]}</svg></span>`;
}
const LEVELS = [
  { id: 'beginner', n: 'Boshlovchi' }, { id: 'junior', n: 'Junior' }, { id: 'middle', n: 'Middle' },
  { id: 'senior', n: 'Senior' }, { id: 'lead', n: 'Lead / Expert' }
];
const LEVEL_MAP = Object.fromEntries(LEVELS.map(l => [l.id, l]));
function fieldLabel(u) {
  if (!u || !u.field || !IT_FIELD_MAP[u.field]) return '';
  const f = IT_FIELD_MAP[u.field];
  return `${f.n}${u.level && LEVEL_MAP[u.level] ? ' · ' + LEVEL_MAP[u.level].n : ''}`;
}

const REG = { field: null, level: 'junior' };

function initAuthUi() {
  $('#fieldGrid').innerHTML = IT_FIELDS.map(f => `<button type="button" class="field-chip" data-act="pick-field" data-id="${f.id}"><span class="fe">${fieldIcon(f.id)}</span>${esc(f.n)}</button>`).join('');
  $('#levelRow').innerHTML = LEVELS.map(l => `<button type="button" class="${l.id === REG.level ? 'on' : ''}" data-act="pick-level" data-id="${l.id}">${esc(l.n)}</button>`).join('');
  $('#loginForm').addEventListener('submit', (e) => { e.preventDefault(); doLogin(); });
  $('#regForm').addEventListener('submit', (e) => { e.preventDefault(); doRegister(); });
  $('#regPass').addEventListener('input', () => {
    const v = $('#regPass').value; let s = 0;
    if (v.length >= 6) s++; if (v.length >= 10) s++; if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
    const colors = ['#ff4d5e', '#ff4d5e', '#ffb02e', '#ffd23f', '#2fd27a', '#2fd27a'];
    $('#pwMeter').style.width = (v ? Math.max(12, s * 20) : 0) + '%';
    $('#pwMeter').style.background = colors[s];
  });
  const checkUser = debounce(async () => {
    const v = $('#regUser').value.trim().toLowerCase();
    const h = $('#regUserHint');
    if (!v) { h.textContent = ''; h.className = 'fld-hint'; return; }
    const r = await checkUsernameFree(v, null);
    if ($('#regUser').value.trim().toLowerCase() !== v) return;
    h.textContent = r.text; h.className = 'fld-hint ' + (r.ok ? 'ok' : r.wait ? '' : 'bad');
    const wrap = $('#regUser').closest('.at-wrap'); if (wrap) { wrap.classList.toggle('inp-bad', !r.ok && !r.wait); wrap.classList.toggle('inp-ok', !!r.ok); }
  }, 400);
  $('#regUser').addEventListener('input', () => {
    $('#regUser').value = $('#regUser').value.toLowerCase().replace(/[^a-z0-9_]/g, '');
    const h = $('#regUserHint'); h.textContent = $('#regUser').value ? 'Tekshirilmoqda…' : ''; h.className = 'fld-hint';
    const wrap = $('#regUser').closest('.at-wrap'); if (wrap) wrap.classList.remove('inp-bad', 'inp-ok');
    checkUser();
  });
  // kirish: username shakli noto'g'ri bo'lsa — darhol qizil
  $('#loginUser').addEventListener('input', () => {
    const inp = $('#loginUser'); const v = inp.value.trim().toLowerCase().replace(/^@/, '');
    inp.classList.toggle('inp-bad', !!v && !/^[a-z0-9_]{1,20}$/.test(v));
  });
}

act('auth-tab', (el) => {
  const reg = el.dataset.tab === 'register';
  $$('.auth-tabs button').forEach(b => b.classList.toggle('on', b === el));
  $('.auth-tabs').classList.toggle('reg', reg);
  $('#loginForm').classList.toggle('hidden', reg);
  $('#regForm').classList.toggle('hidden', !reg);
  setTimeout(() => (reg ? $('#regName') : $('#loginUser')).focus(), 50);
});
act('pw-toggle', (el) => {
  const inp = el.parentElement.querySelector('input');
  inp.type = inp.type === 'password' ? 'text' : 'password';
});
act('pick-field', (el) => {
  REG.field = el.dataset.id;
  $$('#fieldGrid .field-chip').forEach(b => b.classList.toggle('on', b === el));
  $('#regErr2').textContent = '';
});
act('pick-level', (el) => {
  REG.level = el.dataset.id;
  $$('#levelRow button').forEach(b => b.classList.toggle('on', b === el));
});
act('reg-next', () => {
  const name = $('#regName').value.trim();
  const username = $('#regUser').value.trim().toLowerCase();
  const pass = $('#regPass').value;
  const err = $('#regErr1');
  err.textContent = '';
  if (!name || !username || !pass) return (err.textContent = "Barcha maydonlarni to'ldiring.");
  if (name.length > 40) return (err.textContent = 'Ism juda uzun.');
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return (err.textContent = 'Username: faqat lotin harf, raqam, "_" (3–20 belgi).');
  if (pass.length < 6) return (err.textContent = "Parol kamida 6 belgidan iborat bo'lsin.");
  if ($('#regUserHint').classList.contains('bad')) return (err.textContent = 'Boshqa username tanlang.');
  $('#regStep1').classList.add('hidden');
  $('#regStep2').classList.remove('hidden');
  $('#step2dot').classList.add('on');
});
act('reg-back', () => {
  $('#regStep2').classList.add('hidden');
  $('#regStep1').classList.remove('hidden');
  $('#step2dot').classList.remove('on');
});

function friendlyAuthError(e) {
  const c = (e && e.code) || '';
  if (c.includes('wrong-password') || c.includes('invalid-credential') || c.includes('invalid-login')) return "Username yoki parol noto'g'ri.";
  if (c.includes('user-not-found')) return 'Bunday foydalanuvchi topilmadi.';
  if (c.includes('email-already-in-use')) return 'Bu username allaqachon band.';
  if (c.includes('weak-password')) return 'Parol juda oddiy.';
  if (c.includes('too-many-requests')) return "Juda ko'p urinish. Birozdan keyin qayta urining.";
  if (c.includes('network')) return "Internet aloqasini tekshiring.";
  return 'Xatolik: ' + ((e && (e.message || c)) || "noma'lum");
}

function setBusy(btn, busy, label) {
  btn.disabled = busy;
  btn.innerHTML = busy ? '<span class="spinner"></span>' : label;
}

async function doLogin() {
  const username = $('#loginUser').value.trim().toLowerCase().replace(/^@/, '');
  const pass = $('#loginPass').value;
  const err = $('#loginErr'); err.textContent = '';
  if (!username || !pass) return (err.textContent = 'Username va parolni kiriting.');
  const btn = $('#loginBtn');
  setBusy(btn, true);
  try {
    // username o'zgartirilgan bo'lsa — asl kalit orqali kiriladi
    const key = (await handleToKey(username)) || username;
    await auth.signInWithEmailAndPassword(usernameToEmail(key), pass);
    // qolgani onAuthStateChanged da
  } catch (e) {
    err.textContent = friendlyAuthError(e);
    setBusy(btn, false, 'Kirish');
  }
}

let REGISTERING = false;
async function doRegister() {
  const name = $('#regName').value.trim();
  const username = $('#regUser').value.trim().toLowerCase();
  const pass = $('#regPass').value;
  const err = $('#regErr2'); err.textContent = '';
  if (!REG.field) return (err.textContent = 'IT sohangizni tanlang.');
  const btn = $('#regBtn');
  setBusy(btn, true);
  REGISTERING = true;
  try {
    const cred = await auth.createUserWithEmailAndPassword(usernameToEmail(username), pass);
    const userRef = db.collection('users').doc(username);
    try {
      await db.runTransaction(async (tx) => {
        const existing = await tx.get(userRef);
        if (existing.exists) throw new Error('username-taken');
        const handleRef = db.collection('handles').doc(username);
        const hs = await tx.get(handleRef);
        if (hs.exists && hs.data().key !== username) throw new Error('username-taken');
        const counterRef = db.collection('meta').doc('userCounter');
        const cs = await tx.get(counterRef);
        const val = (cs.exists ? cs.data().value : 100000) + 1;
        /* Firestore: hamma o'qishlar yozishlardan OLDIN bo'lishi shart */
        if (!hs.exists) tx.set(handleRef, { key: username, ts: now() });
        tx.set(counterRef, { value: val }, { merge: true });
        tx.set(userRef, {
          username, id: FORUM_CONFIG.idPrefix + val, name, bio: '', avatar: null, createdAt: now(),
          field: REG.field, level: REG.level, location: '', website: '', skills: [],
          followersCount: 0, followingCount: 0, postsCount: 0, joinedVia: 'forum-desktop'
        });
      });
    } catch (txErr) {
      await cred.user.delete().catch(() => {});
      throw txErr;
    }
    REGISTERING = false;
    const snap = await userRef.get();
    await startApp(snap.data(), { fresh: true });
  } catch (e) {
    REGISTERING = false;
    err.textContent = e && e.message === 'username-taken' ? 'Bu username band. Boshqasini tanlang.' : friendlyAuthError(e);
    setBusy(btn, false, 'Akkaunt ochish');
  }
}

async function doLogout() {
  const ok = await confirmDialog({ title: 'Akkauntdan chiqasizmi?', text: "Qayta kirish uchun username va parolingiz kerak bo'ladi.", ok: 'Chiqish', danger: true });
  if (!ok) return;
  try { if (S.me) await db.collection('presence').doc(S.me.username).set({ online: false, ts: now() }); } catch (e) {}
  await auth.signOut();
  location.reload();
}
