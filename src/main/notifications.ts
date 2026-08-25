import { Notification } from 'electron'
import type { FicheAvecStatut } from '@lib/db'
import { getDb } from './database'
import { createMainWindow } from './window'

const VERIFICATION_PERIODIQUE_MS = 60 * 60 * 1000 // 1 heure

let intervalHandle: NodeJS.Timeout | null = null

/**
 * Vérifie les fiches dues aujourd'hui (ou en retard) et affiche une notification
 * Windows native si au moins une fiche nécessite une révision.
 */
export async function checkFichesDuesEtNotifier(): Promise<void> {
  if (!Notification.isSupported()) return

  const db = getDb()
  const fichesDues = db.listerFichesAujourdHui()
  if (fichesDues.length === 0) return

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

  notification.show()
}

/** Démarre la vérification périodique (toutes les heures) tant que l'app tourne en fond. */
export function demarrerVerificationPeriodique(): void {
  if (intervalHandle) return
  intervalHandle = setInterval(() => {
    void checkFichesDuesEtNotifier()
  }, VERIFICATION_PERIODIQUE_MS)
}

export function arreterVerificationPeriodique(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle)
    intervalHandle = null
  }
}
