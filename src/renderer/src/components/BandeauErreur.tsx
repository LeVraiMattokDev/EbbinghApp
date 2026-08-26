import { useEffect, useState } from 'react'
import { surErreurApi, type ErreurApi } from '../api'

const DUREE_AFFICHAGE_MS = 9000
const MAX_AFFICHEES = 3

/**
 * Signale à l'utilisateur qu'un appel à la base locale a échoué. Sans ça, une écriture
 * ratée (base verrouillée, fiche supprimée entre-temps…) ne laissait qu'un message dans
 * la console : l'app semblait simplement « ne rien faire ».
 */
export default function BandeauErreur(): JSX.Element | null {
  const [erreurs, setErreurs] = useState<ErreurApi[]>([])

  useEffect(() => {
    return surErreurApi((erreur) => {
      setErreurs((precedentes) => [...precedentes, erreur].slice(-MAX_AFFICHEES))
      setTimeout(() => {
        setErreurs((precedentes) => precedentes.filter((e) => e.id !== erreur.id))
      }, DUREE_AFFICHAGE_MS)
    })
  }, [])

  if (erreurs.length === 0) return null

  return (
    <div className="pile-erreurs" role="alert" aria-live="assertive">
      {erreurs.map((erreur) => (
        <div className="bandeau-erreur" key={erreur.id}>
          <div className="bandeau-erreur-corps">
            <p className="bandeau-erreur-titre">L'opération n'a pas pu être effectuée</p>
            <p className="bandeau-erreur-message">{erreur.message}</p>
            <p className="bandeau-erreur-operation">{erreur.operation}</p>
          </div>
          <button
            type="button"
            className="bandeau-erreur-fermer"
            aria-label="Masquer ce message"
            onClick={() => setErreurs((precedentes) => precedentes.filter((e) => e.id !== erreur.id))}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}
