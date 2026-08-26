import { useState, type FormEvent } from 'react'
import type { FicheAvecStatut, Note, NouvelleNote } from '@lib/db'
import { useFermetureEchap } from '../useModale'

interface Props {
  note?: Note
  fiches: FicheAvecStatut[]
  onFermer: () => void
  onEnregistrer: (input: NouvelleNote) => Promise<void>
}

export default function NoteEditorModal({ note, fiches, onFermer, onEnregistrer }: Props): JSX.Element {
  const [titre, setTitre] = useState(note?.titre ?? '')
  const [contenu, setContenu] = useState(note?.contenu ?? '')
  const [ficheId, setFicheId] = useState<string>(note?.fiche_id != null ? String(note.fiche_id) : '')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  useFermetureEchap(onFermer)

  async function soumettre(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (!titre.trim()) {
      setErreur('Le titre est obligatoire.')
      return
    }
    setErreur(null)
    setEnCours(true)
    try {
      await onEnregistrer({
        titre: titre.trim(),
        contenu,
        fiche_id: ficheId ? Number(ficheId) : null
      })
    } catch {
      setErreur("La note n'a pas pu être enregistrée. Réessaie dans un instant.")
    } finally {
      setEnCours(false)
    }
  }

  return (
    <div className="modale-overlay" onClick={onFermer}>
      <form
        className="modale-contenu formulaire"
        role="dialog"
        aria-modal="true"
        aria-label={note ? 'Modifier la note' : 'Nouvelle note'}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => void soumettre(e)}
      >
        <h2>{note ? 'Modifier la note' : 'Nouvelle note'}</h2>

        <label className="champ">
          <span>Titre *</span>
          <input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex: Idée pour le résumé" autoFocus />
        </label>

        <label className="champ">
          <span>Contenu</span>
          <textarea
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            placeholder="Écris ta note ici…"
            rows={8}
          />
          <span className="champ-astuce">Markdown supporté : **gras**, # Titre, ## Sous-titre, - liste</span>
        </label>

        <label className="champ">
          <span>Lier à une fiche</span>
          <select value={ficheId} onChange={(e) => setFicheId(e.target.value)}>
            <option value="">Aucune</option>
            {fiches.map((fiche) => (
              <option key={fiche.id} value={fiche.id}>
                {fiche.titre}
              </option>
            ))}
          </select>
        </label>

        {erreur && <p className="message-erreur">{erreur}</p>}

        <div className="formulaire-actions">
          <button type="button" className="btn btn-discret" onClick={onFermer}>
            Annuler
          </button>
          <button className="btn btn-primaire" type="submit" disabled={enCours}>
            {enCours ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </div>
  )
}
