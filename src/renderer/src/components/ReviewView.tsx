import { useEffect, useState } from 'react'
import type { Fiche, Flashcard } from '@lib/db'
import type { Difficulte } from '@lib/spacedRepetition'
import { api } from '../api'

interface Props {
  ficheId: number
  onTermine: () => void
}

type Phase = 'chargement' | 'resume' | 'flashcards' | 'difficulte' | 'termine'

export default function ReviewView({ ficheId, onTermine }: Props): JSX.Element {
  const [fiche, setFiche] = useState<Fiche | undefined>(undefined)
  const [flashcards, setFlashcards] = useState<Flashcard[]>([])
  const [phase, setPhase] = useState<Phase>('chargement')
  const [indexCarte, setIndexCarte] = useState(0)
  const [reponseRevelee, setReponseRevelee] = useState(false)
  const [ficheApresRevision, setFicheApresRevision] = useState<Fiche | null>(null)

  useEffect(() => {
    let annule = false
    Promise.all([api.fiches.get(ficheId), api.flashcards.list(ficheId)]).then(([f, cartes]) => {
      if (annule) return
      setFiche(f)
      setFlashcards(cartes)
      setPhase('resume')
    })
    return () => {
      annule = true
    }
  }, [ficheId])

  function passerAuxFlashcards(): void {
    if (flashcards.length === 0) {
      setPhase('difficulte')
    } else {
      setIndexCarte(0)
      setReponseRevelee(false)
      setPhase('flashcards')
    }
  }

  function carteSuivante(): void {
    if (indexCarte + 1 < flashcards.length) {
      setIndexCarte(indexCarte + 1)
      setReponseRevelee(false)
    } else {
      setPhase('difficulte')
    }
  }

  async function enregistrer(difficulte: Difficulte): Promise<void> {
    const majoree = await api.revisions.record(ficheId, difficulte)
    setFicheApresRevision(majoree)
    setPhase('termine')
  }

  if (phase === 'chargement' || !fiche) return <p className="etat-vide">Chargement…</p>

  return (
    <div className="mode-revision">
      <div className="mode-revision-entete">
        <h2>{fiche.titre}</h2>
        <button className="btn btn-discret" onClick={onTermine}>
          Quitter
        </button>
      </div>

      {phase === 'resume' && (
        <div className="bloc-resume">
          <h3>Résumé</h3>
          <p>{fiche.resume || '(Pas de résumé pour cette fiche)'}</p>
          <button className="btn btn-primaire" onClick={passerAuxFlashcards}>
            {flashcards.length > 0 ? 'Commencer les flashcards' : 'Continuer'}
          </button>
        </div>
      )}

      {phase === 'flashcards' && (
        <div className="bloc-flashcard-revision">
          <p className="flashcard-progression">
            Carte {indexCarte + 1} / {flashcards.length}
          </p>
          <div className="carte-revision" onClick={() => setReponseRevelee(true)}>
            <p className="carte-revision-question">{flashcards[indexCarte].question}</p>
            {reponseRevelee ? (
              <p className="carte-revision-reponse">{flashcards[indexCarte].reponse}</p>
            ) : (
              <p className="carte-revision-indice">(Cliquer pour révéler la réponse)</p>
            )}
          </div>
          <button className="btn btn-primaire" onClick={carteSuivante} disabled={!reponseRevelee}>
            {indexCarte + 1 < flashcards.length ? 'Carte suivante' : 'Terminer les flashcards'}
          </button>
        </div>
      )}

      {phase === 'difficulte' && (
        <div className="bloc-difficulte">
          <h3>Comment as-tu trouvé cette révision ?</h3>
          <div className="boutons-difficulte">
            <button className="btn btn-dur" onClick={() => void enregistrer('dur')}>
              Dur
            </button>
            <button className="btn btn-moyen" onClick={() => void enregistrer('moyen')}>
              Moyen
            </button>
            <button className="btn btn-facile" onClick={() => void enregistrer('facile')}>
              Facile
            </button>
          </div>
        </div>
      )}

      {phase === 'termine' && ficheApresRevision && (
        <div className="bloc-termine">
          <p>Révision enregistrée ✅</p>
          <p>
            Prochaine révision le <strong>{ficheApresRevision.prochaine_revision}</strong> (dans{' '}
            {ficheApresRevision.intervalle_actuel} jour{ficheApresRevision.intervalle_actuel > 1 ? 's' : ''}).
          </p>
          <button className="btn btn-primaire" onClick={onTermine}>
            Retour
          </button>
        </div>
      )}
    </div>
  )
}
