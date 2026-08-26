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

/**
 * Formate une Date en 'YYYY-MM-DD' (granularité jour, utilisée pour toutes les dates
 * métier). Vit ici (module pur, sans dépendance Node) plutôt que dans db.ts pour que
 * le renderer puisse l'utiliser sans embarquer better-sqlite3 dans son bundle — voir
 * la régression corrigée où CalendrierMensuel/PlanningView/EvenementModal/
 * FicheDetailView important ces fonctions depuis '@lib/db' faisaient planter l'app au
 * démarrage (module Node natif tiré dans le processus renderer).
 */
export function versDateISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Parse une date 'YYYY-MM-DD' (locale, sans décalage de fuseau). */
export function depuisDateISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/**
 * Une échéance ('YYYY-MM-DD') est "due" si elle tombe aujourd'hui ou avant.
 * Les dates métier sont toutes au même format à granularité jour : la comparaison
 * lexicographique de chaînes équivaut à une comparaison chronologique, sans
 * dépendre du fuseau horaire du poste.
 *
 * C'est le cœur de la répétition espacée par carte : une session de révision ne
 * doit présenter que les cartes réellement dues, pas toutes les cartes de la fiche.
 */
export function estDue(prochaineRevisionISO: string, aujourdHui: Date = new Date()): boolean {
  return prochaineRevisionISO <= versDateISO(aujourdHui)
}

export type StatutFiche = 'en_retard' | 'a_jour' | 'a_venir'

/** Statut d'une fiche par rapport à sa date de prochaine révision. */
export function statutFiche(prochaineRevision: Date, aujourdHui: Date = new Date()): StatutFiche {
  const delta = joursAvantRevision(prochaineRevision, aujourdHui)
  if (delta < 0) return 'en_retard'
  if (delta === 0) return 'a_jour'
  return 'a_venir'
}
