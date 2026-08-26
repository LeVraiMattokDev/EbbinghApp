import { useCallback, useEffect, useState } from 'react'
import type { Profil } from '@lib/db'
import { api } from './api'
import NavBar, { type VueId } from './components/NavBar'
import TodayView from './components/TodayView'
import AllFichesView from './components/AllFichesView'
import CreateFicheView from './components/CreateFicheView'
import FicheDetailView from './components/FicheDetailView'
import ReviewView from './components/ReviewView'
import NotesView from './components/NotesView'
import PlanningView from './components/PlanningView'
import StatistiquesView from './components/StatistiquesView'
import BandeauErreur from './components/BandeauErreur'
import DonneesModal from './components/DonneesModal'
import { ConfirmationProvider } from './components/Confirmation'

type Vue =
  | { type: 'aujourdhui' }
  | { type: 'toutes' }
  | { type: 'creer' }
  | { type: 'fiche'; ficheId: number }
  | { type: 'revision'; ficheId: number }
  | { type: 'notes' }
  | { type: 'planning' }
  | { type: 'statistiques' }

export default function App(): JSX.Element {
  const [vue, setVue] = useState<Vue>({ type: 'aujourdhui' })
  const [refreshKey, setRefreshKey] = useState(0)
  const [profil, setProfil] = useState<Profil | null>(null)
  const [donneesOuvertes, setDonneesOuvertes] = useState(false)

  const rafraichirProfil = useCallback((): void => {
    // Le profil n'est qu'un indicateur de progression : en cas d'échec, on garde la valeur
    // précédente (le widget se masque tant qu'il n'y en a pas) plutôt que de rejeter sans
    // gestionnaire, ce qui remontait en « unhandled rejection » dans la console.
    api.profil.get().then(setProfil).catch((err) => {
      console.error('Lecture du profil impossible :', err)
    })
  }, [])

  useEffect(() => {
    rafraichirProfil()
  }, [rafraichirProfil])

  function rafraichir(): void {
    setRefreshKey((k) => k + 1)
    rafraichirProfil()
  }

  function naviguerOnglet(id: VueId): void {
    setVue({ type: id })
  }

  const ongletActif: VueId = vue.type === 'fiche' || vue.type === 'revision' ? 'toutes' : vue.type

  return (
    <ConfirmationProvider>
      <div className="app">
        <NavBar
          vueActive={ongletActif}
          onNaviguer={naviguerOnglet}
          profil={profil}
          onOuvrirDonnees={() => setDonneesOuvertes(true)}
        />
        <main className="contenu">
          {vue.type === 'aujourdhui' && (
            <TodayView refreshKey={refreshKey} onReviser={(ficheId) => setVue({ type: 'revision', ficheId })} />
          )}

          {vue.type === 'toutes' && (
            <AllFichesView
              refreshKey={refreshKey}
              onOuvrir={(ficheId) => setVue({ type: 'fiche', ficheId })}
              onReviser={(ficheId) => setVue({ type: 'revision', ficheId })}
              onFicheSupprimee={rafraichir}
            />
          )}

          {vue.type === 'creer' && (
            <CreateFicheView
              onCreee={(ficheId) => {
                rafraichir()
                setVue({ type: 'fiche', ficheId })
              }}
              onAnnuler={() => setVue({ type: 'toutes' })}
            />
          )}

          {vue.type === 'fiche' && (
            <FicheDetailView
              ficheId={vue.ficheId}
              onReviser={(ficheId) => setVue({ type: 'revision', ficheId })}
              onRetour={() => setVue({ type: 'toutes' })}
              onFicheModifiee={rafraichir}
            />
          )}

          {vue.type === 'revision' && (
            // `key` : enchaîner sur une autre fiche doit repartir d'une session vierge
            // (phase, cartes, décompte), pas conserver l'état de la fiche précédente.
            <ReviewView
              key={vue.ficheId}
              ficheId={vue.ficheId}
              onRevisionEnregistree={rafraichirProfil}
              onFicheSuivante={(ficheId) => {
                rafraichir()
                setVue({ type: 'revision', ficheId })
              }}
              onTermine={() => {
                rafraichir()
                setVue({ type: 'aujourdhui' })
              }}
            />
          )}

          {vue.type === 'notes' && (
            <NotesView refreshKey={refreshKey} onOuvrirFiche={(ficheId) => setVue({ type: 'fiche', ficheId })} />
          )}

          {vue.type === 'planning' && (
            <PlanningView refreshKey={refreshKey} onOuvrirFiche={(ficheId) => setVue({ type: 'fiche', ficheId })} />
          )}

          {vue.type === 'statistiques' && <StatistiquesView refreshKey={refreshKey} profil={profil} />}
        </main>

        {donneesOuvertes && <DonneesModal onFermer={() => setDonneesOuvertes(false)} />}
        <BandeauErreur />
      </div>
    </ConfirmationProvider>
  )
}
