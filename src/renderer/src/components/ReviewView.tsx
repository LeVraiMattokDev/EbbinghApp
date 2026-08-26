import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Fiche, Flashcard, Profil } from '@lib/db'
import { depuisDateISO, type Difficulte } from '@lib/spacedRepetition'
import { progressionNiveau, xpRequisPourNiveau } from '@lib/gamification'
import { badgesDebloquesEntre, type BadgeEvalue } from '@lib/badges'
import { api } from '../api'
import { messageErreur } from '../erreurs'
import { AnneauNiveau, Flamme } from './ProgressionWidget'
import IconeBadge from './IconeBadge'

interface Props {
  ficheId: number
  onTermine: () => void
  onRevisionEnregistree?: () => void
}

// 'carte' = fiche avec flashcards : chaque carte est notée individuellement, tour à tour.
// 'difficulte-fiche' = fiche sans flashcards (résumé seul) : une seule note pour toute la fiche.
type Phase = 'chargement' | 'introuvable' | 'resume' | 'carte' | 'difficulte-fiche' | 'termine'

interface Recompense {
  profilAvant: Profil
  profilApres: Profil
  xpGagne: number
  monteeDeNiveau: boolean
  serieProlongee: boolean
  nouveauxBadges: BadgeEvalue[]
}

const ETINCELLES = [0, 1, 2, 3, 4, 5, 6, 7]

/** 'YYYY-MM-DD' -> date en toutes lettres. depuisDateISO évite le décalage de fuseau de new Date(iso). */
function formaterDate(iso: string): string {
  return depuisDateISO(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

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
  const [erreur, setErreur] = useState<string | null>(null)
  const estMonteRef = useRef(true)

  useEffect(() => {
    estMonteRef.current = true
    return () => {
      estMonteRef.current = false
    }
  }, [])

  useEffect(() => {
    let annule = false
    setErreur(null)
    setPhase('chargement')
    Promise.all([api.fiches.get(ficheId), api.flashcards.list(ficheId)])
      .then(([f, cartes]) => {
        if (annule) return
        setFiche(f)
        setFlashcards(cartes)
        // Fiche supprimée entre-temps (autre onglet, notification cliquée sur une fiche
        // effacée) : sans cette branche, `phase` passait à 'resume' mais le rendu retombait
        // sur `!fiche` et la vue restait bloquée sur « Chargement… » indéfiniment.
        setPhase(f ? 'resume' : 'introuvable')
      })
      .catch((err) => {
        if (annule) return
        setErreur(messageErreur(err))
        setPhase('introuvable')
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
    let profil: Profil
    try {
      profil = await api.profil.get()
    } catch (err) {
      // La lecture du profil n'est qu'un point de comparaison pour l'écran de fin : elle ne
      // doit pas empêcher de réviser (l'ancienne version rejetait sans rien afficher et le
      // bouton « Commencer » restait sans effet).
      setErreur(messageErreur(err))
      return
    }
    setErreur(null)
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

  function terminerSession(profilAvantSession: Profil | null, profilFinal: Profil): void {
    // Repli sur le profil final si le profil de départ manque : mieux vaut un écran de fin
    // sans gain affiché qu'une session bloquée sur la dernière carte, ce que faisait le
    // `if (!profilAvant) return` précédent.
    const reference = profilAvantSession ?? profilFinal
    setRecompense({
      profilAvant: reference,
      profilApres: profilFinal,
      xpGagne: profilFinal.xp - reference.xp,
      monteeDeNiveau: profilFinal.niveau > reference.niveau,
      serieProlongee: profilFinal.serie_actuelle > reference.serie_actuelle,
      nouveauxBadges: badgesDebloquesEntre(reference, profilFinal)
    })
    setPhase('termine')
    onRevisionEnregistree?.()
  }

  async function noterCarte(difficulte: Difficulte): Promise<void> {
    if (enregistrementEnCours) return
    const carte = flashcards[indexCarte]
    if (!carte) return
    setEnregistrementEnCours(true)
    setDerniereNote(difficulte)
    try {
      const { fiche: ficheMaj } = await api.revisions.recordCard(carte.id, difficulte)
      const profilApres = await api.profil.get()
      setFicheApresRevision(ficheMaj)
      setErreur(null)

      const dernieresCarte = indexCarte + 1 >= flashcards.length
      // Court instant pour laisser voir le retour visuel (couleur de la note) avant d'enchaîner.
      await new Promise((resolve) => setTimeout(resolve, 420))
      // L'utilisateur a pu quitter la révision pendant cette pause : ne pas relancer un rendu
      // sur un composant démonté.
      if (!estMonteRef.current) return

      if (dernieresCarte) {
        terminerSession(profilAvant, profilApres)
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
      setErreur(`Note non enregistrée : ${messageErreur(err)}`)
    } finally {
      if (estMonteRef.current) setEnregistrementEnCours(false)
    }
  }

  async function noterFiche(difficulte: Difficulte): Promise<void> {
    if (enregistrementEnCours) return
    setEnregistrementEnCours(true)
    try {
      const majoree = await api.revisions.record(ficheId, difficulte)
      const profilApres = await api.profil.get()
      setFicheApresRevision(majoree)
      setErreur(null)
      terminerSession(profilAvant, profilApres)
    } catch (err) {
      // Symétrique de noterCarte : sans ce catch, un échec (fiche supprimée entre-temps,
      // flashcards ajoutées depuis une autre vue) rejetait sans rien afficher et l'écran
      // restait figé sur les trois boutons de difficulté.
      console.error("Échec de l'enregistrement de la révision de la fiche :", err)
      setErreur(`Note non enregistrée : ${messageErreur(err)}`)
    } finally {
      if (estMonteRef.current) setEnregistrementEnCours(false)
    }
  }

  if (phase === 'introuvable') {
    return (
      <div className="etat-vide">
        <p>{erreur ? 'Impossible de charger cette fiche.' : 'Cette fiche n’existe plus.'}</p>
        {erreur && <p className="message-erreur">{erreur}</p>}
        <button className="btn btn-primaire" onClick={onTermine}>
          Retour
        </button>
      </div>
    )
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

      {erreur && phase !== 'termine' && <p className="message-erreur">{erreur}</p>}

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
            Prochaine révision le <strong>{formaterDate(ficheApresRevision.prochaine_revision)}</strong>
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
