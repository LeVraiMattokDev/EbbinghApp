import { describe, it, expect, beforeAll } from 'vitest'
import type { ErreurApi } from './api'

/**
 * `api.ts` enveloppe `window.api` au chargement du module : on installe donc un faux
 * pont IPC AVANT de l'importer dynamiquement (les tests tournent sous Node, sans DOM).
 */
const appels: string[] = []

const faussePont = {
  fiches: {
    list: async () => {
      appels.push('list')
      return ['fiche']
    },
    create: async () => {
      throw new Error("Error invoking remote method 'fiches:create': Error: base verrouillée")
    }
  }
}

let api: typeof import('./api')['api']
let surErreurApi: typeof import('./api')['surErreurApi']

beforeAll(async () => {
  ;(globalThis as unknown as { window: unknown }).window = { api: faussePont }
  const module = await import('./api')
  api = module.api
  surErreurApi = module.surErreurApi
})

describe('api (pont IPC enveloppé)', () => {
  it('laisse passer les appels qui réussissent', async () => {
    const resultat = await (api as unknown as typeof faussePont).fiches.list()
    expect(resultat).toEqual(['fiche'])
    expect(appels).toContain('list')
  })

  it('signale un appel en échec puis relance l\'erreur', async () => {
    const recues: ErreurApi[] = []
    const desabonner = surErreurApi((erreur) => recues.push(erreur))

    await expect((api as unknown as typeof faussePont).fiches.create()).rejects.toThrow()

    expect(recues).toHaveLength(1)
    expect(recues[0].operation).toBe('fiches.create')
    // Le préfixe technique d'Electron est retiré : seul le message utile reste affiché.
    expect(recues[0].message).toBe('base verrouillée')

    desabonner()
  })

  it('ne notifie plus après désabonnement', async () => {
    const recues: ErreurApi[] = []
    const desabonner = surErreurApi((erreur) => recues.push(erreur))
    desabonner()

    await expect((api as unknown as typeof faussePont).fiches.create()).rejects.toThrow()
    expect(recues).toHaveLength(0)
  })
})
