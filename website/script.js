(function () {
  const C = window.FORUM_SITE;
  const configured = C.GITHUB_REPO && !C.GITHUB_REPO.startsWith('YOUR_');
  const base = `https://github.com/${C.GITHUB_REPO}/releases/latest/download/`;
  const links = { win: base + C.WIN_FILE, mac: base + C.MAC_FILE };
  const ua = navigator.userAgent;
  const os = /Mac|iPhone|iPad/.test(ua) ? 'mac' : /Win/.test(ua) ? 'win' : 'win';
  const ICON = { win: '<use href="#i-win"/>', mac: '<use href="#i-apple"/>' };
  const name = { win: 'Windows', mac: 'macOS' };
  const other = os === 'mac' ? 'win' : 'mac';

  function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 3200); }
  function download(target) {
    if (!configured) { toast('Yuklab olish tez orada ochiladi — reliz hali chiqmagan.'); return; }
    location.href = links[target];
    toast(`${name[target]} uchun yuklab olinmoqda… O'rnatish qadamlari pastda.`);
    setTimeout(() => { selectOs(target); document.getElementById('install').scrollIntoView({ behavior: 'smooth' }); }, 800);
  }

  // asosiy tugma — foydalanuvchi tizimiga qarab
  document.getElementById('dlMainIco').innerHTML = ICON[os];
  document.getElementById('dlMainTitle').textContent = `${name[os]} uchun yuklab olish`;
  document.getElementById('dlMainSub').textContent = os === 'mac' ? '.dmg · Apple Silicon va Intel' : '.exe · Windows 10/11, 64-bit';
  document.getElementById('dlAltIco').innerHTML = ICON[other];
  document.getElementById('dlAltTitle').textContent = `${name[other]} uchun`;
  document.getElementById('dlMain').addEventListener('click', (e) => { e.preventDefault(); download(os); });
  document.getElementById('dlAlt').addEventListener('click', (e) => { e.preventDefault(); download(other); });
  document.querySelectorAll('[data-dl]').forEach(el => el.addEventListener('click', (e) => {
    e.preventDefault();
    const t = el.dataset.dl === 'auto' ? os : el.dataset.dl;
    download(t);
  }));
  if (configured) document.getElementById('ghLink').href = `https://github.com/${C.GITHUB_REPO}`;

  // so'nggi reliz ma'lumoti
  if (configured) {
    fetch(`https://api.github.com/repos/${C.GITHUB_REPO}/releases/latest`).then(r => r.ok ? r.json() : null).then(rel => {
      if (!rel) return;
      const v = (rel.tag_name || '').replace(/^v/, '');
      const asset = (rel.assets || []).find(a => a.name === (os === 'mac' ? C.MAC_FILE : C.WIN_FILE));
      const dl = (rel.assets || []).reduce((s, a) => s + (a.download_count || 0), 0);
      document.getElementById('verPill').textContent = `Forum v${v} chiqdi`;
      document.getElementById('dlMeta').textContent = `v${v}${asset ? ' · ' + (asset.size / 1048576).toFixed(0) + ' MB' : ''}${dl ? ' · ' + dl.toLocaleString('uz-UZ') + ' marta yuklab olingan' : ''} · Windows 10/11 · macOS 11+`;
    }).catch(() => {});
  }

  // OS tablar
  function selectOs(o) {
    document.querySelectorAll('.os-tabs button').forEach(b => b.classList.toggle('on', b.dataset.os === o));
    document.getElementById('pane-win').classList.toggle('hidden', o !== 'win');
    document.getElementById('pane-mac').classList.toggle('hidden', o !== 'mac');
    document.querySelectorAll('.os-pane:not(.hidden) .reveal').forEach(el => el.classList.add('in'));
  }
  document.querySelectorAll('.os-tabs button').forEach(b => b.addEventListener('click', () => selectOs(b.dataset.os)));
  selectOs(os);

  document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent); b.textContent = 'Nusxalandi'; setTimeout(() => b.textContent = 'Nusxalash', 1800); } catch (e) {}
  }));

  document.querySelectorAll('.feat').forEach(f => f.addEventListener('pointermove', (e) => { const r = f.getBoundingClientRect(); f.style.setProperty('--mx', (e.clientX - r.left) + 'px'); f.style.setProperty('--my', (e.clientY - r.top) + 'px'); }));

  // nav fon + paydo bo'lish animatsiyasi
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 20);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const io = new IntersectionObserver((ents) => ents.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('.reveal, .shot-wrap').forEach(el => io.observe(el));
})();
