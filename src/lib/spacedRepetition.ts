/**
 * Logique de répétition espacée inspirée de la courbe de l'oubli d'Ebbinghaus.
 *
 * Module pur (aucune dépendance à la DB ni à Electron) pour rester facilement
 * testable en isolation.
 */

export type Difficulte = 'facile' | 'moyen' | 'dur'

/** Paliers d'intervalles (en jours) parcourus par une fiche au fil des révisions. */
export const INTERVALLES_JOURS: readonly number[] = [1, 3, 7, 14, 30, 60]

export interface ResultatRevision {
  /** Nouvel intervalle (en jours) jusqu'à la prochaine révision. */
  intervalleJours: number
  /** Date de la prochaine révision. */
  prochaineRevision: Date
}

/**
 * Retourne l'index dans INTERVALLES_JOURS correspondant à un intervalle donné.
 * -1 si l'intervalle ne correspond à aucun palier connu (ex: fiche jamais révisée),
 * auquel cas elle est traitée comme "avant le premier palier".
 */
function indexDuPalier(intervalleActuel: number): number {
  return INTERVALLES_JOURS.indexOf(intervalleActuel)
}

/**
 * Ajoute un nombre de jours (entiers) à une date, en ne conservant que la partie
 * date (minuit) pour éviter toute dérive liée à l'heure/aux fuseaux.
 */
function ajouterJours(date: Date, jours: number): Date {
  const resultat = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  resultat.setDate(resultat.getDate() + jours)
  return resultat
}

/**
 * Calcule le prochain intervalle et la prochaine date de révision d'une fiche
 * en fonction de la difficulté ressentie lors de la révision.
 *
 * - "facile" : avance de 2 paliers
 * - "moyen"  : avance de 1 palier
 * - "dur"    : recule d'1 palier (reset au premier palier si déjà au premier,
 *              ou si la fiche n'avait encore jamais été révisée)
 *
 * @param intervalleActuel Intervalle courant en jours (0 si la fiche n'a jamais été révisée).
 * @param difficulte Difficulté ressentie par l'utilisateur.
 * @param aujourdHui Date de référence pour le calcul (par défaut: maintenant).
 */
export function calculerProchaineRevision(
  intervalleActuel: number,
  difficulte: Difficulte,
  aujourdHui: Date = new Date()
): ResultatRevision {
  const indexActuel = indexDuPalier(intervalleActuel)
  const dernierIndex = INTERVALLES_JOURS.length - 1

  let nouvelIndex: number
  switch (difficulte) {
    case 'facile':
      nouvelIndex = Math.min(indexActuel + 2, dernierIndex)
      break
    case 'moyen':
      nouvelIndex = Math.min(indexActuel + 1, dernierIndex)
      break
    case 'dur':
      nouvelIndex = Math.max(indexActuel - 1, 0)
      break
  }

  const intervalleJours = INTERVALLES_JOURS[nouvelIndex]
  const prochaineRevision = ajouterJours(aujourdHui, intervalleJours)

  return { intervalleJours, prochaineRevision }
}

/** Nombre de jours (entiers, >= 0 si en retard) entre aujourd'hui et une date de révision. */
export function joursAvantRevision(prochaineRevision: Date, aujourdHui: Date = new Date()): number {
  const j1 = new Date(aujourdHui.getFullYear(), aujourdHui.getMonth(), aujourdHui.getDate())
  const j2 = new Date(
    prochaineRevision.getFullYear(),
    prochaineRevision.getMonth(),
    prochaineRevision.getDate()
  )
  const msParJour = 24 * 60 * 60 * 1000
  return Math.round((j2.getTime() - j1.getTime()) / msParJour)
}

export type StatutFiche = 'en_retard' | 'a_jour' | 'a_venir'

/** Statut d'une fiche par rapport à sa date de prochaine révision. */
export function statutFiche(prochaineRevision: Date, aujourdHui: Date = new Date()): StatutFiche {
  const delta = joursAvantRevision(prochaineRevision, aujourdHui)
  if (delta < 0) return 'en_retard'
  if (delta === 0) return 'a_jour'
  return 'a_venir'
}
