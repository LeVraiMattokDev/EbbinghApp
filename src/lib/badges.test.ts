import { describe, expect, it } from 'vitest'
import {
  BADGES,
  badgesDebloquesEntre,
  badgesObtenus,
  evaluerBadges,
  prochainBadge,
  type ProfilBadges
} from './badges'

function profil(partiel: Partial<ProfilBadges> = {}): ProfilBadges {
  return { xp: 0, niveau: 1, serie_actuelle: 0, meilleure_serie: 0, ...partiel }
}

describe('evaluerBadges', () => {
  it('évalue tous les badges déclarés', () => {
    expect(evaluerBadges(profil())).toHaveLength(BADGES.length)
  })

  it('ne débloque aucun badge pour un profil neuf', () => {
    expect(badgesObtenus(profil())).toHaveLength(0)
  })

  it('débloque un badge de série au seuil exact', () => {
    const ids = badgesObtenus(profil({ serie_actuelle: 7, meilleure_serie: 7 })).map((b) => b.id)
    expect(ids).toContain('serie-3')
    expect(ids).toContain('serie-7')
    expect(ids).not.toContain('serie-30')
  })

  it('conserve les badges de série via la meilleure série même si la série actuelle est retombée', () => {
    const ids = badgesObtenus(profil({ serie_actuelle: 1, meilleure_serie: 30 })).map((b) => b.id)
    expect(ids).toContain('serie-30')
  })

  it('débloque les badges de niveau et d’XP selon les seuils', () => {
    const ids = badgesObtenus(profil({ niveau: 10, xp: 900 })).map((b) => b.id)
    expect(ids).toContain('niveau-5')
    expect(ids).toContain('niveau-10')
    expect(ids).toContain('xp-500')
    expect(ids).not.toContain('xp-2000')
  })

  it('borne la progression entre 0 et 1', () => {
    for (const badge of evaluerBadges(profil({ niveau: 99, xp: 99999, meilleure_serie: 999 }))) {
      expect(badge.progression).toBe(1)
      expect(badge.obtenu).toBe(true)
    }
  })
})

describe('prochainBadge', () => {
  it('retourne le badge verrouillé le plus avancé', () => {
    const suivant = prochainBadge(profil({ niveau: 4, xp: 350, meilleure_serie: 1 }))
    expect(suivant?.id).toBe('niveau-5')
  })

  it('retourne null quand tout est débloqué', () => {
    expect(prochainBadge(profil({ niveau: 100, xp: 100000, meilleure_serie: 500 }))).toBeNull()
  })
})

describe('badgesDebloquesEntre', () => {
  it('ne retourne que les badges nouvellement obtenus', () => {
    const avant = profil({ niveau: 4, xp: 390, meilleure_serie: 6 })
    const apres = profil({ niveau: 5, xp: 400, serie_actuelle: 7, meilleure_serie: 7 })
    const ids = badgesDebloquesEntre(avant, apres).map((b) => b.id)
    expect(ids.sort()).toEqual(['niveau-5', 'serie-7'])
  })

  it('retourne un tableau vide si rien ne change', () => {
    const p = profil({ niveau: 5, xp: 400, meilleure_serie: 7 })
    expect(badgesDebloquesEntre(p, p)).toHaveLength(0)
  })
})
