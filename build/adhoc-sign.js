/* Apple Developer sertifikati bo'lmasa, macOS ilovani "ad-hoc" imzolaydi.
   Busiz Apple Silicon (M1/M2/M3/M4) Mac'larda ilova "shikastlangan" deb ochilmaydi.
   Agar CSC_LINK (haqiqiy sertifikat) berilgan bo'lsa, bu skript hech narsa qilmaydi. */
const { execSync } = require('child_process');
const path = require('path');

exports.default = async function (context) {
  if (context.electronPlatformName !== 'darwin') return;
  if (process.env.CSC_LINK) return; // haqiqiy imzo ishlatilmoqda
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  console.log('  • ad-hoc imzolash:', app);
  execSync(`codesign --force --deep --sign - "${app}"`, { stdio: 'inherit' });
};
