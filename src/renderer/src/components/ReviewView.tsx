import { useEffect, useState, type CSSProperties } from 'react'
import type { Fiche, Flashcard, Profil } from '@lib/db'
import type { Difficulte } from '@lib/spacedRepetition'
import { progressionNiveau, xpRequisPourNiveau } from '@lib/gamification'
import { badgesDebloquesEntre, type BadgeEvalue } from '@lib/badges'
import { api } from '../api'
import { AnneauNiveau, Flamme } from './ProgressionWidget'

interface Props {
  ficheId: number
  onTermine: () => void
  onRevisionEnregistree?: () => void
}

type Phase = 'chargement' | 'resume' | 'flashcards' | 'difficulte' | 'termine'

interface Recompense {
  profilAvant: Profil
  profilApres: Profil
  xpGagne: number
  monteeDeNiveau: boolean
  serieProlongee: boolean
  nouveauxBadges: BadgeEvalue[]
}

const ETINCELLES = [0, 1, 2, 3, 4, 5, 6, 7]

export default function ReviewView({ ficheId, onTermine, onRevisionEnregistree }: Props): JSX.Element {
  const [fiche, setFiche] = useState<Fiche | undefined>(undefined)
  const [flashcards, setFlashcards] = useState<Flashcard[]>([])
  const [phase, setPhase] = useState<Phase>('chargement')
  const [indexCarte, setIndexCarte] = useState(0)
  const [reponseRevelee, setReponseRevelee] = useState(false)
  const [ficheApresRevision, setFicheApresRevision] = useState<Fiche | null>(null)
  const [recompense, setRecompense] = useState<Recompense | null>(null)
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false)
  const [largeurBarre, setLargeurBarre] = useState(0)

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

  // La barre part de l'état d'avant la révision puis se remplit : c'est l'animation
  // qui rend le gain d'XP lisible (une montée de niveau repart de zéro).
  useEffect(() => {
    if (!recompense) return
    const depart = recompense.monteeDeNiveau ? 0 : progressionNiveau(recompense.profilAvant.xp)
    setLargeurBarre(depart)
    const t = setTimeout(() => setLargeurBarre(progressionNiveau(recompense.profilApres.xp)), 150)
    return () => clearTimeout(t)
  }, [recompense])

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
    if (enregistrementEnCours) return
    setEnregistrementEnCours(true)
    try {
      const profilAvant = await api.profil.get()
      const majoree = await api.revisions.record(ficheId, difficulte)
      const profilApres = await api.profil.get()
      setFicheApresRevision(majoree)
      setRecompense({
        profilAvant,
        profilApres,
        xpGagne: profilApres.xp - profilAvant.xp,
        monteeDeNiveau: profilApres.niveau > profilAvant.niveau,
        serieProlongee: profilApres.serie_actuelle > profilAvant.serie_actuelle,
        nouveauxBadges: badgesDebloquesEntre(profilAvant, profilApres)
      })
      setPhase('termine')
      onRevisionEnregistree?.()
    } finally {
      setEnregistrementEnCours(false)
    }
  }

  if (phase === 'chargement' || !fiche) return <p className="etat-vide">Chargement…</p>

  const totalEtapes = flashcards.length + 1
  const etapeCourante = phase === 'resume' ? 1 : phase === 'flashcards' ? indexCarte + 2 : totalEtapes + 1
  const avancement = Math.min(1, (etapeCourante - 1) / totalEtapes)

  return (
    <div className="mode-revision">
      <div className="mode-revision-entete">
        <div>
          <p className="mode-revision-surtitre">Révision en cours</p>
          <h2>{fiche.titre}</h2>
        </div>
        <button className="btn btn-discret" onClick={onTermine}>
          Quitter
        </button>
      </div>

      {phase !== 'termine' && (
        <div className="jauge-etapes" aria-hidden="true">
          <span className="jauge-etapes-remplissage" style={{ width: `${avancement * 100}%` }} />
        </div>
      )}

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
          <div
            className={reponseRevelee ? 'carte-revision carte-revision-revelee' : 'carte-revision'}
            onClick={() => setReponseRevelee(true)}
          >
            <p className="carte-revision-question">{flashcards[indexCarte].question}</p>
            {reponseRevelee ? (
              <p className="carte-revision-reponse">{flashcards[indexCarte].reponse}</p>
            ) : (
              <p className="carte-revision-indice">Cliquer pour révéler la réponse</p>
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
          <p className="bloc-difficulte-aide">
            Ta réponse ajuste l'intervalle avant la prochaine révision — et l'XP gagné.
          </p>
          <div className="boutons-difficulte">
            <button className="btn btn-dur" disabled={enregistrementEnCours} onClick={() => void enregistrer('dur')}>
              Dur
              <span className="btn-difficulte-xp">+8 XP</span>
            </button>
            <button className="btn btn-moyen" disabled={enregistrementEnCours} onClick={() => void enregistrer('moyen')}>
              Moyen
              <span className="btn-difficulte-xp">+10 XP</span>
            </button>
            <button
              className="btn btn-facile"
              disabled={enregistrementEnCours}
              onClick={() => void enregistrer('facile')}
            >
              Facile
              <span className="btn-difficulte-xp">+12 XP</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'termine' && ficheApresRevision && recompense && (
        <div className="bloc-termine">
          <div className="celebration-gain">
            <div className="etincelles" aria-hidden="true">
              {ETINCELLES.map((i) => (
                <span key={i} className="etincelle" style={{ '--i': i } as CSSProperties} />
              ))}
            </div>
            <div className="pastille-xp">
              <span className="pastille-xp-valeur">+{recompense.xpGagne}</span>
              <span className="pastille-xp-unite">XP</span>
            </div>
          </div>

          <p className="celebration-titre">Révision enregistrée</p>

          {recompense.monteeDeNiveau && (
            <div className="banniere-niveau">
              <span className="banniere-niveau-eclat" aria-hidden="true" />
              Niveau {recompense.profilApres.niveau} atteint !
            </div>
          )}

          <div className="celebration-progression">
            <AnneauNiveau niveau={recompense.profilApres.niveau} progression={largeurBarre} taille={48} />
            <div className="celebration-progression-detail">
              <span className="barre-xp">
                <span className="barre-xp-remplissage barre-xp-animee" style={{ width: `${largeurBarre * 100}%` }} />
              </span>
              <p className="panneau-legende">
                {recompense.profilApres.xp - xpRequisPourNiveau(recompense.profilApres.niveau)} / 100 XP vers le niveau{' '}
                {recompense.profilApres.niveau + 1}
              </p>
            </div>
          </div>

          {recompense.serieProlongee && (
            <p className="celebration-serie">
              <Flamme active />
              Série de {recompense.profilApres.serie_actuelle} jour
              {recompense.profilApres.serie_actuelle > 1 ? 's' : ''} — continue comme ça !
            </p>
          )}

          {recompense.nouveauxBadges.length > 0 && (
            <div className="celebration-badges">
              <p className="panneau-section">Nouveau succès débloqué</p>
              <div className="grille-badges">
                {recompense.nouveauxBadges.map((badge) => (
                  <div key={badge.id} className="badge-succes badge-succes-obtenu badge-succes-nouveau">
                    <span className="badge-succes-icone">{badge.icone}</span>
                    <span className="badge-succes-libelle">{badge.libelle}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="celebration-prochaine">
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
