import { useEffect, useState } from 'react'
import type { FicheAvecStatut } from '@lib/db'
import { api } from '../api'
import StatusBadge from './StatusBadge'

interface Props {
  refreshKey: number
  onOuvrir: (ficheId: number) => void
  onReviser: (ficheId: number) => void
  onFicheSupprimee: () => void
}

export default function AllFichesView({ refreshKey, onOuvrir, onReviser, onFicheSupprimee }: Props): JSX.Element {
  const [fiches, setFiches] = useState<FicheAvecStatut[] | null>(null)

  useEffect(() => {
    let annule = false
    api.fiches.list().then((res) => {
      if (!annule) setFiches(res)
    })
    return () => {
      annule = true
    }
  }, [refreshKey])

  async function supprimer(ficheId: number, titre: string): Promise<void> {
    if (!confirm(`Supprimer la fiche "${titre}" et toutes ses flashcards ?`)) return
    await api.fiches.delete(ficheId)
    onFicheSupprimee()
  }

  if (fiches === null) return <p className="etat-vide">Chargement…</p>

  if (fiches.length === 0) {
    return (
      <div className="etat-vide">
        <div className="etat-vide-illustration" aria-hidden="true">
          📚
        </div>
        <p>Aucune fiche pour l'instant.</p>
        <p className="etat-vide-sous-texte">Crée ta première fiche pour commencer à réviser.</p>
      </div>
    )
  }

  const totalRevisions = fiches.reduce((somme, f) => somme + f.nb_revisions, 0)

  return (
    <div className="vue">
      <header className="entete-vue">
        <div>
          <h1 className="entete-vue-titre">Toutes les fiches</h1>
          <p className="entete-vue-sous-titre">
            {fiches.length} fiche{fiches.length > 1 ? 's' : ''} · {totalRevisions} révision
            {totalRevisions > 1 ? 's' : ''} au total
          </p>
        </div>
      </header>

      <div className="table-fiches">
        <div className="table-fiches-entete">
          <span>Titre</span>
          <span>Cours</span>
          <span>Statut</span>
          <span>Révisions</span>
          <span></span>
        </div>
        {fiches.map((fiche) => (
          <div className="table-fiches-ligne" key={fiche.id}>
            <span className="table-fiches-titre" onClick={() => onOuvrir(fiche.id)}>
              {fiche.titre}
            </span>
            <span className="table-fiches-discret">{fiche.cours || '—'}</span>
            <span>
              <StatusBadge statut={fiche.statut} joursAvantRevision={fiche.joursAvantRevision} />
            </span>
            <span className="table-fiches-compteur">{fiche.nb_revisions}</span>
            <span className="table-fiches-actions">
              <button className="btn btn-discret btn-petit" onClick={() => onOuvrir(fiche.id)}>
                Ouvrir
              </button>
              <button className="btn btn-primaire btn-petit" onClick={() => onReviser(fiche.id)}>
                Réviser
              </button>
              <button className="btn btn-danger btn-petit" onClick={() => void supprimer(fiche.id, fiche.titre)}>
                Supprimer
              </button>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
