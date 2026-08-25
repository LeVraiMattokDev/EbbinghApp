/**
 * Succès dérivés du profil (XP, niveau, séries).
 * Volontairement sans table SQL : un badge n'est qu'une lecture du profil, donc
 * le recalculer à l'affichage évite d'avoir un état persistant à maintenir.
 */

export type CategorieBadge = 'serie' | 'niveau' | 'xp'

export interface Badge {
  id: string
  libelle: string
  description: string
  icone: string
  categorie: CategorieBadge
  seuil: number
}

export interface BadgeEvalue extends Badge {
  obtenu: boolean
  /** Avancement vers le seuil, de 0 à 1 (1 dès que le badge est obtenu). */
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
  {
    id: 'serie-3',
    libelle: 'En rythme',
    description: '3 jours de révision consécutifs',
    icone: '🌱',
    categorie: 'serie',
    seuil: 3
  },
  {
    id: 'serie-7',
    libelle: 'Régulier',
    description: '7 jours de révision consécutifs',
    icone: '🔥',
    categorie: 'serie',
    seuil: 7
  },
  {
    id: 'serie-30',
    libelle: 'Discipliné',
    description: '30 jours de révision consécutifs',
    icone: '🛡️',
    categorie: 'serie',
    seuil: 30
  },
  {
    id: 'serie-100',
    libelle: 'Inarrêtable',
    description: '100 jours de révision consécutifs',
    icone: '💎',
    categorie: 'serie',
    seuil: 100
  },
  {
    id: 'niveau-3',
    libelle: 'Bien lancé',
    description: 'Atteindre le niveau 3',
    icone: '🚀',
    categorie: 'niveau',
    seuil: 3
  },
  {
    id: 'niveau-5',
    libelle: 'Studieux',
    description: 'Atteindre le niveau 5',
    icone: '📘',
    categorie: 'niveau',
    seuil: 5
  },
  {
    id: 'niveau-10',
    libelle: 'Expert',
    description: 'Atteindre le niveau 10',
    icone: '🎓',
    categorie: 'niveau',
    seuil: 10
  },
  {
    id: 'niveau-25',
    libelle: 'Mémoire d’acier',
    description: 'Atteindre le niveau 25',
    icone: '🧠',
    categorie: 'niveau',
    seuil: 25
  },
  {
    id: 'xp-500',
    libelle: 'Persévérant',
    description: 'Cumuler 500 XP',
    icone: '⛰️',
    categorie: 'xp',
    seuil: 500
  },
  {
    id: 'xp-2000',
    libelle: 'Marathonien',
    description: 'Cumuler 2000 XP',
    icone: '🏔️',
    categorie: 'xp',
    seuil: 2000
  }
]

/**
 * Les badges de série se basent sur la MEILLEURE série, pas la série en cours :
 * un succès obtenu ne doit pas disparaître le jour où l'utilisateur saute une révision.
 */
function valeurPour(categorie: CategorieBadge, profil: ProfilBadges): number {
  if (categorie === 'serie') return Math.max(profil.meilleure_serie, profil.serie_actuelle)
  if (categorie === 'niveau') return profil.niveau
  return profil.xp
}

export function evaluerBadges(profil: ProfilBadges): BadgeEvalue[] {
  return BADGES.map((badge) => {
    const valeurActuelle = valeurPour(badge.categorie, profil)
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
