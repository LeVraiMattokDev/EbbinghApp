interface Props {
  className?: string
}

const commun = {
  width: 40,
  height: 40,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true
}

/** "Tout est à jour" — anneau complet + coche, écho visuel de l'anneau de progression. */
export function IconeToutEstAJour({ className }: Props): JSX.Element {
  return (
    <svg {...commun} className={className}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M8 12.3 10.8 15 16 9.3" />
    </svg>
  )
}

/** "Aucune fiche" — pile de fiches, littéralement le concept central de l'app. */
export function IconeAucuneFiche({ className }: Props): JSX.Element {
  return (
    <svg {...commun} className={className}>
      <rect x="5.5" y="8.5" width="13" height="9" rx="1.6" transform="rotate(-4 12 13)" opacity="0.5" />
      <rect x="5.5" y="7" width="13" height="9" rx="1.6" />
      <path d="M8.5 10.7h7M8.5 13.2h4.5" />
    </svg>
  )
}
