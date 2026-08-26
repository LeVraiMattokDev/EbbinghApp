import type { Note } from '@lib/db'
import { rendreApercuMarkdownLeger } from '../markdownLeger'
import { IconeFicheLiee } from './IconesUI'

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
    // Toute la carte reste cliquable à la souris, mais l'accès clavier passe par le titre
    // (un bouton) : imbriquer des boutons dans un conteneur role="button" serait invalide.
    <div className="carte-note" onClick={onOuvrir}>
      <div className="carte-note-entete">
        <h3>
          <button type="button" className="carte-note-titre" onClick={onOuvrir}>
            {note.titre}
          </button>
        </h3>
        <button
          className="btn btn-danger btn-petit"
          aria-label={`Supprimer la note ${note.titre}`}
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
          <button
            type="button"
            className="badge-fiche"
            aria-label={`Ouvrir la fiche ${ficheTitre}`}
            onClick={(e) => {
              e.stopPropagation()
              onOuvrirFiche(note.fiche_id as number)
            }}
          >
            <IconeFicheLiee />
            {ficheTitre}
          </button>
        )}
      </div>
    </div>
  )
}
