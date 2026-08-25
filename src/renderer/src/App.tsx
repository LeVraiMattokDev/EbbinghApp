import { useState } from 'react'
import NavBar, { type VueId } from './components/NavBar'
import TodayView from './components/TodayView'
import AllFichesView from './components/AllFichesView'
import CreateFicheView from './components/CreateFicheView'
import FicheDetailView from './components/FicheDetailView'
import ReviewView from './components/ReviewView'
import NotesView from './components/NotesView'
import PlanningView from './components/PlanningView'

type Vue =
  | { type: 'aujourdhui' }
  | { type: 'toutes' }
  | { type: 'creer' }
  | { type: 'fiche'; ficheId: number }
  | { type: 'revision'; ficheId: number }
  | { type: 'notes' }
  | { type: 'planning' }

export default function App(): JSX.Element {
  const [vue, setVue] = useState<Vue>({ type: 'aujourdhui' })
  const [refreshKey, setRefreshKey] = useState(0)

  function rafraichir(): void {
    setRefreshKey((k) => k + 1)
  }

  function naviguerOnglet(id: VueId): void {
    setVue({ type: id })
  }

  const ongletActif: VueId = vue.type === 'fiche' || vue.type === 'revision' ? 'toutes' : vue.type

  return (
    <div className="app">
      <NavBar vueActive={ongletActif} onNaviguer={naviguerOnglet} />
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
          />
        )}

        {vue.type === 'fiche' && (
          <FicheDetailView
            ficheId={vue.ficheId}
            onReviser={(ficheId) => setVue({ type: 'revision', ficheId })}
            onRetour={() => setVue({ type: 'toutes' })}
          />
        )}

        {vue.type === 'revision' && (
          <ReviewView
            ficheId={vue.ficheId}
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
      </main>
    </div>
  )
}
