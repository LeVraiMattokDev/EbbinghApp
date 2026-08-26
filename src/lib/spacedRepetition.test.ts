import { describe, it, expect } from 'vitest'
import {
  calculerProchaineRevision,
  estDue,
  joursAvantRevision,
  statutFiche,
  INTERVALLES_JOURS
} from './spacedRepetition'

const REF = new Date(2026, 0, 1) // 1er janvier 2026

describe('INTERVALLES_JOURS', () => {
  it("est [1, 3, 7, 14, 30, 60]", () => {
    expect(INTERVALLES_JOURS).toEqual([1, 3, 7, 14, 30, 60])
  })
})

describe('calculerProchaineRevision', () => {
  it('fiche jamais révisée + "moyen" -> premier palier (1 jour)', () => {
    const res = calculerProchaineRevision(0, 'moyen', REF)
    expect(res.intervalleJours).toBe(1)
    expect(res.prochaineRevision).toEqual(new Date(2026, 0, 2))
  })

  it('fiche jamais révisée + "facile" -> avance de 2 paliers (3 jours)', () => {
    const res = calculerProchaineRevision(0, 'facile', REF)
    expect(res.intervalleJours).toBe(3)
  })

  it('fiche jamais révisée + "dur" -> reset au premier palier (1 jour)', () => {
    const res = calculerProchaineRevision(0, 'dur', REF)
    expect(res.intervalleJours).toBe(1)
  })

  it('"moyen" avance d\'un palier: 1 -> 3', () => {
    const res = calculerProchaineRevision(1, 'moyen', REF)
    expect(res.intervalleJours).toBe(3)
  })

  it('"moyen" avance d\'un palier: 3 -> 7', () => {
    const res = calculerProchaineRevision(3, 'moyen', REF)
    expect(res.intervalleJours).toBe(7)
  })

  it('"facile" avance de deux paliers: 3 -> 14', () => {
    const res = calculerProchaineRevision(3, 'facile', REF)
    expect(res.intervalleJours).toBe(14)
  })

  it('"facile" est plafonné au dernier palier (30 -> 60, pas au-delà)', () => {
    const res = calculerProchaineRevision(30, 'facile', REF)
    expect(res.intervalleJours).toBe(60)
  })

  it('"facile" au dernier palier reste au dernier palier (60 -> 60)', () => {
    const res = calculerProchaineRevision(60, 'facile', REF)
    expect(res.intervalleJours).toBe(60)
  })

  it('"dur" revient au palier précédent: 7 -> 3', () => {
    const res = calculerProchaineRevision(7, 'dur', REF)
    expect(res.intervalleJours).toBe(3)
  })

  it('"dur" au premier palier reste au premier palier (reset J+1): 1 -> 1', () => {
    const res = calculerProchaineRevision(1, 'dur', REF)
    expect(res.intervalleJours).toBe(1)
  })

  it('"moyen" au dernier palier reste au dernier palier (plafond)', () => {
    const res = calculerProchaineRevision(60, 'moyen', REF)
    expect(res.intervalleJours).toBe(60)
  })

  it('un intervalle inconnu (custom) est traité comme avant le premier palier', () => {
    const res = calculerProchaineRevision(999, 'dur', REF)
    expect(res.intervalleJours).toBe(1)
  })

  it('la date de prochaine révision correspond bien à aujourdHui + intervalle', () => {
    const res = calculerProchaineRevision(3, 'moyen', REF)
    expect(res.prochaineRevision).toEqual(new Date(2026, 0, 8)) // +7 jours
  })
})

describe('joursAvantRevision', () => {
  it('retourne 0 si la révision est prévue aujourd\'hui', () => {
    expect(joursAvantRevision(REF, REF)).toBe(0)
  })

  it('retourne un nombre négatif si la révision est en retard', () => {
    const hier = new Date(2025, 11, 31)
    expect(joursAvantRevision(hier, REF)).toBe(-1)
  })

  it('retourne un nombre positif si la révision est à venir', () => {
    const dansTroisJours = new Date(2026, 0, 4)
    expect(joursAvantRevision(dansTroisJours, REF)).toBe(3)
  })
})

describe('estDue', () => {
  it('une échéance du jour est due', () => {
    expect(estDue('2026-01-01', REF)).toBe(true)
  })

  it('une échéance passée est due (carte en retard)', () => {
    expect(estDue('2025-12-24', REF)).toBe(true)
  })

  it("une échéance future n'est pas due", () => {
    expect(estDue('2026-01-02', REF)).toBe(false)
  })

  it('compare bien au-delà du changement de mois et d\'année', () => {
    expect(estDue('2026-02-01', new Date(2026, 0, 31))).toBe(false)
    expect(estDue('2025-12-31', new Date(2026, 0, 1))).toBe(true)
  })
})

describe('bascules de calendrier (fuseau, heure d\'été, année bissextile)', () => {
  it('franchit une fin d\'année sans décalage', () => {
    const saintSylvestre = new Date(2025, 11, 31)
    const res = calculerProchaineRevision(0, 'moyen', saintSylvestre)
    expect(res.prochaineRevision).toEqual(new Date(2026, 0, 1))
    expect(joursAvantRevision(res.prochaineRevision, saintSylvestre)).toBe(1)
  })

  it('compte le 29 février d\'une année bissextile', () => {
    const veille = new Date(2024, 1, 28)
    const res = calculerProchaineRevision(0, 'moyen', veille)
    expect(res.prochaineRevision).toEqual(new Date(2024, 1, 29))
    expect(joursAvantRevision(new Date(2024, 2, 1), veille)).toBe(2)
  })

  it('compte 365 jours entre deux 1ers mars encadrant un 29 février', () => {
    expect(joursAvantRevision(new Date(2024, 2, 1), new Date(2023, 2, 1))).toBe(366)
  })

  it('reste juste au passage à l\'heure d\'été (jour de 23 h)', () => {
    // Dernier dimanche de mars 2026 en Europe : sans arrondi, la différence en millisecondes
    // entre deux minuits locaux vaut 23 h et donnerait 0 jour au lieu de 1.
    const veilleChangement = new Date(2026, 2, 28)
    const lendemain = new Date(2026, 2, 29)
    expect(joursAvantRevision(lendemain, veilleChangement)).toBe(1)
    expect(joursAvantRevision(new Date(2026, 2, 30), lendemain)).toBe(1)
  })

  it('reste juste au passage à l\'heure d\'hiver (jour de 25 h)', () => {
    const veilleChangement = new Date(2026, 9, 24)
    const changement = new Date(2026, 9, 25)
    expect(joursAvantRevision(changement, veilleChangement)).toBe(1)
    expect(joursAvantRevision(new Date(2026, 9, 26), changement)).toBe(1)
  })

  it('un palier de 60 jours tombe bien 60 jours plus tard, changement d\'heure inclus', () => {
    const debut = new Date(2026, 1, 15)
    const res = calculerProchaineRevision(30, 'moyen', debut)
    expect(res.intervalleJours).toBe(60)
    expect(joursAvantRevision(res.prochaineRevision, debut)).toBe(60)
  })
})

describe('statutFiche', () => {
  it('"en_retard" si la date est dans le passé', () => {
    expect(statutFiche(new Date(2025, 11, 31), REF)).toBe('en_retard')
  })

  it('"a_jour" si la révision est prévue aujourd\'hui', () => {
    expect(statutFiche(REF, REF)).toBe('a_jour')
  })

  it('"a_venir" si la révision est prévue dans le futur', () => {
    expect(statutFiche(new Date(2026, 0, 5), REF)).toBe('a_venir')
  })
})
