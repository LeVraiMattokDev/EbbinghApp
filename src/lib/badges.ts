/**
 * Succès dérivés du profil (XP, niveau, séries).
 * Volontairement sans table SQL : un badge n'est qu'une lecture du profil, donc
 * le recalculer à l'affichage évite d'avoir un état persistant à maintenir.
 */

export type CategorieBadge = 'serie' | 'niveau' | 'xp' | 'combo'

/** Une seule dimension du profil, utilisée soit comme seuil simple, soit comme brique d'un badge combo. */
type Dimension = 'serie' | 'niveau' | 'xp'

/** Identifiants du petit système d'icônes SVG des succès (voir components/IconeBadge.tsx). */
export type IdIconeBadge =
  | 'pousse'
  | 'flamme'
  | 'racines'
  | 'pas'
  | 'sommet'
  | 'drapeau'
  | 'bourse'
  | 'couronne'
  | 'eclair'
  | 'medaille'

interface ConditionCombo {
  dimension: Dimension
  seuil: number
}

export interface Badge {
  id: string
  libelle: string
  description: string
  icone: IdIconeBadge
  categorie: CategorieBadge
  seuil: number
  /**
   * Réservé aux badges de catégorie 'combo' : plusieurs conditions à remplir EN MÊME TEMPS
   * (pas juste l'une après l'autre au fil du temps). Absent pour les badges à seuil unique.
   */
  conditions?: ConditionCombo[]
}

export interface BadgeEvalue extends Badge {
  obtenu: boolean
  /** Avancement vers le seuil, de 0 à 1 (1 dès que le badge est obtenu). Pour un combo, avancement de la condition la plus en retard. */
  progression: number
  valeurActuelle: number
}

export interface ProfilBadges {
  xp: number
  niveau: number
  serie_actuelle: number
  meilleure_serie: number
}

export const BADGES: Badge[] = [
  // Séries — thème végétal/feu qui grandit. Volontairement limité à 3 paliers (3, 7, 30 jours) :
  // un 4e palier proche des autres donnait la sensation d'empiler des variantes du même succès.
  {
    id: 'serie-3',
    libelle: 'Première pousse',
    description: '3 jours de révision consécutifs',
    icone: 'pousse',
    categorie: 'serie',
    seuil: 3
  },
  {
    id: 'serie-7',
    libelle: 'Flamme vive',
    description: '7 jours de révision consécutifs',
    icone: 'flamme',
    categorie: 'serie',
    seuil: 7
  },
  {
    id: 'serie-30',
    libelle: 'Racines profondes',
    description: '30 jours de révision consécutifs',
    icone: 'racines',
    categorie: 'serie',
    seuil: 30
  },

  // Niveaux — thème ascension/exploration, pour ne pas ressembler aux badges de série.
  {
    id: 'niveau-3',
    libelle: 'Premiers pas',
    description: 'Atteindre le niveau 3',
    icone: 'pas',
    categorie: 'niveau',
    seuil: 3
  },
  {
    id: 'niveau-10',
    libelle: 'Point de vue',
    description: 'Atteindre le niveau 10',
    icone: 'sommet',
    categorie: 'niveau',
    seuil: 10
  },
  {
    id: 'niveau-25',
    libelle: 'Sommet conquis',
    description: 'Atteindre le niveau 25',
    icone: 'drapeau',
    categorie: 'niveau',
    seuil: 25
  },

  // XP — thème trésor/accumulation.
  {
    id: 'xp-500',
    libelle: 'Bourse bien garnie',
    description: 'Cumuler 500 XP',
    icone: 'bourse',
    categorie: 'xp',
    seuil: 500
  },
  {
    id: 'xp-2000',
    libelle: 'Trésor de guerre',
    description: 'Cumuler 2000 XP',
    icone: 'couronne',
    categorie: 'xp',
    seuil: 2000
  },

  // Combos — un type de succès à part : récompensent une combinaison d'efforts plutôt qu'un
  // seul chiffre qui grimpe, pour casser la monotonie des paliers simples sur le long terme.
  {
    id: 'combo-elan',
    libelle: 'Élan constant',
    description: 'Niveau 5 et série de 7 jours en même temps',
    icone: 'eclair',
    categorie: 'combo',
    seuil: 7,
    conditions: [
      { dimension: 'niveau', seuil: 5 },
      { dimension: 'serie', seuil: 7 }
    ]
  },
  {
    id: 'combo-legende',
    libelle: 'Légende de la révision',
    description: '2000 XP et série de 30 jours en même temps',
    icone: 'medaille',
    categorie: 'combo',
    seuil: 2000,
    conditions: [
      { dimension: 'xp', seuil: 2000 },
      { dimension: 'serie', seuil: 30 }
    ]
  }
]

/**
 * Les badges de série se basent sur la MEILLEURE série, pas la série en cours :
 * un succès obtenu ne doit pas disparaître le jour où l'utilisateur saute une révision.
 */
function valeurPour(dimension: Dimension, profil: ProfilBadges): number {
  if (dimension === 'serie') return Math.max(profil.meilleure_serie, profil.serie_actuelle)
  if (dimension === 'niveau') return profil.niveau
  return profil.xp
}

/**
 * Un badge combo n'est obtenu que si TOUTES ses conditions sont vraies pour le même profil.
 * La progression affichée est celle de la condition la plus en retard (le goulot d'étranglement),
 * et non une moyenne, pour rester un objectif concret côté affichage.
 */
function evaluerConditions(
  conditions: ConditionCombo[],
  profil: ProfilBadges
): { valeurActuelle: number; seuil: number; obtenu: boolean; progression: number } {
  const evaluations = conditions.map((condition) => {
    const valeur = valeurPour(condition.dimension, profil)
    return {
      valeur,
      seuil: condition.seuil,
      progression: Math.min(1, Math.max(0, valeur / condition.seuil))
    }
  })
  const goulot = evaluations.reduce((pire, courant) =>
    courant.progression < pire.progression ? courant : pire
  )
  const obtenu = evaluations.every((e) => e.valeur >= e.seuil)
  return {
    valeurActuelle: goulot.valeur,
    seuil: goulot.seuil,
    obtenu,
    progression: obtenu ? 1 : goulot.progression
  }
}

export function evaluerBadges(profil: ProfilBadges): BadgeEvalue[] {
  return BADGES.map((badge) => {
    if (badge.conditions) {
      const { valeurActuelle, seuil, obtenu, progression } = evaluerConditions(badge.conditions, profil)
      return { ...badge, valeurActuelle, seuil, obtenu, progression }
    }
    const valeurActuelle = valeurPour(badge.categorie as Dimension, profil)
    const obtenu = valeurActuelle >= badge.seuil
    return {
      ...badge,
      valeurActuelle,
      obtenu,
      progression: obtenu ? 1 : Math.min(1, Math.max(0, valeurActuelle / badge.seuil))
    }
  })
}

export function badgesObtenus(profil: ProfilBadges): BadgeEvalue[] {
  return evaluerBadges(profil).filter((b) => b.obtenu)
}

/** Badge verrouillé le plus proche, pour afficher un objectif concret à l'utilisateur. */
export function prochainBadge(profil: ProfilBadges): BadgeEvalue | null {
  const verrouilles = evaluerBadges(profil).filter((b) => !b.obtenu)
  if (verrouilles.length === 0) return null
  return verrouilles.reduce((meilleur, candidat) =>
    candidat.progression > meilleur.progression ? candidat : meilleur
  )
}

/** Badges nouvellement débloqués entre deux états du profil (célébration de fin de révision). */
export function badgesDebloquesEntre(avant: ProfilBadges, apres: ProfilBadges): BadgeEvalue[] {
  const idsAvant = new Set(badgesObtenus(avant).map((b) => b.id))
  return badgesObtenus(apres).filter((b) => !idsAvant.has(b.id))
}
