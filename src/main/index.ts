import { app, BrowserWindow, dialog } from 'electron'
import { autoriserFermeture, createMainWindow, getMainWindow } from './window'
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

    // Une base illisible (fichier corrompu, disque plein, droits insuffisants) faisait
    // échouer whenReady sans qu'aucune fenêtre ne s'ouvre : l'app restait invisible et
    // sans message. On l'annonce explicitement avant de quitter.
    try {
      registerIpcHandlers()
    } catch (err) {
      dialog.showErrorBox(
        'EbbinghApp n’a pas pu démarrer',
        `La base de données locale n’a pas pu être ouverte.\n\n${err instanceof Error ? err.message : String(err)}`
      )
      autoriserFermeture()
      app.quit()
      return
    }

    // Fermer via le bouton X minimise dans le system tray au lieu de quitter (interception
    // posée dans createMainWindow), pour que la vérification périodique continue en fond.
    createMainWindow()

    createTray(() => {
      autoriserFermeture()
      app.quit()
    })

    // Vérification au lancement + toutes les heures tant que l'app tourne (fenêtre ou tray).
    checkFichesDuesEtNotifier().catch((err) => {
      console.error('Vérification des révisions au lancement : échec', err)
    })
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
    // Indispensable : sans ce drapeau, un arrêt déclenché autrement que par le menu du tray
    // (fermeture de session Windows, app.quit() ailleurs) libérait le tray et fermait la base,
    // puis l'interception de 'close' annulait la sortie — l'app survivait avec une base fermée
    // et tous les appels IPC échouaient ensuite.
    autoriserFermeture()
    arreterVerificationPeriodique()
    destroyTray()
    closeDb()
  })
}
