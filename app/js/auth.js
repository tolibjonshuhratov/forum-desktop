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
  $('#fieldGrid').innerHTML = IT_FIELDS.map(f => `<button type="button" class="field-chip" data-act="pick-field" data-id="${f.id}"><span class="fe">${emojiImg(f.e)}</span>${esc(f.n)}</button>`).join('');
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
    if (!/^[a-z0-9_]{3,20}$/.test(v)) { h.textContent = 'Faqat lotin harf, raqam va "_" (3–20 belgi)'; h.className = 'fld-hint bad'; return; }
    h.textContent = 'Tekshirilmoqda…'; h.className = 'fld-hint';
    try {
      // Kirmagan foydalanuvchi users ni o'qiy olmaydi — shuning uchun Auth orqali tekshiramiz
      const methods = await auth.fetchSignInMethodsForEmail(usernameToEmail(v));
      if (methods && methods.length) { h.textContent = 'Bu username band'; h.className = 'fld-hint bad'; }
      else { h.textContent = `@${v}`; h.className = 'fld-hint ok'; }
    } catch (e) { h.textContent = ''; h.className = 'fld-hint'; }
  }, 450);
  $('#regUser').addEventListener('input', () => { $('#regUser').value = $('#regUser').value.toLowerCase().replace(/[^a-z0-9_]/g, ''); checkUser(); });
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
    await auth.signInWithEmailAndPassword(usernameToEmail(username), pass);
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
        const counterRef = db.collection('meta').doc('userCounter');
        const cs = await tx.get(counterRef);
        const val = (cs.exists ? cs.data().value : 100000) + 1;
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
