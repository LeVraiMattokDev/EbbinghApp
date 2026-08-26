import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Fiche, Flashcard } from '@lib/db'
import { estDue } from '@lib/spacedRepetition'
import { api } from '../api'
import { formaterDateLongue, formaterEcheanceRelative } from '../dates'
import { messageErreur } from '../erreurs'
import AttachmentsSection from './AttachmentsSection'
import ImportJsonModal from './ImportJsonModal'
import { useConfirmer } from './Confirmation'

interface Props {
  ficheId: number
  onReviser: (ficheId: number) => void
  onRetour: () => void
  /** Prévenir l'app qu'une liste affichée ailleurs (titre, échéance) doit être rechargée. */
  onFicheModifiee?: () => void
}

export default function FicheDetailView({ ficheId, onReviser, onRetour, onFicheModifiee }: Props): JSX.Element {
  const [fiche, setFiche] = useState<Fiche | null | undefined>(null)
  const [flashcards, setFlashcards] = useState<Flashcard[]>([])
  const [question, setQuestion] = useState('')
  const [reponse, setReponse] = useState('')
  const [modaleImportOuverte, setModaleImportOuverte] = useState(false)
  const [editionFiche, setEditionFiche] = useState(false)
  const [carteEnEdition, setCarteEnEdition] = useState<Flashcard | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [erreurChargement, setErreurChargement] = useState<string | null>(null)
  const ficheIdActuelRef = useRef(ficheId)
  const confirmer = useConfirmer()

  async function recharger(): Promise<void> {
    const idAuMoment = ficheId
    try {
      const [f, cartes] = await Promise.all([api.fiches.get(idAuMoment), api.flashcards.list(idAuMoment)])
      // Ignore une réponse obsolète : l'utilisateur a navigué vers une autre fiche
      // avant que cette requête ne se termine.
      if (ficheIdActuelRef.current !== idAuMoment) return
      setErreurChargement(null)
      setFiche(f ?? undefined)
      setFlashcards(cartes)
    } catch (err) {
      // Sans ce catch, un échec de lecture laissait la vue bloquée sur « Chargement… ».
      if (ficheIdActuelRef.current !== idAuMoment) return
      setErreurChargement(messageErreur(err))
    }
  }

  useEffect(() => {
    ficheIdActuelRef.current = ficheId
    setFiche(null)
    setEditionFiche(false)
    setCarteEnEdition(null)
    setErreur(null)
    setErreurChargement(null)
    void recharger()
    // Au démontage, neutralise la référence : une réponse arrivant après coup ne doit plus
    // mettre à jour l'état d'un composant qui n'est plus affiché.
    return () => {
      ficheIdActuelRef.current = -1
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ficheId])

  async function ajouterFlashcard(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (!question.trim() || !reponse.trim()) return
    try {
      await api.flashcards.create(ficheId, question.trim(), reponse.trim())
      setErreur(null)
      setQuestion('')
      setReponse('')
      await recharger()
      onFicheModifiee?.()
    } catch (err) {
      // L'ajout échouait en silence : le formulaire se vidait comme si la carte existait.
      setErreur(`Ajout de la flashcard impossible : ${messageErreur(err)}`)
    }
  }

  async function supprimerFlashcard(carte: Flashcard): Promise<void> {
    const confirme = await confirmer({
      titre: 'Supprimer cette flashcard ?',
      message: `« ${carte.question} ». Son historique de révisions sera également supprimé.`,
      libelleConfirmer: 'Supprimer',
      destructif: true
    })
    if (!confirme) return
    try {
      await api.flashcards.delete(carte.id)
      setErreur(null)
      await recharger()
      onFicheModifiee?.()
    } catch (err) {
      setErreur(`Suppression de la flashcard impossible : ${messageErreur(err)}`)
    }
  }

  async function importerFlashcards(cartes: { question: string; reponse: string }[]): Promise<void> {
    // Volontairement sans try/catch : ImportJsonModal affiche l'erreur dans la modale et
    // garde le JSON collé, pour que l'utilisateur puisse réessayer sans tout recoller.
    await api.flashcards.createMany(ficheId, cartes)
    setModaleImportOuverte(false)
    await recharger()
    onFicheModifiee?.()
  }

  async function enregistrerCarte(carte: Flashcard): Promise<void> {
    if (!carte.question.trim() || !carte.reponse.trim()) return
    await api.flashcards.update(carte.id, carte.question.trim(), carte.reponse.trim())
    setCarteEnEdition(null)
    await recharger()
  }

  async function enregistrerFiche(modifiee: Fiche): Promise<void> {
    await api.fiches.update(ficheId, {
      titre: modifiee.titre.trim(),
      cours: modifiee.cours.trim(),
      pages: modifiee.pages.trim(),
      resume: modifiee.resume
    })
    setEditionFiche(false)
    await recharger()
    onFicheModifiee?.()
  }

  if (erreurChargement !== null) {
    return (
      <div className="etat-vide">
        <p>Impossible de charger cette fiche.</p>
        <p className="message-erreur">{erreurChargement}</p>
        <button className="btn btn-discret" onClick={onRetour}>
          ← Retour
        </button>
      </div>
    )
  }
  if (fiche === null) return <p className="etat-vide">Chargement…</p>
  if (fiche === undefined) return <p className="etat-vide">Fiche introuvable.</p>

  const cartesDues = flashcards.filter((carte) => estDue(carte.prochaine_revision)).length

  return (
    <div className="detail-fiche">
      <button className="btn btn-discret" onClick={onRetour}>
        ← Retour
      </button>

      {editionFiche ? (
        <FormulaireFiche
          fiche={fiche}
          onAnnuler={() => setEditionFiche(false)}
          onEnregistrer={(modifiee) => void enregistrerFiche(modifiee)}
        />
      ) : (
        <>
          <div className="detail-fiche-entete">
            <h2>{fiche.titre}</h2>
            <div className="detail-fiche-entete-actions">
              <button className="btn btn-discret" onClick={() => setEditionFiche(true)}>
                Modifier la fiche
              </button>
              <button className="btn btn-primaire" onClick={() => onReviser(fiche.id)}>
                Réviser{flashcards.length > 0 && cartesDues > 0 ? ` (${cartesDues})` : ''}
              </button>
            </div>
          </div>
          <p className="carte-fiche-meta">
            <span className="puce-meta">{fiche.cours || 'Sans matière'}</span>
            {fiche.pages && <span className="puce-meta">p. {fiche.pages}</span>}
            <span className="puce-meta">
              {fiche.nb_revisions} révision{fiche.nb_revisions > 1 ? 's' : ''}
            </span>
          </p>
          <p className="carte-fiche-meta detail-fiche-echeance">
            Prochaine révision : {formaterDateLongue(fiche.prochaine_revision)} (
            {formaterEcheanceRelative(fiche.prochaine_revision)})
            {flashcards.length > 0 && ', échéance de la carte la plus proche : chaque carte a son propre cycle.'}
          </p>

          {fiche.resume && (
            <div className="bloc-resume">
              <h3>Résumé</h3>
              <p>{fiche.resume}</p>
            </div>
          )}
        </>
      )}

      <div className="bloc-flashcards">
        <div className="bloc-flashcards-entete">
          <h3>
            Flashcards ({flashcards.length})
            {cartesDues > 0 && <span className="compteur-dues">{cartesDues} due{cartesDues > 1 ? 's' : ''}</span>}
          </h3>
          <button className="btn btn-secondaire" onClick={() => setModaleImportOuverte(true)}>
            Importer via IA
          </button>
        </div>

        {flashcards.length === 0 && (
          <p className="etat-vide-sous-texte">
            Aucune flashcard : cette fiche est notée sur son résumé. Ajoute des questions ci-dessous pour
            que chacune suive son propre rythme de révision.
          </p>
        )}

        {flashcards.map((carte) =>
          carteEnEdition?.id === carte.id ? (
            <form
              className="flashcard-item flashcard-item-edition"
              key={carte.id}
              onSubmit={(e) => {
                e.preventDefault()
                void enregistrerCarte(carteEnEdition)
              }}
            >
              <input
                value={carteEnEdition.question}
                onChange={(e) => setCarteEnEdition({ ...carteEnEdition, question: e.target.value })}
                aria-label="Question"
                autoFocus
              />
              <input
                value={carteEnEdition.reponse}
                onChange={(e) => setCarteEnEdition({ ...carteEnEdition, reponse: e.target.value })}
                aria-label="Réponse"
              />
              <div className="flashcard-item-actions">
                <button className="btn btn-discret btn-petit" type="button" onClick={() => setCarteEnEdition(null)}>
                  Annuler
                </button>
                <button className="btn btn-primaire btn-petit" type="submit">
                  Enregistrer
                </button>
              </div>
            </form>
          ) : (
            <div className="flashcard-item" key={carte.id}>
              <div className="flashcard-item-corps">
                <p className="flashcard-item-question">{carte.question}</p>
                <p className="flashcard-item-reponse">{carte.reponse}</p>
                <p className="flashcard-item-echeance">
                  {estDue(carte.prochaine_revision) ? (
                    <span className="flashcard-item-due">À réviser</span>
                  ) : (
                    `Revient ${formaterEcheanceRelative(carte.prochaine_revision)}`
                  )}
                  {carte.nb_revisions > 0 && ` · ${carte.nb_revisions} révision${carte.nb_revisions > 1 ? 's' : ''}`}
                </p>
              </div>
              <div className="flashcard-item-actions">
                <button
                  className="btn btn-discret btn-petit"
                  onClick={() => setCarteEnEdition(carte)}
                  aria-label={`Modifier la flashcard « ${carte.question} »`}
                >
                  Modifier
                </button>
                <button
                  className="btn btn-danger btn-petit"
                  onClick={() => void supprimerFlashcard(carte)}
                  aria-label={`Supprimer la flashcard « ${carte.question} »`}
                >
                  Supprimer
                </button>
              </div>
            </div>
          )
        )}

        {erreur && <p className="message-erreur">{erreur}</p>}

        <form className="formulaire-flashcard" onSubmit={(e) => void ajouterFlashcard(e)}>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Question"
            aria-label="Question de la nouvelle flashcard"
          />
          <input
            value={reponse}
            onChange={(e) => setReponse(e.target.value)}
            placeholder="Réponse"
            aria-label="Réponse de la nouvelle flashcard"
          />
          <button className="btn btn-secondaire" type="submit" disabled={!question.trim() || !reponse.trim()}>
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

/**
 * Édition d'une fiche déjà créée : le résumé étant le texte relu à chaque révision,
 * pouvoir le corriger sans recréer la fiche (et perdre son historique) est essentiel.
 */
function FormulaireFiche({
  fiche,
  onEnregistrer,
  onAnnuler
}: {
  fiche: Fiche
  onEnregistrer: (fiche: Fiche) => void
  onAnnuler: () => void
}): JSX.Element {
  const [brouillon, setBrouillon] = useState<Fiche>(fiche)
  const [erreur, setErreur] = useState<string | null>(null)

  function soumettre(e: FormEvent): void {
    e.preventDefault()
    if (!brouillon.titre.trim()) {
      setErreur('Le titre est obligatoire.')
      return
    }
    setErreur(null)
    onEnregistrer(brouillon)
  }

  return (
    <form className="formulaire formulaire-edition-fiche" onSubmit={soumettre}>
      <header className="formulaire-entete">
        <h2>Modifier la fiche</h2>
        <p className="formulaire-aide">
          Le rythme de révision et l'historique de cette fiche sont conservés.
        </p>
      </header>

      <label className="champ">
        <span>Titre *</span>
        <input
          value={brouillon.titre}
          onChange={(e) => setBrouillon({ ...brouillon, titre: e.target.value })}
          autoFocus
        />
      </label>

      <div className="champ-ligne">
        <label className="champ">
          <span>Matière</span>
          <input
            value={brouillon.cours}
            onChange={(e) => setBrouillon({ ...brouillon, cours: e.target.value })}
          />
        </label>
        <label className="champ">
          <span>Pages</span>
          <input
            value={brouillon.pages}
            onChange={(e) => setBrouillon({ ...brouillon, pages: e.target.value })}
          />
        </label>
      </div>

      <label className="champ">
        <span>Résumé</span>
        <textarea
          value={brouillon.resume}
          onChange={(e) => setBrouillon({ ...brouillon, resume: e.target.value })}
          rows={10}
        />
      </label>

      {erreur && <p className="message-erreur">{erreur}</p>}

      <div className="formulaire-actions">
        <button type="button" className="btn btn-discret" onClick={onAnnuler}>
          Annuler
        </button>
        <button type="submit" className="btn btn-primaire">
          Enregistrer
        </button>
      </div>
    </form>
  )
}
