// Hook electron-builder `afterPack` : embarque l'icône dans l'exécutable packagé
// via rcedit directement (binaire fourni par le package npm `rcedit`, sans passer
// par le téléchargement de `winCodeSign` — voir electron-builder.yml pour le
// contexte : `signAndEditExecutable: false` désactive l'étape équivalente intégrée
// à electron-builder, qui échoue sur cette machine faute du mode développeur Windows
// activé (symlinks macOS internes à l'archive winCodeSign, sans rapport avec l'icône).
const path = require('path')

module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return

  const { rcedit } = await import('rcedit')
  const exeName = `${context.packager.appInfo.productFilename}.exe`
  const exePath = path.join(context.appOutDir, exeName)
  const iconPath = path.join(__dirname, '..', 'build', 'icon.ico')

  await rcedit(exePath, { icon: iconPath })
  console.log(`[afterPack] Icône embarquée dans ${exePath}`)
}
