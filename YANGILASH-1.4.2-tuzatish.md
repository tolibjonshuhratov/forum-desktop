# Forum 1.4.2 — ro'yxatdan o'tish tuzatildi

## Nima tuzatildi
- Yangi akkaunt ochishda "Firestore transactions require all reads to be executed before all writes" xatosi chiqardi
  va akkaunt ochilmasdi. Endi to'g'ri ishlaydi.
- 2-qadamda "Akkaunt ochish" tugmasi siqilib qolardi ("unt o" ko'rinardi). Endi to'liq ko'rinadi.

## Nima qilasiz (faqat 1 qadam)
1. Zip'ni oching → `Forum` papkasining ICHIGA kiring → hammasini belgilang.
2. GitHub Desktop'dagi `forum-desktop` papkasiga tashlang → **Replace**.
3. Summary: `Ro'yxatdan o'tish tuzatildi` → **Commit to main** → **Push origin**.

Firestore Rules o'zgarmadi — tegmang. Reliz ham shart emas.
2–3 daqiqadan keyin ilovalar o'zi yangilanadi.

Xato chiqqan odam o'sha username va email bilan qaytadan ro'yxatdan o'tishi mumkin —
xato bo'lganda akkaunt saqlanmagan.
