# Forum — Windows va macOS uchun desktop ilova

Forum — IT hamjamiyati uchun desktop ilova. U **LinkTalk bilan bir xil Firebase loyihasidan** foydalanadi, shuning uchun akkauntlar, obunalar, chatlar va Premium ikkalasida umumiy.

| Papka | Ichida nima bor |
|---|---|
| `electron/` | Ilovaning asosiy jarayoni: oyna, macOS menu bar / Windows tray, bildirishnomalar, yangilanish tekshiruvi |
| `app/` | Ilovaning o'zi (HTML/CSS/JS): lenta, chat, profil, premium, admin, sozlamalar |
| `build/` | Ikonkalar, DMG oynasi foni, macOS imzolash sozlamalari |
| `website/` | Yuklab olish sayti (Netlify / GitHub Pages / Vercel'ga joylanadi) |
| `.github/workflows/release.yml` | GitHub `.exe` va `.dmg` ni avtomatik yig'adi |
| `firestore.rules` | Yangi xavfsizlik qoidalari (Forum + LinkTalk uchun) |

---

## 1-qadam. Firestore qoidalarini yangilang (MAJBURIY)

Firebase Console → **Firestore Database → Rules** → `firestore.rules` faylining **butun** matnini nusxalab qo'ying → **Publish**.

Busiz postlar, like, bildirishnomalar va premium fonlar ishlamaydi ("Ruxsat yo'q" xatosi chiqadi). LinkTalk sayti ham bu qoidalar bilan ishlayveradi.

## 2-qadam. GitHub'ga yuklang

1. GitHub'da yangi repozitoriya oching, masalan `forum-desktop` (Private bo'lsa ham bo'ladi, lekin unda relizlar ham private bo'ladi — **saytdan yuklab olish uchun Public qiling**).
2. Ikki joyga repozitoriya nomini yozing:
   - `electron/config.js` → `GITHUB_REPO: 'sizning_username/forum-desktop'` va `SITE_URL` (sayt manzili)
   - `website/config.js` → `GITHUB_REPO: 'sizning_username/forum-desktop'`
3. Kompyuteringizda shu papkada:

```bash
git init
```

```bash
git add .
```

```bash
git commit -m "Forum desktop"
```

```bash
git branch -M main
```

```bash
git remote add origin https://github.com/SIZNING_USERNAME/forum-desktop.git
```

```bash
git push -u origin main
```

## 3-qadam. `.exe` va `.dmg` ni yig'ish (GitHub Actions)

Reliz chiqarish uchun **versiya tegi** yuboring:

```bash
git tag v1.0.0
```

```bash
git push origin v1.0.0
```

So'ng GitHub'da **Actions** bo'limini oching — "Build & Release" ishga tushadi (~8–12 daqiqa). Tugagach **Releases** bo'limida paydo bo'ladi:

- `Forum-Setup.exe` — Windows o'rnatgich (Next → Install, ish stoli va Start menyu yorlig'i bilan)
- `Forum-mac.dmg` — macOS (Apple Silicon M1–M4 va Intel uchun bitta fayl). Ochilganda chiroyli oyna chiqadi: ikonkani **Applications** papkasiga sudrab tashlanadi.

Sayt tugmalari avtomatik eng so'nggi relizga ulanadi:
`https://github.com/USERNAME/forum-desktop/releases/latest/download/Forum-Setup.exe`

**Yangi versiya:** `package.json` ni o'zgartirish shart emas — teg nomidan olinadi. Shunchaki `v1.0.1`, `v1.1.0` … tegini yuboring. Ilova yangi versiya chiqqanini o'zi tekshirib, foydalanuvchiga bildirishnoma beradi.

**Sinov uchun (reliz yaratmasdan):** Actions → Build & Release → **Run workflow**. Fayllar shu ishga tushirishning **Artifacts** bo'limida bo'ladi.

## 4-qadam. Saytni joylang

`website/` papkasini istalgan statik hostingga yuklang:
- **Netlify:** app.netlify.com → Add new site → Deploy manually → `website` papkasini sudrab tashlang.
- **GitHub Pages:** repozitoriya Settings → Pages → Branch `main`, papka `/website` (yoki alohida repo).

Sayt foydalanuvchi tizimini aniqlaydi (Windows/Mac), to'g'ri faylni taklif qiladi, versiya va hajmni GitHub'dan oladi, o'rnatish qadamlarini (Mac uchun "Applications'ga torting" animatsiyasi bilan) ko'rsatadi.

---

## macOS haqida muhim

Apple Developer hisobi (yiliga $99) bo'lmasa, ilova "ad-hoc" imzolanadi (`build/adhoc-sign.js`). Birinchi ochishda foydalanuvchi:
**Applications → Forum ustida o'ng tugma → Open → Open** (macOS 15+: System Settings → Privacy & Security → **Open Anyway**).
Agar "damaged" desa: `xattr -cr /Applications/Forum.app` (sayt buni tushuntiradi).

Apple Developer hisobingiz bo'lsa — repozitoriya **Settings → Secrets and variables → Actions** ga qo'shing, shunda ilova to'liq imzolanadi va ogohlantirish chiqmaydi:

| Secret | Qiymati |
|---|---|
| `MAC_CERT_P12_BASE64` | "Developer ID Application" sertifikati (.p12) base64 ko'rinishida |
| `MAC_CERT_PASSWORD` | .p12 paroli |
| `APPLE_ID` | Apple ID email |
| `APPLE_APP_PASSWORD` | appleid.apple.com dagi app-specific parol |
| `APPLE_TEAM_ID` | 10 belgili Team ID |

Windows'da imzosiz `.exe` uchun SmartScreen "More info → Run anyway" deydi — bu normal.

---

## Kompyuterda ishga tushirish (dasturchi uchun)

Node.js 20+ kerak.

```bash
npm install
```

```bash
npm start
```

`npm run dev` — DevTools bilan. Lokal yig'ish: Mac'da `npm run dist:mac`, Windows'da `npm run dist:win` (natija `dist/` da).

---

## Ilovada nimalar bor (v1.3)

- **Kirish / ro'yxatdan o'tish:** ism, username, parol → IT soha (15 ta) va daraja.
- **Lenta (Threads uslubida):** "Siz uchun", "Obunalar", "Trend". Matn, 4 tagacha rasm, havolalar (to'liq `https://` manzil bosiladigan bo'ladi), rangli **kod bloklari** (```` ```js ```` … ```` ``` ````, "Nusxalash" tugmasi), `inline kod`, **so'rovnomalar**, **iqtibos bilan ulashish**, **mavzular** (Frontend, Backend, AI…), #teglar. `@eslatma` faqat bunday foydalanuvchi haqiqatan mavjud bo'lsa ajratib ko'rsatiladi.
- **Chat va guruhlar (Telegram uslubida):** o'ng tugma menyusi (reaksiya, javob, nusxalash, tahrirlash, yuborish, mahkamlash, o'chirish), ikki marta bosish — javob, to'lqinli **ovozli xabarlar** (1x/1.5x/2x, o'tkazish), videolar ixcham ko'rinishda, **guruhlar** (egasi, adminlar, a'zo qo'shish/chiqarish, chiqib ketish, egalikni topshirish), mahkamlangan xabar.
- **Qo'ng'iroqlar:** ovozli va video qo'ng'iroq, mikrofon/kamera yoqish-o'chirish, **ekran yoki oynani ulashish**, kichik oyna rejimi, qo'ng'iroq tarixi chatda.
- **Arena (kod mashqi):** test, "nima chiqadi?" va real kod masalalari (JavaScript / Python — kompyuterning o'zida xavfsiz ishga tushadi), 4 daraja, urinishlar soni, reyting. **Qiyin va ekspert masalalar — 5 VC.** Javoblar Firestore qoidalarida tekshiriladi — aldab VC olib bo'lmaydi.
- **Musobaqalar:** admin xohlagan paytda ochadi (vaqt, masalalar, sovrinlar). O'ng panelda Premium kartasi ostida ko'rinadi, jonli reyting, admin g'oliblarga bir tugma bilan VC beradi.
- **Premium:** 900 ta emoji (klassik, premium, afsonaviy, islomiy, **hayvonlar**, **gerblar**, **bayroqlar**, kayfiyat, dasturchi), 500 ta fon, 100 ism effekti, 100 avatar halqasi. Emoji, fon, effekt va halqa **rangini o'zingiz tanlaysiz**. Har bo'lim "Hammasini ko'rsatish / Kamroq" bilan yig'iladi.
- **Profil:** "Ishga ochiq / Frilans / Xodim qidiryapman / Band" holati, Telegram, ko'nikmalar, animatsion fon.
- **Yordam markazi:** ilovada (Sozlamalar → Yordam markazi) va saytda (`support.html`, akkauntsiz ham). Bloklangan foydalanuvchiga ilovada banner va murojaat tugmasi ko'rinadi.
- **Admin panel** (`tolibjon`): VC berish va **olish**, galochka, cheklash, postlar, **Arena masalalari** (qo'shish/tahrirlash/o'chirish, boshlang'ich 39 ta masalani bir tugmada yuklash), **musobaqalar**, **murojaatlarga javob**. Admin uchun barcha Premium imkoniyatlari bepul.
- **Bildirishnomalar, macOS menu bar / Windows tray, avtomatik yangilanish** — avvalgidek.
- Emojilar hamma joyda Twemoji rasmlari bilan chiqadi — Windows va macOS'da bir xil ko'rinadi.

### v1.3 ni ishga tushirgandan keyin (admin)

1. Firebase Console → Firestore → Rules → yangi `firestore.rules` ni joylab **Publish**.
2. Ilovada Admin panel → **Arena** → "Boshlang'ich masalalarni yuklash".
3. Musobaqa kerak bo'lsa: Admin panel → **Musobaqa** → "Yangi musobaqa".

## Logo va ikonkalarni o'zgartirish

`app/assets/logo-mark.svg` ni almashtiring, so'ng (Playwright o'rnatilgan bo'lsa):

```bash
node scripts/gen-assets.js
```

Bu ilova ikonkasi, macOS menu bar ikonkasi, Windows tray, DMG foni va sayt rasmlarini qayta yaratadi. Windows `.ico` uchun: `convert build/icon-win-256.png -define icon:auto-resize=256,128,64,48,32,16 build/icon.ico`.

---

## Yangilanishlar qanday ishlaydi (v1.2.0 dan boshlab)

**Kichik o'zgarishlar (app/ papkasi: dizayn, emoji, fonlar, bo'limlar):**
GitHub Desktop'da Commit → Push qilasiz, xolos. Netlify saytni o'zi qayta yig'adi (`scripts/build-live.js`),
foydalanuvchilarning ilovasi 20 daqiqa ichida (yoki ochilganda) yangilikni o'zi yuklab, o'zi qo'llaydi.
Hech kim hech narsa o'rnatmaydi.

**Katta o'zgarishlar (electron/ papkasi: oyna, menu bar, bildirishnoma tizimi):**
`package.json` dagi `forum.minShell` ni yangi versiyaga oshiring, Push qiling va yangi Release (`v1.3.0` …) chiqaring.
Ilovalar yangi versiyani fonda yuklab oladi va "Yangilash" oynasini ko'rsatadi:
bosilganda Forum yopiladi, yangilanadi va o'zi qayta ochiladi (Windows va macOS).
