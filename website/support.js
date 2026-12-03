(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CATS = [
    ['blocked', 'Akkaunt bloklangan', 'Cheklov yoki ban xato deb hisoblasangiz', 'i-lock'],
    ['login', 'Kira olmayapman', "Parol, username yoki kirish muammosi", 'i-key'],
    ['premium', 'Premium va VC', "To'lov, VC balansi, emoji va fonlar", 'i-crown'],
    ['arena', 'Arena va musobaqalar', 'Masala, javob tekshiruvi, sovrinlar', 'i-trophy'],
    ['bug', 'Xatolik topdim', "Ilova ishlamayapti yoki noto'g'ri ishlaydi", 'i-bug'],
    ['report', 'Shikoyat', "Spam, haqorat yoki firibgar foydalanuvchi", 'i-flag'],
    ['idea', "Taklif / g'oya", 'Forum uchun yangi imkoniyat', 'i-bulb'],
    ['other', 'Boshqa', 'Boshqa savollar', 'i-dots']
  ];
  const HINT = {
    blocked: "Username'ingizni albatta yozing va nima uchun bloklash xato deb hisoblashingizni tushuntiring.",
    login: "Username'ingizni yozing. Parolingizni hech qachon yozmang — administrator uni so'ramaydi.",
    premium: 'Qaysi xarid, qachon va qancha VC ekanini yozing.',
    arena: 'Masala nomi va yuborgan javobingizni yozing.',
    bug: "Nima qildingiz, nima bo'ldi, qaysi tizimda (Windows/macOS) va ilova versiyasi.",
    report: "Foydalanuvchi username'i va nima sodir bo'lganini yozing.",
    idea: "G'oyangizni batafsil yozing — eng yaxshilari keyingi versiyaga qo'shiladi.",
    other: 'Muammoni iloji boricha batafsil yozing.'
  };
  const STATUS = { new: ['Yangi', 'st-new'], open: ["Ko'rib chiqilmoqda", 'st-open'], closed: ['Hal qilindi', 'st-done'] };
  let cat = new URLSearchParams(location.search).get('cat') || 'blocked';
  if (!CATS.some(c => c[0] === cat)) cat = 'other';

  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 3200); }
  function drawCats() {
    $('#cats').innerHTML = CATS.map(([k, n, d, i]) => `<button class="sup-cat ${k === cat ? 'on' : ''}" data-c="${k}"><span class="fi"><svg><use href="#${i}"/></svg></span><span><b>${esc(n)}</b><span>${esc(d)}</span></span></button>`).join('');
    $('#catHint').textContent = HINT[cat];
  }
  $('#cats').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; drawCats(); });
  drawCats();

  let db = null;
  try {
    const cfg = { apiKey: 'AIzaSyCPDsh27QOye55qERjpAYzShxxNPDsXonY', authDomain: 'linktalk-f4c78.firebaseapp.com', projectId: 'linktalk-f4c78', appId: '1:381909269225:web:a575433340185a0fd7ce78' };
    firebase.initializeApp(cfg); db = firebase.firestore();
  } catch (e) { console.warn(e); }

  const saved = () => { try { return JSON.parse(localStorage.getItem('forumTickets') || '[]'); } catch (e) { return []; } };

  $('#fSend').addEventListener('click', async () => {
    const err = $('#fErr'); err.textContent = '';
    const name = $('#fName').value.trim(), user = $('#fUser').value.trim().replace(/^@/, '').toLowerCase();
    const contact = $('#fContact').value.trim(), msg = $('#fMsg').value.trim();
    if (!contact) return (err.textContent = "Javob berishimiz uchun Telegram yoki email yozing.");
    if (msg.length < 10) return (err.textContent = "Xabar juda qisqa — kamida 10 belgi yozing.");
    if (user && !/^[a-z0-9_.]{3,30}$/.test(user)) return (err.textContent = "Username faqat lotin harflari, raqam, _ va . dan iborat bo'ladi.");
    if (!db) return (err.textContent = "Ulanishda xatolik. Internetni tekshirib, qayta urinib ko'ring.");
    const btn = $('#fSend'); btn.disabled = true; btn.textContent = 'Yuborilmoqda…';
    try {
      const t = Date.now();
      const ref = await db.collection('support').add({
        name: (name || 'Mehmon').slice(0, 60) + (user ? ` · @${user}` : ''),
        contact: contact.slice(0, 80), category: cat, message: msg.slice(0, 2000),
        status: 'new', reply: '', createdAt: t, updatedAt: t, via: 'site'
      });
      try { localStorage.setItem('forumTickets', JSON.stringify([ref.id, ...saved()].slice(0, 10))); } catch (e) {}
      $('#formBody').innerHTML = `<div class="ok-box"><div class="big"><svg><use href="#i-check"/></svg></div><h3>Murojaat yuborildi</h3>
        <p>Administrator ko'rib chiqib, ${esc(contact)} orqali yoki shu sahifada javob beradi.</p>
        <div class="tid"><span id="tidTxt">${esc(ref.id)}</span><button id="tidCopy">Nusxalash</button></div>
        <p style="font-size:13.5px;margin-top:12px">Bu raqamni saqlab qo'ying — holatni o'ngdagi oynada tekshirasiz.</p>
        <button class="btn btn-ghost" style="margin-top:22px;width:auto" onclick="location.reload()">Yana murojaat</button></div>`;
      $('#tidCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(ref.id); $('#tidCopy').textContent = 'Nusxalandi'; } catch (e) {} });
      $('#lkId').value = ref.id; lookup();
    } catch (e) {
      console.warn(e); err.textContent = "Yuborib bo'lmadi. Birozdan keyin qayta urinib ko'ring.";
      btn.disabled = false; btn.textContent = 'Yuborish';
    }
  });

  async function lookup() {
    const id = $('#lkId').value.trim(); const out = $('#lkOut');
    if (!id) return; if (!db) { out.innerHTML = ''; return; }
    if (!/^[A-Za-z0-9]{10,40}$/.test(id)) { out.innerHTML = `<div class="status-card"><span class="msg">Raqam noto'g'ri.</span></div>`; return; }
    out.innerHTML = `<div class="status-card"><span class="msg">Qidirilmoqda…</span></div>`;
    try {
      const d = await db.collection('support').doc(id).get();
      if (!d.exists) { out.innerHTML = `<div class="status-card"><span class="msg">Bunday murojaat topilmadi.</span></div>`; return; }
      const t = d.data(); const st = STATUS[t.status] || STATUS.new;
      const cn = (CATS.find(c => c[0] === t.category) || [0, t.category])[1];
      out.innerHTML = `<div class="status-card"><span class="st-badge ${st[1]}">${st[0]}</span> <b style="font-size:14px">${esc(cn)}</b>
        <div class="msg">${esc(t.message)}</div>
        ${t.reply ? `<div class="reply"><b>Administrator javobi</b>${esc(t.reply)}</div>` : `<div class="msg" style="margin-top:10px;color:var(--tx3)">Hali javob berilmagan.</div>`}</div>`;
    } catch (e) { out.innerHTML = `<div class="status-card"><span class="msg">Tekshirib bo'lmadi. Qayta urinib ko'ring.</span></div>`; }
  }
  $('#lkBtn').addEventListener('click', lookup);
  $('#lkId').addEventListener('keydown', (e) => { if (e.key === 'Enter') lookup(); });
  const last = saved()[0]; if (last) { $('#lkId').value = last; lookup(); }

  const nav = $('#nav'); const onScroll = () => nav.classList.toggle('scrolled', scrollY > 20);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const io = new IntersectionObserver((ents) => ents.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .1 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
})();
