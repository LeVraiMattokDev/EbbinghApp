import type { Note } from '@lib/db'
import { rendreApercuMarkdownLeger } from '../markdownLeger'

interface Props {
  note: Note
  ficheTitre?: string
  onOuvrir: () => void
  onOuvrirFiche: (ficheId: number) => void
  onSupprimer: () => void
}

function formaterDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function NoteCard({ note, ficheTitre, onOuvrir, onOuvrirFiche, onSupprimer }: Props): JSX.Element {
  return (
    <div className="carte-note" onClick={onOuvrir}>
      <div className="carte-note-entete">
        <h3>{note.titre}</h3>
        <button
          className="btn btn-danger btn-petit"
          onClick={(e) => {
            e.stopPropagation()
            onSupprimer()
          }}
        >
          Supprimer
        </button>
      </div>
      {note.contenu.trim() && (
        <p className="carte-note-apercu">{rendreApercuMarkdownLeger(note.contenu, 160)}</p>
      )}
      <div className="carte-note-pied">
        <span className="carte-note-date">Modifiée le {formaterDate(note.date_modification)}</span>
        {note.fiche_id !== null && ficheTitre && (
          <span
            className="badge-fiche"
            onClick={(e) => {
              e.stopPropagation()
              onOuvrirFiche(note.fiche_id as number)
            }}
          >
            📎 {ficheTitre}
          </span>
        )}
      </div>
    </div>
  )
}
