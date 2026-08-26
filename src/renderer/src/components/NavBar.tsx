import type { Profil } from '@lib/db'
import Logo from './Logo'
import ProgressionWidget from './ProgressionWidget'
import ThemeToggle from './ThemeToggle'
import { IconeDonnees } from './IconesUI'

export type VueId = 'aujourdhui' | 'toutes' | 'creer' | 'notes' | 'planning' | 'statistiques'

interface Props {
  vueActive: VueId
  onNaviguer: (vue: VueId) => void
  profil: Profil | null
  onOuvrirDonnees: () => void
}

const ONGLETS: { id: VueId; label: string }[] = [
  { id: 'aujourdhui', label: "Aujourd'hui" },
  { id: 'toutes', label: 'Toutes les fiches' },
  { id: 'notes', label: 'Notes' },
  { id: 'planning', label: 'Planning' },
  { id: 'statistiques', label: 'Statistiques' }
]

export default function NavBar({ vueActive, onNaviguer, profil, onOuvrirDonnees }: Props): JSX.Element {
  return (
    <nav className="navbar">
      <div className="navbar-titre">
        <Logo size={30} />
        <span className="navbar-marque">
          Ebbingh<span className="navbar-marque-accent">App</span>
        </span>
      </div>

      <div className="navbar-onglets">
        {ONGLETS.map((onglet) => (
          <button
            key={onglet.id}
            className={onglet.id === vueActive ? 'onglet onglet-actif' : 'onglet'}
            aria-current={onglet.id === vueActive ? 'page' : undefined}
            onClick={() => onNaviguer(onglet.id)}
          >
            {onglet.label}
          </button>
        ))}
      </div>

      <div className="navbar-actions">
        <button
          className={vueActive === 'creer' ? 'onglet onglet-creer onglet-creer-actif' : 'onglet onglet-creer'}
          aria-current={vueActive === 'creer' ? 'page' : undefined}
          onClick={() => onNaviguer('creer')}
        >
          <span className="onglet-creer-signe">+</span>
          Nouvelle fiche
        </button>
        <button
          type="button"
          className="bouton-icone-navbar"
          onClick={onOuvrirDonnees}
          title="Mes données : dossier local et sauvegarde"
          aria-label="Mes données"
        >
          <IconeDonnees />
        </button>
        <ThemeToggle />
        <ProgressionWidget profil={profil} onOuvrirStatistiques={() => onNaviguer('statistiques')} />
      </div>
    </nav>
  )
}
