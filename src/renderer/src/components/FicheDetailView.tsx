import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Fiche, Flashcard } from '@lib/db'
import { depuisDateISO } from '@lib/spacedRepetition'
import { api } from '../api'
import AttachmentsSection from './AttachmentsSection'
import ImportJsonModal from './ImportJsonModal'

interface Props {
  ficheId: number
  onReviser: (ficheId: number) => void
  onRetour: () => void
}

function formaterDate(iso: string): string {
  // iso est une date sans heure ('YYYY-MM-DD') : la parser en local (pas new Date(iso),
  // interprété comme UTC minuit et pouvant afficher la veille selon le fuseau du poste).
  return depuisDateISO(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function FicheDetailView({ ficheId, onReviser, onRetour }: Props): JSX.Element {
  const [fiche, setFiche] = useState<Fiche | null | undefined>(null)
  const [flashcards, setFlashcards] = useState<Flashcard[]>([])
  const [question, setQuestion] = useState('')
  const [reponse, setReponse] = useState('')
  const [modaleImportOuverte, setModaleImportOuverte] = useState(false)
  const ficheIdActuelRef = useRef(ficheId)

  async function recharger(): Promise<void> {
    const idAuMoment = ficheId
    const [f, cartes] = await Promise.all([api.fiches.get(idAuMoment), api.flashcards.list(idAuMoment)])
    // Ignore une réponse obsolète : l'utilisateur a navigué vers une autre fiche
    // avant que cette requête ne se termine.
    if (ficheIdActuelRef.current !== idAuMoment) return
    setFiche(f ?? undefined)
    setFlashcards(cartes)
  }

  useEffect(() => {
    ficheIdActuelRef.current = ficheId
    setFiche(null)
    void recharger()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ficheId])

  async function ajouterFlashcard(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (!question.trim() || !reponse.trim()) return
    await api.flashcards.create(ficheId, question.trim(), reponse.trim())
    setQuestion('')
    setReponse('')
    await recharger()
  }

  async function supprimerFlashcard(id: number, question: string): Promise<void> {
    if (!confirm(`Supprimer la flashcard "${question}" ?`)) return
    await api.flashcards.delete(id)
    await recharger()
  }

  async function importerFlashcards(cartes: { question: string; reponse: string }[]): Promise<void> {
    await api.flashcards.createMany(ficheId, cartes)
    setModaleImportOuverte(false)
    await recharger()
  }

  if (fiche === null) return <p className="etat-vide">Chargement…</p>
  if (fiche === undefined) return <p className="etat-vide">Fiche introuvable.</p>

  return (
    <div className="detail-fiche">
      <button className="btn btn-discret" onClick={onRetour}>
        ← Retour
      </button>

      <div className="detail-fiche-entete">
        <h2>{fiche.titre}</h2>
        <button className="btn btn-primaire" onClick={() => onReviser(fiche.id)}>
          Réviser cette fiche
        </button>
      </div>
      <p className="carte-fiche-meta">
        {fiche.cours || 'Sans matière'} {fiche.pages && `· p. ${fiche.pages}`} · {fiche.nb_revisions} révision(s)
      </p>
      <p className="carte-fiche-meta detail-fiche-echeance">
        Prochaine révision : {formaterDate(fiche.prochaine_revision)}
        {flashcards.length > 0 && ' (échéance de la carte la plus proche, chaque carte a son propre cycle)'}
      </p>

      {fiche.resume && (
        <div className="bloc-resume">
          <h3>Résumé</h3>
          <p>{fiche.resume}</p>
        </div>
      )}

      <div className="bloc-flashcards">
        <div className="bloc-flashcards-entete">
          <h3>Flashcards ({flashcards.length})</h3>
          <button className="btn btn-secondaire" onClick={() => setModaleImportOuverte(true)}>
            Importer via IA
          </button>
        </div>
        {flashcards.map((carte) => (
          <div className="flashcard-item" key={carte.id}>
            <div>
              <p className="flashcard-item-question">{carte.question}</p>
              <p className="flashcard-item-reponse">{carte.reponse}</p>
            </div>
            <button
              className="btn btn-danger btn-petit"
              onClick={() => void supprimerFlashcard(carte.id, carte.question)}
            >
              Supprimer
            </button>
          </div>
        ))}

        <form className="formulaire-flashcard" onSubmit={(e) => void ajouterFlashcard(e)}>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Question"
          />
          <input
            value={reponse}
            onChange={(e) => setReponse(e.target.value)}
            placeholder="Réponse"
          />
          <button className="btn btn-secondaire" type="submit">
            + Ajouter
          </button>
        </form>
      </div>

      <AttachmentsSection ficheId={ficheId} />

      {modaleImportOuverte && (
        <ImportJsonModal
          ficheTitre={fiche.titre}
          onFermer={() => setModaleImportOuverte(false)}
          onImporter={importerFlashcards}
        />
      )}
    </div>
  )
}
