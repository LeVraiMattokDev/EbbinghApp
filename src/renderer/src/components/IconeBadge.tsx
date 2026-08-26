import type { IdIconeBadge } from '@lib/badges'

interface Props {
  id: IdIconeBadge
  className?: string
}

/**
 * Petit système d'icônes cohérent (traits, currentColor, même viewBox 24x24) pour
 * les succès — remplace les emojis utilisés initialement par src/lib/badges.ts.
 */
export default function IconeBadge({ id, className }: Props): JSX.Element {
  const commun = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true
  }

  switch (id) {
    case 'pousse':
      return (
        <svg {...commun}>
          <path d="M12 21v-8" />
          <path d="M12 13c-3.2 0-5.5-2.3-5.5-5.5 3.2 0 5.5 2.3 5.5 5.5Z" />
          <path d="M12 13c3.2 0 5.5-2.3 5.5-5.5-3.2 0-5.5 2.3-5.5 5.5Z" />
        </svg>
      )
    case 'flamme':
      return (
        <svg width={20} height={20} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 2c.6 3.2-1.3 4.6-2.7 6.1C7.7 9.8 6.5 11.3 6.5 14a5.5 5.5 0 0 0 11 0c0-2.2-1-3.7-2.2-5.2-.5 1-1.2 1.7-2.1 2 .7-2.6.3-6-1.2-8.8Z"
            fill="currentColor"
          />
        </svg>
      )
    case 'racines':
      return (
        <svg {...commun}>
          <circle cx="12" cy="7.5" r="4.2" />
          <path d="M12 11.5v9" />
          <path d="M12 16.5 8.5 21M12 16.5 15.5 21" />
        </svg>
      )
    case 'pas':
      return (
        <svg {...commun} strokeWidth={1.4} fill="currentColor" stroke="none">
          <ellipse cx="8.5" cy="8" rx="2.1" ry="3" transform="rotate(-18 8.5 8)" />
          <ellipse cx="15.5" cy="15.5" rx="2.1" ry="3" transform="rotate(18 15.5 15.5)" />
        </svg>
      )
    case 'sommet':
      return (
        <svg {...commun}>
          <circle cx="17.5" cy="6" r="1.8" />
          <path d="M3 18.5 8.5 10l3.5 4.5 2-2.5 6 6.5Z" />
        </svg>
      )
    case 'drapeau':
      return (
        <svg {...commun}>
          <path d="M6 21V3" />
          <path d="M6 4.5 17 8l-11 3.5Z" />
        </svg>
      )
    case 'bourse':
      return (
        <svg {...commun}>
          <path d="M8.5 8c0-2.2 1.6-4 3.5-4s3.5 1.8 3.5 4" />
          <path d="M6 8h12l-1.4 10.3a2 2 0 0 1-2 1.7h-5.2a2 2 0 0 1-2-1.7Z" />
        </svg>
      )
    case 'couronne':
      return (
        <svg {...commun} strokeLinejoin="round">
          <path d="M4.5 18.5h15l-1.2-9-4 4-2.3-6.5-2.3 6.5-4-4Z" />
        </svg>
      )
    case 'eclair':
      return (
        <svg {...commun} fill="currentColor" stroke="none">
          <path d="M13 2 4.5 14h5.7l-1.2 8L19 10h-5.7Z" />
        </svg>
      )
    case 'medaille':
      return (
        <svg {...commun}>
          <path d="M8.5 3 12 9l3.5-6" />
          <circle cx="12" cy="14.5" r="5" />
          <path d="M12 11.8v5.4M9.8 14.5h4.4" />
        </svg>
      )
  }
}
