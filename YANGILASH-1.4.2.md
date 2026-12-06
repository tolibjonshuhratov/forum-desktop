# Forum 1.4.2 — yo'riqnoma

## Bu versiyada nima yangi
- **Username'ni o'zgartirish.** Profil → Profilni tahrirlash → Username. Yozayotganda yashil — bo'sh, qizil — band yoki xato.
  Yozishmalar, obunachilar, postlar saqlanadi. Eski username ham egasiga band bo'lib qoladi (boshqa odam ololmaydi).
- **Ro'yxatdan o'tishda** username band yoki noto'g'ri bo'lsa — endi aniq qizil chiqadi (oldin har doim yashil chiqardi).
- **Bloklash kuchaydi.** Siz bloklagan odam sizni qidiruvda ham, profil orqali ham topa olmaydi.
- **Emojilar o'rniga o'zimizning SVG belgilar:** IT soha belgilari, medallar va boshqa joylar.
- **Yangi "Liquid Glass" dizayn** — butun ilova shaffof shisha uslubida. Sozlamalar → "Shisha dizayn" bilan o'chirsa bo'ladi.
- **Yangilanish tartibi:**
  - muhim yangilanish (yangi funksiya, tuzatish) — so'ramasdan o'zi o'rnatiladi;
  - faqat dizayn o'zgarsa — ilova "Yangilaysizmi?" deb so'raydi.
- **Windows himoyasi:** disk to'la bo'lsa yangilanish boshlanmaydi; o'rnatuvchi Forum to'liq yopilishini kutadi.

## 1-qadam. Firestore qoidalari (ALBATTA BIRINCHI)
1. console.firebase.google.com → **linktalk-f4c78** → **Firestore Database** → **Rules**.
2. Hamma matnni o'chiring.
3. Zip ichidagi `firestore.rules` faylini matn muharririda oching, hammasini nusxalab qo'ying.
4. **Publish** ni bosing.

## 2-qadam. GitHub'ga yuborish
1. Zip'ni oching → `Forum` papkasining ICHIGA kiring → hammasini belgilang (Cmd+A).
2. GitHub Desktop'dagi `forum-desktop` papkasiga sudrab tashlang → **Replace** (Apply to all).
3. GitHub Desktop: Summary'ga `Forum 1.4.2` deb yozing → **Commit to main** → **Push origin**.
4. 2–3 daqiqada Netlify saytni yangilaydi. Ilovalar yangi ko'rinishni o'zi oladi.

## 3-qadam. Reliz v1.4.2
1. github.com/tolibjonshuhratov/forum-desktop → **Releases** → **Draft a new release**.
2. **Choose a tag** → `v1.4.2` → **Create new tag** → **Publish release**.
3. 15–20 daqiqa kuting (Actions'da yashil ✓).

Reliz nima uchun kerak: yangi yangilanish tartibi (muhim — o'zi, dizayn — so'raydi) va Windows himoyalari
ilovaning "qobig'ida" turadi. Ular faqat reliz orqali yetib boradi.

## Keyingi yangilanishlarda turini qanday belgilash
`package.json` ichida:
```
"forum": { "updateType": "important", "updateNote": "qisqa izoh" }
```
- `"important"` — o'zi yangilanadi;
- `"design"` — foydalanuvchidan so'raydi.
Buni men har bir zip'da o'zim to'g'ri qo'yib beraman.
