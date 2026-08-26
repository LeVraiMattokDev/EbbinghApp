import { useEffect, useRef } from 'react'

/**
 * Ferme une boîte de dialogue à la touche Échap et rend le focus à l'élément qui
 * l'avait ouverte à sa fermeture (sans ça, le focus clavier repartait au début du
 * document après chaque modale).
 *
 * Le callback est gardé dans une ref : l'abonnement clavier et la restauration du
 * focus ne doivent se faire qu'au montage/démontage, même si l'appelant passe une
 * lambda recréée à chaque rendu.
 */
export function useFermetureEchap(onFermer: () => void): void {
  const fermerRef = useRef(onFermer)
  fermerRef.current = onFermer

  useEffect(() => {
    const elementActif = document.activeElement as HTMLElement | null

    function surTouche(evenement: KeyboardEvent): void {
      if (evenement.key === 'Escape') {
        evenement.stopPropagation()
        fermerRef.current()
      }
    }

    document.addEventListener('keydown', surTouche)
    return () => {
      document.removeEventListener('keydown', surTouche)
      if (elementActif?.isConnected) elementActif.focus()
    }
  }, [])
}
