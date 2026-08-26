import { useEffect, useRef, useState } from 'react'
import type { PieceJointe } from '@lib/db'
import { api } from '../api'
import { useConfirmer } from './Confirmation'
import { messageErreur } from '../erreurs'

interface Props {
  ficheId: number
}

function formaterTaille(octets: number): string {
  if (octets < 1024) return `${octets} o`
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`
  return `${(octets / (1024 * 1024)).toFixed(1)} Mo`
}

export default function AttachmentsSection({ ficheId }: Props): JSX.Element {
  const [pieces, setPieces] = useState<PieceJointe[] | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const ficheIdActuelRef = useRef(ficheId)
  const confirmer = useConfirmer()

  async function recharger(): Promise<void> {
    const idAuMoment = ficheId
    try {
      const liste = await api.attachments.list(idAuMoment)
      // Ignore une réponse obsolète : l'utilisateur a navigué vers une autre fiche
      // avant que cette requête ne se termine.
      if (ficheIdActuelRef.current !== idAuMoment) return
      setPieces(liste)
    } catch (err) {
      if (ficheIdActuelRef.current !== idAuMoment) return
      setPieces([])
      setErreur(`Lecture des pièces jointes impossible : ${messageErreur(err)}`)
    }
  }

  useEffect(() => {
    ficheIdActuelRef.current = ficheId
    setPieces(null)
    setErreur(null)
    void recharger()
    return () => {
      ficheIdActuelRef.current = -1
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ficheId])

  async function ajouter(): Promise<void> {
    setEnCours(true)
    try {
      await api.attachments.choisirEtAjouter(ficheId)
      setErreur(null)
      await recharger()
    } catch (err) {
      // Un fichier verrouillé ou illisible ne donnait aucun retour : le bouton se
      // réactivait simplement et la liste restait vide.
      setErreur(`Ajout de la pièce jointe impossible : ${messageErreur(err)}`)
    } finally {
      setEnCours(false)
    }
  }

  async function ouvrir(id: number, nom: string): Promise<void> {
    try {
      await api.attachments.ouvrir(id)
      setErreur(null)
    } catch (err) {
      setErreur(`Ouverture de « ${nom} » impossible : ${messageErreur(err)}`)
    }
  }

  async function supprimer(id: number, nom: string): Promise<void> {
    const confirme = await confirmer({
      titre: `Supprimer la pièce jointe « ${nom} » ?`,
      message: "Le fichier copié dans le dossier de données de l'app sera effacé. L'original sur ton disque n'est pas touché.",
      libelleConfirmer: 'Supprimer',
      destructif: true
    })
    if (!confirme) return
    try {
      await api.attachments.delete(id)
      setErreur(null)
      await recharger()
    } catch (err) {
      setErreur(`Suppression de « ${nom} » impossible : ${messageErreur(err)}`)
    }
  }

  return (
    <div className="bloc-attachments">
      <div className="bloc-attachments-entete">
        <h3>Pièces jointes ({pieces?.length ?? 0})</h3>
        <button className="btn btn-secondaire" disabled={enCours} onClick={() => void ajouter()}>
          + Ajouter un fichier
        </button>
      </div>

      {erreur && <p className="message-erreur">{erreur}</p>}

      {pieces === null && <p className="etat-vide-sous-texte">Chargement…</p>}
      {pieces !== null && pieces.length === 0 && (
        <p className="etat-vide-sous-texte">Aucune pièce jointe pour l'instant.</p>
      )}

      {pieces?.map((piece) => (
        <div className="attachment-item" key={piece.id}>
          <div className="attachment-item-info">
            <p className="attachment-item-nom">{piece.nom_original}</p>
            <p className="attachment-item-taille">{formaterTaille(piece.taille_octets)}</p>
          </div>
          <div className="attachment-item-actions">
            <button
              className="btn btn-discret btn-petit"
              onClick={() => void ouvrir(piece.id, piece.nom_original)}
              aria-label={`Ouvrir ${piece.nom_original}`}
            >
              Ouvrir
            </button>
            <button
              className="btn btn-danger btn-petit"
              onClick={() => void supprimer(piece.id, piece.nom_original)}
              aria-label={`Supprimer ${piece.nom_original}`}
            >
              Supprimer
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
