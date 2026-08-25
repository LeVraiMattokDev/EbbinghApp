import { useEffect, useState } from 'react'
import type { FicheAvecStatut } from '@lib/db'
import { api } from '../api'
import StatusBadge from './StatusBadge'

interface Props {
  refreshKey: number
  onReviser: (ficheId: number) => void
}

export default function TodayView({ refreshKey, onReviser }: Props): JSX.Element {
  const [fiches, setFiches] = useState<FicheAvecStatut[] | null>(null)

  useEffect(() => {
    let annule = false
    api.fiches.listToday().then((res) => {
      if (!annule) setFiches(res)
    })
    return () => {
      annule = true
    }
  }, [refreshKey])

  if (fiches === null) return <p className="etat-vide">Chargement…</p>

  if (fiches.length === 0) {
    return (
      <div className="etat-vide">
        <p>Aucune fiche à réviser aujourd'hui. 🎉</p>
        <p className="etat-vide-sous-texte">Reviens plus tard, ou crée une nouvelle fiche.</p>
      </div>
    )
  }

  return (
    <div className="liste-fiches">
      {fiches.map((fiche) => (
        <div className="carte-fiche" key={fiche.id}>
          <div className="carte-fiche-entete">
            <h3>{fiche.titre}</h3>
            <StatusBadge statut={fiche.statut} joursAvantRevision={fiche.joursAvantRevision} />
          </div>
          <p className="carte-fiche-meta">
            {fiche.cours || 'Sans cours'} {fiche.pages && `· p. ${fiche.pages}`}
          </p>
          <div className="carte-fiche-actions">
            <button className="btn btn-primaire" onClick={() => onReviser(fiche.id)}>
              Réviser
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
