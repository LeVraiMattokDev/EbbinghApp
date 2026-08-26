import { useEffect, useState, type CSSProperties } from 'react'
import type { Fiche, Flashcard, Profil } from '@lib/db'
import type { Difficulte } from '@lib/spacedRepetition'
import { progressionNiveau, xpRequisPourNiveau } from '@lib/gamification'
import { badgesDebloquesEntre, type BadgeEvalue } from '@lib/badges'
import { api } from '../api'
import { AnneauNiveau, Flamme } from './ProgressionWidget'
import IconeBadge from './IconeBadge'

interface Props {
  ficheId: number
  onTermine: () => void
  onRevisionEnregistree?: () => void
}

// 'carte' = fiche avec flashcards : chaque carte est notée individuellement, tour à tour.
// 'difficulte-fiche' = fiche sans flashcards (résumé seul) : une seule note pour toute la fiche.
type Phase = 'chargement' | 'resume' | 'carte' | 'difficulte-fiche' | 'termine'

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
  const [derniereNote, setDerniereNote] = useState<Difficulte | null>(null)
  const [ficheApresRevision, setFicheApresRevision] = useState<Fiche | null>(null)
  const [profilAvant, setProfilAvant] = useState<Profil | null>(null)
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

  async function demarrerNotation(): Promise<void> {
    const profil = await api.profil.get()
    setProfilAvant(profil)
    if (flashcards.length === 0) {
      setPhase('difficulte-fiche')
    } else {
      setIndexCarte(0)
      setReponseRevelee(false)
      setDerniereNote(null)
      setPhase('carte')
    }
  }

  function terminerSession(profilFinal: Profil): void {
    if (!profilAvant) return
    setRecompense({
      profilAvant,
      profilApres: profilFinal,
      xpGagne: profilFinal.xp - profilAvant.xp,
      monteeDeNiveau: profilFinal.niveau > profilAvant.niveau,
      serieProlongee: profilFinal.serie_actuelle > profilAvant.serie_actuelle,
      nouveauxBadges: badgesDebloquesEntre(profilAvant, profilFinal)
    })
    setPhase('termine')
    onRevisionEnregistree?.()
  }

  async function noterCarte(difficulte: Difficulte): Promise<void> {
    if (enregistrementEnCours) return
    setEnregistrementEnCours(true)
    setDerniereNote(difficulte)
    try {
      const { fiche: ficheMaj } = await api.revisions.recordCard(flashcards[indexCarte].id, difficulte)
      const profilApres = await api.profil.get()
      setFicheApresRevision(ficheMaj)

      const dernieresCarte = indexCarte + 1 >= flashcards.length
      // Court instant pour laisser voir le retour visuel (couleur de la note) avant d'enchaîner.
      await new Promise((resolve) => setTimeout(resolve, 420))

      if (dernieresCarte) {
        terminerSession(profilApres)
      } else {
        setIndexCarte((i) => i + 1)
        setReponseRevelee(false)
        setDerniereNote(null)
      }
    } catch (err) {
      console.error("Échec de l'enregistrement de la révision de la carte :", err)
      // La note affichée sur la carte ne correspond à rien d'enregistré : revenir à
      // l'état "réponse révélée" pour laisser l'utilisateur réessayer.
      setDerniereNote(null)
    } finally {
      setEnregistrementEnCours(false)
    }
  }

  async function noterFiche(difficulte: Difficulte): Promise<void> {
    if (enregistrementEnCours) return
    setEnregistrementEnCours(true)
    try {
      const majoree = await api.revisions.record(ficheId, difficulte)
      const profilApres = await api.profil.get()
      setFicheApresRevision(majoree)
      terminerSession(profilApres)
    } finally {
      setEnregistrementEnCours(false)
    }
  }

  if (phase === 'chargement' || !fiche) return <p className="etat-vide">Chargement…</p>

  const totalEtapes = Math.max(flashcards.length, 1) + 1
  const etapeCourante =
    phase === 'resume' ? 1 : phase === 'carte' ? indexCarte + 2 : phase === 'difficulte-fiche' ? 2 : totalEtapes + 1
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
          <button className="btn btn-primaire" onClick={() => void demarrerNotation()}>
            {flashcards.length > 0 ? 'Commencer les flashcards' : 'Continuer'}
          </button>
        </div>
      )}

      {phase === 'carte' && (
        <div className="bloc-flashcard-revision">
          <p className="flashcard-progression">
            Carte {indexCarte + 1} / {flashcards.length}
          </p>
          <div
            className={
              'carte-revision' +
              (reponseRevelee ? ' carte-revision-revelee' : '') +
              (derniereNote ? ` carte-revision-notee carte-revision-notee-${derniereNote}` : '')
            }
            onClick={() => !derniereNote && setReponseRevelee(true)}
          >
            <p className="carte-revision-question">{flashcards[indexCarte].question}</p>
            {reponseRevelee ? (
              <p className="carte-revision-reponse">{flashcards[indexCarte].reponse}</p>
            ) : (
              <p className="carte-revision-indice">Cliquer pour révéler la réponse</p>
            )}
          </div>

          {reponseRevelee && (
            <div className="boutons-difficulte boutons-difficulte-carte">
              <button
                className="btn btn-dur"
                disabled={enregistrementEnCours}
                onClick={() => void noterCarte('dur')}
              >
                Dur
                <span className="btn-difficulte-xp">≈8 XP</span>
              </button>
              <button
                className="btn btn-moyen"
                disabled={enregistrementEnCours}
                onClick={() => void noterCarte('moyen')}
              >
                Moyen
                <span className="btn-difficulte-xp">≈10 XP</span>
              </button>
              <button
                className="btn btn-facile"
                disabled={enregistrementEnCours}
                onClick={() => void noterCarte('facile')}
              >
                Facile
                <span className="btn-difficulte-xp">≈12 XP</span>
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'difficulte-fiche' && (
        <div className="bloc-difficulte">
          <h3>Comment as-tu trouvé cette révision ?</h3>
          <p className="bloc-difficulte-aide">
            Cette fiche n'a pas de flashcards : ta réponse ajuste l'intervalle de toute la fiche.
          </p>
          <div className="boutons-difficulte">
            <button className="btn btn-dur" disabled={enregistrementEnCours} onClick={() => void noterFiche('dur')}>
              Dur
              <span className="btn-difficulte-xp">≈8 XP</span>
            </button>
            <button
              className="btn btn-moyen"
              disabled={enregistrementEnCours}
              onClick={() => void noterFiche('moyen')}
            >
              Moyen
              <span className="btn-difficulte-xp">≈10 XP</span>
            </button>
            <button
              className="btn btn-facile"
              disabled={enregistrementEnCours}
              onClick={() => void noterFiche('facile')}
            >
              Facile
              <span className="btn-difficulte-xp">≈12 XP</span>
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
          {flashcards.length > 0 && (
            <p className="celebration-detail-cartes">
              {flashcards.length} carte{flashcards.length > 1 ? 's' : ''} notée{flashcards.length > 1 ? 's' : ''}{' '}
              individuellement — chacune reprogrammée selon ta réponse.
            </p>
          )}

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
                    <span className="badge-succes-icone">
                      <IconeBadge id={badge.icone} />
                    </span>
                    <span className="badge-succes-libelle">{badge.libelle}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="celebration-prochaine">
            Prochaine révision le <strong>{ficheApresRevision.prochaine_revision}</strong>
            {flashcards.length === 0 && (
              <>
                {' '}
                (dans {ficheApresRevision.intervalle_actuel} jour
                {ficheApresRevision.intervalle_actuel > 1 ? 's' : ''})
              </>
            )}
            {flashcards.length > 0 && ' — dès qu\'une de ses cartes sera de nouveau due.'}
          </p>

          <button className="btn btn-primaire" onClick={onTermine}>
            Retour
          </button>
        </div>
      )}
    </div>
  )
}
