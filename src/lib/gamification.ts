/**
 * Logique pure de gamification (XP, niveaux, séries de jours consécutifs).
 * Module isolé et testable, à l'image de spacedRepetition.ts — la couche
 * présentation (barres de progression, animations, badges…) vit dans le renderer.
 */
import type { Difficulte } from './spacedRepetition'
import { joursAvantRevision } from './spacedRepetition'

/** XP gagné par révision selon la difficulté ressentie (l'effort perçu compte plus que la facilité). */
export const XP_PAR_DIFFICULTE: Record<Difficulte, number> = {
  dur: 8,
  moyen: 10,
  facile: 12
}

/** Bonus d'XP par jour de série active (plafonné pour éviter une inflation infinie). */
export const XP_BONUS_SERIE_MAX = 10

export function xpPourDifficulte(difficulte: Difficulte): number {
  return XP_PAR_DIFFICULTE[difficulte]
}

export function xpBonusSerie(serieActuelle: number): number {
  return Math.min(serieActuelle, XP_BONUS_SERIE_MAX)
}

/** 100 XP par niveau : niveau 1 = 0-99 XP, niveau 2 = 100-199 XP, etc. */
export function calculerNiveau(xpTotal: number): number {
  return Math.floor(Math.max(0, xpTotal) / 100) + 1
}

/** XP total requis pour atteindre le niveau donné. */
export function xpRequisPourNiveau(niveau: number): number {
  return (niveau - 1) * 100
}

/** Progression (0 à 1) dans le niveau courant, pour une barre de progression. */
export function progressionNiveau(xpTotal: number): number {
  const xpDansLeNiveau = xpTotal - xpRequisPourNiveau(calculerNiveau(xpTotal))
  return Math.min(1, Math.max(0, xpDansLeNiveau / 100))
}

export interface EtatSerie {
  serieActuelle: number
  meilleureSerie: number
}

/**
 * Met à jour la série de jours consécutifs d'activité.
 * - Même jour que la dernière activité -> inchangé (déjà comptée aujourd'hui)
 * - Jour suivant -> +1
 * - Plus d'un jour d'écart (ou jamais actif) -> reset à 1
 */
export function calculerSerie(
  etatActuel: EtatSerie,
  derniereActivite: Date | null,
  aujourdHui: Date
): EtatSerie {
  if (derniereActivite) {
    const diffJours = joursAvantRevision(aujourdHui, derniereActivite)
    if (diffJours === 0) return etatActuel
    if (diffJours === 1) {
      const serieActuelle = etatActuel.serieActuelle + 1
      return { serieActuelle, meilleureSerie: Math.max(etatActuel.meilleureSerie, serieActuelle) }
    }
  }
  return { serieActuelle: 1, meilleureSerie: Math.max(etatActuel.meilleureSerie, 1) }
}
