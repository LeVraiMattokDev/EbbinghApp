import { useEffect, useMemo, useState } from 'react'
import type { FicheAvecStatut } from '@lib/db'
import { api } from '../api'
import StatusBadge from './StatusBadge'
import { IconeAucuneFiche } from './IconesEtatVide'
import { useConfirmer } from './Confirmation'

interface Props {
  refreshKey: number
  onOuvrir: (ficheId: number) => void
  onReviser: (ficheId: number) => void
  onFicheSupprimee: () => void
}

type ChampTri = 'titre' | 'cours'
type SensTri = 'asc' | 'desc'

const TOUTES_LES_MATIERES = ''

export default function AllFichesView({ refreshKey, onOuvrir, onReviser, onFicheSupprimee }: Props): JSX.Element {
  const [fiches, setFiches] = useState<FicheAvecStatut[] | null>(null)
  const [recherche, setRecherche] = useState('')
  const [matiereFiltre, setMatiereFiltre] = useState(TOUTES_LES_MATIERES)
  const [tri, setTri] = useState<{ champ: ChampTri; sens: SensTri } | null>(null)
  const confirmer = useConfirmer()

  useEffect(() => {
    let annule = false
    api.fiches
      .list()
      .then((res) => {
        if (!annule) setFiches(res)
      })
      .catch(() => {
        if (!annule) setFiches([])
      })
    return () => {
      annule = true
    }
  }, [refreshKey])

  const matieres = useMemo(() => {
    if (!fiches) return []
    return Array.from(new Set(fiches.map((f) => f.cours).filter((c): c is string => Boolean(c)))).sort((a, b) =>
      a.localeCompare(b, 'fr')
    )
  }, [fiches])

  const fichesAffichees = useMemo(() => {
    if (!fiches) return []
    const rechercheNormalisee = recherche.trim().toLowerCase()
    let resultat = fiches.filter((f) => {
      if (matiereFiltre && f.cours !== matiereFiltre) return false
      if (!rechercheNormalisee) return true
      return (
        f.titre.toLowerCase().includes(rechercheNormalisee) ||
        (f.cours ?? '').toLowerCase().includes(rechercheNormalisee)
      )
    })
    if (tri) {
      resultat = [...resultat].sort((a, b) => {
        const valeurA = (tri.champ === 'titre' ? a.titre : a.cours) || ''
        const valeurB = (tri.champ === 'titre' ? b.titre : b.cours) || ''
        const comparaison = valeurA.localeCompare(valeurB, 'fr')
        return tri.sens === 'asc' ? comparaison : -comparaison
      })
    }
    return resultat
  }, [fiches, recherche, matiereFiltre, tri])

  function basculerTri(champ: ChampTri): void {
    setTri((precedent) => {
      if (!precedent || precedent.champ !== champ) return { champ, sens: 'asc' }
      return { champ, sens: precedent.sens === 'asc' ? 'desc' : 'asc' }
    })
  }

  function indicateurTri(champ: ChampTri): string {
    if (!tri || tri.champ !== champ) return ''
    return tri.sens === 'asc' ? ' ▲' : ' ▼'
  }

  /** Le sens du tri n'est indiqué que par une flèche : l'expliciter pour les lecteurs d'écran. */
  function libelleTri(champ: ChampTri, nom: string): string {
    if (!tri || tri.champ !== champ) return `Trier par ${nom}`
    return `Trier par ${nom} (actuellement ${tri.sens === 'asc' ? 'croissant' : 'décroissant'})`
  }

  async function supprimer(ficheId: number, titre: string, cartes: number): Promise<void> {
    const confirme = await confirmer({
      titre: `Supprimer la fiche « ${titre} » ?`,
      message:
        cartes > 0
          ? `Ses ${cartes} flashcard${cartes > 1 ? 's' : ''}, son historique de révisions et ses pièces jointes seront supprimés. Cette action est définitive.`
          : 'Son historique de révisions et ses pièces jointes seront supprimés. Cette action est définitive.',
      libelleConfirmer: 'Supprimer',
      destructif: true
    })
    if (!confirme) return
    await api.fiches.delete(ficheId)
    onFicheSupprimee()
  }

  if (fiches === null) return <p className="etat-vide">Chargement…</p>

  if (fiches.length === 0) {
    return (
      <div className="etat-vide">
        <IconeAucuneFiche className="etat-vide-illustration" />
        <p>Aucune fiche pour l'instant.</p>
        <p className="etat-vide-sous-texte">Crée ta première fiche pour commencer à réviser.</p>
      </div>
    )
  }

  const totalRevisions = fiches.reduce((somme, f) => somme + f.nb_revisions, 0)
  const totalCartes = fiches.reduce((somme, f) => somme + f.cartesTotal, 0)

  return (
    <div className="vue">
      <header className="entete-vue">
        <div>
          <h1 className="entete-vue-titre">Toutes les fiches</h1>
          <p className="entete-vue-sous-titre">
            {fiches.length} fiche{fiches.length > 1 ? 's' : ''} · {totalCartes} flashcard
            {totalCartes > 1 ? 's' : ''} · {totalRevisions} révision
            {totalRevisions > 1 ? 's' : ''} au total
          </p>
        </div>
      </header>

      <div className="barre-filtres">
        <input
          className="barre-filtres-recherche"
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Rechercher par titre ou matière…"
          aria-label="Rechercher parmi toutes les fiches"
        />
        <select
          className="barre-filtres-select"
          value={matiereFiltre}
          onChange={(e) => setMatiereFiltre(e.target.value)}
          aria-label="Filtrer par matière"
        >
          <option value={TOUTES_LES_MATIERES}>Toutes les matières</option>
          {matieres.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <div className="table-fiches">
        <div className="table-fiches-entete">
          <button
            type="button"
            className="table-fiches-entete-triable"
            aria-label={libelleTri('titre', 'titre')}
            onClick={() => basculerTri('titre')}
          >
            Titre{indicateurTri('titre')}
          </button>
          <button
            type="button"
            className="table-fiches-entete-triable"
            aria-label={libelleTri('cours', 'matière')}
            onClick={() => basculerTri('cours')}
          >
            Matière{indicateurTri('cours')}
          </button>
          <span>Statut</span>
          <span>Révisions</span>
          <span></span>
        </div>
        {fichesAffichees.length === 0 ? (
          <div className="etat-vide etat-vide-table">
            <p>Aucune fiche ne correspond à ta recherche.</p>
          </div>
        ) : (
          fichesAffichees.map((fiche) => (
            <div className="table-fiches-ligne" key={fiche.id}>
              <span className="table-fiches-cellule-titre">
                <button type="button" className="table-fiches-titre" onClick={() => onOuvrir(fiche.id)}>
                  {fiche.titre}
                </button>
                <span className="table-fiches-sous-ligne">
                  {fiche.cartesTotal === 0
                    ? 'Notée sur son résumé'
                    : `${fiche.cartesDues} / ${fiche.cartesTotal} carte${fiche.cartesTotal > 1 ? 's' : ''} due${
                        fiche.cartesDues > 1 ? 's' : ''
                      }`}
                </span>
              </span>
              <span className="table-fiches-discret">{fiche.cours || 'Sans matière'}</span>
              <span>
                <StatusBadge statut={fiche.statut} joursAvantRevision={fiche.joursAvantRevision} />
              </span>
              <span className="table-fiches-compteur">{fiche.nb_revisions}</span>
              <span className="table-fiches-actions">
                <button
                  className="btn btn-discret btn-petit"
                  onClick={() => onOuvrir(fiche.id)}
                  aria-label={`Ouvrir la fiche ${fiche.titre}`}
                >
                  Ouvrir
                </button>
                <button
                  className="btn btn-primaire btn-petit"
                  onClick={() => onReviser(fiche.id)}
                  aria-label={`Réviser la fiche ${fiche.titre}`}
                >
                  Réviser
                </button>
                <button
                  className="btn btn-danger btn-petit"
                  onClick={() => void supprimer(fiche.id, fiche.titre, fiche.cartesTotal)}
                  aria-label={`Supprimer la fiche ${fiche.titre}`}
                >
                  Supprimer
                </button>
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
