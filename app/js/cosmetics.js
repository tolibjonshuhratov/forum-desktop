/* =====================================================================
   Forum — kosmetika: perks keshi, emoji status (SVG), galochka,
   profil fonlari, ism effektlari, avatar halqalari.
   Ma'lumot: Firestore `perks/{username}` =
     { vc, premiumUntil, verified, banned, emoji, bg, nameFx, ring }
   (LinkTalk bilan umumiy — LinkTalk'dagi emoji/fon Forum'da ham ko'rinadi)
   ===================================================================== */
const PERKS = {};
const PERKS_TTL = 60000;
function getPerks(u) { return PERKS[u] || {}; }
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
  {id:'flower',  n:'Gul',        cat:'classic', glow:'#ff8fc7', f:u=>SH.flower(u,'#ffc2e2','#ff5fae')},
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
  {id:'holo',    n:'Gologramma', cat:'legend', glow:'#ff7bf2', anim:'float',   f:u=>`<defs><linearGradient id="${u}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff6ad5"><animate attributeName="stop-color" values="#ff6ad5;#6ad8ff;#9dff6a;#ffd86a;#ff6ad5" dur="4s" repeatCount="indefinite"/></stop><stop offset="1" stop-color="#6a7bff"><animate attributeName="stop-color" values="#6a7bff;#ff6ad5;#6ad8ff;#9dff6a;#6a7bff" dur="4s" repeatCount="indefinite"/></stop></linearGradient></defs><path d="M9 4h14l6 7-13 17L3 11z" fill="url(#${u}a)"/><path d="M9 4l7 7 7-7M3 11h26M12 11l4 17 4-17" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1"/><path d="M9 4h6l-5 7H3z" ${HL}/>`},
  {id:'void',    n:'Bo\'shliq',  cat:'legend', glow:'#c2c2ff', anim:'float',   f:u=>`<defs>${rg(u,'a','#3a3a55','#000')}</defs><circle cx="16" cy="16" r="10" fill="url(#${u}a)"/><g>${SPIN(5)}<ellipse cx="16" cy="16" rx="14" ry="5" fill="none" stroke="#e8e8ff" stroke-width="1.600" stroke-dasharray="20 30"/></g><circle cx="16" cy="16" r="4.500" fill="#000"/>`},
  {id:'sakura',  n:'Sakura',     cat:'legend', glow:'#ff9cc8', anim:'float',   f:u=>SH.flower(u,'#ffe0ef','#ff7fb5')},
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
  {id:'mate',   n:'Shoh',       cat:'vibe', glow:'#e5e7eb', f:u=>`<defs>${lg(u,'a','#ffffff','#9ca3af',1)}</defs><path d="M13 5h6M16 2v6M11 12c0-3 2-4 5-4s5 1 5 4l-1.5 9h-7z" fill="url(#${u}a)" stroke="url(#${u}a)" stroke-width="1.5" stroke-linejoin="round"/><rect x="8" y="22" width="16" height="6" rx="2" fill="url(#${u}a)"/>`},
  {id:'uz',     n:'O\'zbekiston',cat:'vibe', glow:'#1eb53a', f:u=>`<defs><clipPath id="${u}c"><rect x="2" y="6" width="28" height="20" rx="4"/></clipPath></defs><g clip-path="url(#${u}c)"><rect x="2" y="6" width="28" height="6.3" fill="#0099b5"/><rect x="2" y="12.3" width="28" height=".8" fill="#ce1126"/><rect x="2" y="13.1" width="28" height="5.8" fill="#fff"/><rect x="2" y="18.9" width="28" height=".8" fill="#ce1126"/><rect x="2" y="19.7" width="28" height="6.3" fill="#1eb53a"/><circle cx="7.5" cy="9.2" r="2.2" fill="#fff"/><circle cx="8.3" cy="9.2" r="2" fill="#0099b5"/></g>`}
];
const EMOJI_MAP = Object.fromEntries(EMOJI_DEFS.map(e => [e.id, e]));
const EMOJI_CATS = [['classic', 'Klassik'], ['premium', 'Premium'], ['legend', 'Afsonaviy'], ['vibe', 'Kayfiyat'], ['dev', 'Dasturlash']];

function emojiSvg(id, username) {
  const d = EMOJI_MAP[id]; if (!d) return '';
  const u = 'e' + (++_uid) + '_';
  const cls = 'pe pe-' + (d.cat === 'vibe' ? 'premium' : d.cat) + (d.anim ? ' pe-' + d.anim : '');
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
  const fx = prem && p.nameFx && NAME_FX_MAP[p.nameFx] ? ' fx-' + p.nameFx : '';
  const link = opts.noBadgeLink ? null : u.username;
  let h = `<span class="nm">${esc(u.name || u.username)}</span>`;
  if (prem && p.emoji && EMOJI_MAP[p.emoji]) h += emojiSvg(p.emoji, link);
  if (isVerified(u, p)) h += checkSvg(link, u.username === adminUsername());
  return `<span class="name-wrap${fx}">${h}</span>`;
}
function adminUsername() { return FORUM_CONFIG.adminEmail.split('@')[0]; }

/* ---------------- profil fonlari ---------------- */
const BACKGROUNDS = [
  { id: 'c-graphite', n: 'Grafit', cat: 'classic', free: true },
  { id: 'c-ocean', n: 'Moviy', cat: 'classic', free: true },
  { id: 'c-forest', n: "O'rmon", cat: 'classic', free: true },
  { id: 'c-rose', n: 'Atirgul', cat: 'classic', free: true },
  { id: 'c-sand', n: 'Qum', cat: 'classic', free: true },
  { id: 'c-dusk', n: 'Shom', cat: 'classic', free: true },
  { id: 'c-mint', n: 'Yalpiz', cat: 'classic', free: true },
  { id: 'c-mono', n: 'Oq', cat: 'classic', free: true },
  { id: 'aurora', n: 'Shafaq', cat: 'nature' }, { id: 'sunset', n: 'Kechqurun', cat: 'nature' },
  { id: 'ocean', n: 'Okean', cat: 'nature' }, { id: 'sakura', n: 'Sakura', cat: 'nature' },
  { id: 'fireflies', n: "Yaltiroq qo'ng'iz", cat: 'nature' }, { id: 'dunes', n: 'Sahro', cat: 'nature' },
  { id: 'snow', n: 'Qor', cat: 'nature' },
  { id: 'galaxy', n: 'Galaktika', cat: 'space' }, { id: 'nebula', n: 'Tumanlik', cat: 'space' },
  { id: 'eclipse', n: 'Tutilish', cat: 'space' }, { id: 'void', n: "Bo'shliq", cat: 'space' },
  { id: 'matrix', n: 'Matritsa', cat: 'tech' }, { id: 'cyber', n: 'Kiber', cat: 'tech' },
  { id: 'synthwave', n: 'Synthwave', cat: 'tech' }, { id: 'terminal', n: 'Terminal', cat: 'tech' },
  { id: 'circuit', n: 'Plata', cat: 'tech' }, { id: 'neon', n: 'Neon', cat: 'tech' }, { id: 'prism', n: 'Prizma', cat: 'tech' },
  { id: 'gold', n: 'Oltin', cat: 'luxe' }, { id: 'obsidian', n: 'Obsidian', cat: 'luxe' },
  { id: 'royal', n: 'Qirollik', cat: 'luxe' }, { id: 'emerald', n: 'Zumrad', cat: 'luxe' },
  { id: 'marble', n: 'Marmar', cat: 'luxe' }, { id: 'lava', n: 'Lava', cat: 'luxe' },
  { id: 'ice', n: 'Muz', cat: 'luxe' }, { id: 'mesh', n: 'Rangin', cat: 'luxe' }
];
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
function bgClass(id) { return id ? `pbg pbg-${id}` : ''; }

/* ---------------- ism effektlari va halqalar ---------------- */
const NAME_FX = [
  { id: 'gold', n: 'Oltin' }, { id: 'aurora', n: 'Shafaq' }, { id: 'fire', n: 'Olov' }, { id: 'ice', n: 'Muz' },
  { id: 'neon', n: 'Neon' }, { id: 'holo', n: 'Gologramma' }, { id: 'galaxy', n: 'Galaktika' }, { id: 'silver', n: 'Kumush' },
  { id: 'rose', n: 'Atirgul' }, { id: 'matrix', n: 'Matritsa' }
];
const NAME_FX_MAP = Object.fromEntries(NAME_FX.map(x => [x.id, x]));
const RINGS = [
  { id: 'gold', n: 'Oltin' }, { id: 'rainbow', n: 'Kamalak' }, { id: 'neon', n: 'Neon' }, { id: 'fire', n: 'Olov' },
  { id: 'ice', n: 'Muz' }, { id: 'galaxy', n: 'Galaktika' }, { id: 'emerald', n: 'Zumrad' }, { id: 'mono', n: 'Monoxrom' }
];
const RINGS_MAP = Object.fromEntries(RINGS.map(x => [x.id, x]));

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
    ${u && !isMe ? `<div class="who">${avatar(u, 'xs', { noLink: true })}<span>@${esc(username)}</span></div>` : ''}
    <h3>${esc(title)}</h3><p>${esc(text)}</p>
    ${kind === 'emoji' ? `<div class="perks-mini"><div>${ico('smile')}Emoji status</div><div>${ico('palette')}Profil fonlari</div><div>${ico('sparkle')}Ism effekti</div></div>` : ''}
    <div class="row gap"><button class="btn btn-soft btn-lg" data-act="close-modal">Yopish</button>
    <button class="btn btn-gold btn-lg" id="psGo">${ico('crown')}${iHave ? "Premium bo'limi" : 'Premium olish'}</button></div>
  </div>`, 'sm');
  m.querySelector('#psGo').addEventListener('click', () => { closeModal(); go('premium'); });
});
