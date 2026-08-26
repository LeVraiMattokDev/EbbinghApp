import { Notification } from 'electron'
import type { FicheAvecStatut } from '@lib/db'
import { getDb } from './database'
import { createMainWindow } from './window'

const VERIFICATION_PERIODIQUE_MS = 60 * 60 * 1000 // 1 heure

let intervalHandle: NodeJS.Timeout | null = null
/** Dernière notification affichée, pour la refermer avant d'en poster une nouvelle. */
let derniereNotification: Notification | null = null
/** Signature (jour + fiches dues) de la dernière notification, pour ne pas répéter la même. */
let derniereSignature: string | null = null

/**
 * Vérifie les fiches dues aujourd'hui (ou en retard) et affiche une notification
 * Windows native si au moins une fiche nécessite une révision.
 *
 * @param forcer Réaffiche la notification même si rien n'a changé depuis la précédente
 *   (utilisé par l'entrée « Vérifier les révisions du jour » du menu du tray, où
 *   l'utilisateur attend explicitement un retour).
 */
export async function checkFichesDuesEtNotifier(forcer = false): Promise<void> {
  if (!Notification.isSupported()) return

  const db = getDb()
  const fichesDues = db.listerFichesAujourdHui()
  if (fichesDues.length === 0) {
    derniereSignature = null
    return
  }

  // Sans cette signature, la vérification horaire empilait une notification par heure dans
  // le centre de notifications Windows alors que la liste des fiches dues n'avait pas bougé.
  const signature = `${new Date().toDateString()}|${fichesDues.map((f: FicheAvecStatut) => f.id).join(',')}`
  if (!forcer && signature === derniereSignature) return
  derniereSignature = signature

  const titre =
    fichesDues.length === 1 ? '1 fiche à réviser aujourd\'hui' : `${fichesDues.length} fiches à réviser aujourd'hui`
  const corps =
    fichesDues.length <= 3
      ? fichesDues.map((f: FicheAvecStatut) => f.titre).join(', ')
      : `${fichesDues
          .slice(0, 3)
          .map((f: FicheAvecStatut) => f.titre)
          .join(', ')} et ${fichesDues.length - 3} autre(s)...`

  const notification = new Notification({
    title: titre,
    body: corps,
    silent: false
  })

  notification.on('click', () => {
    createMainWindow()
  })

  derniereNotification?.close()
  derniereNotification = notification
  notification.show()
}

/** Démarre la vérification périodique (toutes les heures) tant que l'app tourne en fond. */
export function demarrerVerificationPeriodique(): void {
  if (intervalHandle) return
  intervalHandle = setInterval(() => {
    // Une erreur de lecture ici (base fermée pendant l'arrêt, disque indisponible) ne doit
    // pas remonter en rejet non géré et faire tomber le process principal.
    checkFichesDuesEtNotifier().catch((err) => {
      console.error('Vérification périodique des révisions : échec', err)
    })
  }, VERIFICATION_PERIODIQUE_MS)
}

export function arreterVerificationPeriodique(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle)
    intervalHandle = null
  }
  derniereNotification?.close()
  derniereNotification = null
  derniereSignature = null
}
