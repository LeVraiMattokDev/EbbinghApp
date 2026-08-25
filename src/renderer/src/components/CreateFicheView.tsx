import { useState, type FormEvent } from 'react'
import { api } from '../api'

interface Props {
  onCreee: (ficheId: number) => void
}

export default function CreateFicheView({ onCreee }: Props): JSX.Element {
  const [titre, setTitre] = useState('')
  const [cours, setCours] = useState('')
  const [pages, setPages] = useState('')
  const [resume, setResume] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function soumettre(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (!titre.trim()) {
      setErreur('Le titre est obligatoire.')
      return
    }
    setErreur(null)
    setEnCours(true)
    try {
      const fiche = await api.fiches.create({ titre: titre.trim(), cours: cours.trim(), pages: pages.trim(), resume })
      onCreee(fiche.id)
    } finally {
      setEnCours(false)
    }
  }

  return (
    <form className="formulaire" onSubmit={(e) => void soumettre(e)}>
      <header className="formulaire-entete">
        <h2>Nouvelle fiche</h2>
        <p className="formulaire-aide">
          Une fiche = un contenu à mémoriser. Elle réapparaîtra automatiquement aux bons intervalles.
        </p>
      </header>

      <label className="champ">
        <span>Titre *</span>
        <input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex: La thermodynamique" autoFocus />
      </label>

      <label className="champ">
        <span>Cours</span>
        <input value={cours} onChange={(e) => setCours(e.target.value)} placeholder="Ex: Physique" />
      </label>

      <label className="champ">
        <span>Pages</span>
        <input value={pages} onChange={(e) => setPages(e.target.value)} placeholder="Ex: 12-18" />
      </label>

      <label className="champ">
        <span>Résumé</span>
        <textarea
          value={resume}
          onChange={(e) => setResume(e.target.value)}
          placeholder="Le contenu à retenir…"
          rows={10}
        />
      </label>

      {erreur && <p className="message-erreur">{erreur}</p>}

      <div className="formulaire-actions">
        <button className="btn btn-primaire" type="submit" disabled={enCours}>
          {enCours ? 'Création…' : 'Créer la fiche'}
        </button>
      </div>
    </form>
  )
}
