/* =====================================================================
   Forum — kosmetika: perks keshi, emoji status (SVG), galochka,
   profil fonlari, ism effektlari, avatar halqalari.
   Ma'lumot: Firestore `perks/{username}` =
     { vc, premiumUntil, verified, banned, emoji, bg, nameFx, ring }
   (LinkTalk bilan umumiy — LinkTalk'dagi emoji/fon Forum'da ham ko'rinadi)
   ===================================================================== */
const PERKS = {};
const PERKS_TTL = 60000;
function getPerks(u) {
  const p = PERKS[u] || {};
  // administrator uchun hamma narsa ochiq: abadiy Premium + galochka
  if (u && u === adminUsername()) return { ...p, premiumUntil: 4102444800000, verified: true, admin: true };
  return p;
}
function premiumActive(p) { return !!(p && p.premiumUntil && p.premiumUntil > Date.now()); }
function isVerified(u, p) { return !!((p && p.verified) || (u && (u.followersCount || 0) >= FORUM_CONFIG.verifiedAtFollowers)); }
function myPerks() { return S.me ? getPerks(S.me.username) : {}; }
function iAmPremium() { return premiumActive(myPerks()); }
async function ensurePerks(list) {
  const t = Date.now();
  const need = [...new Set(list)].filter(u => u && (!PERKS[u] || t - PERKS[u]._t > PERKS_TTL));
  await Promise.all(need.map(async u => {
    try { const s = await db.collection('perks').doc(u).get(); PERKS[u] = { ...(s.exists ? s.data() : {}), _t: Date.now() }; }
    catch (e) { PERKS[u] = { ...(PERKS[u] || {}), _t: Date.now() }; }
  }));
}

/* ---------------- SVG emoji (LinkTalk'dan + yangilari) ---------------- */
let _uid = 0;
function lg(u,n,a,b,vert){ return `<linearGradient id="${u}${n}" x1="0" y1="0" x2="${vert?0:1}" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`; }
function rg(u,n,a,b){ return `<radialGradient id="${u}${n}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`; }
const HL = 'fill="#fff" fill-opacity=".38"';

const SH = {
  star:(u,a,b)=>`<defs>${lg(u,'a',a,b)}</defs><path d="M16 2.5l4.2 8.6 9.5 1.4-6.9 6.7 1.6 9.4L16 24.1l-8.4 4.5 1.6-9.4-6.9-6.7 9.5-1.4z" fill="url(#${u}a)"/><path d="M16 2.5l4.2 8.6L16 16z" ${HL}/>`,
  heart:(u,a,b)=>`<defs>${lg(u,'a',a,b)}</defs><path d="M16 28S3 20 3 11.5C3 7 6.4 4 10.2 4c2.4 0 4.5 1.2 5.8 3.2C17.3 5.2 19.4 4 21.8 4 25.6 4 29 7 29 11.5 29 20 16 28 16 28z" fill="url(#${u}a)"/><ellipse cx="10" cy="10" rx="3" ry="2" transform="rotate(-35 10 10)" ${HL}/>`,
  bolt:(u,a,b)=>`<defs>${lg(u,'a',a,b)}</defs><path d="M18.5 2L6 18h8l-2 12L26 13h-8.5z" fill="url(#${u}a)"/><path d="M18.5 2L6 18h6z" ${HL}/>`,
  flame:(u,a,b,c)=>`<defs>${lg(u,'a',a,b,1)}${lg(u,'b',b,c,1)}</defs><path d="M16 2c1 5 8 8.5 8 16a8 8 0 0 1-16 0c0-3.2 1.6-5.4 3.2-7 .4 2.2 1.3 3.2 2.4 3.8C13 10.5 14 6 16 2z" fill="url(#${u}a)"/><path d="M16 15c.5 2.6 4 4 4 8a4 4 0 0 1-8 0c0-1.8.9-3 1.7-3.8.3 1.1.8 1.6 1.3 1.9.2-2 .5-4 1-6.1z" fill="url(#${u}b)"/>`,
  moon:(u,a,b)=>`<defs>${lg(u,'a',a,b)}</defs><path d="M22 3.5a12.5 12.5 0 1 0 6.5 21A10.3 10.3 0 0 1 22 3.5z" fill="url(#${u}a)"/><circle cx="11" cy="14" r="1.6" fill="#000" fill-opacity=".12"/><circle cx="15" cy="21" r="2.2" fill="#000" fill-opacity=".1"/>`,
  sun:(u,a,b)=>`<defs>${rg(u,'a',a,b)}</defs><g stroke="${b}" stroke-width="2.4" stroke-linecap="round">${[0,45,90,135,180,225,270,315].map(r=>`<line x1="16" y1="2.5" x2="16" y2="6" transform="rotate(${r} 16 16)"/>`).join('')}</g><circle cx="16" cy="16" r="8" fill="url(#${u}a)"/>`,
  snow:(u,a,b)=>`<defs>${lg(u,'a',a,b)}</defs><g stroke="url(#${u}a)" stroke-width="2.4" stroke-linecap="round">${[0,60,120].map(r=>`<line x1="16" y1="3" x2="16" y2="29" transform="rotate(${r} 16 16)"/>`).join('')}${[0,60,120,180,240,300].map(r=>`<path d="M13.5 6l2.5 2.5L18.5 6" fill="none" transform="rotate(${r} 16 16)"/>`).join('')}</g>`,
  flower:(u,a,b)=>`<defs>${rg(u,'a',a,b)}</defs>${[0,72,144,216,288].map(r=>`<ellipse cx="16" cy="8.5" rx="4.6" ry="6.4" fill="url(#${u}a)" transform="rotate(${r} 16 16)"/>`).join('')}<circle cx="16" cy="16" r="4.2" fill="#ffd54a"/>`,
  crown:(u,a,b)=>`<defs>${lg(u,'a',a,b,1)}</defs><path d="M3 10l6.2 5.6L16 5l6.8 10.6L29 10l-2.2 16H5.2z" fill="url(#${u}a)"/><rect x="5.2" y="23" width="21.6" height="3.4" rx="1" fill="#000" fill-opacity=".16"/><circle cx="3" cy="9.5" r="2" fill="${a}"/><circle cx="16" cy="4.8" r="2.2" fill="${a}"/><circle cx="29" cy="9.5" r="2" fill="${a}"/><path d="M16 5l-3 9 3 4z" ${HL}/>`,
  gem:(u,a,b,c)=>`<defs>${lg(u,'a',a,b)}${lg(u,'b',b,c,1)}</defs><path d="M9 4h14l6 7-13 17L3 11z" fill="url(#${u}b)"/><path d="M9 4h14l6 7H3z" fill="url(#${u}a)"/><path d="M3 11h26L16 28z" fill="#000" fill-opacity=".12"/><path d="M9 4l7 7 7-7M12 11l4 17 4-17" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1"/><path d="M9 4h6l-5 7H3z" ${HL}/>`,
  trophy:(u,a,b)=>`<defs>${lg(u,'a',a,b,1)}</defs><path d="M9 4h14v8.5a7 7 0 0 1-14 0z" fill="url(#${u}a)"/><path d="M9 7H4c0 5 2 7.5 5.5 8M23 7h5c0 5-2 7.5-5.5 8" fill="none" stroke="${b}" stroke-width="2.2" stroke-linecap="round"/><rect x="14" y="19" width="4" height="5" fill="${b}"/><rect x="9.5" y="24" width="13" height="4" rx="1.4" fill="url(#${u}a)"/><path d="M11 5h3v8z" ${HL}/>`,
  rocket:(u,a,b)=>`<defs>${lg(u,'a',a,b)}</defs><path d="M16 1.5c5.5 3.4 7.6 9.8 6.3 17.5l-3.6 3.5h-5.4L10.7 19C9.4 11.3 10.5 4.9 16 1.5z" fill="url(#${u}a)"/><circle cx="16" cy="11.5" r="3" fill="#bfe8ff" stroke="#fff" stroke-width="1.3"/><path d="M10.7 15L5 21l.8 4.2 5.5-2.7zM21.3 15L27 21l-.8 4.2-5.5-2.7z" fill="${b}"/><path d="M13.4 24c.3 2.4 1.2 4.5 2.6 6 1.4-1.5 2.3-3.6 2.6-6z" fill="#ffb02e"/>`,
  shield:(u,a,b)=>`<defs>${lg(u,'a',a,b,1)}</defs><path d="M16 2l11 4v9c0 7-4.8 11.8-11 15C9.800 26.800 5 22 5 15V6z" fill="url(#${u}a)"/><path d="M16 2l11 4v9c0 7-4.8 11.800-11 15z" fill="#000" fill-opacity=".14"/><path d="M11 15.500l3.800 3.800L21.500 12" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>`,
  planet:(u,a,b)=>`<defs>${rg(u,'a',a,b)}</defs><ellipse cx="16" cy="16" rx="14" ry="4.600" fill="none" stroke="${a}" stroke-opacity=".55" stroke-width="2" transform="rotate(-22 16 16)"/><circle cx="16" cy="16" r="8.500" fill="url(#${u}a)"/><path d="M5.500 18.500c5 2.500 16 1 21-4.500" fill="none" stroke="${a}" stroke-width="2.200" stroke-linecap="round" transform="rotate(-22 16 16)" opacity=".0"/><ellipse cx="16" cy="16" rx="14" ry="4.600" fill="none" stroke="${a}" stroke-width="2" stroke-dasharray="22 40" stroke-dashoffset="-2" transform="rotate(-22 16 16)"/>`,
  orb:(u,a,b,anim)=>`<defs>${rg(u,'a',a,b)}</defs><circle cx="16" cy="16" r="12.500" fill="url(#${u}a)"/><ellipse cx="11.500" cy="10.500" rx="4.500" ry="2.800" transform="rotate(-35 11.500 10.500)" fill="#fff" fill-opacity=".5"/>${anim||''}`
};
function lang(u,label,a,b,fs,tc){
  return `<defs>${lg(u,'a',a,b)}</defs><rect x="2" y="2" width="28" height="28" rx="8" fill="url(#${u}a)"/><rect x="2.500" y="2.500" width="27" height="13" rx="6.500" fill="#fff" fill-opacity=".14"/><text x="16" y="${16+fs*0.36}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="${fs}" fill="${tc||'#fff'}">${label}</text>`;
}
const SPIN = (dur,from,to)=>`<animateTransform attributeName="transform" type="rotate" from="${from||'0 16 16'}" to="${to||'360 16 16'}" dur="${dur}s" repeatCount="indefinite"/>`;

/* ---------------- Emoji katalogi ---------------- */
/* cat: classic | premium | legend | dev     glow: soya rangi */
const EMOJI_DEFS = [
  // KLASSIK
  {id:'star',    n:'Yulduz',     cat:'classic', glow:'#ffc83d', f:u=>SH.star(u,'#ffe27a','#ff9f1c')},
  {id:'heart',   n:'Yurak',      cat:'classic', glow:'#ff4d6d', f:u=>SH.heart(u,'#ff7b93','#e5173f')},
  {id:'bolt',    n:'Chaqmoq',    cat:'classic', glow:'#ffd23f', f:u=>SH.bolt(u,'#fff07a','#ffb300')},
  {id:'flame',   n:'Olov',       cat:'classic', glow:'#ff8a1f', f:u=>SH.flame(u,'#ff5a1f','#ffb02e','#fff1a8')},
  {id:'moon',    n:'Oy',         cat:'classic', glow:'#b8c7ff', f:u=>SH.moon(u,'#fff6c9','#cdd6ff')},
  {id:'sun',     n:'Quyosh',     cat:'classic', glow:'#ffb02e', f:u=>SH.sun(u,'#ffe066','#ff9f1c')},
  {id:'snow',    n:'Qor parchasi',cat:'classic',glow:'#7fdcff', f:u=>SH.snow(u,'#d9f6ff','#5cc8ff')},
  {id:'flower',  n:'Gul',        cat:'classic', glow:'#ff8fc7', f:u=>SH.flower(u,'#fff3b0','#f5a524')},
  // PREMIUM
  {id:'crown',   n:'Toj',        cat:'premium', glow:'#ffc83d', f:u=>SH.crown(u,'#ffe27a','#f59e0b')},
  {id:'trophy',  n:'Kubok',      cat:'premium', glow:'#ffc83d', f:u=>SH.trophy(u,'#ffe27a','#d98a00')},
  {id:'rocket',  n:'Raketa',     cat:'premium', glow:'#7aa2ff', f:u=>SH.rocket(u,'#ffffff','#ff4d4d')},
  {id:'shield',  n:'Qalqon',     cat:'premium', glow:'#4f8cff', f:u=>SH.shield(u,'#7db0ff','#2757d6')},
  {id:'planet',  n:'Sayyora',    cat:'premium', glow:'#c9a2ff', f:u=>SH.planet(u,'#e0c8ff','#7b4bd8')},
  {id:'ruby',    n:'Yoqut',      cat:'premium', glow:'#ff3b5c', f:u=>SH.gem(u,'#ff8aa0','#e0113a','#8f0524')},
  {id:'emerald', n:'Zumrad',     cat:'premium', glow:'#25d68a', f:u=>SH.gem(u,'#8ff5c3','#13b872','#07643c')},
  {id:'sapphire',n:'Safir',      cat:'premium', glow:'#3d7bff', f:u=>SH.gem(u,'#8db4ff','#2459e8','#102a7a')},
  {id:'amethyst',n:'Ametist',    cat:'premium', glow:'#a35cff', f:u=>SH.gem(u,'#d4a8ff','#8a3df0','#44168f')},
  {id:'topaz',   n:'Topaz',      cat:'premium', glow:'#ffa11f', f:u=>SH.gem(u,'#ffe08a','#ff9d0a','#a35a00')},
  {id:'diamond', n:'Olmos',      cat:'premium', glow:'#9eeaff', f:u=>SH.gem(u,'#ffffff','#a8ecff','#4aa8d6')},
  {id:'royal',   n:'Qirollik tojı',cat:'premium',glow:'#b26bff',f:u=>SH.crown(u,'#e2b6ff','#7a2fe0')},
  // AFSONAVIY (animatsiyali)
  {id:'phoenix', n:'Feniks',     cat:'legend', glow:'#ff6a1f', anim:'flicker', f:u=>SH.flame(u,'#ff2d55','#ff9f1c','#fff3a0')},
  {id:'frostfire',n:'Muz olovi', cat:'legend', glow:'#46d9ff', anim:'flicker', f:u=>SH.flame(u,'#2a6bff','#46d9ff','#e6fbff')},
  {id:'aurora',  n:'Shafaq',     cat:'legend', glow:'#5effc4', anim:'float',   f:u=>SH.orb(u,'#9dffe3','#2a7bff',`<g opacity=".55">${[0,1,2].map(i=>`<ellipse cx="16" cy="16" rx="12" ry="${3+i*2}" fill="none" stroke="#fff" stroke-width="1.2" transform="rotate(${i*60} 16 16)">${SPIN(6+i*2)}</ellipse>`).join('')}</g>`)},
  {id:'galaxy',  n:'Galaktika',  cat:'legend', glow:'#9a6bff', anim:'float',   f:u=>`<defs>${rg(u,'a','#6a3df0','#0b0626')}</defs><circle cx="16" cy="16" r="13" fill="url(#${u}a)"/><g>${SPIN(8)}<path d="M16 16c4-1 7 1 8 4M16 16c-4 1-7-1-8-4M16 16c1-4 4-6 8-5M16 16c-1 4-4 6-8 5" fill="none" stroke="#e6d9ff" stroke-width="1.6" stroke-linecap="round"/></g><circle cx="9" cy="8" r="1" fill="#fff"><animate attributeName="opacity" values="1;.2;1" dur="2s" repeatCount="indefinite"/></circle><circle cx="23" cy="24" r="1.100" fill="#fff"><animate attributeName="opacity" values=".2;1;.2" dur="2.600s" repeatCount="indefinite"/></circle>`},
  {id:'void',    n:'Bo\'shliq',  cat:'legend', glow:'#c2c2ff', anim:'float',   f:u=>`<defs>${rg(u,'a','#3a3a55','#000')}</defs><circle cx="16" cy="16" r="10" fill="url(#${u}a)"/><g>${SPIN(5)}<ellipse cx="16" cy="16" rx="14" ry="5" fill="none" stroke="#e8e8ff" stroke-width="1.600" stroke-dasharray="20 30"/></g><circle cx="16" cy="16" r="4.500" fill="#000"/>`},
  // DASTURLASH
  {id:'py',   n:'Python',     cat:'dev', glow:'#3776ab', f:u=>lang(u,'Py','#3776ab','#ffd43b',12)},
  {id:'js',   n:'JavaScript', cat:'dev', glow:'#f7df1e', f:u=>lang(u,'JS','#ffe34d','#e0b800',13,'#1a1a1a')},
  {id:'ts',   n:'TypeScript', cat:'dev', glow:'#3178c6', f:u=>lang(u,'TS','#4b94ee','#1f5fb0',13)},
  {id:'cpp',  n:'C++',        cat:'dev', glow:'#00599c', f:u=>lang(u,'C++','#3d8fd6','#00447a',10.5)},
  {id:'cs',   n:'C#',         cat:'dev', glow:'#9b4f96', f:u=>lang(u,'C#','#b068ab','#5b1d78',12)},
  {id:'c',    n:'C',          cat:'dev', glow:'#6b7f99', f:u=>lang(u,'C','#8fa4c2','#40536e',15)},
  {id:'go',   n:'Go',         cat:'dev', glow:'#00add8', f:u=>lang(u,'Go','#3fd0f0','#0088ad',13)},
  {id:'rs',   n:'Rust',       cat:'dev', glow:'#ff7a45', f:u=>lang(u,'Rs','#ff9a62','#b7410e',13)},
  {id:'java', n:'Java',       cat:'dev', glow:'#e76f00', f:u=>lang(u,'Jv','#f08a1d','#5382a1',12.5)},
  {id:'php',  n:'PHP',        cat:'dev', glow:'#777bb4', f:u=>lang(u,'PHP','#8d92cc','#4f5392',10)},
  {id:'kt',   n:'Kotlin',     cat:'dev', glow:'#7f52ff', f:u=>lang(u,'Kt','#9a73ff','#e44857',13)},
  {id:'swift',n:'Swift',      cat:'dev', glow:'#ff6a2a', f:u=>lang(u,'Sw','#ff8a3a','#ff3d2a',13)},
  {id:'rb',   n:'Ruby',       cat:'dev', glow:'#cc342d', f:u=>lang(u,'Rb','#ee5a52','#8f1410',13)},
  {id:'dart', n:'Dart',       cat:'dev', glow:'#0175c2', f:u=>lang(u,'Dt','#2fa4f0','#02569b',13)},
  {id:'lua',  n:'Lua',        cat:'dev', glow:'#2c2d72', f:u=>lang(u,'Lua','#4a4cc2','#14154a',11)},
  {id:'sql',  n:'SQL',        cat:'dev', glow:'#e38c00', f:u=>lang(u,'SQL','#f2a830','#00758f',10)},
  {id:'html', n:'HTML',       cat:'dev', glow:'#e34f26', f:u=>lang(u,'&lt;/&gt;','#ff7a45','#c2370f',10)},
  {id:'css',  n:'CSS',        cat:'dev', glow:'#264de4', f:u=>lang(u,'#','#4a72ff','#1b36a8',17)},
  {id:'sh',   n:'Shell',      cat:'dev', glow:'#4eaa25', f:u=>lang(u,'&gt;_','#3a3a3a','#111',12,'#7dff4a')},
  {id:'r',    n:'R',          cat:'dev', glow:'#276dc3', f:u=>lang(u,'R','#4a93e8','#1b4f96',15)},
  {id:'hs',   n:'Haskell',    cat:'dev', glow:'#5e5086', f:u=>lang(u,'λ','#8272b8','#3d3162',16)},
  {id:'zig',  n:'Zig',        cat:'dev', glow:'#f7a41d', f:u=>lang(u,'Zig','#ffc24d','#e08600',10.5,'#1a1a1a')},
  {id:'ex',   n:'Elixir',     cat:'dev', glow:'#9b59b6', f:u=>lang(u,'Ex','#b878d6','#4b275f',13)},
  {id:'scala',n:'Scala',      cat:'dev', glow:'#dc322f', f:u=>lang(u,'Sc','#f0514e','#8f1210',13)},
  {id:'code', n:'Kod',        cat:'dev', glow:'#00d1b2', f:u=>lang(u,'{ }','#16d9bb','#0a7f8f',13)},
  {id:'git',  n:'Git',        cat:'dev', glow:'#f05033', f:u=>lang(u,'Git','#ff7254','#b8270f',10)},
  // KAYFIYAT (yangi, premium)
  {id:'atom',   n:'Atom',       cat:'vibe', glow:'#61dafb', anim:'spin', f:u=>`<g fill="none" stroke="#61dafb" stroke-width="1.8">${[0,60,120].map(r=>`<ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(${r} 16 16)"/>`).join('')}</g><circle cx="16" cy="16" r="3" fill="#61dafb"/>`},
  {id:'coffee', n:'Kofe',       cat:'vibe', glow:'#c08552', f:u=>`<defs>${lg(u,'a','#e0a473','#8a4f24',1)}</defs><path d="M5 12h17v8a7 7 0 0 1-7 7h-3a7 7 0 0 1-7-7z" fill="url(#${u}a)"/><path d="M22 14h2.5a3.5 3.5 0 0 1 0 7H21" fill="none" stroke="#8a4f24" stroke-width="2.2"/><path d="M10 3c-1 2 1 3 0 5M15 3c-1 2 1 3 0 5" stroke="#c9c9c9" stroke-width="1.6" fill="none" stroke-linecap="round"><animate attributeName="opacity" values=".2;1;.2" dur="2s" repeatCount="indefinite"/></path><ellipse cx="13.5" cy="12.5" rx="8" ry="1.6" fill="#5a2f12"/>`},
  {id:'bug',    n:'Bag',        cat:'vibe', glow:'#4ade80', f:u=>`<defs>${lg(u,'a','#86efac','#16a34a')}</defs><g stroke="#14532d" stroke-width="1.8" stroke-linecap="round"><path d="M9 12 4 9M9 17H3M9 22l-5 3M23 12l5-3M23 17h6M23 22l5 3M12 7 9 3M20 7l3-4"/></g><ellipse cx="16" cy="18" rx="8" ry="10" fill="url(#${u}a)"/><path d="M16 8v20" stroke="#14532d" stroke-width="1.6"/><circle cx="12.5" cy="15" r="1.8" fill="#14532d"/><circle cx="19.5" cy="21" r="1.8" fill="#14532d"/>`},
  {id:'cloud',  n:'Bulut',      cat:'vibe', glow:'#93c5fd', anim:'float', f:u=>`<defs>${lg(u,'a','#ffffff','#bfdbfe',1)}</defs><path d="M9 25a6 6 0 0 1-.7-12A8 8 0 0 1 23.6 11 6.5 6.5 0 0 1 24 25z" fill="url(#${u}a)"/><path d="M11 16a5 5 0 0 1 5-4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`},
  {id:'infinity',n:'Cheksizlik',cat:'vibe', glow:'#c084fc', f:u=>`<defs>${lg(u,'a','#f0abfc','#7c3aed')}</defs><path d="M16 16c-3-4-5-6-8-6a6 6 0 0 0 0 12c3 0 5-2 8-6s5-6 8-6a6 6 0 0 1 0 12c-3 0-5-2-8-6z" fill="none" stroke="url(#${u}a)" stroke-width="3.4" stroke-linecap="round"/>`},
  {id:'clover', n:'Beda',       cat:'vibe', glow:'#22c55e', f:u=>`<defs>${rg(u,'a','#86efac','#15803d')}</defs>${[0,90,180,270].map(r=>`<path d="M16 16c-6-1-8-7-4-9 2-1 4 0 4 3 0-3 2-4 4-3 4 2 2 8-4 9z" fill="url(#${u}a)" transform="rotate(${r} 16 16)"/>`).join('')}<path d="M16 16q2 7 6 11" stroke="#15803d" stroke-width="2" fill="none"/>`},
  {id:'note',   n:'Musiqa',     cat:'vibe', glow:'#f472b6', anim:'float', f:u=>`<defs>${lg(u,'a','#f9a8d4','#db2777')}</defs><path d="M12 22V6l14-3v15" fill="none" stroke="url(#${u}a)" stroke-width="2.6"/><ellipse cx="9" cy="23" rx="4" ry="3.2" fill="url(#${u}a)"/><ellipse cx="23" cy="19" rx="4" ry="3.2" fill="url(#${u}a)"/>`},
  {id:'pulse',  n:'Yurak urishi',cat:'vibe',glow:'#ff3b5c', anim:'beat', f:u=>SH.heart(u,'#ff8aa0','#e0113a')},
  {id:'brain',  n:'Miya',       cat:'vibe', glow:'#f9a8d4', f:u=>`<defs>${rg(u,'a','#fbcfe8','#ec4899')}</defs><path d="M16 5c-2-2-6-1-7 2-3 0-5 3-4 6-2 2-1 6 2 7 0 3 3 5 6 4 1 2 2 3 3 3V5z" fill="url(#${u}a)"/><path d="M16 5c2-2 6-1 7 2 3 0 5 3 4 6 2 2 1 6-2 7 0 3-3 5-6 4-1 2-2 3-3 3V5z" fill="url(#${u}a)"/><path d="M16 5v22M10 12c2 0 3 2 3 3M22 12c-2 0-3 2-3 3M9 19c2 0 3-1 4-2M23 19c-2 0-3-1-4-2" stroke="#9d174d" stroke-width="1.3" fill="none" stroke-linecap="round"/>`},
  {id:'gamepad',n:'Geympad',    cat:'vibe', glow:'#818cf8', f:u=>`<defs>${lg(u,'a','#a5b4fc','#4338ca',1)}</defs><path d="M9 9h14a7 7 0 0 1 6.8 8.6l-1 4.4a3.5 3.5 0 0 1-6 1.5L20 21h-8l-2.8 2.5a3.5 3.5 0 0 1-6-1.5l-1-4.4A7 7 0 0 1 9 9z" fill="url(#${u}a)"/><path d="M10 13v5M7.5 15.5h5" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="21" cy="14" r="1.5" fill="#fde047"/><circle cx="24" cy="17" r="1.5" fill="#f87171"/>`},
  {id:'uz',     n:'O\'zbekiston',cat:'vibe', glow:'#1eb53a', f:u=>`<defs><clipPath id="${u}c"><rect x="2" y="6" width="28" height="20" rx="4"/></clipPath></defs><g clip-path="url(#${u}c)"><rect x="2" y="6" width="28" height="6.3" fill="#0099b5"/><rect x="2" y="12.3" width="28" height=".8" fill="#ce1126"/><rect x="2" y="13.1" width="28" height="5.8" fill="#fff"/><rect x="2" y="18.9" width="28" height=".8" fill="#ce1126"/><rect x="2" y="19.7" width="28" height="6.3" fill="#1eb53a"/><circle cx="7.5" cy="9.2" r="2.2" fill="#fff"/><circle cx="8.3" cy="9.2" r="2" fill="#0099b5"/></g>`}
];

/* ---------------- Emoji generatori: har bir bo'limda 100 tadan ----------------
   Ranglar — faqat jiddiy, "erkakcha" palitralar: kamalak va pushti ranglar yo'q. */
const PALS = [
  ['gold', 'Oltin', '#ffe27a', '#f59e0b', '#8a5a00'], ['bronze', 'Bronza', '#e8b07a', '#b06a2c', '#5e3410'],
  ['copper', 'Mis', '#ffb27a', '#c8622a', '#6e2e10'], ['silver', 'Kumush', '#ffffff', '#b8bcc8', '#5a5f6e'],
  ['steel', "Po'lat", '#cfd8e3', '#7b8ba1', '#2f3a4a'], ['graphite', 'Grafit', '#8a8f9c', '#3a3e48', '#121318'],
  ['navy', 'Dengiz', '#7fa6ff', '#2848a8', '#0c1a4a'], ['cobalt', 'Kobalt', '#8db4ff', '#2459e8', '#102a7a'],
  ['sky', 'Osmon', '#d4ecff', '#5cb4ff', '#1666c0'], ['ice', 'Muz', '#ecfbff', '#7fdcff', '#2a8fd6'],
  ['teal', 'Firuza', '#9ff5ea', '#14b8a6', '#0b5e57'], ['emerald', 'Zumrad', '#8ff5c3', '#13b872', '#07643c'],
  ['forest', "O'rmon", '#9fd99a', '#2f8a3a', '#123d18'], ['olive', 'Zaytun', '#d6dc8a', '#7c8a2a', '#3a420e'],
  ['lime', 'Barg', '#e2ff8a', '#7ccf1a', '#3a6e06'], ['amber', 'Kahrabo', '#ffe08a', '#ff9d0a', '#a35a00'],
  ['fire', 'Olov', '#fff1a8', '#ff7a1a', '#c2240a'], ['crimson', 'Qirmizi', '#ff8a8a', '#e01b2a', '#7a0612'],
  ['maroon', 'Bordo', '#d66a6a', '#8f1a24', '#3e050c'], ['royal', 'Shohona', '#b49cff', '#5b2fc0', '#24104f'],
  ['indigo', 'Indigo', '#a3b0ff', '#3f4fd0', '#161d5e'], ['sand', 'Qum', '#f6e3b8', '#d6b072', '#8a6a34'],
  ['earth', 'Tuproq', '#d9a77a', '#8a5a34', '#3e2412'], ['storm', "Bo'ron", '#b8c6d6', '#56708c', '#1c2a3a'],
  ['night', 'Tun', '#6e86c8', '#1c2a5e', '#050a1e'], ['carbon', 'Karbon', '#5a5a5a', '#1e1e1e', '#000000'],
  ['lava', 'Lava', '#ffd36b', '#ff4a1a', '#5c0e00'], ['petrol', 'Neft', '#6ec8c0', '#1a5e66', '#04222a'],
  ['blackgold', 'Qora-oltin', '#ffd24a', '#3a2a08', '#000000'], ['bluegold', "Ko'k-oltin", '#ffd24a', '#2848a8', '#0c1a4a'],
  ['blackred', 'Qora-qizil', '#ff4a4a', '#5a0a10', '#000000'], ['greengold', 'Yashil-oltin', '#ffd24a', '#13b872', '#07432a']
];
const PAL = Object.fromEntries(PALS.map(p => [p[0], p]));
function starPts(cx, cy, R, r, n) {
  n = n || 5; const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / n * i - Math.PI / 2; const rr = i % 2 ? r : R; pts.push((cx + Math.cos(a) * rr).toFixed(2) + ',' + (cy + Math.sin(a) * rr).toFixed(2)); }
  return pts.join(' ');
}
const G = (u) => `url(#${u}a)`;
/* yangi shakllar: (u, a, b, c) — a: och, b: asosiy, c: to'q */
const SH2 = {
  star: (u, a, b) => SH.star(u, a, b), heart: (u, a, b) => SH.heart(u, a, b), bolt: (u, a, b) => SH.bolt(u, a, b),
  flame: (u, a, b, c) => SH.flame(u, c, b, a), moon: (u, a, b) => SH.moon(u, a, b), sun: (u, a, b) => SH.sun(u, a, b),
  snow: (u, a, b) => SH.snow(u, a, b), crown: (u, a, b) => SH.crown(u, a, b), gem: (u, a, b, c) => SH.gem(u, a, b, c),
  trophy: (u, a, b) => SH.trophy(u, a, b), rocket: (u, a, b) => SH.rocket(u, '#ffffff', b), shield: (u, a, b) => SH.shield(u, a, b),
  planet: (u, a, b) => SH.planet(u, a, b), orb: (u, a, b) => SH.orb(u, a, b, ''),
  leaf: (u, a, b) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M27 4C15 4 5 11 5 21c0 3 1 5 2 7 2-6 7-11 13-14-5 4-9 9-10 15 11 1 17-8 17-25z" fill="${G(u)}"/>`,
  drop: (u, a, b) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M16 3C11 11 7 15 7 20a9 9 0 0 0 18 0c0-5-4-9-9-17z" fill="${G(u)}"/><ellipse cx="12.5" cy="20" rx="2" ry="3.5" ${HL}/>`,
  bell: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M16 3a2 2 0 0 1 2 2v1.2a8 8 0 0 1 6 7.8v6l3 4H5l3-4v-6a8 8 0 0 1 6-7.8V5a2 2 0 0 1 2-2z" fill="${G(u)}"/><circle cx="16" cy="27" r="3" fill="${c}"/>`,
  key: (u, a, b) => `<defs>${lg(u, 'a', a, b)}</defs><circle cx="10" cy="16" r="6" fill="none" stroke="${G(u)}" stroke-width="4"/><path d="M16 16h13M24 16v5M28 16v4" stroke="${G(u)}" stroke-width="4" stroke-linecap="round"/>`,
  anchor: (u, a, b) => `<defs>${lg(u, 'a', a, b, 1)}</defs><g fill="none" stroke="${G(u)}" stroke-width="3" stroke-linecap="round"><circle cx="16" cy="6" r="3"/><path d="M16 9v19M10 14h12M5 18c0 6 5 10 11 10s11-4 11-10"/></g>`,
  compass: (u, a, b) => `<defs>${rg(u, 'a', a, b)}</defs><circle cx="16" cy="16" r="13" fill="${G(u)}"/><circle cx="16" cy="16" r="10" fill="#000" fill-opacity=".28"/><path d="M16 6l3 10-3 10-3-10z" fill="#fff"/><path d="M16 6l3 10h-6z" fill="#ff4d4d"/>`,
  mountain: (u, a, b) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M2 27l9-15 5 7 4-6 10 14z" fill="${G(u)}"/><path d="M11 12l3 5-3-1-2 2z" fill="#fff" opacity=".85"/>`,
  target: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><circle cx="16" cy="16" r="13" fill="${G(u)}"/><circle cx="16" cy="16" r="9" fill="${c}"/><circle cx="16" cy="16" r="5" fill="${G(u)}"/><circle cx="16" cy="16" r="2" fill="${c}"/>`,
  medal: (u, a, b, c) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M9 2h5l3 9h-5zM18 2h5l-3 9h-5z" fill="${c}"/><circle cx="16" cy="20" r="9" fill="${G(u)}"/><polygon points="${starPts(16, 20, 5, 2.2)}" fill="#fff" fill-opacity=".6"/>`,
  cube: (u, a, b) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M16 3l12 7v12l-12 7-12-7V10z" fill="${G(u)}"/><path d="M16 17L4 10l12-7 12 7z" fill="#fff" fill-opacity=".3"/><path d="M16 17v12l12-7V10z" fill="#000" fill-opacity=".2"/>`,
  hexagon: (u, a, b) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M16 2l12 7v14l-12 7-12-7V9z" fill="${G(u)}"/><path d="M16 7l8 4.5v9L16 25l-8-4.5v-9z" fill="#fff" fill-opacity=".18"/>`,
  crescentStar: (u, a, b) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M17 4A12 12 0 1 0 17 28A14 14 0 0 1 17 4z" fill="${G(u)}"/><polygon points="${starPts(22.5, 16, 5, 2.1)}" fill="${G(u)}"/>`,
  hilal: (u, a, b) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M19 3A13 13 0 1 0 19 29A15.5 15.5 0 0 1 19 3z" fill="${G(u)}"/>`,
  mosque: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><rect x="2" y="11" width="3" height="18" fill="${G(u)}"/><path d="M2 11l1.5-5 1.5 5z" fill="${G(u)}"/><rect x="27" y="11" width="3" height="18" fill="${G(u)}"/><path d="M27 11l1.5-5 1.5 5z" fill="${G(u)}"/><rect x="6" y="20" width="20" height="9" rx="1" fill="${G(u)}"/><path d="M8 20a8 8 0 0 1 16 0z" fill="${G(u)}"/><path d="M16 12v-3" stroke="${a}" stroke-width="1.2"/><path d="M16 4.5a2 2 0 1 0 0 4 1.6 1.6 0 1 1 0-4z" fill="${a}"/><path d="M14 29v-4a2 2 0 0 1 4 0v4z" fill="${c}" fill-opacity=".7"/>`,
  lantern: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M13 3h6v3h-6z" fill="${c}"/><path d="M10 6h12l2 4v12l-2 4H10l-2-4V10z" fill="${G(u)}"/><path d="M12 10h8v12h-8z" fill="#fff3b0" fill-opacity=".85"/><path d="M16 10v12M12 16h8" stroke="${c}" stroke-width="1" stroke-opacity=".6"/><path d="M16 26v4" stroke="${c}" stroke-width="2"/>`,
  beads: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs>${Array.from({ length: 13 }, (_, i) => { const t = Math.PI * 2 * i / 13 - Math.PI / 2; return `<circle cx="${(16 + Math.cos(t) * 10).toFixed(1)}" cy="${(14 + Math.sin(t) * 10).toFixed(1)}" r="2.6" fill="${G(u)}"/>`; }).join('')}<path d="M16 24v4M14 28h4l-1 3h-2z" fill="${c}" stroke="${c}" stroke-width="1.5"/>`,
  palm: (u, a, b, c) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M15 13c1 6 1 11-1 16h3c2-5 2-10 1-16z" fill="#8a5a2b"/><path d="M16 13C12 6 6 6 3 9c5-1 9 0 13 4zM16 13c4-7 10-7 13-4-5-1-9 0-13 4zM16 13c-6-2-10 1-11 6 3-4 7-5 11-6zM16 13c6-2 10 1 11 6-3-4-7-5-11-6zM16 13c-1-5 1-9 4-10-1 3-2 6-4 10z" fill="${G(u)}"/><circle cx="14" cy="15" r="1.6" fill="${c}"/><circle cx="18" cy="15" r="1.6" fill="${c}"/>`,
  book: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M3 7c4-2 9-2 13 1v19c-4-3-9-3-13-1z" fill="${G(u)}"/><path d="M29 7c-4-2-9-2-13 1v19c4-3 9-3 13-1z" fill="${G(u)}"/><path d="M16 8v19" stroke="${c}" stroke-width="1.4"/><path d="M6 12c2.5-.8 5-.8 7 .3M6 16c2.5-.8 5-.8 7 .3M19 12.3c2-1.1 4.5-1.1 7-.3M19 16.3c2-1.1 4.5-1.1 7-.3" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" fill="none"/>`,
  kaaba: (u, a, b) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M16 4l12 6v13l-12 6-12-6V10z" fill="#141414"/><path d="M16 16L4 10l12-6 12 6z" fill="#2a2a2a"/><path d="M4 13l12 6 12-6v3l-12 6-12-6z" fill="${G(u)}"/><path d="M19 22.5v4.5l3-1.5v-4.5z" fill="${G(u)}"/>`,
  minaret: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><rect x="13" y="11" width="6" height="18" fill="${G(u)}"/><path d="M11 11h10l-5-7z" fill="${G(u)}"/><rect x="11" y="16" width="10" height="2" fill="${c}"/><rect x="11" y="24" width="10" height="2" fill="${c}"/><path d="M16 4V1.5" stroke="${a}" stroke-width="1.2"/>`,
  dome: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M4 27a12 12 0 0 1 24 0z" fill="${G(u)}"/><rect x="3" y="26" width="26" height="3" rx="1" fill="${c}"/><path d="M16 15v-4" stroke="${a}" stroke-width="1.4"/><path d="M16 4a2.5 2.5 0 1 0 0 5 2 2 0 1 1 0-5z" fill="${a}"/>`,
  star8: (u, a, b, c) => `<defs>${lg(u, 'a', a, b)}</defs><rect x="7" y="7" width="18" height="18" fill="${G(u)}"/><rect x="7" y="7" width="18" height="18" fill="${G(u)}" transform="rotate(45 16 16)"/><circle cx="16" cy="16" r="5" fill="${c}"/><circle cx="16" cy="16" r="2.5" fill="${a}"/>`,
  arch: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M6 29V14a10 10 0 0 1 20 0v15z" fill="${G(u)}"/><path d="M10 29V15a6 6 0 0 1 12 0v14z" fill="${c}" fill-opacity=".55"/><polygon points="${starPts(16, 17, 3.2, 1.4, 8)}" fill="${a}"/>`,
  ibriq: (u, a, b, c) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M12 7h8l-1 4c4 2 6 6 5 11-1 4-4 6-8 6s-7-2-8-6c-1-5 1-9 5-11z" fill="${G(u)}"/><path d="M23 14c3 0 4 2 3 4l-3 3" fill="none" stroke="${c}" stroke-width="2"/><path d="M8 16L3 12" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/><rect x="11" y="5" width="10" height="2.5" rx="1" fill="${c}"/>`,
  dates: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><path d="M16 3c0 4-3 6-6 8M16 3c0 4 3 6 6 8M16 3v9" stroke="${c}" stroke-width="1.6" fill="none"/>${[[10, 15], [16, 16], [22, 15], [13, 21], [19, 21], [16, 26]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="4" fill="${G(u)}"/>`).join('')}`,
  rosette: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><polygon points="${starPts(16, 16, 14, 7.5, 8)}" fill="${G(u)}"/><polygon points="${starPts(16, 16, 8, 4.5, 8)}" fill="${c}"/><circle cx="16" cy="16" r="2.4" fill="${a}"/>`,
  atom: (u, a, b) => `<g fill="none" stroke="${b}" stroke-width="1.8">${[0, 60, 120].map(r => `<ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(${r} 16 16)"/>`).join('')}</g><circle cx="16" cy="16" r="3" fill="${a}"/>`,
  coffee: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M5 12h17v8a7 7 0 0 1-7 7h-3a7 7 0 0 1-7-7z" fill="${G(u)}"/><path d="M22 14h2.5a3.5 3.5 0 0 1 0 7H21" fill="none" stroke="${c}" stroke-width="2.2"/><path d="M10 3c-1 2 1 3 0 5M15 3c-1 2 1 3 0 5" stroke="#c9c9c9" stroke-width="1.6" fill="none" stroke-linecap="round"/><ellipse cx="13.5" cy="12.5" rx="8" ry="1.6" fill="${c}"/>`,
  cloud: (u, a, b) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M9 25a6 6 0 0 1-.7-12A8 8 0 0 1 23.6 11 6.5 6.5 0 0 1 24 25z" fill="${G(u)}"/>`,
  infinity: (u, a, b) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M16 16c-3-4-5-6-8-6a6 6 0 0 0 0 12c3 0 5-2 8-6s5-6 8-6a6 6 0 0 1 0 12c-3 0-5-2-8-6z" fill="none" stroke="${G(u)}" stroke-width="3.4" stroke-linecap="round"/>`,
  note: (u, a, b) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M12 22V6l14-3v15" fill="none" stroke="${G(u)}" stroke-width="2.6"/><ellipse cx="9" cy="23" rx="4" ry="3.2" fill="${G(u)}"/><ellipse cx="23" cy="19" rx="4" ry="3.2" fill="${G(u)}"/>`,
  bulb: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><path d="M16 3a9 9 0 0 0-5 16.5V23h10v-3.5A9 9 0 0 0 16 3z" fill="${G(u)}"/><rect x="11" y="24" width="10" height="2.6" rx="1" fill="${c}"/><rect x="12.5" y="27.5" width="7" height="2" rx="1" fill="${c}"/>`,
  headphones: (u, a, b) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M5 20v-4a11 11 0 0 1 22 0v4" fill="none" stroke="${G(u)}" stroke-width="3"/><rect x="3" y="18" width="7" height="10" rx="3" fill="${G(u)}"/><rect x="22" y="18" width="7" height="10" rx="3" fill="${G(u)}"/>`,
  gamepad: (u, a, b) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M9 9h14a7 7 0 0 1 6.8 8.6l-1 4.4a3.5 3.5 0 0 1-6 1.5L20 21h-8l-2.8 2.5a3.5 3.5 0 0 1-6-1.5l-1-4.4A7 7 0 0 1 9 9z" fill="${G(u)}"/><path d="M10 13v5M7.5 15.5h5" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="21" cy="14" r="1.5" fill="#fff"/><circle cx="24" cy="17" r="1.5" fill="#fff"/>`,
  laptop: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><rect x="5" y="6" width="22" height="15" rx="2" fill="${G(u)}"/><rect x="7.5" y="8.5" width="17" height="10" rx="1" fill="${c}"/><path d="M10 12l2 1.5-2 1.5M14 15h4" stroke="#7dff9a" stroke-width="1.3" fill="none"/><path d="M2 23h28l-2 3H4z" fill="${G(u)}"/>`,
  brain: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><path d="M16 5c-2-2-6-1-7 2-3 0-5 3-4 6-2 2-1 6 2 7 0 3 3 5 6 4 1 2 2 3 3 3V5zM16 5c2-2 6-1 7 2 3 0 5 3 4 6 2 2 1 6-2 7 0 3-3 5-6 4-1 2-2 3-3 3V5z" fill="${G(u)}"/><path d="M16 5v22M10 12c2 0 3 2 3 3M22 12c-2 0-3 2-3 3" stroke="${c}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  camera: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M4 10h6l2-3h8l2 3h6v15H4z" fill="${G(u)}"/><circle cx="16" cy="17" r="5.5" fill="${c}"/><circle cx="16" cy="17" r="3" fill="${a}"/>`,
  dumbbell: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><rect x="3" y="10" width="5" height="12" rx="1.5" fill="${G(u)}"/><rect x="24" y="10" width="5" height="12" rx="1.5" fill="${G(u)}"/><rect x="8" y="14.5" width="16" height="3" fill="${c}"/>`,
  ball: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><circle cx="16" cy="16" r="13" fill="${G(u)}"/><polygon points="${starPts(16, 16, 5, 5, 5)}" fill="${c}"/><path d="M16 11V4M20.8 14.5l6.6-2.2M19 20l4 6M13 20l-4 6M11.2 14.5l-6.6-2.2" stroke="${c}" stroke-width="1.5"/>`,
  wolf: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M6 4l5 7h10l5-7 1 12-4 7-7 5-7-5-4-7z" fill="${G(u)}"/><path d="M11 16l3 1-3 1zM21 16l-3 1 3 1z" fill="${a}"/><path d="M14 23h4l-2 2z" fill="${c}"/>`,
  eagle: (u, a, b, c) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M16 9c-5-6-11-5-14-3 4 0 7 2 9 5-3 0-6 2-7 4 3-1 6-1 8 0l-2 6 6-3 6 3-2-6c2-1 5-1 8 0-1-2-4-4-7-4 2-3 5-5 9-5-3-2-9-3-14 3z" fill="${G(u)}"/><circle cx="16" cy="11" r="1.2" fill="${c}"/>`,
  lion: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><polygon points="${starPts(16, 16, 14, 10, 12)}" fill="${c}"/><circle cx="16" cy="16" r="9" fill="${G(u)}"/><circle cx="13" cy="14" r="1.2" fill="${c}"/><circle cx="19" cy="14" r="1.2" fill="${c}"/><path d="M14 19h4l-2 2z" fill="${c}"/>`,
  horse: (u, a, b) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M9 28c0-6 2-10 5-13l-5-2 3-3c2-3 5-5 9-5l2-2 1 3c2 2 3 5 2 9l-3 2-2-2-3 2c-1 4-1 8 1 11z" fill="${G(u)}"/>`,
  sword: (u, a, b, c) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M24 3l5 0 0 5-14 14-5-5z" fill="${G(u)}"/><path d="M8 18l6 6M5 27l5-5" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`
};
const SHAPE_NAMES = {
  star: 'Yulduz', heart: 'Yurak', bolt: 'Chaqmoq', flame: 'Olov', moon: 'Oy', sun: 'Quyosh', snow: 'Qor', crown: 'Toj', gem: "Qimmatbaho tosh",
  trophy: 'Kubok', rocket: 'Raketa', shield: 'Qalqon', planet: 'Sayyora', orb: 'Shar', leaf: 'Barg', drop: 'Tomchi', bell: "Qo'ng'iroq", key: 'Kalit',
  anchor: 'Langar', compass: 'Kompas', mountain: "Tog'", target: 'Nishon', medal: 'Medal', cube: 'Kub', hexagon: 'Olti burchak',
  crescentStar: 'Oy-yulduz', hilal: 'Hilol', mosque: 'Masjid', lantern: 'Fonus', beads: 'Tasbeh', palm: 'Palma', book: 'Kitob', kaaba: "Ka'ba",
  minaret: 'Minora', dome: 'Gumbaz', star8: 'Sakkiz qirrali yulduz', arch: 'Ravoq', ibriq: "Obdasta", dates: 'Xurmo', rosette: 'Naqsh',
  atom: 'Atom', coffee: 'Kofe', cloud: 'Bulut', infinity: 'Cheksizlik', note: 'Musiqa', bulb: "G'oya", headphones: 'Quloqchin', gamepad: 'Geympad',
  laptop: 'Noutbuk', brain: 'Miya', camera: 'Kamera', dumbbell: 'Sport', ball: "To'p", wolf: "Bo'ri", eagle: 'Burgut', lion: 'Sher', horse: 'Ot', sword: 'Qilich'
};
const CAT_PLAN = {
  classic: { shapes: ['star', 'heart', 'bolt', 'moon', 'sun', 'snow', 'leaf', 'drop', 'cloud', 'bell', 'key', 'anchor', 'compass', 'mountain', 'target', 'crescentStar', 'shield', 'hexagon', 'note', 'bulb'], pals: ['gold', 'cobalt', 'emerald', 'crimson', 'silver', 'amber', 'teal', 'steel', 'fire', 'navy', 'forest', 'royal', 'sand', 'ice', 'graphite'] },
  premium: { shapes: ['crown', 'trophy', 'gem', 'medal', 'rocket', 'planet', 'shield', 'cube', 'hexagon', 'crescentStar', 'rosette', 'star8', 'eagle', 'lion', 'wolf', 'horse', 'sword', 'target'], pals: ['gold', 'blackgold', 'bluegold', 'greengold', 'silver', 'bronze', 'copper', 'royal', 'cobalt', 'emerald', 'crimson', 'maroon', 'steel', 'carbon', 'lava', 'ice'], glow: true },
  legend: { shapes: ['flame', 'orb', 'planet', 'gem', 'star', 'crescentStar', 'rosette', 'bolt', 'hexagon', 'eagle', 'lion', 'sun'], pals: ['fire', 'lava', 'gold', 'ice', 'emerald', 'royal', 'cobalt', 'teal', 'crimson', 'blackgold', 'bluegold', 'night'], anims: ['float', 'flicker', 'spin', 'beat'] },
  islam: { shapes: ['crescentStar', 'hilal', 'mosque', 'dome', 'minaret', 'kaaba', 'lantern', 'beads', 'book', 'star8', 'rosette', 'arch', 'palm', 'dates', 'ibriq'], pals: ['gold', 'emerald', 'greengold', 'blackgold', 'bluegold', 'silver', 'teal', 'forest', 'cobalt', 'sand', 'bronze', 'navy'] },
  vibe: { shapes: ['atom', 'coffee', 'cloud', 'infinity', 'note', 'bulb', 'headphones', 'gamepad', 'laptop', 'brain', 'camera', 'dumbbell', 'ball', 'mountain', 'compass', 'rocket'], pals: ['cobalt', 'emerald', 'amber', 'steel', 'crimson', 'teal', 'royal', 'graphite', 'fire', 'olive', 'ice', 'earth'] }
};
const DEV_EXTRA = [
  ['React', 'Re', '#61dafb', '#20232a'], ['Vue', 'Vue', '#42b883', '#35495e'], ['Angular', 'Ng', '#dd0031', '#7a0012'], ['Svelte', 'Sv', '#ff3e00', '#a32800'],
  ['Next.js', 'Nx', '#3a3a3a', '#000'], ['Nuxt', 'Nu', '#00dc82', '#004d2c'], ['Node.js', 'Nd', '#5fa04e', '#2f5e23'], ['Deno', 'Dn', '#4a4a4a', '#000'],
  ['Bun', 'Bun', '#fbf0df', '#c7a76c'], ['Django', 'Dj', '#0c7a4f', '#092e20'], ['Flask', 'Fl', '#6b6b6b', '#111'], ['FastAPI', 'FA', '#05998b', '#03544c'],
  ['Laravel', 'Lv', '#ff2d20', '#9e1a12'], ['Rails', 'RoR', '#cc0000', '#5e0000'], ['Spring', 'Sp', '#6db33f', '#3a6e1a'], ['.NET', '.N', '#512bd4', '#2a1470'],
  ['Express', 'Ex', '#5a5a5a', '#000'], ['NestJS', 'Ns', '#e0234e', '#7a0f26'], ['Flutter', 'Fu', '#54c5f8', '#01579b'], ['React Native', 'RN', '#61dafb', '#1a5a7a'],
  ['Tailwind', 'Tw', '#38bdf8', '#0e5e86'], ['Bootstrap', 'Bs', '#7952b3', '#3d2a5e'], ['Redux', 'Rx', '#764abc', '#3a2460'], ['GraphQL', 'GQ', '#7a3fb0', '#3a1a5e'],
  ['Docker', 'Dk', '#2496ed', '#0b4f8a'], ['Kubernetes', 'K8s', '#326ce5', '#173a8a'], ['AWS', 'AWS', '#ff9900', '#232f3e'], ['Google Cloud', 'GC', '#4285f4', '#1a3e8a'],
  ['Azure', 'Az', '#0089d6', '#00467a'], ['Firebase', 'Fb', '#ffca28', '#f57c00'], ['Supabase', 'Sb', '#3ecf8e', '#1a6e4a'], ['MongoDB', 'Mg', '#47a248', '#1e4a1e'],
  ['MySQL', 'My', '#00758f', '#f29111'], ['PostgreSQL', 'Pg', '#4169e1', '#1a2e6e'], ['Redis', 'Rd', '#dc382d', '#6e1410'], ['SQLite', 'SQ', '#44a8de', '#0f3a5e'],
  ['Kafka', 'Kf', '#4a4a4a', '#111'], ['Nginx', 'Ng', '#009639', '#004a1c'], ['Linux', 'Lx', '#fcc624', '#333'], ['Ubuntu', 'Ub', '#e95420', '#772953'],
  ['Android', 'An', '#3ddc84', '#0f6e3a'], ['iOS', 'iOS', '#8a8a8a', '#1a1a1a'], ['Unity', 'Un', '#4a4a4a', '#000'], ['Unreal', 'UE', '#2a2a2a', '#000'],
  ['Godot', 'Gd', '#478cbf', '#1e3e5e'], ['Blender', 'Bl', '#f5792a', '#1e4e8a'], ['Figma', 'Fg', '#0acf83', '#1abcfe'], ['VS Code', 'VS', '#007acc', '#003a66'],
  ['Vim', 'Vim', '#019733', '#004a18'], ['GitHub', 'GH', '#4a4a4a', '#000'], ['GitLab', 'GL', '#fc6d26', '#a3360a'], ['Jira', 'Ji', '#2684ff', '#0a3e8a'],
  ['Postman', 'Pm', '#ff6c37', '#a3300a'], ['Jest', 'Jst', '#c21325', '#5e0612'], ['Webpack', 'Wp', '#8dd6f9', '#1c78c0'], ['Vite', 'Vi', '#ffd62e', '#7a5ef0'],
  ['npm', 'npm', '#cb3837', '#5e1414'], ['Jupyter', 'Jp', '#f37626', '#7a3510'], ['NumPy', 'Np', '#4dabcf', '#013243'], ['Pandas', 'Pd', '#3a2a8a', '#150458'],
  ['TensorFlow', 'TF', '#ff6f00', '#a33d00'], ['PyTorch', 'PT', '#ee4c2c', '#7a1e0e'], ['OpenCV', 'CV', '#5c3ee8', '#1a6e3a'], ['Erlang', 'Er', '#a90533', '#4a0216'],
  ['Clojure', 'Clj', '#5881d8', '#2a4e8a'], ['F#', 'F#', '#378bba', '#1a4a6e'], ['Julia', 'Jl', '#9558b2', '#389826'], ['MATLAB', 'ML', '#e16737', '#0076a8'],
  ['Assembly', 'ASM', '#6e4c13', '#2a1c06'], ['Solidity', 'Sol', '#4a4a4a', '#111'], ['WebAssembly', 'Wa', '#654ff0', '#2a1e8a'], ['Perl', 'Pl', '#39457e', '#1a1e3e'],
  ['Objective-C', 'OC', '#438eff', '#1a3e8a'], ['Delphi', 'Dp', '#ee1f35', '#6e0a16'], ['PowerShell', 'PS', '#5391fe', '#012456'], ['Terraform', 'Tf', '#7b42bc', '#3a1e5e'],
  ['Ansible', 'Ans', '#1a1918', '#ee0000'], ['Jenkins', 'Jk', '#d24939', '#335061'], ['JSON', '{}', '#4a4a4a', '#111'], ['Markdown', 'MD', '#5a5a5a', '#111'],
  ['Arduino', 'Ard', '#00979d', '#004a4d'], ['Raspberry Pi', 'Pi', '#c51a4a', '#5e0a22'], ['Kotlin Multiplatform', 'KMP', '#7f52ff', '#3a1e8a'], ['Electron', 'El', '#47848f', '#1e3e44']
];
(function buildCatalog() {
  const have = new Set(EMOJI_DEFS.map(e => e.id));
  const count = (cat) => EMOJI_DEFS.filter(e => e.cat === cat).length;
  for (const [cat, plan] of Object.entries(CAT_PLAN)) {
    const S = plan.shapes.length, P = plan.pals.length;
    for (let k = 0; k < P && count(cat) < 100; k++) {
      for (let s = 0; s < S && count(cat) < 100; s++) {
        const shape = plan.shapes[s];
        const pal = PAL[plan.pals[(k + s) % P]];
        const id = `${cat}_${shape}_${pal[0]}`;
        if (have.has(id)) continue;
        have.add(id);
        const anim = plan.anims ? plan.anims[(k + s) % plan.anims.length] : (shape === 'atom' ? 'spin' : '');
        const glowCat = cat === 'classic' ? 'classic' : cat === 'legend' ? 'legend' : 'premium';
        EMOJI_DEFS.push({ id, n: `${SHAPE_NAMES[shape]} · ${pal[1]}`, cat, glow: pal[3], anim: anim || undefined, glowCat, shape, f: u => SH2[shape](u, pal[2], pal[3], pal[4]) });
      }
    }
  }
  for (const [n, label, a, b] of DEV_EXTRA) {
    if (count('dev') >= 100) break;
    const id = 'dev_' + n.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (have.has(id)) continue;
    have.add(id);
    const fs = label.length >= 3 ? 10 : label.length === 2 ? 12.5 : 15;
    const light = /^#(f|e)/i.test(a) && !/^#(e9|e0|ee|e1|f5|f3|fc6)/i.test(a);
    EMOJI_DEFS.push({ id, n, cat: 'dev', glow: a, f: u => lang(u, esc(label), a, b, fs, light ? '#1a1a1a' : '#fff') });
  }
})();

/* ---------------- Hayvonlar, gerblar, bayroqlar (v1.3) ---------------- */
Object.assign(SH2, {
  bear: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><circle cx="8" cy="8" r="4.5" fill="${b}"/><circle cx="24" cy="8" r="4.5" fill="${b}"/><circle cx="8" cy="8" r="2.2" fill="${c}"/><circle cx="24" cy="8" r="2.2" fill="${c}"/><circle cx="16" cy="17" r="12" fill="${G(u)}"/><ellipse cx="16" cy="21.5" rx="6" ry="4.6" fill="${a}" fill-opacity=".85"/><ellipse cx="16" cy="19.6" rx="2.4" ry="1.7" fill="${c}"/><circle cx="11.5" cy="14.5" r="1.5" fill="${c}"/><circle cx="20.5" cy="14.5" r="1.5" fill="${c}"/>`,
  tiger: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><path d="M5 5l6 4M27 5l-6 4" stroke="${b}" stroke-width="5" stroke-linecap="round"/><circle cx="16" cy="17" r="12" fill="${G(u)}"/><path d="M16 5v5M10 7l2 4M22 7l-2 4M4.5 15h5M4.5 19h4.5M27.5 15h-5M27.5 19H23" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="16" cy="22" rx="5.5" ry="4" fill="#fff" fill-opacity=".85"/><path d="M14 19.5h4l-2 2z" fill="${c}"/><circle cx="11.5" cy="15" r="1.6" fill="${c}"/><circle cx="20.5" cy="15" r="1.6" fill="${c}"/>`,
  fox: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M3 3l8 7h10l8-7-2 13-11 13L5 16z" fill="${G(u)}"/><path d="M5 16l11 13 11-13-6 2-5 3-5-3z" fill="#fff" fill-opacity=".9"/><path d="M14 25h4l-2 2.5z" fill="${c}"/><path d="M10.5 15.5l2.5 1M21.5 15.5l-2.5 1" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`,
  owl: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M6 6l4 4h12l4-4v14a10 10 0 0 1-20 0z" fill="${G(u)}"/><circle cx="11.5" cy="15" r="4.6" fill="#fff"/><circle cx="20.5" cy="15" r="4.6" fill="#fff"/><circle cx="11.5" cy="15" r="2.3" fill="${c}"/><circle cx="20.5" cy="15" r="2.3" fill="${c}"/><path d="M14.5 19l1.5 3 1.5-3z" fill="#ffb300"/><path d="M10 25c2 1 4 1.5 6 1.5s4-.5 6-1.5" stroke="${c}" stroke-width="1.2" fill="none" opacity=".6"/>`,
  deer: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><path d="M10 11C7 9 5 6 6 2M7 5 4 5M8 8 5 9M22 11c3-2 5-5 4-9M25 5h3M24 8l3 1" stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M9 12c2-2 12-2 14 0l-2 9c-1 4-3 7-5 7s-4-3-5-7z" fill="${G(u)}"/><path d="M7 13l3 2M25 13l-3 2" stroke="${b}" stroke-width="3" stroke-linecap="round"/><circle cx="13" cy="17" r="1.3" fill="${c}"/><circle cx="19" cy="17" r="1.3" fill="${c}"/><ellipse cx="16" cy="25.5" rx="2" ry="1.4" fill="${c}"/>`,
  ram: (u, a, b, c) => `<defs>${lg(u, 'a', a, b, 1)}</defs><circle cx="7.5" cy="12" r="5" fill="none" stroke="${c}" stroke-width="3"/><circle cx="24.5" cy="12" r="5" fill="none" stroke="${c}" stroke-width="3"/><path d="M10 9h12l-1 10c-1 6-3 9-5 9s-4-3-5-9z" fill="${G(u)}"/><circle cx="13" cy="15" r="1.3" fill="${c}"/><circle cx="19" cy="15" r="1.3" fill="${c}"/><path d="M14 25h4" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/>`,
  panther: (u, a, b, c) => `<defs>${rg(u, 'a', a, b)}</defs><path d="M5 4l7 6M27 4l-7 6" stroke="${b}" stroke-width="5" stroke-linecap="round"/><path d="M4 16c0-7 5-10 12-10s12 3 12 10c0 7-5 12-12 12S4 23 4 16z" fill="${G(u)}"/><path d="M8.5 14.5l5 1.5-5 1zM23.5 14.5l-5 1.5 5 1z" fill="#c8ff3a"/><path d="M14 21h4l-2 2z" fill="${c}"/><path d="M16 23v2M16 25l-3 1M16 25l3 1" stroke="${c}" stroke-width="1"/>`,
  falcon: (u, a, b, c) => `<defs>${lg(u, 'a', a, b)}</defs><path d="M6 27c0-9 3-17 11-21 6-2 10 2 10 7l-4 2 3 3-6-1c-3 2-4 6-4 10z" fill="${G(u)}"/><path d="M27 13l-4 2 3 3c1-1 2-3 1-5z" fill="#ffb300"/><circle cx="20" cy="11" r="1.6" fill="${c}"/><path d="M18 14c1 2 1 4 0 6" stroke="${c}" stroke-width="1.4" fill="none"/>`,
  emblem: (u, a, b, c, motif, base) => {
    const baseSvg = base === 'round'
      ? `<circle cx="16" cy="16" r="14" fill="${G(u)}"/><circle cx="16" cy="16" r="11.5" fill="none" stroke="${a}" stroke-width="1" stroke-opacity=".7"/>`
      : base === 'hex'
        ? `<path d="M16 2l12 7v14l-12 7-12-7V9z" fill="${G(u)}"/><path d="M16 5l9.5 5.5v11L16 27l-9.5-5.5v-11z" fill="none" stroke="${a}" stroke-width="1" stroke-opacity=".7"/>`
        : `<path d="M16 2l12 4v9c0 7.5-5 12.5-12 15-7-2.5-12-7.5-12-15V6z" fill="${G(u)}"/><path d="M16 4.6l9.6 3.2v7.2c0 6.2-4 10.4-9.6 12.6-5.6-2.2-9.6-6.4-9.6-12.6V7.8z" fill="none" stroke="${a}" stroke-width="1" stroke-opacity=".7"/>`;
    const m = {
      crescentStar: `<path d="M15 9A7 7 0 1 0 15 23A8.2 8.2 0 0 1 15 9z" fill="${a}"/><polygon points="${starPts(19, 16, 3, 1.3)}" fill="${a}"/>`,
      star8: `<polygon points="${starPts(16, 16, 8, 4, 8)}" fill="${a}"/><circle cx="16" cy="16" r="2.2" fill="${c}"/>`,
      lion: `<polygon points="${starPts(16, 15.5, 7.5, 5.4, 12)}" fill="${a}"/><circle cx="16" cy="15.5" r="4.6" fill="${c}"/><circle cx="14.5" cy="14.5" r=".8" fill="${a}"/><circle cx="17.5" cy="14.5" r=".8" fill="${a}"/>`,
      eagle: `<path d="M16 11c-3-4-7-3-9-2 2 0 4 1 5 3-2 0-4 1-4 2 2-.5 4-.5 5 0l-1 4 4-2 4 2-1-4c1-.5 3-.5 5 0 0-1-2-2-4-2 1-2 3-3 5-3-2-1-6-2-9 2z" fill="${a}"/>`,
      crown: `<path d="M8 20l1.5-8 3.5 3 3-5 3 5 3.5-3 1.5 8z" fill="${a}"/><rect x="8" y="20.5" width="16" height="2.4" rx=".8" fill="${a}"/>`,
      swords: `<path d="M9 9l14 14M23 9L9 23" stroke="${a}" stroke-width="2.2" stroke-linecap="round"/><path d="M10 20l2 2M22 20l-2 2" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
      humo: `<path d="M16 12c-4-5-9-5-11-3 3 0 6 2 8 5-2 1-3 3-3 6 2-2 4-3 6-3s4 1 6 3c0-3-1-5-3-6 2-3 5-5 8-5-2-2-7-2-11 3z" fill="${a}"/><circle cx="16" cy="11" r="1.6" fill="${a}"/>`,
      fortress: `<path d="M9 23V13h2v2h2v-2h2v2h2v-2h2v2h2v-2h2v10z" fill="${a}"/><path d="M14.5 23v-3.5a1.5 1.5 0 0 1 3 0V23z" fill="${c}"/>`,
      sun: `<g stroke="${a}" stroke-width="1.6" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(r => `<line x1="16" y1="7.5" x2="16" y2="10" transform="rotate(${r} 16 16)"/>`).join('')}</g><circle cx="16" cy="16" r="4.4" fill="${a}"/>`,
      wreath: `<path d="M11 22c-3-3-3-8 0-12M21 22c3-3 3-8 0-12" stroke="${a}" stroke-width="1.6" fill="none"/>${[[10, 12], [9.2, 15], [9.5, 18], [11, 20.6], [22, 12], [22.8, 15], [22.5, 18], [21, 20.6]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.4" ry=".8" fill="${a}"/>`).join('')}<polygon points="${starPts(16, 15.5, 3.4, 1.5)}" fill="${a}"/>`,
      tulip: `<path d="M16 22v-6M12 11c0 4 2 5 4 5s4-1 4-5l-2 2-2-3-2 3z" fill="${a}" stroke="${a}" stroke-width="1"/><path d="M16 20c-2-2-4-2-5-1M16 20c2-2 4-2 5-1" stroke="${a}" stroke-width="1.2" fill="none"/>`
    };
    return `<defs>${lg(u, 'a', a, b, 1)}</defs>${baseSvg}${m[motif] || ''}`;
  }
});
Object.assign(SHAPE_NAMES, { bear: 'Ayiq', tiger: "Yo'lbars", fox: 'Tulki', owl: 'Boyo\'g\'li', deer: 'Bug\'u', ram: "Qo'chqor", panther: 'Qoplon', falcon: 'Lochin' });
CAT_PLAN.animals = { shapes: ['lion', 'wolf', 'eagle', 'horse', 'bear', 'tiger', 'fox', 'owl', 'deer', 'ram', 'panther', 'falcon'], pals: ['gold', 'bronze', 'silver', 'graphite', 'earth', 'amber', 'fire', 'cobalt', 'emerald', 'royal', 'ice', 'blackgold'] };
const EMBLEM_MOTIFS = [['crescentStar', 'Oy-yulduz'], ['star8', 'Sakkiz yulduz'], ['lion', 'Sher'], ['eagle', 'Burgut'], ['crown', 'Toj'], ['swords', 'Qilichlar'], ['humo', 'Humo qushi'], ['fortress', "Qal'a"], ['sun', 'Quyosh'], ['wreath', 'Dafna'], ['tulip', 'Lola']];
const EMBLEM_BASES = [['shield', 'qalqon'], ['round', 'muhr'], ['hex', 'olti qirra']];

const FLAGS = [ // [nomi, turi, ranglar, nisbatlar|null, qo'shimchalar]
  ["O'zbekiston", 'h', ['#0099b5', '#ce1126', '#fff', '#ce1126', '#1eb53a'], [10, 1, 8, 1, 10], [['cres', 7, 9.4, 2.6, '#fff', '#0099b5']]],
  ["Qozog'iston", 's', ['#00afca'], null, [['sun', 17, 15, 3.4, '#fec50c'], ['band', 3, 6, 1.4, 20, '#fec50c']]],
  ["Qirg'iziston", 's', ['#e8112d'], null, [['sun', 16, 16, 4, '#ffef00']]],
  ['Tojikiston', 'h', ['#cc0000', '#fff', '#006600'], [2, 3, 2], [['crown', 16, 15.5, '#f8c300']]],
  ['Turkmaniston', 's', ['#00843d'], null, [['band', 6, 6, 4, 20, '#d22630'], ['cres', 13.5, 11, 2.6, '#fff', '#00843d']]],
  ['Turkiya', 's', ['#e30a17'], null, [['cres', 13, 16, 4.6, '#fff', '#e30a17', 1]]],
  ['Ozarbayjon', 'h', ['#00b5e2', '#ef3340', '#509e2f'], null, [['cres', 15.5, 16, 2.4, '#fff', '#ef3340', 1]]],
  ['Pokiston', 'v', ['#fff', '#01411c', '#01411c', '#01411c'], null, [['cres', 19, 16, 4, '#fff', '#01411c', 1]]],
  ['Malayziya', 'stripes', ['#cc0001', '#fff'], 14, [['canton', '#010066', 14, 11], ['cres', 7.5, 11.5, 2.6, '#fc0', '#010066', 1]]],
  ['Indoneziya', 'h', ['#ce1126', '#fff']],
  ['Jazoir', 'v', ['#006233', '#fff'], null, [['cres', 16.5, 16, 3.6, '#d21034', '#fff', 1]]],
  ['Tunis', 's', ['#e70013'], null, [['circle', 16, 16, 5.6, '#fff'], ['cres', 16, 16, 3.6, '#e70013', '#fff', 1]]],
  ['Liviya', 'h', ['#e70013', '#000', '#239e46'], [1, 2, 1], [['cres', 15.5, 16, 2.6, '#fff', '#000', 1]]],
  ['Mavritaniya', 'h', ['#d01c1f', '#00a95c', '#00a95c', '#00a95c', '#d01c1f'], [1, 2, 2, 2, 1], [['cres', 16, 16, 3.4, '#ffd700', '#00a95c', 1]]],
  ['Maldiv', 's', ['#d21034'], null, [['rect', 7, 10, 18, 12, '#007e3a'], ['cres', 16, 16, 3.4, '#fff', '#007e3a']]],
  ['Falastin', 'h', ['#000', '#fff', '#149954'], null, [['tri', '#e4312b', 12]]],
  ['Iordaniya', 'h', ['#000', '#fff', '#007a3d'], null, [['tri', '#ce1126', 13], ['star', 7.5, 16, 1.8, '#fff', 7]]],
  ['BAA', 'h', ['#00732f', '#fff', '#000'], null, [['band', 2, 6, 7, 20, '#ff0000']]],
  ['Quvayt', 'h', ['#007a3d', '#fff', '#ce1126'], null, [['tri', '#000', 9]]],
  ['Sudan', 'h', ['#d21034', '#fff', '#000'], null, [['tri', '#007229', 11]]],
  ['Misr', 'h', ['#ce1126', '#fff', '#000'], null, [['circle', 16, 16, 2.4, '#c09300']]],
  ['Suriya', 'h', ['#ce1126', '#fff', '#000'], null, [['star', 12, 16, 1.8, '#007a3d'], ['star', 20, 16, 1.8, '#007a3d']]],
  ['Yaman', 'h', ['#ce1126', '#fff', '#000']],
  ['Ummon', 'h', ['#fff', '#db161b', '#008000'], null, [['band', 2, 6, 8, 20, '#db161b']]],
  ['Qatar', 'v', ['#fff', '#8a1538', '#8a1538', '#8a1538']],
  ['Bahrayn', 'v', ['#fff', '#ce1126', '#ce1126', '#ce1126']],
  ['Marokash', 's', ['#c1272d'], null, [['star', 16, 16, 4, '#006233']]],
  ['Somali', 's', ['#4189dd'], null, [['star', 16, 16, 4, '#fff']]],
  ['Bangladesh', 's', ['#006a4e'], null, [['circle', 14.5, 16, 5, '#f42a41']]],
  ['Yaponiya', 's', ['#fff'], null, [['circle', 16, 16, 5, '#bc002d']]],
  ['Palau', 's', ['#4aadd6'], null, [['circle', 14.5, 16, 5, '#ffde00']]],
  ['Laos', 'h', ['#ce1126', '#002868', '#ce1126'], [1, 2, 1], [['circle', 16, 16, 3.6, '#fff']]],
  ["Vyetnam", 's', ['#da251d'], null, [['star', 16, 16, 5, '#ff0']]],
  ['Xitoy', 's', ['#de2910'], null, [['star', 8, 11, 3, '#ffde00'], ['star', 12.5, 8.4, .9, '#ffde00'], ['star', 14, 10.5, .9, '#ffde00'], ['star', 14, 13.4, .9, '#ffde00'], ['star', 12.5, 15.4, .9, '#ffde00']]],
  ['Fransiya', 'v', ['#002395', '#fff', '#ed2939']], ['Italiya', 'v', ['#009246', '#fff', '#ce2b37']], ['Irlandiya', 'v', ['#169b62', '#fff', '#ff883e']],
  ['Belgiya', 'v', ['#000', '#fdda24', '#ef3340']], ['Germaniya', 'h', ['#000', '#dd0000', '#ffce00']], ['Niderlandiya', 'h', ['#ae1c28', '#fff', '#21468b']],
  ['Rossiya', 'h', ['#fff', '#0039a6', '#d52b1e']], ['Avstriya', 'h', ['#ed2939', '#fff', '#ed2939']], ['Vengriya', 'h', ['#ce2939', '#fff', '#477050']],
  ['Bolgariya', 'h', ['#fff', '#00966e', '#d62612']], ['Litva', 'h', ['#fdb913', '#006a44', '#c1272d']], ['Estoniya', 'h', ['#0072ce', '#000', '#fff']],
  ['Latviya', 'h', ['#9e3039', '#fff', '#9e3039'], [2, 1, 2]], ['Polsha', 'h', ['#fff', '#dc143c']], ['Ukraina', 'h', ['#0057b7', '#ffd700']],
  ['Ruminiya', 'v', ['#002b7f', '#fcd116', '#ce1126']], ['Chad', 'v', ['#002664', '#fecb00', '#c60c30']], ['Mali', 'v', ['#14b53a', '#fcd116', '#ce1126']],
  ['Gvineya', 'v', ['#ce1126', '#fcd116', '#009460']], ['Nigeriya', 'v', ['#008751', '#fff', '#008751']], ["Kot-d'Ivuar", 'v', ['#f77f00', '#fff', '#009e60']],
  ['Peru', 'v', ['#d91023', '#fff', '#d91023']], ['Syerra-Leone', 'h', ['#1eb53a', '#fff', '#0072c6']], ['Gabon', 'h', ['#009e60', '#fcd116', '#3a75c4']],
  ['Armaniston', 'h', ['#d90012', '#0033a0', '#f2a800']], ['Boliviya', 'h', ['#d52b1e', '#f9e300', '#007934']], ['Kolumbiya', 'h', ['#fcd116', '#003893', '#ce1126'], [2, 1, 1]],
  ['Lyuksemburg', 'h', ['#ed2939', '#fff', '#00a1de']], ['Monako', 'h', ['#ce1126', '#fff']],
  ['Livan', 'h', ['#ed1c24', '#fff', '#ed1c24'], [1, 2, 1], [['cedar', 16, 16, '#00a650']]],
  ['Gana', 'h', ['#ce1126', '#fcd116', '#006b3f'], null, [['star', 16, 16, 2.8, '#000']]],
  ['Senegal', 'v', ['#00853f', '#fdef42', '#e31b23'], null, [['star', 16, 16, 2.6, '#00853f']]],
  ['Kamerun', 'v', ['#007a5e', '#ce1126', '#fcd116'], null, [['star', 16, 16, 2.6, '#fcd116']]],
  ['Efiopiya', 'h', ['#078930', '#fcdd09', '#da121a'], null, [['circle', 16, 16, 4, '#0f47af'], ['star', 16, 16, 2.4, '#fcdd09']]],
  ['Mavrikiy', 'h', ['#ea2839', '#1a206d', '#ffd500', '#00a551']], ['Gambiya', 'h', ['#ce1126', '#fff', '#0c1c8c', '#fff', '#3a7728'], [6, 1, 4, 1, 6]],
  ['Burkina-Faso', 'h', ['#ef2b2d', '#009e49'], null, [['star', 16, 16, 2.6, '#fcd116']]],
  ["Myanma", 'h', ['#fecb00', '#34b233', '#ea2839'], null, [['star', 16, 16, 5, '#fff']]],
  ['Surinam', 'h', ['#377e3f', '#fff', '#b40a2d', '#fff', '#377e3f'], [2, 1, 4, 1, 2], [['star', 16, 16, 2.4, '#ecc81d']]],
  ['Argentina', 'h', ['#74acdf', '#fff', '#74acdf'], null, [['sun', 16, 16, 2, '#f6b40e']]],
  ['Nikaragua', 'h', ['#0067c6', '#fff', '#0067c6']], ['Gvatemala', 'v', ['#4997d0', '#fff', '#4997d0']],
  ['Gonduras', 'h', ['#00bce4', '#fff', '#00bce4'], null, [['star', 16, 16, 1.1, '#00bce4'], ['star', 12.5, 14.6, 1, '#00bce4'], ['star', 19.5, 14.6, 1, '#00bce4'], ['star', 12.5, 17.4, 1, '#00bce4'], ['star', 19.5, 17.4, 1, '#00bce4']]],
  ['Botsvana', 'h', ['#75aadb', '#fff', '#000', '#fff', '#75aadb'], [9, 1, 4, 1, 9]], ['Tailand', 'h', ['#a51931', '#f4f5f8', '#2d2a4a', '#f4f5f8', '#a51931'], [1, 1, 2, 1, 1]],
  ['Kosta-Rika', 'h', ['#002b7f', '#fff', '#ce1126', '#fff', '#002b7f'], [1, 1, 2, 1, 1]],
  ['Braziliya', 's', ['#009c3b'], null, [['diamond', '#ffdf00'], ['circle', 16, 16, 4.2, '#002776']]],
  ['Kanada', 'v', ['#d52b1e', '#fff', '#fff', '#d52b1e'], null, [['leaf', 16, 16, '#d52b1e']]],
  ['AQSH', 'stripes', ['#b22234', '#fff'], 13, [['canton', '#3c3b6e', 12, 10.8], ['dots', '#fff']]],
  ['Hindiston', 'h', ['#ff9933', '#fff', '#138808'], null, [['ring', 16, 16, 2.4, '#000080']]],
  ['Niger', 'h', ['#e05206', '#fff', '#0db02b'], null, [['circle', 16, 16, 2.2, '#e05206']]],
  ['Eron', 'h', ['#239f40', '#fff', '#da0000']], ['Keniya', 'h', ['#000', '#fff', '#bb0000', '#fff', '#006600'], [6, 1, 6, 1, 6]],
  ["Mo'g'uliston", 'v', ['#c4272f', '#015197', '#c4272f'], null, [['sun', 8.7, 14, 1.4, '#f9cf02']]],
  ['Albaniya', 's', ['#e41e20'], null, [['eagle', 16, 16, '#000']]],
  ['Jibuti', 'h', ['#6ab2e7', '#12ad2b'], null, [['tri', '#fff', 13], ['star', 7, 16, 1.6, '#d7141a']]],
  ['Chili', 'h', ['#fff', '#d52b1e'], null, [['canton', '#0039a6', 10, 10], ['star', 7, 11, 2.2, '#fff']]],
  ['Kuba', 'stripes', ['#002a8f', '#fff'], 5, [['tri', '#cb1515', 13], ['star', 6.8, 16, 2.2, '#fff']]],
  ['Venesuela', 'h', ['#ffcc00', '#00247d', '#cf142b']], ['Ekvador', 'h', ['#ffdd00', '#034ea2', '#ed1c24'], [2, 1, 1]],
  ['Gvineya-Bisau', 'h', ['#fcd116', '#009e49'], null, [['band', 2, 6, 10, 20, '#ce1126'], ['star', 7, 16, 2, '#000']]],
  ['Togo', 'stripes', ['#006a4e', '#ffce00'], 5, [['canton', '#d21034', 11, 12], ['star', 7.5, 12, 2.4, '#fff']]],
  ['Liberiya', 'stripes', ['#bf0a30', '#fff'], 11, [['canton', '#002868', 10, 9.2], ['star', 7, 10.6, 2.2, '#fff']]],
  ['Ruanda', 'h', ['#20603d', '#fad201', '#00a1de'], [1, 1, 2], [['sun', 24, 11, 1.4, '#e5be01']]],
  ['Bagama', 'h', ['#00778b', '#ffc72c', '#00778b'], null, [['tri', '#000', 11]]],
  ['Zambiya', 's', ['#198a00'], null, [['rect', 21, 15, 2.3, 11, '#de2010'], ['rect', 23.3, 15, 2.3, 11, '#000'], ['rect', 25.6, 15, 2.4, 11, '#ef7d00']]],
  ['Benin', 'h', ['#fcd116', '#e8112d'], null, [['band', 2, 6, 11, 20, '#008751']]],
  ['Madagaskar', 'h', ['#fc3d32', '#007e3a'], null, [['band', 2, 6, 10, 20, '#fff']]],
  ['Uganda', 'h', ['#000', '#fcdc04', '#d90000', '#000', '#fcdc04', '#d90000'], null, [['circle', 16, 16, 3.4, '#fff']]],
  ['Sharqiy Timor', 's', ['#dc241f'], null, [['tri', '#ffc726', 15], ['tri', '#000', 10], ['star', 5.5, 16, 1.6, '#fff']]],
  ["Qoraqalpog'iston", 'h', ['#0099b5', '#ce1126', '#fff', '#ce1126', '#ffd700'], [10, 1, 8, 1, 10], [['cres', 7, 9.4, 2.4, '#fff', '#0099b5']]],
  ['Forum', 's', ['#0b0b0d'], null, [['forum']]]
];
function flagSvg(u, f) {
  const [, type, cols, ratios, extras] = f;
  const X = 2, Y = 6, W = 28, H = 20;
  let s = `<defs><clipPath id="${u}c"><rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="3.2"/></clipPath><linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs><g clip-path="url(#${u}c)">`;
  if (type === 's') s += `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="${cols[0]}"/>`;
  else if (type === 'h' || type === 'v') {
    const r = ratios || cols.map(() => 1); const tot = r.reduce((a, b) => a + b, 0); let off = 0;
    cols.forEach((c, i) => {
      const len = (type === 'h' ? H : W) * r[i] / tot;
      s += type === 'h' ? `<rect x="${X}" y="${(Y + off).toFixed(2)}" width="${W}" height="${(len + .05).toFixed(2)}" fill="${c}"/>` : `<rect x="${(X + off).toFixed(2)}" y="${Y}" width="${(len + .05).toFixed(2)}" height="${H}" fill="${c}"/>`;
      off += len;
    });
  } else if (type === 'stripes') {
    const n = ratios, h = H / n;
    for (let i = 0; i < n; i++) s += `<rect x="${X}" y="${(Y + i * h).toFixed(2)}" width="${W}" height="${(h + .05).toFixed(2)}" fill="${cols[i % 2]}"/>`;
  }
  (extras || []).forEach(e => {
    const k = e[0];
    if (k === 'cres') { const [, x, y, r, col, bg, star] = e; s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/><circle cx="${x + r * .32}" cy="${y}" r="${r * .82}" fill="${bg}"/>${star ? `<polygon points="${starPts(x + r * 1.05, y, r * .48, r * .2)}" fill="${col}"/>` : ''}`; }
    else if (k === 'sun') { const [, x, y, r, col] = e; s += `<g stroke="${col}" stroke-width=".9">${Array.from({ length: 16 }, (_, i) => `<line x1="${x}" y1="${y - r * 1.25}" x2="${x}" y2="${y - r * 1.75}" transform="rotate(${i * 22.5} ${x} ${y})"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`; }
    else if (k === 'band') { const [, x, y, w, h, col] = e; s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}"/>`; }
    else if (k === 'rect') { const [, x, y, w, h, col] = e; s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}"/>`; }
    else if (k === 'crown') { const [, x, y, col] = e; s += `<path d="M${x - 3} ${y + 1.6}l.6-3 1.2 1.2 1.2-2 1.2 2 1.2-1.2.6 3z" fill="${col}"/>`; }
    else if (k === 'circle') { const [, x, y, r, col] = e; s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`; }
    else if (k === 'ring') { const [, x, y, r, col] = e; s += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${col}" stroke-width=".8"/><circle cx="${x}" cy="${y}" r=".6" fill="${col}"/>`; }
    else if (k === 'star') { const [, x, y, r, col] = e; s += `<polygon points="${starPts(x, y, r, r * .42)}" fill="${col}"/>`; }
    else if (k === 'tri') { const [, col, w] = e; s += `<path d="M${X} ${Y}L${X + w} ${Y + H / 2}L${X} ${Y + H}z" fill="${col}"/>`; }
    else if (k === 'canton') { const [, col, w, h] = e; s += `<rect x="${X}" y="${Y}" width="${w}" height="${h}" fill="${col}"/>`; }
    else if (k === 'dots') { const [, col] = e; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) s += `<circle cx="${X + 1.5 + c * 2.2}" cy="${Y + 1.6 + r * 2.4}" r=".45" fill="${col}"/>`; }
    else if (k === 'diamond') { const [, col] = e; s += `<path d="M16 8L28 16 16 24 4 16z" fill="${col}"/>`; }
    else if (k === 'leaf') { const [, x, y, col] = e; s += `<path d="M${x} ${y - 5}l1 2 1.5-.6-.6 3 1.8-1.2.6 1.4 1.6-.4-.8 2.4-3.6 1.6v2h-1v-2l-3.6-1.6-.8-2.4 1.6.4.6-1.4 1.8 1.2-.6-3 1.5.6z" fill="${col}"/>`; }
    else if (k === 'cedar') { const [, x, y, col] = e; s += `<path d="M${x} ${y - 4}l3 3h-1.5l2.5 2.5h-2l2.5 2.5h-9l2.5-2.5h-2l2.5-2.5H${x - 3}z" fill="${col}"/>`; }
    else if (k === 'eagle') { const [, x, y, col] = e; s += `<path d="M${x} ${y - 3}c-2-2-5-2-7 0 2 0 3 1 4 2-1 1-1 2 0 3l2-1 1 3 1-3 2 1c1-1 1-2 0-3 1-1 2-2 4-2-2-2-5-2-7 0z" fill="${col}"/>`; }
    else if (k === 'forum') { s += `<g transform="translate(9.5 9) scale(.03)" fill="#fff"><path d="M197 0H425Q443 0 443 18V133Q443 151 425 151H199Q179 151 179 171V285Q179 303 161 303H18Q0 303 0 285V169Q0 151 18 151H159Q179 151 179 131V18Q179 0 197 0Z"/><path d="M236 192H385Q403 192 403 210V325Q403 343 385 343H238Q218 343 218 363V477Q218 495 200 495H20Q2 495 2 477V361Q2 343 20 343H198Q218 343 218 323V210Q218 192 236 192Z"/></g>`; }
  });
  s += `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="url(#${u}g)"/></g><rect x="${X + .3}" y="${Y + .3}" width="${W - .6}" height="${H - .6}" rx="3" fill="none" stroke="#000" stroke-opacity=".18" stroke-width=".6"/>`;
  return s;
}
(function buildMore() {
  const have = new Set(EMOJI_DEFS.map(e => e.id));
  const count = (cat) => EMOJI_DEFS.filter(e => e.cat === cat).length;
  // hayvonlar
  const A = CAT_PLAN.animals;
  for (let k = 0; k < A.pals.length && count('animals') < 100; k++) for (let s = 0; s < A.shapes.length && count('animals') < 100; s++) {
    const shape = A.shapes[s], pal = PAL[A.pals[(k + s) % A.pals.length]], id = `animals_${shape}_${pal[0]}`;
    if (have.has(id)) continue; have.add(id);
    EMOJI_DEFS.push({ id, n: `${SHAPE_NAMES[shape]} · ${pal[1]}`, cat: 'animals', glow: pal[3], glowCat: 'premium', shape, f: u => SH2[shape](u, pal[2], pal[3], pal[4]) });
  }
  // gerblar
  const epals = ['gold', 'blackgold', 'bluegold', 'greengold', 'silver', 'crimson', 'cobalt', 'emerald', 'royal', 'bronze', 'navy', 'maroon'];
  outer: for (let k = 0; k < epals.length; k++) for (const [bk, bn] of EMBLEM_BASES) for (let mi = 0; mi < EMBLEM_MOTIFS.length; mi++) {
    if (count('emblems') >= 100) break outer;
    const [mk, mn] = EMBLEM_MOTIFS[mi]; const pal = PAL[epals[(k + mi) % epals.length]]; const id = `emb_${bk}_${mk}_${pal[0]}`;
    if (have.has(id)) continue; have.add(id);
    EMOJI_DEFS.push({ id, n: `${mn} ${bn} · ${pal[1]}`, cat: 'emblems', glow: pal[3], glowCat: 'premium', shape: 'emblem', motif: mk, base: bk, f: u => SH2.emblem(u, pal[2], pal[3], pal[4], mk, bk) });
  }
  // bayroqlar
  FLAGS.forEach((f, i) => {
    if (count('flags') >= 100) return;
    const id = 'flag_' + i;
    EMOJI_DEFS.push({ id, n: f[0], cat: 'flags', glow: f[2][0], glowCat: 'flag', f: u => flagSvg(u, f) });
  });
})();

// eski (qo'lda chizilgan) emojilarga ham rang tanlash imkoni
EMOJI_DEFS.forEach(e => {
  if (e.shape) return;
  if (['star', 'heart', 'bolt', 'flame', 'moon', 'sun', 'snow', 'crown', 'trophy', 'rocket', 'shield', 'planet'].includes(e.id)) e.shape = e.id;
  else if (['ruby', 'emerald', 'sapphire', 'amethyst', 'topaz', 'diamond'].includes(e.id)) e.shape = 'gem';
  else if (e.id === 'royal') e.shape = 'crown';
});
const EMOJI_MAP = Object.fromEntries(EMOJI_DEFS.map(e => [e.id, e]));
const EMOJI_CATS = [['classic', 'Klassik'], ['premium', 'Premium'], ['legend', 'Afsonaviy'], ['islam', 'Islomiy'], ['animals', 'Hayvonlar'], ['emblems', 'Gerblar'], ['flags', 'Bayroqlar'], ['vibe', 'Kayfiyat'], ['dev', 'Dasturlash']];

/* ---------------- foydalanuvchi tanlagan rang (tint) ---------------- */
function mixHex(a, b, t) {
  const pa = a.match(/\w\w/g).map(h => parseInt(h, 16)), pb = b.match(/\w\w/g).map(h => parseInt(h, 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function validHex(h) { return typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h); }
function tintPal(hex) { return [mixHex(hex, '#ffffff', .45), hex, mixHex(hex, '#000000', .55)]; }
function tintOf(p, key) { const t = p && p.tint && p.tint[key]; return validHex(t) ? t : null; }
const TINT_SWATCHES = ['#f5b301', '#ff7a1a', '#e01b2a', '#8f1a24', '#2fd27a', '#0e8a52', '#14b8a6', '#3d8bff', '#1f3fbf', '#5b2fc0', '#b8bcc8', '#5a5f6e', '#1a1a1a', '#c8a466', '#8a5a34', '#7c8a2a'];

function emojiSvg(id, username, tint) {
  const d = EMOJI_MAP[id]; if (!d) return '';
  const u = 'e' + (++_uid) + '_';
  if (tint && d.shape && validHex(tint) && SH2[d.shape]) {
    const [a, b, c] = tintPal(tint);
    const act = username ? ` data-act="psheet" data-kind="emoji" data-u="${esc(username)}"` : '';
    return `<span class="pe pe-${d.glowCat || 'premium'}${d.anim ? ' pe-' + d.anim : ''}" style="--g:${tint}" title="${esc(d.n)}"${act}><svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">${SH2[d.shape](u, a, b, c, d.motif, d.base)}</svg></span>`;
  }
  const cls = 'pe pe-' + (d.glowCat || (d.cat === 'vibe' ? 'premium' : d.cat)) + (d.anim ? ' pe-' + d.anim : '');
  const act = username ? ` data-act="psheet" data-kind="emoji" data-u="${esc(username)}"` : '';
  return `<span class="${cls}" style="--g:${d.glow}" title="${esc(d.n)}"${act}><svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">${d.f(u)}</svg></span>`;
}
function checkSvg(username, gold) {
  const u = 'v' + (++_uid) + '_';
  const [a, b] = gold ? ['#ffe27a', '#e09b00'] : ['#5eb5ff', '#1d6bff'];
  const act = username ? ` data-act="psheet" data-kind="check" data-u="${esc(username)}"` : '';
  return `<span class="vbadge${gold ? ' gold' : ''}" title="Tasdiqlangan"${act}><svg viewBox="0 0 24 24"><defs><linearGradient id="${u}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="M12 1.8l2.7 1.9 3.3-.2 1.2 3.1 2.8 1.8-.9 3.2.9 3.2-2.8 1.8-1.2 3.1-3.3-.2L12 22.2l-2.7-1.9-3.3.2-1.2-3.1L2 15.6l.9-3.2L2 9.2l2.8-1.8L6 4.3l3.3.2z" fill="url(#${u}a)"/><path d="M7.8 12.2l2.9 2.9 5.6-5.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
}

/* Ism + effekt + emoji + galochka. opts.noBadgeLink — bosilmaydigan */
function nameHtml(u, opts) {
  if (!u) return '';
  opts = opts || {};
  const p = getPerks(u.username);
  const prem = premiumActive(p);
  const fx = prem && p.nameFx ? fxAttr(p.nameFx, tintOf(p, 'fx')) : { cls: '', style: '' };
  const link = opts.noBadgeLink ? null : u.username;
  let h = `<span class="nm">${esc(u.name || u.username)}</span>`;
  const burst = opts.spark ? `<span class="es-burst">${Array.from({ length: 10 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span>` : '';
  if (p.giftStatusG && typeof giftStatusHtml === 'function' && typeof GIFT_MAP !== 'undefined' && GIFT_MAP[p.giftStatusG]) h += giftStatusHtml(p.giftStatusG, p.giftStatus, link, opts.spark);
  else if (prem && p.emoji && EMOJI_MAP[p.emoji]) h += opts.spark ? `<span class="es-spark">${burst}${emojiSvg(p.emoji, link, tintOf(p, 'emoji'))}</span>` : emojiSvg(p.emoji, link, tintOf(p, 'emoji'));
  if (isVerified(u, p)) h += checkSvg(link, u.username === adminUsername());
  return `<span class="name-wrap${fx.cls}"${fx.style}>${h}</span>`;
}
function adminUsername() { return FORUM_CONFIG.adminEmail.split('@')[0]; }

/* ---------------- profil fonlari: har bir bo'limda 100 tadan ----------------
   legacy: true — eski (LinkTalk bilan umumiy) CSS klassli fonlar.
   Qolganlari palitra × shablon asosida avtomatik yaratiladi (inline style). */
const BGP = [ // [id, nomi, och, asosiy, to'q]
  ['graphite', 'Grafit', '#4a4e58', '#26282e', '#0e0f12'], ['coal', "Ko'mir", '#3a3a3a', '#1a1a1a', '#050505'],
  ['steel', "Po'lat", '#8a9bb0', '#4a5a6e', '#1c2430'], ['silver', 'Kumush', '#e6e8ee', '#a8aebc', '#5a5f6e'],
  ['sea', 'Dengiz', '#3a7bd5', '#1e3c72', '#0a1a3a'], ['ocean', 'Okean', '#1fa2ff', '#12608a', '#062a3e'],
  ['cobalt', 'Kobalt', '#4f7dff', '#1f3fbf', '#0a1660'], ['indigo', 'Indigo', '#5a6cff', '#2a2f9e', '#10124a'],
  ['royal', 'Shohona', '#7a4fd8', '#3e1f8a', '#160a3a'], ['emerald', 'Zumrad', '#2fd88a', '#0e8a52', '#033a22'],
  ['forest', "O'rmon", '#5aa85a', '#1f5e2a', '#0a2410'], ['olive', 'Zaytun', '#a8b05a', '#5e6624', '#262a0c'],
  ['teal', 'Firuza', '#2fd8c8', '#0e8a80', '#03322e'], ['petrol', 'Neft', '#3a8a8a', '#16484e', '#051a1e'],
  ['sand', 'Qum', '#f0d9a8', '#c8a466', '#7a5e2a'], ['desert', 'Sahro', '#ffb36b', '#d06a2a', '#6e2a0a'],
  ['copper', 'Mis', '#e89a6a', '#a8522a', '#4a1e0a'], ['bronze', 'Bronza', '#d6a86a', '#8a5e2a', '#3a240a'],
  ['gold', 'Oltin', '#ffe27a', '#d69a10', '#5e3a00'], ['amber', 'Kahrabo', '#ffc24a', '#e07a00', '#6e3000'],
  ['fire', 'Olov', '#ffb02e', '#ff4a1a', '#7a1200'], ['crimson', 'Qirmizi', '#ff5a5a', '#b01020', '#4a0008'],
  ['maroon', 'Bordo', '#a83a46', '#6a0e1a', '#2a0408'], ['night', 'Tun', '#2a3a7a', '#101a3e', '#03060f'],
  ['ice', 'Muz', '#d4f3ff', '#6ac4f0', '#1e6fb8'], ['arctic', 'Arktika', '#ffffff', '#c8e6f5', '#7aaccc'],
  ['storm', "Bo'ron", '#7a8ca0', '#3a4a5e', '#141c26'], ['earth', 'Tuproq', '#b0845a', '#6a4426', '#2a1a0c'],
  ['coffee', 'Kofe', '#a87a5a', '#5a3a26', '#1e120a'], ['carbon', 'Karbon', '#3a3a3a', '#1c1c1c', '#000000'],
  ['blackgold', 'Qora-oltin', '#ffd24a', '#2a1e06', '#000000'], ['bluegold', "Ko'k-oltin", '#ffd24a', '#1e3c8a', '#06102e'],
  ['blackred', 'Qora-qizil', '#ff3a3a', '#3a0408', '#000000'], ['greengold', 'Yashil-oltin', '#ffd24a', '#0e6a3e', '#02200f'],
  ['navysilver', "Ko'k-kumush", '#d0d6e0', '#1e2e5e', '#050a1e'], ['lava', 'Lava', '#ffa21a', '#c21e00', '#2a0400']
];
const BGP_MAP = Object.fromEntries(BGP.map(p => [p[0], p]));
const BG_TPL = {
  // klassik (statik, bepul)
  lin: (p) => ({ css: `background:linear-gradient(135deg,${p[2]},${p[3]} 55%,${p[4]})` }),
  vert: (p) => ({ css: `background:linear-gradient(180deg,${p[2]},${p[4]})` }),
  rad: (p) => ({ css: `background:radial-gradient(120% 120% at 20% 0%,${p[2]},${p[3]} 50%,${p[4]})` }),
  split: (p) => ({ css: `background:linear-gradient(120deg,${p[3]} 0 50%,${p[4]} 50% 100%)` }),
  dots: (p) => ({ css: `background:radial-gradient(${p[2]}33 1.5px,transparent 1.6px) 0 0/16px 16px,linear-gradient(135deg,${p[3]},${p[4]})` }),
  // tabiat (animatsion)
  blobs: (p) => ({ css: `background:${p[4]}`, fx: `background:radial-gradient(60% 80% at 20% 30%,${p[2]}aa,transparent 60%),radial-gradient(60% 80% at 80% 20%,${p[3]}cc,transparent 60%),radial-gradient(70% 90% at 50% 100%,${p[2]}88,transparent 60%);background-size:160% 160%;animation:pbgDrift 9s ease-in-out infinite alternate` }),
  dusk: (p) => ({ css: `background:${p[4]}`, fx: `background:radial-gradient(circle at 50% 78%,${p[2]} 0 12%,transparent 13%),linear-gradient(180deg,${p[4]} 0%,${p[3]} 60%,${p[2]} 100%);background-size:100% 160%;animation:pbgDriftY 8s ease-in-out infinite alternate` }),
  waves: (p) => ({ css: `background:${p[4]}`, fx: `background:radial-gradient(120% 60% at 50% 110%,${p[2]}aa,transparent 65%),repeating-radial-gradient(circle at 50% 130%,#ffffff22 0 3px,transparent 3px 22px),linear-gradient(180deg,${p[4]},${p[3]});background-size:100% 100%,100% 140%,100% 100%;animation:pbgDriftY 6s ease-in-out infinite alternate` }),
  snowfall: (p) => ({ css: `background:linear-gradient(180deg,${p[4]},${p[3]})`, fx: `background-image:radial-gradient(3px 3px at 10% 10%,#fff,transparent),radial-gradient(2px 2px at 30% 40%,#fff,transparent),radial-gradient(3px 3px at 60% 20%,#fff,transparent),radial-gradient(2px 2px at 80% 60%,#fff,transparent),radial-gradient(2px 2px at 45% 75%,#fff,transparent);background-size:200px 200px;--mx:20px;--my:200px;animation:pbgMove 8s linear infinite` }),
  rays: (p) => ({ css: `background:${p[4]}`, fx: `background:repeating-conic-gradient(from 0deg at 50% 120%,${p[2]}33 0 6deg,transparent 6deg 18deg),radial-gradient(80% 70% at 50% 110%,${p[3]},transparent 70%);inset:-30% !important;animation:pbgSpin 40s linear infinite` }),
  rain: (p) => ({ css: `background:linear-gradient(180deg,${p[4]},${p[3]})`, fx: `background:repeating-linear-gradient(105deg,transparent 0 14px,${p[2]}44 14px 15px);background-size:100% 120px;--mx:-30px;--my:120px;animation:pbgMove 1.2s linear infinite` }),
  // kosmos
  stars: (p) => ({ css: `background:${p[4]}`, fx: `background:radial-gradient(1.5px 1.5px at 12% 22%,#fff,transparent),radial-gradient(1px 1px at 38% 70%,#fff,transparent),radial-gradient(1.5px 1.5px at 66% 30%,#fff,transparent),radial-gradient(1px 1px at 84% 78%,#fff,transparent),radial-gradient(1px 1px at 52% 12%,#fff,transparent),radial-gradient(60% 60% at 30% 40%,${p[3]}aa,transparent 70%),radial-gradient(50% 60% at 78% 70%,${p[2]}66,transparent 70%);animation:pbgTwinkle 4s ease-in-out infinite alternate` }),
  nebula: (p) => ({ css: `background:${p[4]}`, fx: `background:radial-gradient(40% 50% at 30% 50%,${p[2]}88,transparent 70%),radial-gradient(45% 55% at 70% 40%,${p[3]}aa,transparent 70%),radial-gradient(1px 1px at 20% 20%,#fff,transparent),radial-gradient(1px 1px at 80% 80%,#fff,transparent),radial-gradient(1px 1px at 60% 15%,#fff,transparent);background-size:150% 150%;animation:pbgDrift 14s ease-in-out infinite alternate` }),
  eclipse: (p) => ({ css: `background:#000`, fx: `background:radial-gradient(circle at 70% 50%,#000 0 40px,${p[2]} 42px,${p[3]}88 54px,transparent 110px),radial-gradient(1px 1px at 20% 30%,#fff,transparent),radial-gradient(1px 1px at 40% 70%,#fff,transparent),radial-gradient(1px 1px at 10% 80%,#fff,transparent);animation:pbgPulse 4s ease-in-out infinite` }),
  warp: (p) => ({ css: `background:${p[4]}`, fx: `background:repeating-conic-gradient(from 0deg at 50% 50%,${p[2]}22 0 2deg,transparent 2deg 9deg),radial-gradient(circle,${p[3]}66,transparent 60%);inset:-40% !important;animation:pbgSpin 30s linear infinite` }),
  planet: (p) => ({ css: `background:radial-gradient(1px 1px at 15% 20%,#fff,transparent),radial-gradient(1px 1px at 85% 30%,#fff,transparent),${p[4]}`, fx: `background:radial-gradient(circle at 72% 62%,${p[2]} 0,${p[3]} 30px,${p[4]} 58px,transparent 60px),radial-gradient(circle at 72% 62%,${p[3]}55 0,transparent 95px);animation:pbgPulse 6s ease-in-out infinite` }),
  // texno
  grid: (p) => ({ css: `background:${p[4]}`, fx: `background-image:linear-gradient(${p[2]}55 1px,transparent 1px),linear-gradient(90deg,${p[2]}55 1px,transparent 1px),radial-gradient(70% 70% at 50% 100%,${p[3]}88,transparent 70%);background-size:26px 26px,26px 26px,100% 100%;animation:pbgGrid 3s linear infinite` }),
  matrix: (p) => ({ css: `background:${p[4]}`, fx: `background-image:repeating-linear-gradient(0deg,transparent 0 14px,${p[2]}2a 14px 16px),repeating-linear-gradient(90deg,${p[2]}1a 0 2px,transparent 2px 18px),linear-gradient(180deg,${p[3]}66,transparent 60%);background-size:100% 40px,100% 100%,100% 100%;animation:pbgRain 1.6s linear infinite` }),
  circuit: (p) => ({ css: `background:${p[4]}`, fx: `background-image:linear-gradient(90deg,transparent 48%,${p[2]}55 48% 52%,transparent 52%),linear-gradient(0deg,transparent 48%,${p[2]}44 48% 52%,transparent 52%),radial-gradient(circle,${p[2]} 0 3px,transparent 4px);background-size:60px 60px,90px 90px,60px 60px;animation:pbgGrid2 6s linear infinite` }),
  scan: (p) => ({ css: `background:${p[4]}`, fx: `background:repeating-linear-gradient(180deg,transparent 0 3px,${p[2]}14 3px 4px),linear-gradient(180deg,transparent,${p[3]}55 50%,transparent);background-size:100% 100%,100% 60px;--mx:0;--my:240px;animation:pbgMove 4s linear infinite` }),
  stripes: (p) => ({ css: `background:${p[4]}`, fx: `background:repeating-linear-gradient(45deg,${p[3]}55 0 12px,transparent 12px 24px);background-size:34px 34px;--mx:34px;--my:0;animation:pbgMove 1.4s linear infinite` }),
  dotgrid: (p) => ({ css: `background:${p[4]}`, fx: `background:radial-gradient(${p[2]}88 1.5px,transparent 2px);background-size:18px 18px;--mx:18px;--my:18px;animation:pbgMove 2.4s linear infinite` }),
  // hashamat
  sheen: (p) => ({ css: `background:linear-gradient(135deg,${p[4]},${p[3]})`, fx: `background:linear-gradient(115deg,${p[4]} 0%,${p[2]} 22%,#ffffffaa 30%,${p[3]} 44%,${p[4]} 70%,${p[2]} 88%);background-size:220% 100%;animation:pbgDrift 7s linear infinite alternate;opacity:.92` }),
  marble: (p) => ({ css: `background:linear-gradient(135deg,${p[2]},${p[3]})`, fx: `background:linear-gradient(125deg,transparent 40%,${p[4]}55 41%,transparent 43%),linear-gradient(60deg,transparent 60%,#ffffff55 61%,transparent 62.5%),linear-gradient(160deg,transparent 20%,${p[4]}44 21%,transparent 22%);background-size:200% 200%;animation:pbgDrift 16s ease-in-out infinite alternate` }),
  carbonf: (p) => ({ css: `background:conic-gradient(${p[3]} 25%,${p[4]} 0 50%,${p[3]} 0 75%,${p[4]} 0) 0 0/10px 10px`, fx: `background:linear-gradient(115deg,transparent 30%,${p[2]}44 45%,transparent 60%);background-size:250% 100%;animation:pbgDrift 5s ease-in-out infinite alternate` }),
  velvet: (p) => ({ css: `background:${p[4]}`, fx: `background:radial-gradient(60% 80% at 80% 0%,${p[2]}66,transparent 60%),repeating-linear-gradient(45deg,#ffffff08 0 10px,transparent 10px 20px),linear-gradient(135deg,${p[3]},${p[4]} 55%,${p[3]});background-size:150% 150%,100% 100%,100% 100%;animation:pbgDrift 10s ease-in-out infinite alternate` }),
  brushed: (p) => ({ css: `background:repeating-linear-gradient(90deg,${p[3]} 0 1px,${p[2]} 1px 3px)`, fx: `background:linear-gradient(115deg,transparent 30%,#ffffff55 45%,transparent 60%);background-size:250% 100%;animation:pbgDrift 6s linear infinite alternate` })
};
const BG_CAT_PLAN = {
  classic: { tpls: ['lin', 'vert', 'rad', 'split', 'dots'], free: true },
  nature: { tpls: ['blobs', 'dusk', 'waves', 'snowfall', 'rays', 'rain'], pals: ['forest', 'emerald', 'olive', 'teal', 'ocean', 'sea', 'sand', 'desert', 'earth', 'storm', 'ice', 'arctic', 'amber', 'fire', 'night', 'petrol', 'cobalt', 'greengold'] },
  space: { tpls: ['stars', 'nebula', 'eclipse', 'warp', 'planet'], pals: ['night', 'indigo', 'cobalt', 'royal', 'teal', 'emerald', 'gold', 'amber', 'fire', 'crimson', 'ice', 'steel', 'bluegold', 'blackgold', 'lava', 'petrol', 'sea', 'silver', 'copper', 'graphite'] },
  tech: { tpls: ['grid', 'matrix', 'circuit', 'scan', 'stripes', 'dotgrid'], pals: ['emerald', 'teal', 'cobalt', 'ocean', 'ice', 'amber', 'gold', 'fire', 'crimson', 'royal', 'indigo', 'steel', 'silver', 'lava', 'greengold', 'blackred', 'blackgold'] },
  luxe: { tpls: ['sheen', 'marble', 'carbonf', 'velvet', 'brushed'], pals: ['gold', 'blackgold', 'bluegold', 'greengold', 'silver', 'navysilver', 'bronze', 'copper', 'emerald', 'royal', 'maroon', 'crimson', 'blackred', 'carbon', 'coal', 'steel', 'coffee', 'arctic', 'sand', 'cobalt'] }
};
const TPL_NAMES = { lin: '', vert: 'tik', rad: 'nur', split: "bo'lak", dots: 'nuqta', blobs: 'tuman', dusk: 'shom', waves: "to'lqin", snowfall: 'qor', rays: 'nur', rain: "yomg'ir", stars: 'yulduzlar', nebula: 'tumanlik', eclipse: 'tutilish', warp: 'tezlik', planet: 'sayyora', grid: 'panjara', matrix: 'kod', circuit: 'plata', scan: 'skaner', stripes: 'chiziq', dotgrid: 'piksel', sheen: 'jilo', marble: 'marmar', carbonf: 'karbon', velvet: 'baxmal', brushed: 'metall' };
const BACKGROUNDS = [
  { id: 'c-graphite', n: 'Grafit', cat: 'classic', free: true, legacy: true }, { id: 'c-ocean', n: 'Moviy', cat: 'classic', free: true, legacy: true },
  { id: 'c-forest', n: "O'rmon", cat: 'classic', free: true, legacy: true }, { id: 'c-sand', n: 'Qum', cat: 'classic', free: true, legacy: true },
  { id: 'c-mint', n: 'Yalpiz', cat: 'classic', free: true, legacy: true }, { id: 'c-mono', n: 'Oq', cat: 'classic', free: true, legacy: true },
  { id: 'aurora', n: 'Shafaq', cat: 'nature', legacy: true }, { id: 'ocean', n: 'Okean', cat: 'nature', legacy: true },
  { id: 'fireflies', n: "Yaltiroq qo'ng'iz", cat: 'nature', legacy: true }, { id: 'dunes', n: 'Sahro', cat: 'nature', legacy: true }, { id: 'snow', n: 'Qor', cat: 'nature', legacy: true },
  { id: 'eclipse', n: 'Tutilish', cat: 'space', legacy: true },
  { id: 'matrix', n: 'Matritsa', cat: 'tech', legacy: true }, { id: 'terminal', n: 'Terminal', cat: 'tech', legacy: true }, { id: 'circuit', n: 'Plata', cat: 'tech', legacy: true },
  { id: 'gold', n: 'Oltin', cat: 'luxe', legacy: true }, { id: 'obsidian', n: 'Obsidian', cat: 'luxe', legacy: true }, { id: 'royal', n: 'Qirollik', cat: 'luxe', legacy: true },
  { id: 'emerald', n: 'Zumrad', cat: 'luxe', legacy: true }, { id: 'marble', n: 'Marmar', cat: 'luxe', legacy: true }, { id: 'lava', n: 'Lava', cat: 'luxe', legacy: true }, { id: 'ice', n: 'Muz', cat: 'luxe', legacy: true }
];
(function buildBackgrounds() {
  const have = new Set(BACKGROUNDS.map(b => b.id));
  for (const [cat, plan] of Object.entries(BG_CAT_PLAN)) {
    const pals = plan.pals || BGP.map(p => p[0]);
    const T = plan.tpls.length, P = pals.length;
    for (let k = 0; k < P; k++) {
      for (let t = 0; t < T; t++) {
        if (BACKGROUNDS.filter(b => b.cat === cat).length >= 100) break;
        const tpl = plan.tpls[t];
        const pal = BGP_MAP[pals[(k + t) % P]];
        const id = (plan.free ? 'c-' : cat.slice(0, 2) + '-') + tpl + '-' + pal[0];
        if (have.has(id)) continue;
        have.add(id);
        const r = BG_TPL[tpl](pal);
        BACKGROUNDS.push({ id, n: pal[1] + (TPL_NAMES[tpl] ? ' ' + TPL_NAMES[tpl] : ''), cat, free: !!plan.free, tpl, css: r.css, fx: r.fx || '' });
      }
    }
  }
})();
const BG_MAP = Object.fromEntries(BACKGROUNDS.map(b => [b.id, b]));
const BG_CATS = [['classic', 'Klassik · bepul'], ['nature', 'Tabiat'], ['space', 'Kosmos'], ['tech', 'Texno'], ['luxe', 'Hashamat']];
const FREE_BGS = BACKGROUNDS.filter(b => b.free).map(b => b.id);
function bgAllowed(id, p) { return !id || FREE_BGS.includes(id) || premiumActive(p); }
/* foydalanuvchining amaldagi foni (premium tugasa — premium fon o'chadi) */
function userBg(username) {
  const p = getPerks(username);
  const id = p.bg;
  if (!id || !BG_MAP[id] || !bgAllowed(id, p)) return '';
  return id;
}
/* fon uchun: { cls, style, fx } — elementga class, style va ichki effekt div */
function bgAttr(id, tint) {
  const d = BG_MAP[id];
  if (!d) return { cls: '', style: '', fx: '' };
  if (tint && validHex(tint) && d.tpl) {
    const [a, b, c] = tintPal(tint);
    const r = BG_TPL[d.tpl](['custom', 'Maxsus', a, b, c]);
    return { cls: 'pbg', style: r.css, fx: `<div class="pbg-fx" style="${r.fx || ''}"></div>` };
  }
  if (d.legacy) return { cls: `pbg pbg-${id}`, style: '', fx: '<div class="pbg-fx"></div>' };
  return { cls: 'pbg', style: d.css, fx: `<div class="pbg-fx" style="${d.fx}"></div>` };
}
/* foydalanuvchi foni rangi bilan */
function userBgAttr(username) { return bgAttr(userBg(username), tintOf(getPerks(username), 'bg')); }

/* ---------------- ism effektlari: 100 xil ---------------- */
const FXP = [ // [id, nomi, gradient ranglari]
  ['gold', 'Oltin', ['#b87a00', '#ffd24a', '#fff3b0', '#ffb300', '#b87a00']], ['silver', 'Kumush', ['#8a8a95', '#ffffff', '#b8b8c4', '#ffffff', '#8a8a95']],
  ['ice', 'Muz', ['#9ee8ff', '#ffffff', '#5cc8ff', '#cfefff', '#9ee8ff']], ['fire', 'Olov', ['#ff3d00', '#ffb300', '#ff6a00', '#ffd23f', '#ff3d00']],
  ['matrix', 'Matritsa', ['#00ff6a', '#b6ffcf', '#00b34a', '#00ff6a']], ['aurora', 'Shafaq', ['#3cffbe', '#5aa8ff', '#2fd8c8', '#3cffbe']],
  ['bronze', 'Bronza', ['#8a5e2a', '#e8b07a', '#b06a2c', '#e8b07a', '#8a5e2a']], ['copper', 'Mis', ['#a8522a', '#ffb27a', '#c8622a', '#ffb27a']],
  ['steel', "Po'lat", ['#5a6a80', '#cfd8e3', '#7b8ba1', '#cfd8e3']], ['cobalt', 'Kobalt', ['#2459e8', '#8db4ff', '#1f3fbf', '#8db4ff']],
  ['ocean', 'Okean', ['#0a5a9c', '#1fa2ff', '#7fdcff', '#1fa2ff']], ['emerald', 'Zumrad', ['#0a7a48', '#8ff5c3', '#13b872', '#8ff5c3']],
  ['forest', "O'rmon", ['#1f5e2a', '#9fd99a', '#2f8a3a', '#9fd99a']], ['olive', 'Zaytun', ['#5e6624', '#d6dc8a', '#7c8a2a', '#d6dc8a']],
  ['teal', 'Firuza', ['#0b5e57', '#9ff5ea', '#14b8a6', '#9ff5ea']], ['amber', 'Kahrabo', ['#a35a00', '#ffe08a', '#ff9d0a', '#ffe08a']],
  ['crimson', 'Qirmizi', ['#7a0612', '#ff8a8a', '#e01b2a', '#ff8a8a']], ['maroon', 'Bordo', ['#3e050c', '#d66a6a', '#8f1a24', '#d66a6a']],
  ['royal', 'Shohona', ['#3e1f8a', '#b49cff', '#5b2fc0', '#b49cff']], ['indigo', 'Indigo', ['#161d5e', '#a3b0ff', '#3f4fd0', '#a3b0ff']],
  ['sand', 'Qum', ['#8a6a34', '#f6e3b8', '#d6b072', '#f6e3b8']], ['lava', 'Lava', ['#5c0e00', '#ffd36b', '#ff4a1a', '#ffd36b']],
  ['night', 'Tun', ['#1c2a5e', '#9ab0ff', '#2a3a7a', '#9ab0ff']], ['bluegold', "Ko'k-oltin", ['#1e3c8a', '#ffd24a', '#2a5ad8', '#ffd24a']],
  ['greengold', 'Yashil-oltin', ['#0e6a3e', '#ffd24a', '#13b872', '#ffd24a']]
];
const FX_STYLES = [['shine', ''], ['glow', ' · nur'], ['pulse', ' · puls'], ['static', ' · klassik']];
const NAME_FX = [];
FX_STYLES.forEach(([st, suf], si) => FXP.forEach(([id, n, cols]) => {
  NAME_FX.push({ id: si === 0 ? id : `${id}-${st}`, n: n + suf, st, grad: `linear-gradient(90deg,${cols.join(',')})`, glow: cols[1] });
}));
const NAME_FX_MAP = Object.fromEntries(NAME_FX.map(x => [x.id, x]));
function fxAttr(id, tint) {
  const f = NAME_FX_MAP[id];
  if (!f) return { cls: '', style: '' };
  if (tint && validHex(tint)) { const [a, b, c] = tintPal(tint); return { cls: ` fx fxs-${f.st}`, style: ` style="--fx:linear-gradient(90deg,${c},${a},${b},${a},${c});--fg:${a}"` }; }
  return { cls: ` fx fxs-${f.st}`, style: ` style="--fx:${f.grad};--fg:${f.glow}"` };
}

/* ---------------- avatar halqalari: 100 xil ---------------- */
const RINGP = [ // [id, nomi, r1, r2, r3]
  ['gold', 'Oltin', '#ffe27a', '#f59e0b', '#fff3b0'], ['silver', 'Kumush', '#ffffff', '#8a8f9c', '#d0d4dc'], ['bronze', 'Bronza', '#e8b07a', '#8a5e2a', '#d69a5a'],
  ['copper', 'Mis', '#ffb27a', '#a8522a', '#e88a4a'], ['fire', 'Olov', '#ff2d00', '#ffb300', '#ff5a1f'], ['ice', 'Muz', '#e6fbff', '#46d9ff', '#2a6bff'],
  ['emerald', 'Zumrad', '#13b872', '#8ff5c3', '#07643c'], ['forest', "O'rmon", '#2f8a3a', '#9fd99a', '#123d18'], ['cobalt', 'Kobalt', '#2459e8', '#8db4ff', '#102a7a'],
  ['navy', 'Dengiz', '#1e3c72', '#3a7bd5', '#0a1a3a'], ['teal', 'Firuza', '#14b8a6', '#9ff5ea', '#0b5e57'], ['crimson', 'Qirmizi', '#e01b2a', '#ff8a8a', '#7a0612'],
  ['maroon', 'Bordo', '#8f1a24', '#d66a6a', '#3e050c'], ['royal', 'Shohona', '#5b2fc0', '#b49cff', '#24104f'], ['amber', 'Kahrabo', '#ff9d0a', '#ffe08a', '#a35a00'],
  ['steel', "Po'lat", '#7b8ba1', '#cfd8e3', '#2f3a4a'], ['mono', 'Monoxrom', '#ffffff', '#2a2a2a', '#9a9a9a'], ['carbon', 'Karbon', '#5a5a5a', '#000000', '#2a2a2a'],
  ['olive', 'Zaytun', '#7c8a2a', '#d6dc8a', '#3a420e'], ['sand', 'Qum', '#d6b072', '#f6e3b8', '#8a6a34'],
  ['blackgold', 'Qora-oltin', '#ffd24a', '#000000', '#b88a1a'], ['bluegold', "Ko'k-oltin", '#ffd24a', '#1e3c8a', '#ffe27a'],
  ['greengold', 'Yashil-oltin', '#ffd24a', '#0e6a3e', '#ffe27a'], ['blackred', 'Qora-qizil', '#ff2a2a', '#000000', '#8a0a10'], ['lava', 'Lava', '#ffd36b', '#ff4a1a', '#5c0e00']
];
const RING_STYLES = [['spin', ''], ['solid', ' · klassik'], ['dash', ' · uzuq'], ['glow', ' · nur']];
const RINGS = [];
RING_STYLES.forEach(([st, suf], si) => RINGP.forEach(([id, n, a, b, c]) => {
  RINGS.push({ id: si === 0 ? id : `${id}-${st}`, n: n + suf, st, a, b, c });
}));
const RINGS_MAP = Object.fromEntries(RINGS.map(x => [x.id, x]));
function ringAttr(id, tint) {
  const r = RINGS_MAP[id];
  if (!r) return { cls: '', style: '' };
  if (tint && validHex(tint)) { const [a, b, c] = tintPal(tint); return { cls: ` ringed rs-${r.st}`, style: `--r1:${b};--r2:${a};--r3:${c}` }; }
  return { cls: ` ringed rs-${r.st}`, style: `--r1:${r.a};--r2:${r.b};--r3:${r.c}` };
}


/* VC ikonka */
function vcIco() { return ico('coin'); }

/* ---------------- "Premium a'zo" oynasi (emoji/galochka bosilganda) ---------------- */
act('psheet', async (el) => {
  const username = el.dataset.u;
  const kind = el.dataset.kind;
  const u = await getUser(username);
  const p = getPerks(username);
  const isMe = S.me && username === S.me.username;
  const iHave = iAmPremium();
  let big, title, text, glow = '#ffc83d';
  if (kind === 'emoji' && p.emoji && EMOJI_MAP[p.emoji]) {
    big = emojiSvg(p.emoji); glow = EMOJI_MAP[p.emoji].glow;
    title = isMe ? 'Sizning emoji statusingiz' : `${u ? u.name : '@' + username} — Forum Premium a'zosi`;
    text = isMe ? `"${EMOJI_MAP[p.emoji].n}" emoji ismingiz yonida hamma joyda ko'rinadi. Uni Premium bo'limida istalgan payt almashtirishingiz mumkin.`
      : `Ismi yonidagi "${EMOJI_MAP[p.emoji].n}" — Premium emoji status. Premium bilan siz ham ${EMOJI_DEFS.length}+ noyob animatsion emoji, profil fonlari, ism effektlari va avatar halqalariga ega bo'lasiz.`;
  } else {
    big = checkSvg(null, username === adminUsername()); glow = '#3d8bff';
    title = username === adminUsername() ? 'Forum administratori' : 'Tasdiqlangan akkaunt';
    text = `Galochka ${fmtNum(FORUM_CONFIG.verifiedAtFollowers)} obunachiga yetganda avtomatik beriladi yoki administrator tomonidan tasdiqlanadi. Premium bilan profilingizni yanada ajratib ko'rsating.`;
  }
  const m = openModal(`<div class="psheet" style="--g:${glow}">
    <div class="big">${big}</div>
    ${u && !isMe ? `<div class="who">${avatar(u, 'xs', { noLink: true })}<span>@${esc(handleOf(username))}</span></div>` : ''}
    <h3>${esc(title)}</h3><p>${esc(text)}</p>
    ${kind === 'emoji' ? `<div class="perks-mini"><div>${ico('smile')}Emoji status</div><div>${ico('palette')}Profil fonlari</div><div>${ico('sparkle')}Ism effekti</div></div>` : ''}
    <div class="row gap"><button class="btn btn-soft btn-lg" data-act="close-modal">Yopish</button>
    <button class="btn btn-gold btn-lg" id="psGo">${ico('crown')}${iHave ? "Premium bo'limi" : 'Premium olish'}</button></div>
  </div>`, 'sm');
  m.querySelector('#psGo').addEventListener('click', () => { closeModal(); go('premium'); });
});
