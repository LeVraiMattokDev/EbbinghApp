import type { Note } from '@lib/db'
import { rendreMarkdownLeger } from '../markdownLeger'
import { useFermetureEchap } from '../useModale'
import { IconeFicheLiee } from './IconesUI'

interface Props {
  note: Note
  ficheTitre?: string
  onModifier: () => void
  onFermer: () => void
  onOuvrirFiche: (ficheId: number) => void
}

function formaterDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function NoteLectureModal({ note, ficheTitre, onModifier, onFermer, onOuvrirFiche }: Props): JSX.Element {
  const contenuRendu = rendreMarkdownLeger(note.contenu)
  useFermetureEchap(onFermer)

  return (
    <div className="modale-overlay" onClick={onFermer}>
      <div
        className="modale-contenu"
        role="dialog"
        aria-modal="true"
        aria-label={note.titre}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modale-entete">
          <h3>{note.titre}</h3>
          <button className="btn btn-discret btn-petit" onClick={onFermer} type="button" aria-label="Fermer">
            ✕
          </button>
        </div>

        <div className="note-lecture-corps">
          <div className="note-lecture-meta">
            <span>Modifiée le {formaterDate(note.date_modification)}</span>
            {note.fiche_id !== null && ficheTitre && (
              <button
                type="button"
                className="badge-fiche"
                aria-label={`Ouvrir la fiche ${ficheTitre}`}
                onClick={() => onOuvrirFiche(note.fiche_id as number)}
              >
                <IconeFicheLiee />
                {ficheTitre}
              </button>
            )}
          </div>

          {contenuRendu ? (
            <div className="note-lecture-contenu">{contenuRendu}</div>
          ) : (
            <p className="etat-vide-sous-texte">Cette note n'a pas encore de contenu.</p>
          )}

          <div className="formulaire-actions">
            <button className="btn btn-discret" onClick={onFermer} type="button">
              Fermer
            </button>
            <button className="btn btn-primaire" onClick={onModifier} type="button">
              Modifier
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
