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
        <div className="etat-vide-illustration" aria-hidden="true">
          🎉
        </div>
        <p>Aucune fiche à réviser aujourd'hui.</p>
        <p className="etat-vide-sous-texte">Reviens plus tard, ou crée une nouvelle fiche.</p>
      </div>
    )
  }

  const enRetard = fiches.filter((f) => f.statut === 'en_retard').length

  return (
    <div className="vue">
      <header className="entete-vue">
        <div>
          <h1 className="entete-vue-titre">Aujourd'hui</h1>
          <p className="entete-vue-sous-titre">
            {fiches.length} fiche{fiches.length > 1 ? 's' : ''} à réviser
            {enRetard > 0 && (
              <>
                {' '}
                · <span className="accent-retard">{enRetard} en retard</span>
              </>
            )}
          </p>
        </div>
      </header>

      <div className="liste-fiches">
        {fiches.map((fiche) => (
          <div className={`carte-fiche carte-fiche-${fiche.statut}`} key={fiche.id}>
            <div className="carte-fiche-entete">
              <h3>{fiche.titre}</h3>
              <StatusBadge statut={fiche.statut} joursAvantRevision={fiche.joursAvantRevision} />
            </div>
            <p className="carte-fiche-meta">
              <span className="puce-meta">{fiche.cours || 'Sans cours'}</span>
              {fiche.pages && <span className="puce-meta">p. {fiche.pages}</span>}
              <span className="puce-meta">
                {fiche.nb_revisions} révision{fiche.nb_revisions > 1 ? 's' : ''}
              </span>
            </p>
            <div className="carte-fiche-actions">
              <button className="btn btn-primaire" onClick={() => onReviser(fiche.id)}>
                Réviser
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
