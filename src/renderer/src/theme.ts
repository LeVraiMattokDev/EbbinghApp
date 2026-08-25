export type Theme = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'ebbinghapp-theme'

/** Lit la préférence enregistrée ; 'system' par défaut (et si le stockage est indisponible). */
export function getStoredTheme(): Theme {
  try {
    const valeur = localStorage.getItem(STORAGE_KEY)
    if (valeur === 'light' || valeur === 'dark' || valeur === 'system') return valeur
  } catch {
    // localStorage indisponible (rare en Electron) : on retombe sur le thème système.
  }
  return 'system'
}

/**
 * Applique le thème au document. 'system' retire l'attribut pour laisser le CSS
 * suivre `prefers-color-scheme` ; 'light'/'dark' le forcent via [data-theme].
 */
export function applyTheme(theme: Theme): void {
  const racine = document.documentElement
  if (theme === 'system') racine.removeAttribute('data-theme')
  else racine.setAttribute('data-theme', theme)
}

export function setTheme(theme: Theme): void {
  applyTheme(theme)
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Persistance best-effort : le thème reste actif pour la session en cours.
  }
}
