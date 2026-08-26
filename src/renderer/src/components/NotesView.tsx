import { useEffect, useState } from 'react'
import type { FicheAvecStatut, Note } from '@lib/db'
import { api } from '../api'
import { messageErreur } from '../erreurs'
import NoteCard from './NoteCard'
import NoteEditorModal from './NoteEditorModal'
import NoteLectureModal from './NoteLectureModal'
import { useConfirmer } from './Confirmation'
import { IconeAucuneNote } from './IconesEtatVide'

interface Props {
  refreshKey: number
  onOuvrirFiche: (ficheId: number) => void
}

export default function NotesView({ refreshKey, onOuvrirFiche }: Props): JSX.Element {
  const [notes, setNotes] = useState<Note[] | null>(null)
  const [fiches, setFiches] = useState<FicheAvecStatut[]>([])
  const [creationOuverte, setCreationOuverte] = useState(false)
  const [noteEnLecture, setNoteEnLecture] = useState<Note | null>(null)
  const [noteEnEdition, setNoteEnEdition] = useState<Note | null>(null)
  const [rechargementLocal, setRechargementLocal] = useState(0)
  const confirmer = useConfirmer()
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    let annule = false
    Promise.all([api.notes.list(), api.fiches.list()])
      .then(([notesRes, fichesRes]) => {
        if (annule) return
        setErreur(null)
        setNotes(notesRes)
        setFiches(fichesRes)
      })
      // Sans ce catch, la vue restait bloquée sur « Chargement… ».
      .catch((err) => {
        if (annule) return
        setNotes([])
        setErreur(messageErreur(err))
      })
    return () => {
      annule = true
    }
  }, [refreshKey, rechargementLocal])

  function recharger(): void {
    setRechargementLocal((v) => v + 1)
  }

  async function supprimer(id: number, titre: string): Promise<void> {
    const confirme = await confirmer({
      titre: `Supprimer la note « ${titre} » ?`,
      message: 'Son contenu sera définitivement perdu.',
      libelleConfirmer: 'Supprimer',
      destructif: true
    })
    if (!confirme) return
    try {
      await api.notes.delete(id)
      setErreur(null)
    } catch (err) {
      setErreur(`Suppression de « ${titre} » impossible : ${messageErreur(err)}`)
      return
    }
    recharger()
  }

  const fichesParId = new Map(fiches.map((fiche) => [fiche.id, fiche.titre]))

  return (
    <div className="vue-notes">
      <div className="vue-notes-entete">
        <h2>Notes</h2>
        <button className="btn btn-primaire" onClick={() => setCreationOuverte(true)}>
          + Nouvelle note
        </button>
      </div>

      {erreur && <p className="message-erreur">{erreur}</p>}

      {notes === null ? (
        <p className="etat-vide">Chargement…</p>
      ) : notes.length === 0 ? (
        <div className="etat-vide">
          <IconeAucuneNote className="etat-vide-illustration" />
          <p>Aucune note pour l'instant.</p>
          <p className="etat-vide-sous-texte">
            Une note sert à garder de côté un point à retravailler, en dehors du cycle de révision.
          </p>
        </div>
      ) : (
        <div className="liste-notes">
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              ficheTitre={note.fiche_id !== null ? fichesParId.get(note.fiche_id) : undefined}
              onOuvrir={() => setNoteEnLecture(note)}
              onOuvrirFiche={onOuvrirFiche}
              onSupprimer={() => void supprimer(note.id, note.titre)}
            />
          ))}
        </div>
      )}

      {creationOuverte && (
        <NoteEditorModal
          fiches={fiches}
          onFermer={() => setCreationOuverte(false)}
          onEnregistrer={async (input) => {
            await api.notes.create(input)
            setCreationOuverte(false)
            recharger()
          }}
        />
      )}

      {noteEnEdition && (
        <NoteEditorModal
          note={noteEnEdition}
          fiches={fiches}
          onFermer={() => setNoteEnEdition(null)}
          onEnregistrer={async (input) => {
            await api.notes.update(noteEnEdition.id, input)
            setNoteEnEdition(null)
            recharger()
          }}
        />
      )}

      {noteEnLecture && (
        <NoteLectureModal
          note={noteEnLecture}
          ficheTitre={noteEnLecture.fiche_id !== null ? fichesParId.get(noteEnLecture.fiche_id) : undefined}
          onFermer={() => setNoteEnLecture(null)}
          onModifier={() => {
            setNoteEnEdition(noteEnLecture)
            setNoteEnLecture(null)
          }}
          onOuvrirFiche={(ficheId) => {
            setNoteEnLecture(null)
            onOuvrirFiche(ficheId)
          }}
        />
      )}
    </div>
  )
}
