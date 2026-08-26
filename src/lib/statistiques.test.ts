import { describe, it, expect } from 'vitest'
import type { Difficulte } from './spacedRepetition'
import {
  agregerParJour,
  agregerParMatiere,
  jourLocalDeRevision,
  repartitionDifficultes,
  repartitionPaliers,
  resumeActivite,
  serieDeJours,
  type RevisionBrute
} from './statistiques'

/**
 * Construit une révision horodatée comme le fait la DB : une Date LOCALE convertie en
 * ISO/UTC. Le test vérifie ainsi le vrai aller-retour local -> UTC -> local, quel que
 * soit le fuseau de la machine.
 */
function revision(
  annee: number,
  mois: number,
  jour: number,
  heure: number,
  difficulte: Difficulte,
  cours = 'Physique'
): RevisionBrute {
  return { date: new Date(annee, mois, jour, heure).toISOString(), difficulte, cours }
}

describe('serieDeJours', () => {
  it('retourne les N jours consécutifs finissant au jour donné', () => {
    expect(serieDeJours('2026-03-03', 3)).toEqual(['2026-03-01', '2026-03-02', '2026-03-03'])
  })

  it('franchit correctement un changement de mois', () => {
    expect(serieDeJours('2026-03-02', 3)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02'])
  })

  it('retourne une liste vide pour une fenêtre nulle ou négative', () => {
    expect(serieDeJours('2026-03-03', 0)).toEqual([])
    expect(serieDeJours('2026-03-03', -5)).toEqual([])
  })
})

describe('jourLocalDeRevision', () => {
  it('rattache une révision de fin de soirée au jour local, pas au jour UTC', () => {
    // 23h30 heure locale : en UTC+1 ou plus, l'horodatage ISO tombe le lendemain.
    expect(jourLocalDeRevision(new Date(2026, 2, 10, 23, 30).toISOString())).toBe('2026-03-10')
  })

  it('retourne null sur un horodatage invalide', () => {
    expect(jourLocalDeRevision('pas-une-date')).toBeNull()
  })
})

describe('agregerParJour', () => {
  it('compte les révisions par jour et conserve les jours sans activité', () => {
    const revisions = [
      revision(2026, 2, 1, 9, 'moyen'),
      revision(2026, 2, 3, 20, 'dur'),
      revision(2026, 2, 3, 21, 'facile')
    ]
    const jours = agregerParJour(revisions, '2026-03-03', 3)

    expect(jours.map((j) => j.dateISO)).toEqual(['2026-03-01', '2026-03-02', '2026-03-03'])
    expect(jours[0]).toMatchObject({ total: 1, moyen: 1, dur: 0, facile: 0 })
    expect(jours[1].total).toBe(0)
    expect(jours[2]).toMatchObject({ total: 2, dur: 1, facile: 1 })
  })

  it('ignore les révisions hors de la fenêtre', () => {
    const jours = agregerParJour([revision(2026, 1, 1, 9, 'moyen')], '2026-03-03', 3)
    expect(jours.reduce((s, j) => s + j.total, 0)).toBe(0)
  })

  it('ignore les horodatages invalides sans casser l\'agrégation', () => {
    const revisions: RevisionBrute[] = [
      { date: 'invalide', difficulte: 'dur', cours: '' },
      revision(2026, 2, 3, 10, 'moyen')
    ]
    const jours = agregerParJour(revisions, '2026-03-03', 1)
    expect(jours[0].total).toBe(1)
  })
})

describe('repartitionDifficultes', () => {
  it('additionne chaque note et le total', () => {
    const compte = repartitionDifficultes([
      revision(2026, 2, 1, 9, 'dur'),
      revision(2026, 2, 1, 9, 'dur'),
      revision(2026, 2, 1, 9, 'moyen'),
      revision(2026, 2, 1, 9, 'facile')
    ])
    expect(compte).toEqual({ dur: 2, moyen: 1, facile: 1, total: 4 })
  })

  it('retourne des compteurs à zéro sans historique', () => {
    expect(repartitionDifficultes([])).toEqual({ dur: 0, moyen: 0, facile: 0, total: 0 })
  })
})

describe('agregerParMatiere', () => {
  it('trie les matières de la plus révisée à la moins révisée', () => {
    const matieres = agregerParMatiere([
      revision(2026, 2, 1, 9, 'dur', 'Physique'),
      revision(2026, 2, 1, 9, 'moyen', 'Physique'),
      revision(2026, 2, 1, 9, 'facile', 'Histoire')
    ])
    expect(matieres.map((m) => m.libelle)).toEqual(['Physique', 'Histoire'])
    expect(matieres[0]).toMatchObject({ total: 2, dur: 1, moyen: 1 })
  })

  it('regroupe les fiches sans matière sous un libellé explicite', () => {
    const matieres = agregerParMatiere([revision(2026, 2, 1, 9, 'moyen', '')])
    expect(matieres).toHaveLength(1)
    expect(matieres[0].cours).toBe('')
    expect(matieres[0].libelle).toBe('Sans matière')
  })

  it('départage les ex aequo par ordre alphabétique (affichage stable)', () => {
    const matieres = agregerParMatiere([
      revision(2026, 2, 1, 9, 'moyen', 'Physique'),
      revision(2026, 2, 1, 9, 'moyen', 'Biologie')
    ])
    expect(matieres.map((m) => m.libelle)).toEqual(['Biologie', 'Physique'])
  })
})

describe('repartitionPaliers', () => {
  it('classe les cartes par palier, jamais révisée incluse', () => {
    const paliers = repartitionPaliers([0, 0, 1, 7, 60])
    expect(paliers.map((p) => p.jours)).toEqual([0, 1, 3, 7, 14, 30, 60])
    expect(paliers.map((p) => p.nb)).toEqual([2, 1, 0, 1, 0, 0, 1])
    expect(paliers[0].libelle).toBe('Jamais révisée')
    expect(paliers[1].libelle).toBe('1 jour')
    expect(paliers[3].libelle).toBe('7 jours')
  })

  it('rattache un intervalle inconnu au plus grand palier inférieur', () => {
    const paliers = repartitionPaliers([10, 90])
    expect(paliers.find((p) => p.jours === 7)!.nb).toBe(1)
    expect(paliers.find((p) => p.jours === 60)!.nb).toBe(1)
  })

  it('retourne tous les paliers à zéro sans aucune carte', () => {
    expect(repartitionPaliers([]).every((p) => p.nb === 0)).toBe(true)
  })
})

describe('resumeActivite', () => {
  it('calcule jours actifs, moyenne par jour actif et meilleur jour', () => {
    const jours = agregerParJour(
      [
        revision(2026, 2, 1, 9, 'moyen'),
        revision(2026, 2, 3, 9, 'moyen'),
        revision(2026, 2, 3, 10, 'dur'),
        revision(2026, 2, 3, 11, 'facile')
      ],
      '2026-03-03',
      3
    )
    const resume = resumeActivite(jours)
    expect(resume).toMatchObject({ nbJours: 3, totalPeriode: 4, joursActifs: 2, moyenneParJourActif: 2 })
    expect(resume.meilleurJour?.dateISO).toBe('2026-03-03')
  })

  it('arrondit la moyenne à une décimale', () => {
    const jours = agregerParJour(
      [
        revision(2026, 2, 1, 9, 'moyen'),
        revision(2026, 2, 1, 10, 'moyen'),
        revision(2026, 2, 2, 9, 'moyen')
      ],
      '2026-03-02',
      2
    )
    expect(resumeActivite(jours).moyenneParJourActif).toBe(1.5)
  })

  it('ne divise pas par zéro quand aucun jour n\'est actif', () => {
    const resume = resumeActivite(agregerParJour([], '2026-03-03', 7))
    expect(resume).toMatchObject({ joursActifs: 0, moyenneParJourActif: 0, totalPeriode: 0 })
    expect(resume.meilleurJour).toBeNull()
  })
})
