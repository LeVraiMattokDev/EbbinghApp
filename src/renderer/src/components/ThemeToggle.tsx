import { useState } from 'react'
import { getStoredTheme, setTheme, type Theme } from '../theme'

const SUIVANT: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' }
const LIBELLES: Record<Theme, string> = { system: 'Système', light: 'Clair', dark: 'Sombre' }

export default function ThemeToggle(): JSX.Element {
  const [theme, setThemeState] = useState<Theme>(() => getStoredTheme())

  function basculer(): void {
    const suivant = SUIVANT[theme]
    setTheme(suivant)
    setThemeState(suivant)
  }

  return (
    <button
      type="button"
      className="bouton-theme"
      onClick={basculer}
      title={`Thème : ${LIBELLES[theme]}. Cliquer pour changer.`}
      aria-label={`Changer de thème (actuel : ${LIBELLES[theme]})`}
    >
      {theme === 'system' && (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="4" width="18" height="13" rx="2" stroke="currentColor" strokeWidth="2" />
          <path d="M8 21h8M12 17v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
      {theme === 'light' && (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
          <path
            d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8L6 18M18 6l1.8-1.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )}
      {theme === 'dark' && (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </button>
  )
}
