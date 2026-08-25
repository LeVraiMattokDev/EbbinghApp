import { app, BrowserWindow, shell, nativeImage } from 'electron'
import { join } from 'path'
import { ICON_ICO_BASE64 } from './icon'

let mainWindow: BrowserWindow | null = null

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

/**
 * Crée (ou révèle) la fenêtre principale. La fermeture (bouton X) est interceptée
 * pour minimiser dans le system tray plutôt que quitter l'application — voir
 * `main/index.ts` où `event.preventDefault()` est appliqué tant que `isQuitting` est faux.
 */
export function createMainWindow(): BrowserWindow {
  if (mainWindow) {
    mainWindow.show()
    return mainWindow
  }

  // Un .ico multi-résolution est nécessaire ici : une simple image PNG n'est pas
  // reprise correctement par le titlebar/la barre des tâches sur Windows.
  const icon = nativeImage.createFromBuffer(Buffer.from(ICON_ICO_BASE64, 'base64'))

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 760,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  // Redondant avec l'option `icon` ci-dessus, mais force la mise à jour de l'icône
  // de la barre des tâches sur Windows (contourne un cas où elle ne suit pas
  // l'option du constructeur pour un exécutable Electron non packagé/signé).
  mainWindow.setIcon(icon)

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // Les liens externes s'ouvrent dans le navigateur système, pas dans l'app.
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}
