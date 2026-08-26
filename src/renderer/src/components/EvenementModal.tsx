import { useState, type FormEvent } from 'react'
import type { Evenement, FicheAvecStatut, NouvelEvenement } from '@lib/db'
import { versDateISO } from '@lib/spacedRepetition'
import { api } from '../api'
import { useFermetureEchap } from '../useModale'

interface Props {
  evenement?: Evenement
  fiches: FicheAvecStatut[]
  dateParDefaut?: string
  onFermer: () => void
  onEnregistre: () => void
}

export default function EvenementModal({ evenement, fiches, dateParDefaut, onFermer, onEnregistre }: Props): JSX.Element {
  const modification = evenement !== undefined

  const [titre, setTitre] = useState(evenement?.titre ?? '')
  const [description, setDescription] = useState(evenement?.description ?? '')
  const [dateDebut, setDateDebut] = useState(evenement?.date_debut ?? dateParDefaut ?? versDateISO(new Date()))
  const [dateFin, setDateFin] = useState(evenement?.date_fin ?? '')
  const [touteLaJournee, setTouteLaJournee] = useState(evenement ? evenement.toute_la_journee === 1 : true)
  const [ficheId, setFicheId] = useState<string>(evenement?.fiche_id != null ? String(evenement.fiche_id) : '')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  useFermetureEchap(onFermer)

  async function soumettre(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (!titre.trim()) {
      setErreur('Le titre est obligatoire.')
      return
    }
    if (!dateDebut) {
      setErreur('La date de début est obligatoire.')
      return
    }
    if (dateFin && dateFin < dateDebut) {
      setErreur('La date de fin doit être postérieure ou égale à la date de début.')
      return
    }

    setErreur(null)
    setEnCours(true)
    try {
      const input: NouvelEvenement = {
        fiche_id: ficheId ? Number(ficheId) : null,
        titre: titre.trim(),
        description: description.trim(),
        date_debut: dateDebut,
        date_fin: dateFin || null,
        toute_la_journee: touteLaJournee
      }
      if (modification && evenement) {
        await api.evenements.update(evenement.id, input)
      } else {
        await api.evenements.create(input)
      }
      onEnregistre()
    } catch {
      setErreur("L'événement n'a pas pu être enregistré. Réessaie dans un instant.")
    } finally {
      setEnCours(false)
    }
  }

  return (
    <div className="modale-overlay" onClick={onFermer}>
      <div
        className="modale-contenu"
        role="dialog"
        aria-modal="true"
        aria-label={modification ? "Modifier l'événement" : 'Nouvel événement'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modale-entete">
          <h3>{modification ? "Modifier l'événement" : 'Nouvel événement'}</h3>
          <button className="btn btn-discret btn-petit" onClick={onFermer} type="button" aria-label="Fermer">
            ✕
          </button>
        </div>

        <form className="modale-formulaire" onSubmit={(e) => void soumettre(e)}>
          <label className="champ">
            <span>Titre *</span>
            <input
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Ex: Examen de physique"
              autoFocus
            />
          </label>

          <label className="champ">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Détails (optionnel)"
            />
          </label>

          <div className="champ-ligne">
            <label className="champ">
              <span>Date de début *</span>
              <input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} />
            </label>

            <label className="champ">
              <span>Date de fin</span>
              <input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} min={dateDebut} />
            </label>
          </div>

          <label className="champ-checkbox">
            <input type="checkbox" checked={touteLaJournee} onChange={(e) => setTouteLaJournee(e.target.checked)} />
            <span>Toute la journée</span>
          </label>

          <label className="champ">
            <span>Fiche liée</span>
            <select value={ficheId} onChange={(e) => setFicheId(e.target.value)}>
              <option value="">Aucune</option>
              {fiches.map((f) => (
                <option value={f.id} key={f.id}>
                  {f.titre}
                </option>
              ))}
            </select>
          </label>

          {erreur && <p className="message-erreur">{erreur}</p>}

          <div className="formulaire-actions">
            <button className="btn btn-discret" type="button" onClick={onFermer}>
              Annuler
            </button>
            <button className="btn btn-primaire" type="submit" disabled={enCours}>
              {enCours ? 'Enregistrement…' : modification ? 'Enregistrer' : "Créer l'événement"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
