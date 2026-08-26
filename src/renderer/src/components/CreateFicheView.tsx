import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { messageErreur } from '../erreurs'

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
  const [matieresExistantes, setMatieresExistantes] = useState<string[]>([])

  useEffect(() => {
    let annule = false
    api.fiches
      .list()
      .then((res) => {
        if (annule) return
        const valeurs = Array.from(new Set(res.map((f) => f.cours).filter((c): c is string => Boolean(c)))).sort(
          (a, b) => a.localeCompare(b, 'fr')
        )
        setMatieresExistantes(valeurs)
      })
      // Suggestions de matières indisponibles : le formulaire reste utilisable tel quel,
      // inutile d'alarmer l'utilisateur, mais le rejet ne doit pas rester non géré.
      .catch((err) => {
        console.error('Lecture des matières existantes impossible :', err)
      })
    return () => {
      annule = true
    }
  }, [])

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
    } catch (err) {
      // Sans ce catch, une création en échec laissait le formulaire tel quel, sans message :
      // impossible de savoir si la fiche avait été enregistrée ou non.
      setErreur(`Création impossible : ${messageErreur(err)}`)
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
        <span>Matière</span>
        <input
          value={cours}
          onChange={(e) => setCours(e.target.value)}
          placeholder="Ex: Physique"
          list="matieres-existantes"
        />
        <datalist id="matieres-existantes">
          {matieresExistantes.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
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
