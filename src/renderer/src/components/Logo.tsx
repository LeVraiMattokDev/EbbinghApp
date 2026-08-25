interface Props {
  size?: number
  className?: string
}

/** Logo EbbinghApp : la courbe de l'oubli qui remonte à chaque révision (voir resources/logo.svg). */
export default function Logo({ size = 32, className }: Props): JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="EbbinghApp"
      className={className}
    >
      <defs>
        <linearGradient id="logo-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#4338ca" />
        </linearGradient>
        <linearGradient id="logo-curve" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#c7d2fe" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="96" height="96" rx="24" fill="url(#logo-bg)" />

      <path
        d="M 14 38
           C 22 50, 26 58, 30 66
           L 32 52
           C 40 58, 45 64, 50 70
           L 53 46
           C 61 51, 67 55, 72 60
           L 75 34
           C 80 37, 84 40, 87 43"
        fill="none"
        stroke="url(#logo-curve)"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <circle cx="32" cy="52" r="4.2" fill="#ffffff" />
      <circle cx="53" cy="46" r="4.2" fill="#ffffff" />
      <circle cx="75" cy="34" r="4.6" fill="#fbbf24" />
    </svg>
  )
}
