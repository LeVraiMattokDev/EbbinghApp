import type { EbbinghApi } from '@lib/ipcContract'

/**
 * `window.api` (pont IPC du preload), enveloppé pour qu'aucun échec ne passe
 * silencieusement : chaque appel rejeté est signalé aux abonnés (le bandeau
 * d'erreur de l'app, cf. components/BandeauErreur.tsx) AVANT d'être relancé,
 * pour que les appelants qui gèrent déjà l'erreur localement continuent de le faire.
 */

export interface ErreurApi {
  id: number
  /** Opération concernée, en clair : 'fiches.create', 'revisions.recordCard'… */
  operation: string
  message: string
}

type Ecouteur = (erreur: ErreurApi) => void

const ecouteurs = new Set<Ecouteur>()
let compteurErreurs = 0

/** Abonne un composant aux échecs d'appels IPC. Retourne la fonction de désabonnement. */
export function surErreurApi(ecouteur: Ecouteur): () => void {
  ecouteurs.add(ecouteur)
  return () => ecouteurs.delete(ecouteur)
}

/**
 * Electron préfixe les erreurs remontées d'un `invoke` par le nom du canal interne
 * ("Error invoking remote method 'fiches:create': Error: ...") : on retire ce bruit
 * technique pour ne garder que le message utile.
 */
function messageLisible(erreur: unknown): string {
  const brut = erreur instanceof Error ? erreur.message : String(erreur)
  const nettoye = brut
    .replace(/^Error invoking remote method '[^']*':\s*/, '')
    .replace(/^(Error|TypeError):\s*/, '')
    .trim()
  return nettoye || 'Erreur inconnue.'
}

function signaler(operation: string, erreur: unknown): void {
  compteurErreurs += 1
  const details: ErreurApi = { id: compteurErreurs, operation, message: messageLisible(erreur) }
  console.error(`Échec de l'appel ${operation} :`, erreur)
  ecouteurs.forEach((ecouteur) => ecouteur(details))
}

type Fonction = (...args: unknown[]) => Promise<unknown>

function envelopperGroupe(nomGroupe: string, groupe: Record<string, Fonction>): Record<string, Fonction> {
  const enveloppe: Record<string, Fonction> = {}
  for (const [nomMethode, methode] of Object.entries(groupe)) {
    enveloppe[nomMethode] = async (...args: unknown[]) => {
      try {
        return await methode(...args)
      } catch (erreur) {
        signaler(`${nomGroupe}.${nomMethode}`, erreur)
        throw erreur
      }
    }
  }
  return enveloppe
}

function envelopper(brut: EbbinghApi): EbbinghApi {
  const enveloppe: Record<string, unknown> = {}
  for (const [nomGroupe, groupe] of Object.entries(brut as unknown as Record<string, Record<string, Fonction>>)) {
    enveloppe[nomGroupe] = envelopperGroupe(nomGroupe, groupe)
  }
  return enveloppe as unknown as EbbinghApi
}

export const api: EbbinghApi = envelopper(window.api)
