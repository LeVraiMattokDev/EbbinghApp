import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Fiche, FicheAvecStatut, Flashcard, Profil } from '@lib/db'
import { estDue, type Difficulte } from '@lib/spacedRepetition'
import { progressionNiveau, XP_PAR_DIFFICULTE, xpRequisPourNiveau } from '@lib/gamification'
import { badgesDebloquesEntre, type BadgeEvalue } from '@lib/badges'
import { api } from '../api'
import { formaterDateLongue, formaterEcheanceRelative } from '../dates'
import { messageErreur } from '../erreurs'
import { AnneauNiveau, Flamme } from './ProgressionWidget'
import IconeBadge from './IconeBadge'

interface Props {
  ficheId: number
  onTermine: () => void
  onRevisionEnregistree?: () => void
  /** Enchaîner directement sur une autre fiche due, sans repasser par la liste. */
  onFicheSuivante?: (ficheId: number) => void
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

type Decompte = Record<Difficulte, number>

const DECOMPTE_VIDE: Decompte = { dur: 0, moyen: 0, facile: 0 }

const ETINCELLES = [0, 1, 2, 3, 4, 5, 6, 7]

/**
 * Ordre des boutons de notation, aligné sur les raccourcis clavier 1/2/3.
 * On teste `event.code` (position physique de la touche) et pas seulement `event.key` :
 * sur un clavier AZERTY, la rangée des chiffres tape `&`, `é`, `"` sans Maj, et les
 * raccourcis « 1/2/3 » ne fonctionneraient pas.
 */
const NOTES: { difficulte: Difficulte; libelle: string; touche: string; codes: string[] }[] = [
  { difficulte: 'dur', libelle: 'Dur', touche: '1', codes: ['Digit1', 'Numpad1'] },
  { difficulte: 'moyen', libelle: 'Moyen', touche: '2', codes: ['Digit2', 'Numpad2'] },
  { difficulte: 'facile', libelle: 'Facile', touche: '3', codes: ['Digit3', 'Numpad3'] }
]

function noteDepuisTouche(evenement: KeyboardEvent): Difficulte | null {
  const trouvee = NOTES.find((n) => n.codes.includes(evenement.code) || n.touche === evenement.key)
  return trouvee?.difficulte ?? null
}

export default function ReviewView({
  ficheId,
  onTermine,
  onRevisionEnregistree,
  onFicheSuivante
}: Props): JSX.Element {
  const [fiche, setFiche] = useState<Fiche | undefined>(undefined)
  const [toutesLesCartes, setToutesLesCartes] = useState<Flashcard[]>([])
  const [cartesSession, setCartesSession] = useState<Flashcard[]>([])
  const [phase, setPhase] = useState<Phase>('chargement')
  const [indexCarte, setIndexCarte] = useState(0)
  const [reponseRevelee, setReponseRevelee] = useState(false)
  const [derniereNote, setDerniereNote] = useState<Difficulte | null>(null)
  const [decompte, setDecompte] = useState<Decompte>(DECOMPTE_VIDE)
  const [ficheApresRevision, setFicheApresRevision] = useState<Fiche | null>(null)
  const [profilAvant, setProfilAvant] = useState<Profil | null>(null)
  const [recompense, setRecompense] = useState<Recompense | null>(null)
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false)
  const [erreurNotation, setErreurNotation] = useState<string | null>(null)
  const [largeurBarre, setLargeurBarre] = useState(0)
  const [ficheSuivante, setFicheSuivante] = useState<FicheAvecStatut | null>(null)
  const enchainementRef = useRef<ReturnType<typeof setTimeout>>()
  const estMonteRef = useRef(true)

  const cartesDues = toutesLesCartes.filter((carte) => estDue(carte.prochaine_revision))
  // Révision anticipée : l'utilisateur a demandé à revoir des cartes qui n'étaient pas dues.
  const enAvance = cartesSession.length > cartesDues.length

  useEffect(() => {
    estMonteRef.current = true
    return () => {
      estMonteRef.current = false
    }
  }, [])

  useEffect(() => {
    let annule = false
    setErreurNotation(null)
    setPhase('chargement')
    Promise.all([api.fiches.get(ficheId), api.flashcards.list(ficheId)])
      .then(([f, cartes]) => {
        if (annule) return
        setFiche(f)
        setToutesLesCartes(cartes)
        // Fiche supprimée entre-temps (autre onglet, notification cliquée sur une fiche
        // effacée) : sans cette branche, `phase` passait à 'resume' mais le rendu retombait
        // sur `!fiche` et la vue restait bloquée sur « Chargement… » indéfiniment.
        setPhase(f ? 'resume' : 'introuvable')
      })
      .catch((err) => {
        if (annule) return
        setErreurNotation(messageErreur(err))
        setPhase('introuvable')
      })
    return () => {
      annule = true
    }
  }, [ficheId])

  useEffect(() => {
    return () => {
      if (enchainementRef.current) clearTimeout(enchainementRef.current)
    }
  }, [])

  // La barre part de l'état d'avant la révision puis se remplit : c'est l'animation
  // qui rend le gain d'XP lisible (une montée de niveau repart de zéro).
  useEffect(() => {
    if (!recompense) return
    const depart = recompense.monteeDeNiveau ? 0 : progressionNiveau(recompense.profilAvant.xp)
    setLargeurBarre(depart)
    const t = setTimeout(() => setLargeurBarre(progressionNiveau(recompense.profilApres.xp)), 150)
    return () => clearTimeout(t)
  }, [recompense])

  const demarrerNotation = useCallback(async (cartes: Flashcard[]): Promise<void> => {
    let profil: Profil
    try {
      // L'état du profil AVANT la session sert à calculer l'XP gagné et les succès
      // débloqués à la fin : sans lui, l'écran de fin serait faux.
      profil = await api.profil.get()
    } catch (err) {
      // La lecture du profil n'est qu'un point de comparaison pour l'écran de fin : elle ne
      // doit pas empêcher de réviser (l'ancienne version rejetait sans rien afficher et le
      // bouton « Commencer » restait sans effet).
      setErreurNotation(messageErreur(err))
      return
    }
    setErreurNotation(null)
    setProfilAvant(profil)
    setDecompte(DECOMPTE_VIDE)
    if (cartes.length === 0) {
      setPhase('difficulte-fiche')
    } else {
      setCartesSession(cartes)
      setIndexCarte(0)
      setReponseRevelee(false)
      setDerniereNote(null)
      setPhase('carte')
    }
  }, [])

  function terminerSession(profilFinal: Profil, decompteFinal: Decompte): void {
    // Repli sur le profil final si le profil de départ manque : mieux vaut un écran de fin
    // sans gain affiché qu'une session bloquée sur la dernière carte, ce que faisait le
    // `if (!profilAvant) return` précédent.
    const reference = profilAvant ?? profilFinal
    setDecompte(decompteFinal)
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
    // Proposer d'enchaîner : une session quotidienne couvre en général plusieurs fiches.
    void api.fiches
      .listToday()
      .then((dues) => setFicheSuivante(dues.find((f) => f.id !== ficheId) ?? null))
      .catch(() => setFicheSuivante(null))
  }

  const noterCarte = useCallback(
    async (difficulte: Difficulte): Promise<void> => {
      if (enregistrementEnCours) return
      setEnregistrementEnCours(true)
      setErreurNotation(null)
      setDerniereNote(difficulte)
      try {
        const { fiche: ficheMaj } = await api.revisions.recordCard(cartesSession[indexCarte].id, difficulte)
        const profilApres = await api.profil.get()
        setFicheApresRevision(ficheMaj)
        const decompteMaj = { ...decompte, [difficulte]: decompte[difficulte] + 1 }
        setDecompte(decompteMaj)

        const derniereCarte = indexCarte + 1 >= cartesSession.length
        // Court instant pour laisser voir le retour visuel (couleur de la note) avant d'enchaîner.
        await new Promise((resolve) => {
          enchainementRef.current = setTimeout(resolve, 380)
        })
        // L'utilisateur a pu quitter la révision pendant cette pause : ne pas relancer un rendu
        // sur un composant démonté.
        if (!estMonteRef.current) return

        if (derniereCarte) {
          terminerSession(profilApres, decompteMaj)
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
        setErreurNotation(`Note non enregistrée : ${messageErreur(err)}`)
      } finally {
        if (estMonteRef.current) setEnregistrementEnCours(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enregistrementEnCours, cartesSession, indexCarte, decompte, profilAvant]
  )

  const noterFiche = useCallback(
    async (difficulte: Difficulte): Promise<void> => {
      if (enregistrementEnCours) return
      setEnregistrementEnCours(true)
      setErreurNotation(null)
      try {
        const majoree = await api.revisions.record(ficheId, difficulte)
        const profilApres = await api.profil.get()
        setFicheApresRevision(majoree)
        terminerSession(profilApres, { ...DECOMPTE_VIDE, [difficulte]: 1 })
      } catch (err) {
        // Symétrique de noterCarte : sans ce catch, un échec (fiche supprimée entre-temps,
        // flashcards ajoutées depuis une autre vue) rejetait sans rien afficher et l'écran
        // restait figé sur les trois boutons de difficulté.
        console.error("Échec de l'enregistrement de la révision de la fiche :", err)
        setErreurNotation(`Note non enregistrée : ${messageErreur(err)}`)
      } finally {
        if (estMonteRef.current) setEnregistrementEnCours(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enregistrementEnCours, ficheId, profilAvant]
  )

  // Raccourcis clavier : noter une carte sans quitter le clavier est le principal
  // gain de confort d'une session un peu longue (Espace révèle, 1/2/3 notent).
  useEffect(() => {
    function surTouche(evenement: KeyboardEvent): void {
      const cible = evenement.target as HTMLElement | null
      if (cible && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' || cible.isContentEditable)) return

      if (evenement.key === 'Escape') {
        onTermine()
        return
      }

      const noteChoisie = noteDepuisTouche(evenement)

      if (phase === 'carte') {
        if (!reponseRevelee && (evenement.key === ' ' || evenement.key === 'Enter')) {
          evenement.preventDefault()
          if (!derniereNote) setReponseRevelee(true)
          return
        }
        if (reponseRevelee && noteChoisie && !derniereNote) {
          evenement.preventDefault()
          void noterCarte(noteChoisie)
        }
        return
      }

      if (phase === 'difficulte-fiche' && noteChoisie) {
        evenement.preventDefault()
        void noterFiche(noteChoisie)
      }
    }

    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [phase, reponseRevelee, derniereNote, noterCarte, noterFiche, onTermine])

  if (phase === 'introuvable') {
    return (
      <div className="etat-vide">
        <p>{erreurNotation ? 'Impossible de charger cette fiche.' : 'Cette fiche n’existe plus.'}</p>
        {erreurNotation && <p className="message-erreur">{erreurNotation}</p>}
        <button className="btn btn-primaire" onClick={onTermine}>
          Retour
        </button>
      </div>
    )
  }

  if (phase === 'chargement' || !fiche) return <p className="etat-vide">Chargement…</p>

  const totalEtapes = Math.max(cartesSession.length, 1) + 1
  const etapeCourante =
    phase === 'resume' ? 1 : phase === 'carte' ? indexCarte + 2 : phase === 'difficulte-fiche' ? 2 : totalEtapes + 1
  const avancement = Math.min(1, (etapeCourante - 1) / totalEtapes)
  const totalNote = decompte.dur + decompte.moyen + decompte.facile

  return (
    <div className="mode-revision">
      <div className="mode-revision-entete">
        <div>
          <p className="mode-revision-surtitre">Révision en cours</p>
          <h2>{fiche.titre}</h2>
        </div>
        <button className="btn btn-discret" onClick={onTermine}>
          Quitter
          <kbd className="touche">Échap</kbd>
        </button>
      </div>

      {phase !== 'termine' && (
        <div
          className="jauge-etapes"
          role="progressbar"
          aria-label="Avancement de la session"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(avancement * 100)}
        >
          <span className="jauge-etapes-remplissage" style={{ width: `${avancement * 100}%` }} />
        </div>
      )}

      {phase === 'resume' && (
        <div className="bloc-resume">
          <h3>Résumé</h3>
          <p>{fiche.resume || '(Pas de résumé pour cette fiche)'}</p>

          {toutesLesCartes.length === 0 ? (
            <div className="revision-demarrage">
              <p className="revision-demarrage-info">
                Cette fiche n'a pas de flashcards : c'est le résumé ci-dessus qui sera noté.
              </p>
              <button className="btn btn-primaire" onClick={() => void demarrerNotation([])} autoFocus>
                Continuer
              </button>
            </div>
          ) : cartesDues.length > 0 ? (
            <div className="revision-demarrage">
              <p className="revision-demarrage-info">
                <strong>
                  {cartesDues.length} carte{cartesDues.length > 1 ? 's' : ''}
                </strong>{' '}
                à réviser aujourd'hui sur {toutesLesCartes.length}. Les autres reviendront à leur
                propre échéance.
              </p>
              <button className="btn btn-primaire" onClick={() => void demarrerNotation(cartesDues)} autoFocus>
                Commencer ({cartesDues.length})
              </button>
              {cartesDues.length < toutesLesCartes.length && (
                <button className="btn btn-discret" onClick={() => void demarrerNotation(toutesLesCartes)}>
                  Revoir les {toutesLesCartes.length} cartes
                </button>
              )}
            </div>
          ) : (
            <div className="revision-demarrage">
              <p className="revision-demarrage-info">
                {toutesLesCartes.length > 1
                  ? `Les ${toutesLesCartes.length} cartes de cette fiche sont à jour`
                  : 'La seule carte de cette fiche est à jour'}
                , prochaine échéance {formaterEcheanceRelative(fiche.prochaine_revision)}. Réviser
                maintenant avancera cette échéance.
              </p>
              <button className="btn btn-secondaire" onClick={() => void demarrerNotation(toutesLesCartes)}>
                {toutesLesCartes.length > 1
                  ? `Revoir quand même les ${toutesLesCartes.length} cartes`
                  : 'Revoir quand même cette carte'}
              </button>
              <button className="btn btn-discret" onClick={onTermine}>
                Retour
              </button>
            </div>
          )}

          {erreurNotation && <p className="modale-erreur">{erreurNotation}</p>}
        </div>
      )}

      {phase === 'carte' && cartesSession[indexCarte] && (
        <div className="bloc-flashcard-revision">
          <p className="flashcard-progression">
            Carte {indexCarte + 1} / {cartesSession.length}
            {enAvance && <span className="etiquette-avance">révision anticipée</span>}
          </p>
          <div
            className={
              'carte-revision' +
              (reponseRevelee ? ' carte-revision-revelee' : '') +
              (derniereNote ? ` carte-revision-notee carte-revision-notee-${derniereNote}` : '')
            }
            role={reponseRevelee ? undefined : 'button'}
            tabIndex={reponseRevelee ? undefined : 0}
            onClick={() => !derniereNote && setReponseRevelee(true)}
            onKeyDown={(e) => {
              if (!reponseRevelee && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault()
                setReponseRevelee(true)
              }
            }}
          >
            <p className="carte-revision-question">{cartesSession[indexCarte].question}</p>
            {reponseRevelee ? (
              <p className="carte-revision-reponse">{cartesSession[indexCarte].reponse}</p>
            ) : (
              <p className="carte-revision-indice">
                Cliquer pour révéler la réponse
                <kbd className="touche">Espace</kbd>
              </p>
            )}
          </div>

          {reponseRevelee && (
            <BoutonsDifficulte
              desactive={enregistrementEnCours}
              onNoter={(difficulte) => void noterCarte(difficulte)}
              classeSupplementaire="boutons-difficulte-carte"
            />
          )}

          {erreurNotation && <p className="modale-erreur">{erreurNotation}</p>}
        </div>
      )}

      {phase === 'difficulte-fiche' && (
        <div className="bloc-difficulte">
          <h3>Comment as-tu trouvé cette révision ?</h3>
          <p className="bloc-difficulte-aide">
            Cette fiche n'a pas de flashcards : ta réponse ajuste l'intervalle de toute la fiche.
          </p>
          <BoutonsDifficulte
            desactive={enregistrementEnCours}
            onNoter={(difficulte) => void noterFiche(difficulte)}
          />
          {erreurNotation && <p className="modale-erreur">{erreurNotation}</p>}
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
          {cartesSession.length > 0 && (
            <p className="celebration-detail-cartes">
              {totalNote > 1
                ? `${totalNote} cartes notées, chacune reprogrammée selon ta réponse.`
                : '1 carte notée, reprogrammée selon ta réponse.'}
            </p>
          )}

          {totalNote > 0 && (
            <div className="recap-notes">
              {NOTES.map(({ difficulte, libelle }) => (
                <div className={`recap-note recap-note-${difficulte}`} key={difficulte}>
                  <span className="recap-note-valeur">{decompte[difficulte]}</span>
                  <span className="recap-note-label">{libelle}</span>
                </div>
              ))}
            </div>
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
              {recompense.profilApres.serie_actuelle > 1 ? 's' : ''}, continue comme ça !
            </p>
          )}

          {recompense.nouveauxBadges.length > 0 && (
            <div className="celebration-badges">
              <p className="panneau-section">
                Nouveau{recompense.nouveauxBadges.length > 1 ? 'x' : ''} succès débloqué
                {recompense.nouveauxBadges.length > 1 ? 's' : ''}
              </p>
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
            Prochaine révision de cette fiche le{' '}
            <strong>{formaterDateLongue(ficheApresRevision.prochaine_revision)}</strong> (
            {formaterEcheanceRelative(ficheApresRevision.prochaine_revision)})
            {cartesSession.length > 0 && ', dès que sa première carte redevient due.'}
          </p>

          <div className="celebration-actions">
            {ficheSuivante && onFicheSuivante && (
              <button className="btn btn-primaire" onClick={() => onFicheSuivante(ficheSuivante.id)}>
                Fiche suivante : {ficheSuivante.titre}
              </button>
            )}
            <button className={ficheSuivante ? 'btn btn-discret' : 'btn btn-primaire'} onClick={onTermine}>
              {ficheSuivante ? 'Terminer' : 'Retour'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function BoutonsDifficulte({
  desactive,
  onNoter,
  classeSupplementaire
}: {
  desactive: boolean
  onNoter: (difficulte: Difficulte) => void
  classeSupplementaire?: string
}): JSX.Element {
  return (
    <div className={`boutons-difficulte ${classeSupplementaire ?? ''}`}>
      {NOTES.map(({ difficulte, libelle, touche }) => (
        <button
          key={difficulte}
          className={`btn btn-${difficulte}`}
          disabled={desactive}
          onClick={() => onNoter(difficulte)}
        >
          <span className="btn-difficulte-libelle">
            {libelle}
            <kbd className="touche">{touche}</kbd>
          </span>
          <span className="btn-difficulte-xp">+{XP_PAR_DIFFICULTE[difficulte]} XP</span>
        </button>
      ))}
    </div>
  )
}
