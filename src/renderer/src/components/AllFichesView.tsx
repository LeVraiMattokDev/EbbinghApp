import { useEffect, useMemo, useState } from 'react'
import type { FicheAvecStatut } from '@lib/db'
import { api } from '../api'
import { messageErreur } from '../erreurs'
import StatusBadge from './StatusBadge'
import { IconeAucuneFiche } from './IconesEtatVide'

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
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    let annule = false
    setErreur(null)
    api.fiches
      .list()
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

  async function supprimer(ficheId: number, titre: string): Promise<void> {
    if (!confirm(`Supprimer la fiche "${titre}" et toutes ses flashcards ?`)) return
    try {
      await api.fiches.delete(ficheId)
      setErreur(null)
      onFicheSupprimee()
    } catch (err) {
      // Une suppression qui échoue laissait la fiche affichée sans aucune explication.
      setErreur(`Suppression de « ${titre} » impossible : ${messageErreur(err)}`)
    }
  }

  if (fiches === null && erreur !== null) {
    return (
      <div className="etat-vide">
        <p>Impossible de charger la liste des fiches.</p>
        <p className="message-erreur">{erreur}</p>
      </div>
    )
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

      <div className="barre-filtres">
        <input
          className="barre-filtres-recherche"
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Rechercher par titre ou matière…"
        />
        <select
          className="barre-filtres-select"
          value={matiereFiltre}
          onChange={(e) => setMatiereFiltre(e.target.value)}
        >
          <option value={TOUTES_LES_MATIERES}>Toutes les matières</option>
          {matieres.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {erreur && <p className="message-erreur">{erreur}</p>}

      <div className="table-fiches">
        <div className="table-fiches-entete">
          <span className="table-fiches-entete-triable" onClick={() => basculerTri('titre')}>
            Titre{indicateurTri('titre')}
          </span>
          <span className="table-fiches-entete-triable" onClick={() => basculerTri('cours')}>
            Matière{indicateurTri('cours')}
          </span>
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
          ))
        )}
      </div>
    </div>
  )
}
