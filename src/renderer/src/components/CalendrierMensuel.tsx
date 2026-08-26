import { useEffect, useMemo, useRef, useState } from 'react'
import type { Evenement, FicheAvecStatut } from '@lib/db'
import { depuisDateISO, versDateISO } from '@lib/spacedRepetition'
import StatusBadge from './StatusBadge'
import IconeEvenement from './IconeEvenement'

export interface JourAgenda {
  dateISO: string
  revisions: FicheAvecStatut[]
  evenements: Evenement[]
}

interface Props {
  todayISO: string
  obtenirJour: (dateISO: string) => JourAgenda
  ficheParId: Map<number, FicheAvecStatut>
  onOuvrirFiche: (ficheId: number) => void
  onOuvrirEdition: (ev: Evenement) => void
  onSupprimer: (ev: Evenement) => void | Promise<void>
  onCreerEvenement: (dateISO: string) => void
}

const NOMS_JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

const FORMAT_MOIS_ANNEE = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const FORMAT_COURT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

function formaterMoisAnnee(date: Date): string {
  const libelle = FORMAT_MOIS_ANNEE.format(date)
  return libelle.charAt(0).toUpperCase() + libelle.slice(1)
}

function formaterJourDetail(dateISO: string): string {
  const date = depuisDateISO(dateISO)
  const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }
  if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric'
  const libelle = new Intl.DateTimeFormat('fr-FR', options).format(date)
  return libelle.charAt(0).toUpperCase() + libelle.slice(1)
}

export default function CalendrierMensuel({
  todayISO,
  obtenirJour,
  ficheParId,
  onOuvrirFiche,
  onOuvrirEdition,
  onSupprimer,
  onCreerEvenement
}: Props): JSX.Element {
  const aujourdhui = depuisDateISO(todayISO)
  const [moisAffiche, setMoisAffiche] = useState(() => new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1))
  const [jourSelectionne, setJourSelectionne] = useState(todayISO)
  const todayISOPrecedentRef = useRef(todayISO)

  // Si le composant reste monté au-delà de minuit (app en arrière-plan via la barre des
  // tâches), todayISO change : suivre "aujourd'hui" seulement si l'utilisateur n'a pas
  // déjà navigué vers un autre jour/mois entre-temps.
  useEffect(() => {
    const precedent = todayISOPrecedentRef.current
    if (todayISO !== precedent) {
      if (jourSelectionne === precedent) setJourSelectionne(todayISO)
      const moisPrecedent = depuisDateISO(precedent)
      if (moisAffiche.getFullYear() === moisPrecedent.getFullYear() && moisAffiche.getMonth() === moisPrecedent.getMonth()) {
        setMoisAffiche(new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1))
      }
      todayISOPrecedentRef.current = todayISO
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayISO])

  const semaines = useMemo(() => {
    const premierJourMois = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth(), 1)
    const decalage = (premierJourMois.getDay() + 6) % 7 // 0 = lundi
    const debutGrille = new Date(premierJourMois)
    debutGrille.setDate(premierJourMois.getDate() - decalage)

    const cellules: Date[] = []
    for (let i = 0; i < 42; i++) {
      const d = new Date(debutGrille)
      d.setDate(debutGrille.getDate() + i)
      cellules.push(d)
    }

    const lignes: Date[][] = []
    for (let i = 0; i < cellules.length; i += 7) {
      lignes.push(cellules.slice(i, i + 7))
    }
    while (
      lignes.length > 1 &&
      lignes[lignes.length - 1].every((d) => d.getMonth() !== moisAffiche.getMonth())
    ) {
      lignes.pop()
    }
    return lignes
  }, [moisAffiche])

  function changerMois(delta: number): void {
    setMoisAffiche((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1))
  }

  function allerAujourdhui(): void {
    setMoisAffiche(new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1))
    setJourSelectionne(todayISO)
  }

  const jourDetail = obtenirJour(jourSelectionne)

  return (
    <div className="calendrier-mensuel">
      <div className="calendrier-navigation">
        <div className="calendrier-navigation-boutons">
          <button className="btn btn-discret btn-petit" type="button" onClick={() => changerMois(-1)} aria-label="Mois précédent">
            ‹
          </button>
          <h3 className="calendrier-mois-titre">{formaterMoisAnnee(moisAffiche)}</h3>
          <button className="btn btn-discret btn-petit" type="button" onClick={() => changerMois(1)} aria-label="Mois suivant">
            ›
          </button>
        </div>
        <button className="btn btn-discret btn-petit" type="button" onClick={allerAujourdhui}>
          Aujourd'hui
        </button>
      </div>

      <div className="calendrier-grille">
        {NOMS_JOURS.map((nom) => (
          <div className="calendrier-entete-jour" key={nom}>
            {nom}
          </div>
        ))}
        {semaines.map((ligne) =>
          ligne.map((d) => {
            const dateISO = versDateISO(d)
            const j = obtenirJour(dateISO)
            const total = j.revisions.length + j.evenements.length
            const horsMois = d.getMonth() !== moisAffiche.getMonth()
            const estAujourdhui = dateISO === todayISO
            const estSelectionne = dateISO === jourSelectionne
            const titres = [...j.revisions.map((f) => f.titre), ...j.evenements.map((e) => e.titre)]

            return (
              <button
                type="button"
                key={dateISO}
                className={[
                  'calendrier-jour',
                  horsMois ? 'calendrier-jour-hors-mois' : '',
                  estAujourdhui ? 'calendrier-jour-aujourdhui' : '',
                  estSelectionne ? 'calendrier-jour-selectionne' : ''
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={estSelectionne}
                aria-label={`${formaterJourDetail(dateISO)}${
                  total > 0 ? `, ${total} élément${total > 1 ? 's' : ''}` : ', rien de prévu'
                }`}
                onClick={() => setJourSelectionne(dateISO)}
              >
                <span className="calendrier-jour-numero">{d.getDate()}</span>
                {total > 0 && (
                  <div className="calendrier-jour-contenu">
                    <span className="calendrier-jour-pastille">{total}</span>
                    <div className="calendrier-jour-titres">
                      {titres.slice(0, 2).map((titre, i) => (
                        <span className="calendrier-jour-titre-mini" key={i}>
                          {titre}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </button>
            )
          })
        )}
      </div>

      <div className="agenda-jour calendrier-detail">
        <div className="calendrier-detail-entete">
          <h4 className="agenda-jour-entete">{formaterJourDetail(jourSelectionne)}</h4>
          <button className="btn btn-discret btn-petit" type="button" onClick={() => onCreerEvenement(jourSelectionne)}>
            + Événement ce jour
          </button>
        </div>
        {jourDetail.revisions.length === 0 && jourDetail.evenements.length === 0 && (
          <p className="agenda-jour-vide">Rien de prévu.</p>
        )}
        <div className="agenda-jour-liste">
          {jourDetail.revisions.map((f) => (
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
          {jourDetail.evenements.map((ev) => {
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
                  <button className="btn btn-discret btn-petit" onClick={() => onOuvrirEdition(ev)}>
                    Modifier
                  </button>
                  <button className="btn btn-danger btn-petit" onClick={() => void onSupprimer(ev)}>
                    Supprimer
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
