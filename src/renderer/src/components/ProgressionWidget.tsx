import { useEffect, useRef, useState } from 'react'
import type { Profil } from '@lib/db'
import { progressionNiveau, xpRequisPourNiveau } from '@lib/gamification'
import { evaluerBadges, prochainBadge } from '@lib/badges'
import IconeBadge from './IconeBadge'

interface Props {
  profil: Profil | null
  /** Ouvre la vue Statistiques (le panneau résume la progression, la vue la détaille). */
  onOuvrirStatistiques?: () => void
}

export function AnneauNiveau({ niveau, progression, taille = 40 }: {
  niveau: number
  progression: number
  taille?: number
}): JSX.Element {
  const rayon = 16
  const circonference = 2 * Math.PI * rayon
  return (
    <svg className="anneau" width={taille} height={taille} viewBox="0 0 40 40" aria-hidden="true">
      <circle className="anneau-piste" cx="20" cy="20" r={rayon} fill="none" strokeWidth="3.5" />
      <circle
        className="anneau-progression"
        cx="20"
        cy="20"
        r={rayon}
        fill="none"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={circonference}
        strokeDashoffset={circonference * (1 - progression)}
        transform="rotate(-90 20 20)"
      />
      <text className="anneau-valeur" x="20" y="20" textAnchor="middle" dominantBaseline="central">
        {niveau}
      </text>
    </svg>
  )
}

export function Flamme({ active }: { active: boolean }): JSX.Element {
  return (
    <svg
      className={active ? 'flamme flamme-active' : 'flamme'}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        d="M12 2c.6 3.2-1.3 4.6-2.7 6.1C7.7 9.8 6.5 11.3 6.5 14a5.5 5.5 0 0 0 11 0c0-2.2-1-3.7-2.2-5.2-.5 1-1.2 1.7-2.1 2 .7-2.6.3-6-1.2-8.8Z"
        fill="currentColor"
      />
      <path
        d="M12 21a3.2 3.2 0 0 1-3.2-3.2c0-2 1.6-2.9 2.4-4.6.9 1.1 1.6 1.5 2.4 2.6.6.8 1.6 1.3 1.6 2a3.2 3.2 0 0 1-3.2 3.2Z"
        fill="#fff7ed"
        opacity="0.65"
      />
    </svg>
  )
}

export default function ProgressionWidget({ profil, onOuvrirStatistiques }: Props): JSX.Element | null {
  const [ouvert, setOuvert] = useState(false)
  const conteneur = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ouvert) return
    function surClic(e: MouseEvent): void {
      if (!conteneur.current?.contains(e.target as Node)) setOuvert(false)
    }
    function surTouche(e: KeyboardEvent): void {
      if (e.key === 'Escape') setOuvert(false)
    }
    document.addEventListener('mousedown', surClic)
    document.addEventListener('keydown', surTouche)
    return () => {
      document.removeEventListener('mousedown', surClic)
      document.removeEventListener('keydown', surTouche)
    }
  }, [ouvert])

  if (!profil) return null

  const progression = progressionNiveau(profil.xp)
  const xpDansNiveau = profil.xp - xpRequisPourNiveau(profil.niveau)
  const badges = evaluerBadges(profil)
  const obtenus = badges.filter((b) => b.obtenu)
  const suivant = prochainBadge(profil)

  return (
    <div className="progression" ref={conteneur}>
      <button
        className={ouvert ? 'progression-declencheur progression-declencheur-ouvert' : 'progression-declencheur'}
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-label={`Niveau ${profil.niveau}, ${profil.xp} XP, série de ${profil.serie_actuelle} jours`}
      >
        <AnneauNiveau niveau={profil.niveau} progression={progression} />

        <span className="progression-detail">
          <span className="progression-entete">
            <span className="progression-titre">Niveau {profil.niveau}</span>
            <span className="progression-xp">{xpDansNiveau} / 100 XP</span>
          </span>
          <span className="barre-xp barre-xp-fine">
            <span className="barre-xp-remplissage" style={{ width: `${progression * 100}%` }} />
          </span>
        </span>

        <span className={profil.serie_actuelle > 0 ? 'puce-serie puce-serie-active' : 'puce-serie'}>
          <Flamme active={profil.serie_actuelle > 0} />
          {profil.serie_actuelle}
        </span>
      </button>

      {ouvert && (
        <div className="progression-panneau" role="dialog" aria-label="Progression">
          <div className="panneau-entete">
            <AnneauNiveau niveau={profil.niveau} progression={progression} taille={56} />
            <div>
              <p className="panneau-titre">Niveau {profil.niveau}</p>
              <p className="panneau-sous-titre">{profil.xp} XP au total</p>
            </div>
          </div>

          <div className="panneau-bloc">
            <span className="barre-xp">
              <span className="barre-xp-remplissage" style={{ width: `${progression * 100}%` }} />
            </span>
            <p className="panneau-legende">
              Encore <strong>{100 - xpDansNiveau} XP</strong> pour atteindre le niveau {profil.niveau + 1}
            </p>
          </div>

          <div className="panneau-stats">
            <div className="stat-tuile">
              <span className="stat-valeur">
                <Flamme active={profil.serie_actuelle > 0} />
                {profil.serie_actuelle}
              </span>
              <span className="stat-label">Série en cours</span>
            </div>
            <div className="stat-tuile">
              <span className="stat-valeur">{profil.meilleure_serie}</span>
              <span className="stat-label">Meilleure série</span>
            </div>
            <div className="stat-tuile">
              <span className="stat-valeur">
                {obtenus.length}
                <span className="stat-valeur-total">/{badges.length}</span>
              </span>
              <span className="stat-label">Succès</span>
            </div>
          </div>

          {suivant && (
            <div className="panneau-objectif">
              <span className="objectif-icone">
                <IconeBadge id={suivant.icone} />
              </span>
              <div className="objectif-texte">
                <p className="objectif-titre">Prochain succès : {suivant.libelle}</p>
                <p className="objectif-detail">
                  {suivant.description} — {Math.min(suivant.valeurActuelle, suivant.seuil)} / {suivant.seuil}
                </p>
              </div>
            </div>
          )}

          <div className="panneau-bloc">
            <p className="panneau-section">Succès</p>
            <div className="grille-badges">
              {badges.map((badge) => (
                <div
                  key={badge.id}
                  className={badge.obtenu ? 'badge-succes badge-succes-obtenu' : 'badge-succes'}
                  title={`${badge.libelle} — ${badge.description}`}
                >
                  <span className="badge-succes-icone">
                    <IconeBadge id={badge.icone} />
                  </span>
                  <span className="badge-succes-libelle">{badge.libelle}</span>
                </div>
              ))}
            </div>
          </div>

          {onOuvrirStatistiques && (
            <button
              className="btn btn-secondaire panneau-lien"
              onClick={() => {
                setOuvert(false)
                onOuvrirStatistiques()
              }}
            >
              Voir mes statistiques de révision
            </button>
          )}
        </div>
      )}
    </div>
  )
}
