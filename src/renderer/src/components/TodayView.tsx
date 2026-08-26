import { useEffect, useMemo, useState } from 'react'
import type { FicheAvecStatut } from '@lib/db'
import { api } from '../api'
import { messageErreur } from '../erreurs'
import StatusBadge from './StatusBadge'
import { IconeToutEstAJour } from './IconesEtatVide'

interface Props {
  refreshKey: number
  onReviser: (ficheId: number) => void
}

export default function TodayView({ refreshKey, onReviser }: Props): JSX.Element {
  const [fiches, setFiches] = useState<FicheAvecStatut[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [recherche, setRecherche] = useState('')

  useEffect(() => {
    let annule = false
    setErreur(null)
    api.fiches
      .listToday()
      .then((res) => {
        if (!annule) setFiches(res)
      })
      // Sans ce catch, une lecture en échec laissait « Chargement… » affiché indéfiniment.
      .catch((err) => {
        if (!annule) setErreur(messageErreur(err))
      })
    return () => {
      annule = true
    }
  }, [refreshKey])

  const fichesFiltrees = useMemo(() => {
    if (!fiches) return []
    const rechercheNormalisee = recherche.trim().toLowerCase()
    if (!rechercheNormalisee) return fiches
    return fiches.filter(
      (f) =>
        f.titre.toLowerCase().includes(rechercheNormalisee) ||
        (f.cours ?? '').toLowerCase().includes(rechercheNormalisee)
    )
  }, [fiches, recherche])

  if (erreur !== null) {
    return (
      <div className="etat-vide">
        <p>Impossible de charger les fiches du jour.</p>
        <p className="message-erreur">{erreur}</p>
      </div>
    )
  }

  if (fiches === null) return <p className="etat-vide">Chargement…</p>

  if (fiches.length === 0) {
    return (
      <div className="etat-vide">
        <IconeToutEstAJour className="etat-vide-illustration" />
        <p>Aucune fiche à réviser aujourd'hui.</p>
        <p className="etat-vide-sous-texte">Reviens plus tard, ou crée une nouvelle fiche.</p>
      </div>
    )
  }

  const enRetard = fiches.filter((f) => f.statut === 'en_retard').length
  const cartesDues = fiches.reduce((somme, f) => somme + f.cartesDues, 0)

  return (
    <div className="vue">
      <header className="entete-vue">
        <div>
          <h1 className="entete-vue-titre">Aujourd'hui</h1>
          <p className="entete-vue-sous-titre">
            {fiches.length} fiche{fiches.length > 1 ? 's' : ''} à réviser
            {cartesDues > 0 && (
              <>
                {' · '}
                {cartesDues} carte{cartesDues > 1 ? 's' : ''} due{cartesDues > 1 ? 's' : ''}
              </>
            )}
            {enRetard > 0 && (
              <>
                {' '}
                · <span className="accent-retard">{enRetard} en retard</span>
              </>
            )}
          </p>
        </div>
      </header>

      {fiches.length > 5 && (
        <div className="barre-filtres">
          <input
            className="barre-filtres-recherche"
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher par titre ou matière…"
            aria-label="Rechercher parmi les fiches dues"
          />
        </div>
      )}

      {fichesFiltrees.length === 0 ? (
        <div className="etat-vide etat-vide-table">
          <p>Aucune fiche ne correspond à ta recherche.</p>
        </div>
      ) : (
        <div className="liste-fiches">
          {fichesFiltrees.map((fiche) => (
            <div className={`carte-fiche carte-fiche-${fiche.statut}`} key={fiche.id}>
              <div className="carte-fiche-entete">
                <h3>{fiche.titre}</h3>
                <StatusBadge statut={fiche.statut} joursAvantRevision={fiche.joursAvantRevision} />
              </div>
              <p className="carte-fiche-meta">
                <span className="puce-meta">{fiche.cours || 'Sans matière'}</span>
                {fiche.pages && <span className="puce-meta">p. {fiche.pages}</span>}
                <span className="puce-meta">
                  {fiche.cartesTotal === 0
                    ? 'Résumé seul'
                    : `${fiche.cartesDues} carte${fiche.cartesDues > 1 ? 's' : ''} due${
                        fiche.cartesDues > 1 ? 's' : ''
                      } sur ${fiche.cartesTotal}`}
                </span>
                <span className="puce-meta">
                  {fiche.nb_revisions} révision{fiche.nb_revisions > 1 ? 's' : ''}
                </span>
              </p>
              <div className="carte-fiche-actions">
                <button
                  className="btn btn-primaire"
                  onClick={() => onReviser(fiche.id)}
                  aria-label={`Réviser la fiche ${fiche.titre}`}
                >
                  Réviser
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
