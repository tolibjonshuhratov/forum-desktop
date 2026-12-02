(function () {
  const C = window.FORUM_SITE;
  const configured = C.GITHUB_REPO && !C.GITHUB_REPO.startsWith('YOUR_');
  const base = `https://github.com/${C.GITHUB_REPO}/releases/latest/download/`;
  const links = { win: base + C.WIN_FILE, mac: base + C.MAC_FILE };
  const ua = navigator.userAgent;
  const os = /Mac|iPhone|iPad/.test(ua) ? 'mac' : /Win/.test(ua) ? 'win' : 'win';
  const ICON = {
    win: '<svg viewBox="0 0 24 24"><path d="M3 5.5l8-1.1v7.1H3zM12 4.3L21 3v8.5h-9zM3 12.5h8v7.1l-8-1.1zM12 12.5h9V21l-9-1.3z"/></svg>',
    mac: '<svg viewBox="0 0 24 24"><path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.5 1.3-2.6-.1 0-2.5-1-2.5-3.8zM14.2 5.8c.6-.8 1.1-1.9.9-3-1 0-2.1.6-2.8 1.4-.6.7-1.1 1.8-1 2.9 1.1.1 2.2-.5 2.9-1.3z"/></svg>'
  };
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
    try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent); b.textContent = 'Nusxalandi ✓'; setTimeout(() => b.textContent = 'Nusxalash', 1800); } catch (e) {}
  }));

  // nav fon + paydo bo'lish animatsiyasi
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 20);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const io = new IntersectionObserver((ents) => ents.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('.reveal, .shot-wrap').forEach(el => io.observe(el));
})();
