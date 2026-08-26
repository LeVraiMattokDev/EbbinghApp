import { app, BrowserWindow, dialog } from 'electron'
import { createMainWindow, getMainWindow } from './window'
import { createTray, destroyTray } from './tray'
import { registerIpcHandlers } from './ipcHandlers'
import { checkFichesDuesEtNotifier, demarrerVerificationPeriodique, arreterVerificationPeriodique } from './notifications'
import { closeDb } from './database'

const APP_USER_MODEL_ID = 'ch.mattok.ebbinghapp'

// Une seule instance de l'app : si une 2e instance est lancée, on ramène la fenêtre existante au premier plan.
const obtenuVerrouUnique = app.requestSingleInstanceLock()
if (!obtenuVerrouUnique) {
  app.quit()
} else {
  let quitteVolontairement = false

  app.on('second-instance', () => {
    createMainWindow()
    const win = getMainWindow()
    if (win) {
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    }
  })

  // Sans ce handler, une erreur ici (ex: base SQLite corrompue ou module natif
  // mal compilé) reste une promesse rejetée non gérée : la fenêtre n'est jamais
  // créée, sans aucun message, et l'app tourne indéfiniment invisible.
  app.whenReady().then(demarrer).catch((erreur) => {
    dialog.showErrorBox(
      "EbbinghApp n'a pas pu démarrer",
      `Une erreur a empêché le lancement de l'application :\n\n${erreur instanceof Error ? erreur.stack ?? erreur.message : String(erreur)}`
    )
    app.quit()
  })

  function demarrer(): void {
    app.setAppUserModelId(APP_USER_MODEL_ID)

    registerIpcHandlers()

    const win = createMainWindow()
    // Fermer via le bouton X minimise dans le system tray au lieu de quitter,
    // pour que la vérification périodique des révisions continue en arrière-plan.
    win.on('close', (event) => {
      if (!quitteVolontairement) {
        event.preventDefault()
        win.hide()
      }
    })

    createTray(() => {
      quitteVolontairement = true
      app.quit()
    })

    // Vérification au lancement + toutes les heures tant que l'app tourne (fenêtre ou tray).
    void checkFichesDuesEtNotifier()
    demarrerVerificationPeriodique()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
      else getMainWindow()?.show()
    })
  }

  // Intentionnellement no-op : la fenêtre est cachée (pas fermée) par le handler 'close'
  // ci-dessus, le process doit rester actif pour le tray + les notifications périodiques.
  app.on('window-all-closed', () => {})

  app.on('before-quit', () => {
    arreterVerificationPeriodique()
    destroyTray()
    closeDb()
  })
}
