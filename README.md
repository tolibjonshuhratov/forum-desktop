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

## Ilovada nimalar bor

- **Kirish / ro'yxatdan o'tish:** ism, username, parol → 2-qadamda IT soha (15 ta: Frontend, Backend, AI/ML, Dizayn…) va daraja. LinkTalk akkaunti bilan ham kirsa bo'ladi.
- **Lenta (Threads uslubida):** "Siz uchun", "Obunalar", "Trend". Matn, 4 tagacha rasm (qo'yish, sudrab tashlash, Ctrl+V), havola oldindan ko'rinishi, #teglar, @eslatmalar, like, javoblar, saqlash, ulashish, tahrirlash. Video yo'q.
- **Chat (Telegram uslubida, LinkTalk bilan umumiy):** javob berish, tahrirlash (↑ tugma), reaksiyalar, rasm, ovozli xabar, yozmoqda…, ✓✓ o'qildi, onlayn holat, postni xabarda yuborish.
- **Bildirishnomalar:** yangi xabar, obunalaringiz posti (yoki hammaning), like/javob/obuna/eslatma — tizim bildirishnomasi + ovoz (Forum ovozi / tizim ovozi / o'chiq). Birinchi kirishda ruxsat so'raladi. Dock va taskbar'da o'qilmaganlar soni.
- **macOS menu bar / Windows tray:** Yangi post, Xabarlar (soni bilan), Faollik, Profil, Premium, "Bezovta qilmaslik", yangilanish tekshiruvi. Oynani yopsangiz ham fonda ishlaydi. Yuqori menyuda yorliqlar: ⌘N yangi post, ⌘K qidiruv, ⌘1–6 bo'limlar, ⌘, sozlamalar.
- **Profil:** animatsion fon, avatar halqasi, IT soha va daraja, bio, joylashuv, sayt, ko'nikmalar, obunachilar ro'yxati, umumiy tanishlar, postlar / rasmlar / saqlanganlar, to'ldirish foizi.
- **Premium (alohida sahifa):** 600 ta emoji (6 toifa, jumladan Islomiy), 500 ta fon (100 tasi bepul klassik), 100 ta ism effekti, 100 ta avatar halqasi, jonli ko'rinish (sotib olishdan oldin sinab ko'rish), taqqoslash jadvali. Premium faol paytida qayta sotib olish yopiq (ikki marta to'lov yo'q). Kimningdir emojisi yoki galochkasini bosish — Premium haqida oyna va "Premium olish" tugmasi.
- **Admin panel** (`tolibjon` akkaunti): statistika, VC berish/olish, galochka berish/olish, post yozishni cheklash, foydalanuvchi postlarini o'chirish, istalgan postni tahrirlash/o'chirish. Premiumni bevosita bermaydi — foydalanuvchi uni VC evaziga o'zi oladi. Forum admin panelida chatlar ko'rinmaydi.
- **Sozlamalar:** qorong'i/yorug'/tizim mavzusi, matn o'lchami, bildirishnoma va ovoz, kompyuter yonganda ishga tushish, trayda qolish, parolni o'zgartirish.
- **Havolalar:** `forum://u/username`, `forum://post/ID` — ilovani to'g'ridan-to'g'ri shu sahifada ochadi.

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
