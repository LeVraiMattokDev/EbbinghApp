import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useFermetureEchap } from '../useModale'

export interface OptionsConfirmation {
  titre: string
  /** Précision sur ce qui va être supprimé/modifié, et sur ce qui est irréversible. */
  message?: string
  libelleConfirmer?: string
  /** Action destructrice : le bouton de confirmation prend la couleur de danger. */
  destructif?: boolean
}

type Confirmer = (options: OptionsConfirmation) => Promise<boolean>

const ContexteConfirmation = createContext<Confirmer | null>(null)

/**
 * Remplace `window.confirm()` : la boîte native de Chromium est étrangère au reste de
 * l'app (police, thème sombre, texte anglais des boutons) et bloque le processus de
 * rendu. Cette version reprend les styles de modale du projet.
 */
export function ConfirmationProvider({ children }: { children: ReactNode }): JSX.Element {
  const [demande, setDemande] = useState<OptionsConfirmation | null>(null)
  const resoudreRef = useRef<((reponse: boolean) => void) | null>(null)

  const confirmer = useCallback<Confirmer>((options) => {
    setDemande(options)
    return new Promise<boolean>((resoudre) => {
      resoudreRef.current = resoudre
    })
  }, [])

  const repondre = useCallback((reponse: boolean) => {
    setDemande(null)
    resoudreRef.current?.(reponse)
    resoudreRef.current = null
  }, [])

  return (
    <ContexteConfirmation.Provider value={confirmer}>
      {children}
      {demande && <BoiteConfirmation options={demande} onRepondre={repondre} />}
    </ContexteConfirmation.Provider>
  )
}

function BoiteConfirmation({
  options,
  onRepondre
}: {
  options: OptionsConfirmation
  onRepondre: (reponse: boolean) => void
}): JSX.Element {
  const boutonConfirmer = useRef<HTMLButtonElement>(null)
  useFermetureEchap(() => onRepondre(false))

  useEffect(() => {
    boutonConfirmer.current?.focus()
  }, [])

  return (
    <div className="modale-overlay" onClick={() => onRepondre(false)}>
      <div
        className="modale-contenu modale-confirmation"
        role="alertdialog"
        aria-modal="true"
        aria-label={options.titre}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="modale-confirmation-titre">{options.titre}</p>
        {options.message && <p className="modale-confirmation-message">{options.message}</p>}
        <div className="formulaire-actions">
          <button type="button" className="btn btn-discret" onClick={() => onRepondre(false)}>
            Annuler
          </button>
          <button
            type="button"
            ref={boutonConfirmer}
            className={options.destructif ? 'btn btn-destructif' : 'btn btn-primaire'}
            onClick={() => onRepondre(true)}
          >
            {options.libelleConfirmer ?? 'Confirmer'}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Ouvre une confirmation et attend la réponse : `if (!(await confirmer({...}))) return`. */
export function useConfirmer(): Confirmer {
  const confirmer = useContext(ContexteConfirmation)
  if (!confirmer) throw new Error('useConfirmer doit être utilisé dans un <ConfirmationProvider>')
  return confirmer
}
