import { describe, it, expect } from 'vitest'
import { calculerNiveau, xpRequisPourNiveau, progressionNiveau, calculerSerie, xpPourDifficulte } from './gamification'

describe('calculerNiveau', () => {
  it('niveau 1 pour 0 à 99 XP', () => {
    expect(calculerNiveau(0)).toBe(1)
    expect(calculerNiveau(99)).toBe(1)
  })
  it('niveau 2 à partir de 100 XP', () => {
    expect(calculerNiveau(100)).toBe(2)
    expect(calculerNiveau(250)).toBe(3)
  })
})

describe('xpRequisPourNiveau', () => {
  it('correspond à l\'inverse de calculerNiveau', () => {
    expect(xpRequisPourNiveau(1)).toBe(0)
    expect(xpRequisPourNiveau(2)).toBe(100)
  })
})

describe('progressionNiveau', () => {
  it('0 au début d\'un niveau, proche de 1 juste avant le suivant', () => {
    expect(progressionNiveau(100)).toBe(0)
    expect(progressionNiveau(199)).toBeCloseTo(0.99, 2)
  })
})

describe('xpPourDifficulte', () => {
  it('facile > moyen > dur', () => {
    expect(xpPourDifficulte('facile')).toBeGreaterThan(xpPourDifficulte('moyen'))
    expect(xpPourDifficulte('moyen')).toBeGreaterThan(xpPourDifficulte('dur'))
  })
})

describe('calculerSerie', () => {
  const REF = new Date(2026, 0, 10)

  it('première activité -> série de 1', () => {
    const res = calculerSerie({ serieActuelle: 0, meilleureSerie: 0 }, null, REF)
    expect(res).toEqual({ serieActuelle: 1, meilleureSerie: 1 })
  })

  it('activité le jour suivant -> +1', () => {
    const hier = new Date(2026, 0, 9)
    const res = calculerSerie({ serieActuelle: 3, meilleureSerie: 5 }, hier, REF)
    expect(res).toEqual({ serieActuelle: 4, meilleureSerie: 5 })
  })

  it('nouveau record de série mis à jour', () => {
    const hier = new Date(2026, 0, 9)
    const res = calculerSerie({ serieActuelle: 5, meilleureSerie: 5 }, hier, REF)
    expect(res).toEqual({ serieActuelle: 6, meilleureSerie: 6 })
  })

  it('même jour -> inchangé (déjà comptée)', () => {
    const res = calculerSerie({ serieActuelle: 3, meilleureSerie: 5 }, REF, REF)
    expect(res).toEqual({ serieActuelle: 3, meilleureSerie: 5 })
  })

  it('écart de plusieurs jours -> reset à 1', () => {
    const ilYA5Jours = new Date(2026, 0, 5)
    const res = calculerSerie({ serieActuelle: 10, meilleureSerie: 10 }, ilYA5Jours, REF)
    expect(res).toEqual({ serieActuelle: 1, meilleureSerie: 10 })
  })
})
