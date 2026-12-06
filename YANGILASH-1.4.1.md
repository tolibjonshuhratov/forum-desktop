# Forum 1.4.1 — tuzatish yo'riqnomasi

Bu zip ichida loyihaning HAMMA fayllari bor (to'liq va toza nusxa).
Uni chala yoki bo'lib-bo'lib qo'ymang — har doim butunligicha qo'ying.

## 1-qadam. GitHub Desktop'ni tuzatish (yangi toza nusxa olish)
Eski papkada `.git` yo'qolgan, shuning uchun GitHub Desktop uni tanimayapti. Uni tuzatmaymiz — yangisini olamiz:

1. GitHub Desktop'da qizil xato chiqqan repoda **Remove** tugmasini bosing (fayllar o'chmaydi, faqat ro'yxatdan olinadi).
2. Tepada **File → Clone repository…** ni bosing.
3. **GitHub.com** bo'limidan `tolibjonshuhratov/forum-desktop` ni tanlang.
4. **Local path** ga yangi joy yozing, masalan: `Documents/forum-desktop-yangi`.
5. **Clone** ni bosing va tugashini kuting.

## 2-qadam. Fayllarni qo'yish
1. `Forum-1.4.1-toliq.zip` ni oching. Ichida `Forum` papkasi chiqadi.
2. `Forum` papkasining ICHIGA kiring va hamma narsani belgilang (Cmd+A).
3. Ularni 1-qadamda yaratilgan `forum-desktop-yangi` papkasiga sudrab tashlang.
4. Mac so'rasa — **Replace (Almashtirish)** ni tanlang (agar "Apply to all" katakchasi chiqsa — belgilang).

Eslatma: `forum-desktop-yangi` papkasidagi yashirin `.git` papkasiga tegmang — u zip ichida yo'q, shuning uchun o'zi saqlanib qoladi.

## 3-qadam. Firestore qoidalari (Rules)
1. console.firebase.google.com → **linktalk-f4c78** → **Firestore Database** → **Rules**.
2. U yerdagi hamma matnni o'chiring.
3. Zip ichidagi `firestore.rules` faylini matn muharririda oching, hammasini nusxalab qo'ying.
4. **Publish** ni bosing.

## 4-qadam. GitHub'ga yuborish
1. GitHub Desktop'da chap tomonda o'zgargan fayllar ro'yxati chiqadi.
2. Pastdagi **Summary** maydoniga yozing: `Forum 1.4.1 tuzatish`.
3. **Commit to main** ni bosing.
4. Tepada **Push origin** ni bosing.

Netlify 1–3 daqiqada saytni va jonli yangilanishni o'zi yig'adi.

## 5-qadam. Ilovalar o'zi tuzaladimi?
Ha. Hech kim hech narsa yuklab olishi shart emas:
- Forum'ni to'liq yoping va qayta oching.
- 10–20 soniya kuting, keyin boshqa oynaga bosing yoki Forum'ni yana bir marta yopib-oching.
- Ilova to'g'ri ko'rinishga qaytadi.

## 6-qadam. Yangi reliz v1.4.1 (tavsiya etiladi, majburiy emas)
Bu reliz ilovaga himoya qo'shadi: kelajakda chala yangilanish chiqsa ham, ilova uni qabul qilmaydi.
1. github.com/tolibjonshuhratov/forum-desktop → **Releases** → **Draft a new release**.
2. **Choose a tag** ga `v1.4.1` yozing → **Create new tag**.
3. **Publish release** ni bosing.
4. Taxminan 15 daqiqada .exe va .dmg avtomatik qo'shiladi. Foydalanuvchilarning ilovasi uni o'zi yuklab, "Yangilash" taklif qiladi.

## Bu versiyada nima yangi
- Sovg'alar Telegram uslubida: har bir darajaning o'z effekti bor (Oddiy → Noyob → Epik → Afsonaviy → VIP).
- VIP sovg'alarda rasm chap tepada qolib ketish xatosi tuzatildi.
- Sotib olinganda katta tabrik effekti chiqadi (darajaga qarab kuchayadi).
- Chatdagi sovg'a xabari chiroyli kartochkaga aylandi.
- Sariq e'lon paneli endi to'g'ri joyda chiqadi.
- Himoya: chala fayllar push qilinsa, sayt eski (ishlayotgan) versiyani qoldiradi va ilovalar buzilmaydi.

## Windows: "This app can't run on your PC"
Rasmiy `Forum-Setup.exe` tekshirilgan — u to'g'ri 64-bit fayl.
64-bit Windows'da bu xato faqat .exe fayl buzilgan bo'lsa chiqadi: yuklab olish chala qolgan (0 KB yoki ~80 MB dan kichik), antivirus faylni buzgan, yoki fayl Telegram orqali yuborilganda chala kelgan.
Tuzatish:
1. Sozlamalar → Ilovalar → Forum → O'chirish (Uninstall).
2. Yuklab olishlar (Downloads) papkasidagi eski `Forum-Setup.exe` ni o'chiring.
3. Saytdan qayta yuklab oling. Fayl hajmi ~80 MB bo'lishi kerak.
4. Faylga o'ng tugma → Properties (Xususiyatlar) → pastda **Unblock** bo'lsa belgilang → OK.
5. Ikki marta bosib o'rnating. "Windows protected your PC" chiqsa: **More info → Run anyway**.

Qo'shimcha: v1.4.1 dan boshlab 32-bit kompyuterlar uchun `Forum-Setup_32bit.exe` ham bor. Sayt kerakli faylni o'zi tanlab beradi.
