import { useEffect, useMemo, useState } from 'react'
import type { Evenement, FicheAvecStatut } from '@lib/db'
import { depuisDateISO, versDateISO } from '@lib/spacedRepetition'
import { api } from '../api'
import StatusBadge from './StatusBadge'
import EvenementModal from './EvenementModal'
import CalendrierMensuel from './CalendrierMensuel'
import IconeEvenement from './IconeEvenement'
import { useConfirmer } from './Confirmation'
import { IconeRienDePrevu } from './IconesEtatVide'

interface Props {
  refreshKey: number
  onOuvrirFiche: (ficheId: number) => void
}

interface JourAgenda {
  dateISO: string
  revisions: FicheAvecStatut[]
  evenements: Evenement[]
}

type VuePlanning = 'agenda' | 'calendrier'

const FORMAT_COURT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

function formaterJour(dateISO: string): string {
  const date = depuisDateISO(dateISO)
  const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }
  if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric'
  const libelle = new Intl.DateTimeFormat('fr-FR', options).format(date)
  return libelle.charAt(0).toUpperCase() + libelle.slice(1)
}

export default function PlanningView({ refreshKey, onOuvrirFiche }: Props): JSX.Element {
  const [fiches, setFiches] = useState<FicheAvecStatut[] | null>(null)
  const [evenements, setEvenements] = useState<Evenement[] | null>(null)
  const [modaleOuverte, setModaleOuverte] = useState(false)
  const [evenementEnEdition, setEvenementEnEdition] = useState<Evenement | null>(null)
  const [dateCreationParDefaut, setDateCreationParDefaut] = useState<string | undefined>(undefined)
  const [vue, setVue] = useState<VuePlanning>('agenda')
  const confirmer = useConfirmer()

  async function recharger(): Promise<void> {
    try {
      const [f, e] = await Promise.all([api.fiches.list(), api.evenements.list()])
      setFiches(f)
      setEvenements(e)
    } catch {
      // Erreur signalée par le bandeau global : afficher un planning vide plutôt qu'un
      // "Chargement…" définitif.
      setFiches((precedent) => precedent ?? [])
      setEvenements((precedent) => precedent ?? [])
    }
  }

  useEffect(() => {
    void recharger()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey])

  const todayISO = versDateISO(new Date())

  const ficheParId = useMemo(() => {
    const map = new Map<number, FicheAvecStatut>()
    fiches?.forEach((f) => map.set(f.id, f))
    return map
  }, [fiches])

  const joursParDate = useMemo(() => {
    const map = new Map<string, JourAgenda>()
    function jour(dateISO: string): JourAgenda {
      let j = map.get(dateISO)
      if (!j) {
        j = { dateISO, revisions: [], evenements: [] }
        map.set(dateISO, j)
      }
      return j
    }
    fiches?.forEach((f) => jour(f.prochaine_revision).revisions.push(f))
    evenements?.forEach((e) => jour(e.date_debut).evenements.push(e))
    return map
  }, [fiches, evenements])

  const jours = useMemo(
    () => Array.from(joursParDate.values()).sort((a, b) => a.dateISO.localeCompare(b.dateISO)),
    [joursParDate]
  )

  function obtenirJour(dateISO: string): JourAgenda {
    return joursParDate.get(dateISO) ?? { dateISO, revisions: [], evenements: [] }
  }

  if (fiches === null || evenements === null) return <p className="etat-vide">Chargement…</p>

  const totalElements = fiches.length + evenements.length
  const joursEnRetard = jours.filter((j) => j.dateISO < todayISO)
  const jourAujourdhui = jours.find((j) => j.dateISO === todayISO) ?? {
    dateISO: todayISO,
    revisions: [],
    evenements: []
  }
  const joursAVenir = jours.filter((j) => j.dateISO > todayISO)

  function ouvrirCreation(dateISO?: string): void {
    setEvenementEnEdition(null)
    setDateCreationParDefaut(dateISO)
    setModaleOuverte(true)
  }

  function ouvrirEdition(ev: Evenement): void {
    setEvenementEnEdition(ev)
    setModaleOuverte(true)
  }

  async function supprimer(ev: Evenement): Promise<void> {
    const confirme = await confirmer({
      titre: `Supprimer l'événement « ${ev.titre} » ?`,
      message: 'Il disparaîtra de ton planning. Les fiches et révisions ne sont pas affectées.',
      libelleConfirmer: 'Supprimer',
      destructif: true
    })
    if (!confirme) return
    await api.evenements.delete(ev.id)
    await recharger()
  }

  async function apresEnregistrement(): Promise<void> {
    setModaleOuverte(false)
    setEvenementEnEdition(null)
    setDateCreationParDefaut(undefined)
    await recharger()
  }

  function rendreJour(j: JourAgenda, styleClasse?: string): JSX.Element {
    return (
      <div className={`agenda-jour ${styleClasse ?? ''}`} key={j.dateISO}>
        <h4 className="agenda-jour-entete">{formaterJour(j.dateISO)}</h4>
        {j.revisions.length === 0 && j.evenements.length === 0 && (
          <p className="agenda-jour-vide">Rien de prévu.</p>
        )}
        <div className="agenda-jour-liste">
          {j.revisions.map((f) => (
            <button
              type="button"
              className="agenda-item agenda-item-revision"
              key={`fiche-${f.id}`}
              onClick={() => onOuvrirFiche(f.id)}
              aria-label={`Ouvrir la fiche ${f.titre}`}
            >
              <StatusBadge statut={f.statut} joursAvantRevision={f.joursAvantRevision} />
              <span className="agenda-item-titre">{f.titre}</span>
              {f.cartesTotal > 0 && (
                <span className="agenda-item-cartes">
                  {f.cartesDues > 0
                    ? `${f.cartesDues} carte${f.cartesDues > 1 ? 's' : ''} due${f.cartesDues > 1 ? 's' : ''}`
                    : `${f.cartesTotal} carte${f.cartesTotal > 1 ? 's' : ''}`}
                </span>
              )}
            </button>
          ))}
          {j.evenements.map((ev) => {
            const ficheLiee = ev.fiche_id !== null ? ficheParId.get(ev.fiche_id) : undefined
            return (
              <div className="agenda-item agenda-item-evenement" key={`ev-${ev.id}`}>
                <span className="agenda-item-icone">
                  <IconeEvenement />
                </span>
                <div className="agenda-item-corps">
                  <p className="agenda-item-titre">
                    {ev.titre}
                    {ev.date_fin && ev.date_fin !== ev.date_debut
                      ? ` → ${FORMAT_COURT.format(depuisDateISO(ev.date_fin))}`
                      : ''}
                  </p>
                  {ev.description && <p className="agenda-item-description">{ev.description}</p>}
                  {ficheLiee && <p className="agenda-item-lien">Lié à : {ficheLiee.titre}</p>}
                </div>
                <div className="agenda-item-actions">
                  <button className="btn btn-discret btn-petit" onClick={() => ouvrirEdition(ev)}>
                    Modifier
                  </button>
                  <button className="btn btn-danger btn-petit" onClick={() => void supprimer(ev)}>
                    Supprimer
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="planning">
      <div className="planning-entete">
        <h2>Planning</h2>
        <div className="planning-entete-actions">
          <div className="planning-onglets" role="tablist" aria-label="Mode d'affichage du planning">
            <button
              type="button"
              role="tab"
              aria-selected={vue === 'agenda'}
              className={`planning-onglet ${vue === 'agenda' ? 'planning-onglet-actif' : ''}`}
              onClick={() => setVue('agenda')}
            >
              Vue agenda
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={vue === 'calendrier'}
              className={`planning-onglet ${vue === 'calendrier' ? 'planning-onglet-actif' : ''}`}
              onClick={() => setVue('calendrier')}
            >
              Vue calendrier
            </button>
          </div>
          <button className="btn btn-primaire" onClick={() => ouvrirCreation()}>
            + Nouvel événement
          </button>
        </div>
      </div>

      {totalElements === 0 && vue === 'agenda' ? (
        <div className="etat-vide">
          <IconeRienDePrevu className="etat-vide-illustration" />
          <p>Rien de prévu pour l'instant.</p>
          <p className="etat-vide-sous-texte">Ajoute un événement, ou crée des fiches à réviser.</p>
        </div>
      ) : vue === 'calendrier' ? (
        <CalendrierMensuel
          todayISO={todayISO}
          obtenirJour={obtenirJour}
          ficheParId={ficheParId}
          onOuvrirFiche={onOuvrirFiche}
          onOuvrirEdition={ouvrirEdition}
          onSupprimer={supprimer}
          onCreerEvenement={ouvrirCreation}
        />
      ) : (
        <div className="planning-corps">
          {joursEnRetard.length > 0 && (
            <div className="planning-section">
              <h3 className="planning-section-titre planning-section-titre-retard">En retard</h3>
              {joursEnRetard.map((j) => rendreJour(j, 'agenda-jour-retard'))}
            </div>
          )}

          <div className="planning-section">
            <h3 className="planning-section-titre planning-section-titre-aujourdhui">Aujourd'hui</h3>
            {rendreJour(jourAujourdhui, 'agenda-jour-aujourdhui')}
          </div>

          {joursAVenir.length > 0 && (
            <div className="planning-section">
              <h3 className="planning-section-titre">À venir</h3>
              {joursAVenir.map((j) => rendreJour(j))}
            </div>
          )}
        </div>
      )}

      {modaleOuverte && (
        <EvenementModal
          evenement={evenementEnEdition ?? undefined}
          fiches={fiches}
          dateParDefaut={dateCreationParDefaut}
          onFermer={() => {
            setModaleOuverte(false)
            setEvenementEnEdition(null)
            setDateCreationParDefaut(undefined)
          }}
          onEnregistre={() => void apresEnregistrement()}
        />
      )}
    </div>
  )
}
