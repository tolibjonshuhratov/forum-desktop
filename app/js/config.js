/* =====================================================================
   Forum — sozlamalar. LinkTalk bilan BIR XIL Firebase loyihasi ishlatiladi,
   shuning uchun LinkTalk akkauntlari Forum'da ham ishlaydi (va aksincha).
   ===================================================================== */
const FORUM_CONFIG = {
  firebase: {
    apiKey: "AIzaSyCPDsh27QOye55qERjpAYzShxxNPDsXonY",
    authDomain: "linktalk-f4c78.firebaseapp.com",
    projectId: "linktalk-f4c78",
    appId: "1:381909269225:web:a575433340185a0fd7ce78"
  },
  // Rasmlar Supabase Storage'da saqlanadi (LinkTalk bilan bir xil bucket)
  supabaseUrl: "https://sjaupawiirzzxjmdxnqb.supabase.co",
  supabaseKey: "sb_publishable_yHauT7tgGRQMBLsW01WVsQ_WeJDjjPh",
  supabaseBucket: "linktalk",

  emailSuffix: "@linktalk.app",          // username -> email (LinkTalk bilan mos)
  adminEmail: "tolibjon@linktalk.app",   // admin akkaunt
  idPrefix: "F",                          // yangi foydalanuvchi ID: F100123

  // Premium narxlari (firestore.rules da ham shu qiymatlar)
  plans: [
    { key: 'week',  title: '1 hafta', days: 7,   price: 100,  sub: "Sinab ko'rish" },
    { key: 'month', title: '1 oy',    days: 30,  price: 500,  sub: 'Eng ommabop', hot: true },
    { key: 'year',  title: '1 yil',   days: 365, price: 6000, sub: '2 oy bepul' }
  ],
  verifiedAtFollowers: 100000,
  postMaxLen: 1000,
  postMaxImages: 4
};
