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

  it('débloque un badge de série au seuil exact (3 paliers seulement)', () => {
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
    const ids = badgesObtenus(profil({ niveau: 10, xp: 600 })).map((b) => b.id)
    expect(ids).toContain('niveau-3')
    expect(ids).toContain('niveau-10')
    expect(ids).toContain('xp-500')
    expect(ids).not.toContain('niveau-25')
    expect(ids).not.toContain('xp-2000')
  })

  it('ne débloque pas un badge combo si une seule des conditions est remplie', () => {
    const seulementNiveau = badgesObtenus(profil({ niveau: 5, xp: 0 })).map((b) => b.id)
    expect(seulementNiveau).not.toContain('combo-elan')

    const seulementSerie = badgesObtenus(profil({ serie_actuelle: 7, meilleure_serie: 7 })).map((b) => b.id)
    expect(seulementSerie).not.toContain('combo-elan')
  })

  it('débloque un badge combo quand toutes ses conditions sont vraies en même temps', () => {
    const ids = badgesObtenus(
      profil({ niveau: 5, serie_actuelle: 7, meilleure_serie: 7 })
    ).map((b) => b.id)
    expect(ids).toContain('combo-elan')
  })

  it('débloque le combo XP + série uniquement quand les deux seuils sont atteints ensemble', () => {
    const incomplet = badgesObtenus(profil({ xp: 2000, meilleure_serie: 29 })).map((b) => b.id)
    expect(incomplet).not.toContain('combo-legende')

    const complet = badgesObtenus(profil({ xp: 2000, meilleure_serie: 30 })).map((b) => b.id)
    expect(complet).toContain('combo-legende')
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
    expect(suivant?.id).toBe('xp-500')
  })

  it('retourne null quand tout est débloqué', () => {
    expect(prochainBadge(profil({ niveau: 100, xp: 100000, meilleure_serie: 500 }))).toBeNull()
  })
})

describe('badgesDebloquesEntre', () => {
  it('ne retourne que les badges nouvellement obtenus', () => {
    const avant = profil({ niveau: 2, xp: 50, serie_actuelle: 6, meilleure_serie: 6 })
    const apres = profil({ niveau: 3, xp: 60, serie_actuelle: 7, meilleure_serie: 7 })
    const ids = badgesDebloquesEntre(avant, apres).map((b) => b.id)
    expect(ids.sort()).toEqual(['niveau-3', 'serie-7'])
  })

  it('détecte le déblocage d’un badge combo entre deux états du profil', () => {
    const avant = profil({ niveau: 4, xp: 0, serie_actuelle: 6, meilleure_serie: 6 })
    const apres = profil({ niveau: 5, xp: 0, serie_actuelle: 7, meilleure_serie: 7 })
    const ids = badgesDebloquesEntre(avant, apres).map((b) => b.id)
    expect(ids.sort()).toEqual(['combo-elan', 'serie-7'])
  })

  it('retourne un tableau vide si rien ne change', () => {
    const p = profil({ niveau: 5, xp: 400, meilleure_serie: 7 })
    expect(badgesDebloquesEntre(p, p)).toHaveLength(0)
  })
})
