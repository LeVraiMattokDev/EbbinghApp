export type VueId = 'aujourdhui' | 'toutes' | 'creer'

interface Props {
  vueActive: VueId
  onNaviguer: (vue: VueId) => void
}

const ONGLETS: { id: VueId; label: string }[] = [
  { id: 'aujourdhui', label: "Aujourd'hui" },
  { id: 'toutes', label: 'Toutes les fiches' },
  { id: 'creer', label: '+ Nouvelle fiche' }
]

export default function NavBar({ vueActive, onNaviguer }: Props): JSX.Element {
  return (
    <nav className="navbar">
      <div className="navbar-titre">EbbinghApp</div>
      <div className="navbar-onglets">
        {ONGLETS.map((onglet) => (
          <button
            key={onglet.id}
            className={onglet.id === vueActive ? 'onglet onglet-actif' : 'onglet'}
            onClick={() => onNaviguer(onglet.id)}
          >
            {onglet.label}
          </button>
        ))}
      </div>
    </nav>
  )
}
