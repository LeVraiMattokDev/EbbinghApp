import { Tray, Menu, nativeImage } from 'electron'
import { ICON_PNG_BASE64 } from './icon'
import { createMainWindow } from './window'
import { checkFichesDuesEtNotifier } from './notifications'

let tray: Tray | null = null

export function createTray(onQuit: () => void): Tray {
  if (tray) return tray

  const icon = nativeImage
    .createFromDataURL(`data:image/png;base64,${ICON_PNG_BASE64}`)
    .resize({ width: 16, height: 16 })

  tray = new Tray(icon)
  tray.setToolTip('EbbinghApp — révisions espacées')

  const menu = Menu.buildFromTemplate([
    {
      label: 'Ouvrir EbbinghApp',
      click: () => createMainWindow()
    },
    {
      label: 'Vérifier les révisions du jour',
      // forcer : l'utilisateur a cliqué explicitement, il attend une notification même si
      // la liste des fiches dues est identique à celle de la dernière vérification.
      click: () =>
        void checkFichesDuesEtNotifier(true).catch((err) => {
          console.error('Vérification manuelle des révisions : échec', err)
        })
    },
    { type: 'separator' },
    {
      label: 'Quitter',
      click: onQuit
    }
  ])
  tray.setContextMenu(menu)

  tray.on('click', () => createMainWindow())

  return tray
}

export function destroyTray(): void {
  tray?.destroy()
  tray = null
}
