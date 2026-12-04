/* =====================================================================
   Forum — SOVG'ALAR KATALOGI (1000+ ta)
   Har bir sovg'a = model (rasm) + fon (rang) + naqsh (belgi) + daraja.
   Model: Twemoji SVG (kod nuqtasi), Forum premium emojisi ('pe:id')
          yoki maxsus karta ('card:salom').
   Narx va cheklangan nusxalar admin tomonidan config/gifts ga yoziladi
   (server qoidalari narxni o'sha yerdan tekshiradi).
   ===================================================================== */
const GIFT_TIERS = [
  ['common', 'Oddiy', '#9aa4b8'],
  ['rare', 'Noyob', '#3d8bff'],
  ['epic', 'Epik', '#a46bff'],
  ['legend', 'Afsonaviy', '#ffb020'],
  ['vip', 'VIP · cheklangan', '#ff4d7d']
];
const GIFT_TIER_MAP = Object.fromEntries(GIFT_TIERS.map(t => [t[0], t]));
// [kalit, nomi, ikonka, tavsif]
const GIFT_THEMES = [
  ['salom', 'Salomlashuv', 'smile', "Salom bering, alik oling, rahmat ayting"],
  ['bayram', 'Bayramlar', 'gift', "Tug'ilgan kun, yutuq va tabriklar uchun"],
  ['sevgi', 'Sevgi va do\'stlik', 'heart', "Yaqinlaringizga mehr"],
  ['dev', 'Dasturchi', 'code', "IT hamjamiyati uchun maxsus"],
  ['hayvon', 'Hayvonlar', 'star', "Sher, burgut, tulki va boshqalar"],
  ['taom', 'Taomlar', 'coin', "Osh, manti, tarvuz — o'zbekcha dasturxon"],
  ['uzb', "O'zbekiston", 'flag', "Vatanimiz ramzlari"],
  ['kosmos', 'Kosmos', 'globe', "Sayyoralar, yulduzlar, galaktika"],
  ['sport', 'Sport', 'trophy2', "G'alaba va chempionlar"],
  ['musiqa', 'Musiqa', 'music', "Ohang va kayfiyat"],
  ['islom', 'Islomiy', 'moon', "Ramazon, hayit va duolar"],
  ['tabiat', 'Tabiat', 'sun', "Gullar, daraxtlar, fasllar"],
  ['hashamat', 'Hashamat', 'crown', "Qimmatbaho va noyob"],
  ['vip', 'VIP kolleksiya', 'sparkles', "Cheklangan sonda — tugasa qayta chiqmaydi"]
];
// [kalit, nomi, model, bazaviy narx (VC)]
const GIFT_MOTIFS = {
  salom: [['qol', "Qo'l silkitish", '1f44b', 3], ['quchoq', 'Quchoq', '1fac2', 4], ['gullar', 'Gul dastasi', '1f490', 5], ['choy', 'Bir piyola choy', '1fad6', 3], ['non', 'Issiq non', '1fad3', 3], ['tabassum', 'Tabassum', '1f60a', 2], ['qarsak', 'Olqish', '1f44f', 3], ['yurak_qol', 'Mehr', '1faf6', 4]],
  bayram: [['sovga', "Sovg'a qutisi", '1f381', 4], ['tort', "Tug'ilgan kun torti", '1f382', 5], ['shar', 'Havo shari', '1f388', 3], ['mushak', 'Mushakbozlik', '1f386', 6], ['hlopushka', 'Bayram!', '1f389', 4], ['archa', 'Archa', '1f384', 5], ['konfetti', 'Konfetti', '1f38a', 4], ['xursand', 'Bayram kayfiyati', '1f973', 4], ['yulduzcha', 'Uchqun', '1f387', 5]],
  sevgi: [['yurak', 'Qizil yurak', '2764', 4], ['yaltiroq', 'Yaltiroq yurak', '1f496', 6], ['lenta', 'Lentali yurak', '1f49d', 7], ['atirgul', 'Atirgul', '1f339', 6], ['uzuk', 'Uzuk', '1f48d', 12], ['xat', 'Sevgi maktubi', '1f48c', 5], ['ayiqcha', 'Ayiqcha', '1f9f8', 7], ['mehr', 'Mehribon', '1f970', 4], ['yurak_alanga', 'Yonayotgan yurak', '2764-fe0f-200d-1f525', 8]],
  dev: [['noutbuk', 'Noutbuk', '1f4bb', 6], ['robot', 'Robot', '1f916', 6], ['raketa', 'Deploy raketasi', '1f680', 8], ['bag', 'Bag topildi', '1f41b', 3], ['kofe', 'Kofe', '2615', 3], ['miya', 'Katta miya', '1f9e0', 7], ['klaviatura', 'Klaviatura', '2328', 5], ['joystik', 'Joystik', '1f579', 5], ['disk', 'Floppy disk', '1f4be', 4], ['sputnik', 'Sun\'iy yo\'ldosh', '1f6f0', 8]],
  hayvon: [['sher', 'Sher', '1f981', 8], ['burgut', 'Burgut', '1f985', 8], ['tulki', 'Tulki', '1f98a', 6], ['panda', 'Panda', '1f43c', 6], ['ot', 'Arg\'umoq', '1f40e', 8], ['yolqin', 'Yolqinshox', '1f984', 10], ['yolbars', "Yo'lbars", '1f42f', 8], ['boyqush', 'Boyqush', '1f989', 6], ['kit', 'Kit', '1f40b', 7], ['kapalak', 'Kapalak', '1f98b', 5]],
  taom: [['osh', 'Osh', '1f35b', 6], ['manti', 'Manti', '1f95f', 5], ['tarvuz', 'Tarvuz', '1f349', 4], ['uzum', 'Uzum', '1f347', 4], ['shirinlik', 'Pirojnoe', '1f370', 4], ['donut', 'Donut', '1f369', 3], ['konfet', 'Konfet', '1f36d', 3], ['olcha', 'Olcha', '1f352', 3], ['quymoq', "Quymoq", '1f95e', 4], ['anor', 'Anor', '1f34e', 4]],
  uzb: [['bayroq', "O'zbekiston bayrog'i", '1f1fa-1f1ff', 8], ['masjid', 'Registon', '1f54c', 10], ['tuya', 'Karvon tuyasi', '1f42a', 7], ['kosa', 'Lagan', '1f3fa', 6], ['lola', 'Lola', '1f337', 5], ['tog', "Chimyon tog'i", '1f3d4', 7], ['tong', 'Vatan tongi', '1f305', 6], ['paxta', 'Oq oltin', '1f9f6', 6]],
  kosmos: [['saturn', 'Saturn', '1fa90', 8], ['galaktika', "Somon yo'li", '1f30c', 9], ['hilol', 'Hilol', '1f319', 6], ['yulduz', 'Yulduz', '2b50', 5], ['meteor', 'Uchar yulduz', '1f320', 7], ['nlo', 'NLO', '1f6f8', 8], ['yer', 'Yer sayyorasi', '1f30d', 7], ['kometa', 'Kometa', '2604', 8], ['kosmonavt', 'Kosmonavt', '1f9d1-200d-1f680', 10]],
  sport: [['futbol', "To'p", '26bd', 5], ['basketbol', 'Basketbol', '1f3c0', 5], ['kubok', 'Kubok', '1f3c6', 10], ['medal', 'Oltin medal', '1f947', 9], ['boks', "Boks qo'lqopi", '1f94a', 6], ['shaxmat', 'Shaxmat', '265f', 6], ['tennis', 'Tennis', '1f3be', 5], ['nishon', "O'nlik", '1f3af', 6], ['kurash', 'Kurash', '1f93c', 7]],
  musiqa: [['gitara', 'Gitara', '1f3b8', 6], ['pianino', 'Pianino', '1f3b9', 7], ['naushnik', 'Naushnik', '1f3a7', 5], ['mikrofon', 'Mikrofon', '1f3a4', 5], ['doira', 'Doira', '1f941', 6], ['skripka', 'Skripka', '1f3bb', 7], ['saksofon', 'Saksofon', '1f3b7', 7], ['nota', 'Ohang', '1f3b6', 4], ['radio', 'Radio', '1f4fb', 5]],
  islom: [['hilol_yulduz', 'Hilol va yulduz', 'pe:islam_crescentStar_gold', 8], ['masjid2', 'Masjid', 'pe:islam_mosque_greengold', 10], ['kaaba', "Ka'ba", 'pe:islam_kaaba_silver', 14], ['fonar', 'Ramazon fonari', 'pe:islam_lantern_teal', 9], ['tasbeh', 'Tasbeh', 'pe:islam_beads_forest', 7], ['kitob', 'Muqaddas kitob', 'pe:islam_book_cobalt', 12], ['xurmo', 'Xurmo', 'pe:islam_dates_emerald', 6], ['ibriq', 'Obdasta', 'pe:islam_ibriq_greengold', 7], ['palma', 'Palma', 'pe:islam_palm_gold', 7], ['gumbaz', 'Gumbaz', 'pe:islam_dome_blackgold', 10]],
  tabiat: [['sakura', 'Sakura', '1f338', 4], ['kungaboqar', 'Kungaboqar', '1f33b', 4], ['beda', "To'rt bargli beda", '1f340', 6], ['kamalak', 'Kamalak', '1f308', 5], ['tolqin', "To'lqin", '1f30a', 5], ['daraxt', 'Chinor', '1f333', 5], ['kaktus', 'Kaktus', '1f335', 3], ['qor', 'Qor uchqunlari', '2744', 5], ['barg', 'Kuz bargi', '1f341', 4], ['gul', 'Gibiskus', '1f33a', 4]],
  hashamat: [['olmos', 'Olmos', '1f48e', 15], ['toj', 'Toj', '1f451', 18], ['xazina', 'Xazina', '1f4b0', 14], ['soat', 'Shveytsar soati', '231a', 16], ['poyga', 'Poyga mashinasi', '1f3ce', 20], ['samolyot', 'Shaxsiy samolyot', '1f6e9', 24], ['qasr', 'Qasr', '1f3f0', 22], ['kalit', 'Oltin kalit', '1f5dd', 12], ['yakht', 'Yaxta', '1f6e5', 22], ['qilich', 'Shoh qilichi', 'pe:premium_sword_gold', 18]]
};
// Fonlar: [kalit, nomi, och, asosiy, to'q, narx koeffitsienti, naqsh]
const GIFT_BACKDROPS = [
  ['klassik', 'Klassik', '#56607a', '#262c3b', '#0e1118', 1, 'dot'],
  ['osmon', 'Osmon', '#8fd0ff', '#2f7bf0', '#0c2f8a', 1.5, 'star'],
  ['zumrad', 'Zumrad', '#7cf5c0', '#13a866', '#05472b', 2.2, 'leaf'],
  ['atirgul', 'Atirgul', '#ffc2dc', '#e84a8d', '#7a0f3f', 3, 'heart'],
  ['ametist', 'Ametist', '#dcc3ff', '#8a52f0', '#34127a', 4.5, 'gem'],
  ['shafaq', 'Shafaq', '#ffd59a', '#ff7a33', '#8a1f0a', 7, 'sun'],
  ['tun', 'Tungi osmon', '#7e8cff', '#2c2f86', '#06071f', 12, 'moon'],
  ['oltin', 'Oltin', '#fff1b8', '#e8ac22', '#7a4a00', 22, 'crown'],
  ['obsidian', 'Obsidian', '#6c6c78', '#1a1a20', '#000000', 40, 'spark']
];
const GIFT_BD_MAP = Object.fromEntries(GIFT_BACKDROPS.map(b => [b[0], b]));
// VIP: Forum'ning animatsion afsonaviy emojilari, cheklangan nusxada
// [kalit, nomi, model, narx, nusxa soni, fon]
const GIFT_VIP = [
  ['phoenix', 'Feniks', 'pe:phoenix', 25000, 50, 'shafaq'], ['galaxy', 'Galaktika qalbi', 'pe:galaxy', 20000, 75, 'tun'],
  ['aurora', 'Aurora', 'pe:aurora', 18000, 100, 'zumrad'], ['frostfire', 'Muz va olov', 'pe:frostfire', 16000, 100, 'osmon'],
  ['void', 'Bo\'shliq', 'pe:void', 15000, 120, 'obsidian'], ['l_lion', 'Oltin sher', 'pe:legend_lion_gold', 12000, 150, 'oltin'],
  ['l_eagle', 'Qora oltin burgut', 'pe:legend_eagle_blackgold', 11000, 150, 'obsidian'], ['l_crescent', 'Shohona hilol', 'pe:legend_crescentStar_royal', 10000, 200, 'ametist'],
  ['l_planet', 'Oltin sayyora', 'pe:legend_planet_gold', 9000, 200, 'oltin'], ['l_gem', 'Muz olmosi', 'pe:legend_gem_ice', 8000, 250, 'osmon'],
  ['l_star', 'Zumrad yulduz', 'pe:legend_star_emerald', 7000, 300, 'zumrad'], ['l_flame', 'Lava alangasi', 'pe:legend_flame_lava', 6500, 300, 'shafaq'],
  ['l_orb', 'Oltin sfera', 'pe:legend_orb_gold', 6000, 400, 'oltin'], ['l_sun', 'Tungi quyosh', 'pe:legend_sun_night', 5500, 400, 'tun'],
  ['l_rosette', 'Kobalt naqsh', 'pe:legend_rosette_cobalt', 5000, 500, 'osmon'], ['l_bolt', 'Moviy chaqmoq', 'pe:legend_bolt_teal', 4500, 500, 'zumrad'],
  ['l_hex', 'Qirmizi olti qirra', 'pe:legend_hexagon_crimson', 4000, 600, 'atirgul'], ['l_lion2', 'Tungi sher', 'pe:legend_lion_night', 4000, 600, 'tun'],
  ['l_eagle2', 'Olov burguti', 'pe:legend_eagle_fire', 3800, 700, 'shafaq'], ['l_star2', 'Shohona yulduz', 'pe:legend_star_royal', 3600, 700, 'ametist'],
  ['l_crescent2', 'Zumrad hilol', 'pe:legend_crescentStar_teal', 3500, 800, 'zumrad'],
  ['l_gem2', 'Shohona olmos', 'pe:legend_gem_royal', 3400, 800, 'ametist'], ['l_planet2', 'Muz sayyora', 'pe:legend_planet_ice', 3300, 900, 'osmon'],
  ['l_orb2', 'Zumrad sfera', 'pe:legend_orb_emerald', 3200, 900, 'zumrad'], ['l_flame2', 'Oltin alanga', 'pe:legend_flame_gold', 3100, 1000, 'oltin'],
  ['l_sun2', 'Olovli quyosh', 'pe:legend_sun_fire', 3000, 1000, 'shafaq'], ['crown_g', 'Oltin toj', 'pe:premium_crown_gold', 3000, 1000, 'oltin'],
  ['crown_b', 'Qora toj', 'pe:premium_crown_blackgold', 3000, 1000, 'obsidian'], ['trophy_b', 'Chempion kubogi', 'pe:premium_trophy_bluegold', 3000, 1000, 'osmon'],
  ['diamond', 'Brilliant', 'pe:diamond', 3000, 1000, 'ametist']
];
// Maxsus kartalar (salomlashuv)
const GIFT_SPECIAL = [
  { id: 'salom', name: 'Assalomu alaykum', theme: 'salom', model: 'card:salom', price: 2, bd: 'zumrad', tier: 'common', desc: "Salom berish — sunnat, alik olish — farz. Qabul qilgan odam bir bosishda bepul alik qaytara oladi." },
  { id: 'alik', name: 'Va alaykum assalom', theme: 'salom', model: 'card:alik', price: 0, bd: 'osmon', tier: 'common', reply: 'salom', desc: "Faqat “Assalomu alaykum” sovg'asiga javoban — bepul.", hidden: true },
  { id: 'rahmat', name: 'Rahmat!', theme: 'salom', model: 'card:rahmat', price: 3, bd: 'shafaq', tier: 'common', desc: 'Minnatdorchilik bildiring' },
  { id: 'tabrik', name: 'Tabriklayman!', theme: 'bayram', model: 'card:tabrik', price: 5, bd: 'ametist', tier: 'common', desc: 'Har qanday yutuq uchun' },
  { id: 'ramazon', name: 'Ramazon muborak', theme: 'islom', model: 'card:ramazon', price: 6, bd: 'tun', tier: 'rare', desc: 'Muborak oy tabrigi' },
  { id: 'hayit', name: 'Hayit muborak', theme: 'islom', model: 'card:hayit', price: 6, bd: 'oltin', tier: 'rare', desc: 'Iyd tabrigi' },
  { id: 'omad', name: 'Omad!', theme: 'salom', model: 'card:omad', price: 3, bd: 'zumrad', tier: 'common', desc: 'Imtihon, ish, loyiha oldidan' },
  { id: 'kod_ishladi', name: 'Kod ishladi!', theme: 'dev', model: 'card:kod', price: 5, bd: 'tun', tier: 'common', desc: 'Birinchi urinishda ishlagan kod sharafiga' }
];
const GIFT_CARD_TEXT = {
  salom: ['Assalomu', 'alaykum'], alik: ['Va alaykum', 'assalom'], rahmat: ['Katta', 'rahmat!'], tabrik: ['Tabrik-', 'layman!'],
  ramazon: ['Ramazon', 'muborak'], hayit: ['Hayit', 'muborak'], omad: ['Omad', 'yor bo\'lsin'], kod: ['Kod', 'ishladi!']
};
function niceVc(v) {
  if (v < 10) return Math.max(1, Math.round(v));
  if (v < 100) return Math.round(v / 5) * 5;
  if (v < 1000) return Math.round(v / 10) * 10;
  return Math.round(v / 50) * 50;
}
function tierOf(price) { return price >= 3000 ? 'vip' : price >= 300 ? 'legend' : price >= 80 ? 'epic' : price >= 25 ? 'rare' : 'common'; }

/* katalogni yig'ish */
const GIFTS = [];
GIFT_SPECIAL.forEach(g => GIFTS.push({ ...g, supply: 0 }));
GIFT_THEMES.forEach(([th]) => {
  (GIFT_MOTIFS[th] || []).forEach(([key, name, model, base]) => {
    GIFT_BACKDROPS.forEach(([bd, bdName, , , , mult]) => {
      const price = niceVc(base * mult);
      GIFTS.push({ id: `${th}.${key}.${bd}`, name, sub: bdName, theme: th, model, bd, price, tier: tierOf(price), supply: 0 });
    });
  });
});
GIFT_VIP.forEach(([key, name, model, price, supply, bd]) => GIFTS.push({ id: 'vip.' + key, name, sub: `${supply} dona`, theme: 'vip', model, bd, price, tier: 'vip', supply }));
const GIFT_MAP = Object.fromEntries(GIFTS.map(g => [g.id, g]));
// almashtirish (VC ga qaytarish) va kolleksiyaga yangilash narxlari
function giftConv(g) { return g.price ? Math.floor(g.price * (g.tier === 'vip' ? 0.85 : 0.7)) : 0; }
function giftUpg(g) { return g.price ? Math.max(10, niceVc(g.price * 0.3)) : 25; }

/* Kolleksion (yangilangan) sovg'a atributlari: noyob fon + naqsh, foiz bilan */
const UP_BACKDROPS = [
  ['Sapfir tuni', '#9db4ff', '#2440c8', '#060c3a', 12], ['Zumrad vodiy', '#a5ffd6', '#0fa86b', '#02301e', 12], ['Qizil shafaq', '#ffc0a8', '#e8452c', '#4a0700', 11],
  ['Lavanda', '#efdcff', '#9a6af2', '#2b1066', 10], ['Muz', '#e9fbff', '#5ad1ef', '#0c4f6b', 9], ['Mis', '#ffd3a6', '#c06a2b', '#3d1a05', 8],
  ['Kumush', '#ffffff', '#aab3c5', '#3d4252', 7], ['Pushti marvarid', '#fff0f6', '#f08ab8', '#6e1440', 6], ['Moviy marjon', '#c8fff5', '#14b8a6', '#063f39', 6],
  ['Oltin quyosh', '#fff5c2', '#f2b51c', '#6b3f00', 4], ['Qora oltin', '#ffe9a8', '#2a2416', '#000000', 3], ['Shimoliy yog\'du', '#b3fff0', '#3d8bff', '#3b0a6e', 2.5],
  ['Platina', '#ffffff', '#d6dbe6', '#6f7686', 2], ['Qon yoquti', '#ffb3c0', '#b00025', '#2e0008', 1.5], ['Galaktika', '#f0c8ff', '#5b2fc0', '#040014', 1]
];
const UP_SYMBOLS = [
  ['Yulduz', 'star', 14], ['Yurak', 'heart', 13], ['Olmos', 'gem', 12], ['Hilol', 'moon', 11], ['Uchqun', 'spark', 10], ['Toj', 'crown', 8],
  ['Barg', 'leaf', 8], ['Quyosh', 'sun', 7], ['Nuqta', 'dot', 7], ['Chaqmoq', 'bolt', 4], ['Sakkiz yulduz', 'star8', 3], ['Kalit', 'key', 2], ['Cheksizlik', 'inf', 1]
];
function giftHash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function pickWeighted(list, wIdx, seed) {
  const tot = list.reduce((a, x) => a + x[wIdx], 0); let r = (seed % 100000) / 100000 * tot;
  for (const x of list) { r -= x[wIdx]; if (r <= 0) return x; } return list[list.length - 1];
}
function upAttrs(iid) {
  const h1 = giftHash(iid + ':bd'), h2 = giftHash(iid + ':sym');
  const bd = pickWeighted(UP_BACKDROPS, 4, h1), sym = pickWeighted(UP_SYMBOLS, 2, h2);
  const tb = UP_BACKDROPS.reduce((a, x) => a + x[4], 0), ts = UP_SYMBOLS.reduce((a, x) => a + x[2], 0);
  return { bd: { name: bd[0], c: [bd[1], bd[2], bd[3]], pct: +(bd[4] / tb * 100).toFixed(1) }, sym: { name: sym[0], k: sym[1], pct: +(sym[2] / ts * 100).toFixed(1) } };
}
