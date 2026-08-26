interface Props {
  className?: string
}

/** Marqueur d'événement personnalisé dans le planning (vs. une révision de fiche). */
export default function IconeEvenement({ className }: Props): JSX.Element {
  return (
    <svg
      width={15}
      height={15}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="5.5" width="16" height="15" rx="2.2" />
      <path d="M4 10h16" />
      <path d="M8.5 3.5v3.5M15.5 3.5v3.5" />
      <circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  )
}
