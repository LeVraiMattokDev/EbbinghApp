/**
 * Agrégations pures alimentant la vue Statistiques.
 *
 * Module sans dépendance (comme spacedRepetition.ts / gamification.ts) : le renderer
 * peut l'importer en VALEUR, contrairement à '@lib/db' dont il ne doit importer que
 * des types (better-sqlite3 y est importé en tête de fichier — cf. README, section
 * "Piège à ne pas réintroduire").
 *
 * Le regroupement par jour se fait ici, en JavaScript, et non en SQL : la colonne
 * historique_revisions.date contient un horodatage ISO complet en UTC
 * (`new Date().toISOString()`), alors que toutes les dates métier de l'app sont des
 * jours LOCAUX au format 'YYYY-MM-DD'. Un `GROUP BY substr(date, 1, 10)` en SQL
 * rattacherait au lendemain une révision faite en soirée (fuseaux à l'est de UTC).
 */
import type { Difficulte } from './spacedRepetition'
import { INTERVALLES_JOURS, depuisDateISO, versDateISO } from './spacedRepetition'

/** Ordre d'affichage des notes, du plus difficile au plus facile (comme les boutons de révision). */
export const ORDRE_DIFFICULTES: readonly Difficulte[] = ['dur', 'moyen', 'facile']

export const LIBELLE_DIFFICULTE: Record<Difficulte, string> = {
  dur: 'Dur',
  moyen: 'Moyen',
  facile: 'Facile'
}

/** Une ligne d'historique, jointe à la matière de sa fiche parente (cf. EbbinghDB.statistiquesBrutes). */
export interface RevisionBrute {
  /** Horodatage ISO complet (UTC), tel qu'écrit dans historique_revisions.date. */
  date: string
  difficulte: Difficulte
  /** fiches.cours de la fiche parente ('' si la matière n'est pas renseignée). */
  cours: string
}

export interface CompteParDifficulte {
  dur: number
  moyen: number
  facile: number
  total: number
}

export interface JourRevisions extends CompteParDifficulte {
  /** Jour local 'YYYY-MM-DD'. */
  dateISO: string
}

export interface MatiereRevisions extends CompteParDifficulte {
  /** Valeur brute de fiches.cours ('' pour les fiches sans matière). */
  cours: string
  /** Libellé affichable ('Sans matière' quand `cours` est vide). */
  libelle: string
}

export interface PalierMemorisation {
  /** Intervalle en jours ; 0 = carte encore jamais révisée. */
  jours: number
  libelle: string
  nb: number
}

export interface ResumeActivite {
  /** Nombre de jours couverts par la période analysée. */
  nbJours: number
  /** Cartes/fiches notées sur la période. */
  totalPeriode: number
  /** Jours de la période où au moins une révision a été enregistrée. */
  joursActifs: number
  /** Moyenne de révisions par jour effectivement révisé (0 si aucun), à une décimale. */
  moyenneParJourActif: number
  /** Jour le plus chargé de la période (null si aucune révision). */
  meilleurJour: JourRevisions | null
}

function compteVide(): CompteParDifficulte {
  return { dur: 0, moyen: 0, facile: 0, total: 0 }
}

function incrementer(compte: CompteParDifficulte, difficulte: Difficulte): void {
  // Le CHECK SQL garantit déjà les trois valeurs, mais une ligne inattendue ne doit
  // pas fausser silencieusement le total.
  if (difficulte !== 'dur' && difficulte !== 'moyen' && difficulte !== 'facile') return
  compte[difficulte] += 1
  compte.total += 1
}

/** Jour LOCAL ('YYYY-MM-DD') auquel rattacher une révision horodatée en UTC. */
export function jourLocalDeRevision(horodatageISO: string): string | null {
  const date = new Date(horodatageISO)
  if (Number.isNaN(date.getTime())) return null
  return versDateISO(date)
}

/** Les `nbJours` jours consécutifs se terminant le jour `finISO` (inclus), du plus ancien au plus récent. */
export function serieDeJours(finISO: string, nbJours: number): string[] {
  if (nbJours <= 0) return []
  const fin = depuisDateISO(finISO)
  const jours: string[] = []
  for (let i = nbJours - 1; i >= 0; i--) {
    const jour = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() - i)
    jours.push(versDateISO(jour))
  }
  return jours
}

/**
 * Volume de révisions jour par jour sur une fenêtre glissante. Les jours sans aucune
 * révision sont présents avec un total de 0 : la régularité (les trous) est justement
 * l'information utile pour de la répétition espacée.
 */
export function agregerParJour(
  revisions: readonly RevisionBrute[],
  finISO: string,
  nbJours: number
): JourRevisions[] {
  const jours = serieDeJours(finISO, nbJours)
  const parDate = new Map<string, JourRevisions>()
  for (const dateISO of jours) parDate.set(dateISO, { dateISO, ...compteVide() })
  for (const revision of revisions) {
    const jourISO = jourLocalDeRevision(revision.date)
    if (jourISO === null) continue
    const jour = parDate.get(jourISO)
    if (jour) incrementer(jour, revision.difficulte)
  }
  return jours.map((dateISO) => parDate.get(dateISO)!)
}

/** Répartition globale des notes données (Dur / Moyen / Facile). */
export function repartitionDifficultes(revisions: readonly RevisionBrute[]): CompteParDifficulte {
  const compte = compteVide()
  for (const revision of revisions) incrementer(compte, revision.difficulte)
  return compte
}

/**
 * Ventilation par matière (fiches.cours), triée du plus révisé au moins révisé
 * (à égalité, ordre alphabétique pour rester stable d'un affichage à l'autre).
 */
export function agregerParMatiere(revisions: readonly RevisionBrute[]): MatiereRevisions[] {
  const parCours = new Map<string, MatiereRevisions>()
  for (const revision of revisions) {
    const cours = revision.cours ?? ''
    let matiere = parCours.get(cours)
    if (!matiere) {
      matiere = { cours, libelle: cours || 'Sans matière', ...compteVide() }
      parCours.set(cours, matiere)
    }
    incrementer(matiere, revision.difficulte)
  }
  return Array.from(parCours.values()).sort(
    (a, b) => b.total - a.total || a.libelle.localeCompare(b.libelle, 'fr')
  )
}

function libellePalier(jours: number): string {
  if (jours === 0) return 'Jamais révisée'
  return jours === 1 ? '1 jour' : `${jours} jours`
}

/**
 * Répartition des flashcards selon leur intervalle courant, c'est-à-dire leur position
 * sur la courbe de l'oubli : combien de cartes reviennent encore demain, combien sont
 * déjà repoussées à 60 jours. C'est un instantané de l'état des cartes, pas de l'historique.
 *
 * Un intervalle qui ne correspond à aucun palier connu (base issue d'une version
 * antérieure) est rattaché au plus grand palier inférieur ou égal.
 */
export function repartitionPaliers(intervalles: readonly number[]): PalierMemorisation[] {
  const paliers: number[] = [0, ...INTERVALLES_JOURS]
  const compteurs = new Map<number, number>(paliers.map((jours) => [jours, 0]))
  for (const intervalle of intervalles) {
    let palier = 0
    for (const candidat of paliers) {
      if (candidat <= intervalle) palier = candidat
    }
    compteurs.set(palier, (compteurs.get(palier) ?? 0) + 1)
  }
  return paliers.map((jours) => ({ jours, libelle: libellePalier(jours), nb: compteurs.get(jours) ?? 0 }))
}

/** Indicateurs de régularité déduits du volume jour par jour. */
export function resumeActivite(jours: readonly JourRevisions[]): ResumeActivite {
  const totalPeriode = jours.reduce((somme, jour) => somme + jour.total, 0)
  const joursActifs = jours.filter((jour) => jour.total > 0).length
  let meilleurJour: JourRevisions | null = null
  for (const jour of jours) {
    if (jour.total > 0 && (meilleurJour === null || jour.total > meilleurJour.total)) meilleurJour = jour
  }
  return {
    nbJours: jours.length,
    totalPeriode,
    joursActifs,
    moyenneParJourActif: joursActifs === 0 ? 0 : Math.round((totalPeriode / joursActifs) * 10) / 10,
    meilleurJour
  }
}
