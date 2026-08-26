interface Props {
  className?: string
  taille?: number
}

/**
 * Icônes d'interface, même grammaire que les autres jeux d'icônes du projet
 * (viewBox 24x24, traits en currentColor) — voir IconeBadge.tsx, IconesEtatVide.tsx.
 */
function commun(taille: number, className?: string) {
  return {
    width: taille,
    height: taille,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true
  }
}

/**
 * "Rattaché à une fiche" : reprend la petite fiche de IconeAucuneFiche plutôt qu'un
 * trombone/emoji, le lien pointant toujours vers une fiche de révision.
 */
export function IconeFicheLiee({ className, taille = 13 }: Props): JSX.Element {
  return (
    <svg {...commun(taille, className)}>
      <rect x="4" y="6" width="16" height="12" rx="2" />
      <path d="M7.5 10h9M7.5 13.5h5.5" />
    </svg>
  )
}

/** Dossier de données locales (bouton "Mes données" de la barre de navigation). */
export function IconeDonnees({ className, taille = 17 }: Props): JSX.Element {
  return (
    <svg {...commun(taille, className)}>
      <path d="M3.5 8.5h17v9.2a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8Z" />
      <path d="M3.5 8.5 5 5.2a1.8 1.8 0 0 1 1.6-1h10.8a1.8 1.8 0 0 1 1.6 1l1.5 3.3" />
      <path d="M10 12.5h4" />
    </svg>
  )
}

/** Écriture d'un fichier de sauvegarde sur le disque (bouton d'export). */
export function IconeExport({ className, taille = 15 }: Props): JSX.Element {
  return (
    <svg {...commun(taille, className)}>
      <path d="M12 3.5v10" />
      <path d="M8.2 10.2 12 14l3.8-3.8" />
      <path d="M4.5 16v2.7a1.8 1.8 0 0 0 1.8 1.8h11.4a1.8 1.8 0 0 0 1.8-1.8V16" />
    </svg>
  )
}
