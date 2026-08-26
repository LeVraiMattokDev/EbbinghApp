import { useEffect, useMemo, useState } from 'react'
import type { Profil, StatistiquesBrutes } from '@lib/db'
import type { Difficulte } from '@lib/spacedRepetition'
import { depuisDateISO, versDateISO } from '@lib/spacedRepetition'
import {
  LIBELLE_DIFFICULTE,
  ORDRE_DIFFICULTES,
  agregerParJour,
  agregerParMatiere,
  repartitionDifficultes,
  repartitionPaliers,
  resumeActivite,
  type CompteParDifficulte,
  type JourRevisions
} from '@lib/statistiques'
import { api } from '../api'
import { Flamme } from './ProgressionWidget'
import { IconeAucuneRevision } from './IconesEtatVide'

interface Props {
  refreshKey: number
  profil: Profil | null
}

/**
 * Fenêtre d'analyse : 8 semaines. Assez long pour faire apparaître une habitude de
 * révision (et les trous), assez court pour que les 56 barres restent lisibles sans
 * défilement ni interaction.
 */
const FENETRE_JOURS = 56
/** Un repère de date sous le graphique par semaine entamée. */
const PAS_ETIQUETTES = 7

const FORMAT_JOUR_COURT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const FORMAT_JOUR_LONG = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const FORMAT_MOIS_ANNEE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

function pluriel(n: number, singulier: string, plurielMot = `${singulier}s`): string {
  return n > 1 ? plurielMot : singulier
}

function pourcentage(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100)
}

/**
 * Volume de révisions jour par jour, en SVG dessiné à la main (comme les icônes du
 * projet) plutôt qu'avec une librairie de graphiques : une seule série, une seule
 * couleur, et le jour du jour mis en évidence à l'ambre comme le reste des accents.
 * Les jours sans révision gardent un trait de socle : le trou est l'information.
 */
function GraphiqueVolume({ jours }: { jours: JourRevisions[] }): JSX.Element {
  const colonne = 15
  const largeurBarre = 9
  const hauteurZone = 108
  const socle = 118
  const largeur = jours.length * colonne
  const maximum = Math.max(1, ...jours.map((jour) => jour.total))
  const dernierIndex = jours.length - 1

  return (
    <svg
      className="graphe-volume"
      viewBox={`0 0 ${largeur} 142`}
      role="img"
      aria-label={`Nombre de cartes notées par jour sur les ${jours.length} derniers jours`}
    >
      <line className="graphe-socle" x1="0" y1={socle + 1} x2={largeur} y2={socle + 1} />

      {jours.map((jour, index) => {
        const hauteur = jour.total === 0 ? 2 : Math.max(3, (jour.total / maximum) * hauteurZone)
        const x = index * colonne + (colonne - largeurBarre) / 2
        const estAujourdHui = index === dernierIndex
        const classes = ['graphe-barre']
        if (jour.total === 0) classes.push('graphe-barre-vide')
        if (estAujourdHui) classes.push('graphe-barre-aujourdhui')
        return (
          <rect
            key={jour.dateISO}
            className={classes.join(' ')}
            x={x}
            y={socle - hauteur}
            width={largeurBarre}
            height={hauteur}
            rx="2"
          >
            <title>
              {FORMAT_JOUR_LONG.format(depuisDateISO(jour.dateISO))} :{' '}
              {jour.total === 0 ? 'aucune révision' : `${jour.total} ${pluriel(jour.total, 'révision')}`}
            </title>
          </rect>
        )
      })}

      {jours.map((jour, index) =>
        index % PAS_ETIQUETTES === 0 ? (
          <text
            key={`etiquette-${jour.dateISO}`}
            className="graphe-etiquette"
            // La première étiquette est calée à gauche : centrée, elle déborderait du viewBox.
            x={index === 0 ? 0 : index * colonne + colonne / 2}
            y="136"
            textAnchor={index === 0 ? 'start' : 'middle'}
          >
            {FORMAT_JOUR_COURT.format(depuisDateISO(jour.dateISO))}
          </text>
        ) : null
      )}
    </svg>
  )
}

/** Barre segmentée Dur / Moyen / Facile, réutilisée pour le total et par matière. */
function BarreNotes({ compte, largeur = 100 }: { compte: CompteParDifficulte; largeur?: number }): JSX.Element {
  return (
    <span className="stats-jauge" style={{ width: `${largeur}%` }}>
      {ORDRE_DIFFICULTES.map((difficulte) => {
        const valeur = compte[difficulte]
        if (valeur === 0) return null
        return (
          <span
            key={difficulte}
            className={`stats-jauge-part stats-jauge-part-${difficulte}`}
            style={{ width: `${(valeur / compte.total) * 100}%` }}
            title={`${LIBELLE_DIFFICULTE[difficulte]} : ${valeur}`}
          />
        )
      })}
    </span>
  )
}

function BlocDonnees(): JSX.Element {
  const [message, setMessage] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)

  async function exporter(): Promise<void> {
    setEnCours(true)
    setMessage(null)
    try {
      const chemin = await api.donnees.sauvegarder()
      setMessage(chemin === null ? null : `Copie enregistrée dans ${chemin}`)
    } catch {
      setMessage("La copie n'a pas pu être écrite. Vérifie que le dossier choisi est accessible en écriture.")
    } finally {
      setEnCours(false)
    }
  }

  return (
    <section className="stats-bloc">
      <h2 className="stats-bloc-titre">Sauvegarde de tes données</h2>
      <p className="stats-bloc-aide">
        Fiches, flashcards, historique, notes et progression tiennent dans un seul fichier,{' '}
        <code>ebbinghapp.db</code>, stocké sur cet ordinateur. Rien n'est synchronisé en ligne, donc rien
        n'est récupérable en cas de perte du disque : une copie de temps en temps ne coûte rien.
      </p>
      <div className="stats-donnees-actions">
        <button className="btn btn-primaire" onClick={() => void exporter()} disabled={enCours}>
          {enCours ? 'Copie en cours…' : 'Exporter une copie'}
        </button>
        <button className="btn btn-secondaire" onClick={() => void api.donnees.ouvrirDossier()}>
          Ouvrir le dossier de données
        </button>
      </div>
      {message && <p className="stats-donnees-message">{message}</p>}
    </section>
  )
}

export default function StatistiquesView({ refreshKey, profil }: Props): JSX.Element {
  const [stats, setStats] = useState<StatistiquesBrutes | null>(null)

  useEffect(() => {
    let annule = false
    const debutFenetre = new Date()
    debutFenetre.setHours(0, 0, 0, 0)
    debutFenetre.setDate(debutFenetre.getDate() - (FENETRE_JOURS - 1))
    api.statistiques.get(debutFenetre.toISOString()).then((res) => {
      if (!annule) setStats(res)
    })
    return () => {
      annule = true
    }
  }, [refreshKey])

  const analyse = useMemo(() => {
    if (!stats) return null
    const jours = agregerParJour(stats.revisions, versDateISO(new Date()), FENETRE_JOURS)
    return {
      jours,
      resume: resumeActivite(jours),
      notes: repartitionDifficultes(stats.revisions),
      matieres: agregerParMatiere(stats.revisions),
      paliers: repartitionPaliers(stats.intervallesCartes)
    }
  }, [stats])

  if (stats === null || analyse === null) return <p className="etat-vide">Chargement…</p>

  const { jours, resume, notes, matieres, paliers } = analyse
  const maxMatiere = Math.max(1, ...matieres.map((matiere) => matiere.total))
  const maxPalier = Math.max(1, ...paliers.map((palier) => palier.nb))
  const cartesPlanifiees = stats.nbFlashcards - (paliers[0]?.nb ?? 0)
  // Historique non vide, mais rien dans la fenêtre : les répartitions n'ont rien à montrer.
  const periodeVide = resume.totalPeriode === 0

  if (stats.totalRevisions === 0) {
    return (
      <div className="vue">
        <header className="entete-vue">
          <div>
            <h1 className="entete-vue-titre">Statistiques</h1>
            <p className="entete-vue-sous-titre">Ce que dit ton historique de révisions.</p>
          </div>
        </header>
        <div className="etat-vide">
          <IconeAucuneRevision className="etat-vide-illustration" />
          <p>Aucune révision enregistrée pour l'instant.</p>
          <p className="etat-vide-sous-texte">
            {stats.nbFiches === 0
              ? 'Crée une première fiche, puis note tes révisions : les chiffres apparaîtront ici.'
              : 'Note une première révision : le détail de tes habitudes apparaîtra ici.'}
          </p>
        </div>
        <BlocDonnees />
      </div>
    )
  }

  return (
    <div className="vue">
      <header className="entete-vue">
        <div>
          <h1 className="entete-vue-titre">Statistiques</h1>
          <p className="entete-vue-sous-titre">
            Ce que dit ton historique de révisions. Sauf mention contraire, les chiffres portent sur les 8
            dernières semaines.
          </p>
        </div>
      </header>

      <section className="stats-chiffres">
        <div className="stats-chiffre">
          <span className="stats-chiffre-valeur">{stats.totalRevisions}</span>
          <span className="stats-chiffre-label">
            {pluriel(stats.totalRevisions, 'Révision')} au total
          </span>
          {stats.premiereRevision && (
            <span className="stats-chiffre-detail">
              depuis le {FORMAT_MOIS_ANNEE.format(new Date(stats.premiereRevision))}
            </span>
          )}
        </div>

        <div className="stats-chiffre">
          <span className="stats-chiffre-valeur">
            {resume.joursActifs}
            <span className="stats-chiffre-total">/{resume.nbJours}</span>
          </span>
          <span className="stats-chiffre-label">Jours révisés</span>
          <span className="stats-chiffre-detail">soit {pourcentage(resume.joursActifs, resume.nbJours)} % des jours</span>
        </div>

        <div className="stats-chiffre">
          <span className="stats-chiffre-valeur">
            {resume.moyenneParJourActif.toLocaleString('fr-FR')}
          </span>
          <span className="stats-chiffre-label">Cartes par jour révisé</span>
          <span className="stats-chiffre-detail">moyenne sur les jours où tu as révisé</span>
        </div>

        {profil && (
          <div className="stats-chiffre">
            <span className="stats-chiffre-valeur">
              <Flamme active={profil.serie_actuelle > 0} />
              {profil.serie_actuelle}
            </span>
            <span className="stats-chiffre-label">
              {pluriel(profil.serie_actuelle, 'Jour')} d'affilée
            </span>
            <span className="stats-chiffre-detail">record : {profil.meilleure_serie}</span>
          </div>
        )}
      </section>

      <section className="stats-bloc">
        <h2 className="stats-bloc-titre">Volume de révisions</h2>
        <p className="stats-bloc-aide">
          {resume.totalPeriode} {pluriel(resume.totalPeriode, 'carte notée', 'cartes notées')} sur la période
          {resume.meilleurJour && (
            <>
              , dont {resume.meilleurJour.total} le{' '}
              {FORMAT_JOUR_LONG.format(depuisDateISO(resume.meilleurJour.dateISO))}, ta journée la plus
              chargée
            </>
          )}
          .
        </p>
        <GraphiqueVolume jours={jours} />
      </section>

      <section className="stats-bloc">
        <h2 className="stats-bloc-titre">Notes données</h2>
        {periodeVide ? (
          <p className="stats-bloc-aide">Aucune révision sur les 8 dernières semaines.</p>
        ) : (
          <>
            <p className="stats-bloc-aide">
              Une majorité de "Dur" signale des cartes revues trop tard ou trop denses ; une majorité de
              "Facile" que les intervalles peuvent encore s'allonger.
            </p>
            <BarreNotes compte={notes} />
            <ul className="stats-legende">
              {ORDRE_DIFFICULTES.map((difficulte: Difficulte) => (
                <li key={difficulte} className="stats-legende-item">
                  <span className={`stats-puce stats-puce-${difficulte}`} aria-hidden="true" />
                  <span className="stats-legende-label">{LIBELLE_DIFFICULTE[difficulte]}</span>
                  <span className="stats-legende-valeur">{notes[difficulte]}</span>
                  <span className="stats-legende-part">{pourcentage(notes[difficulte], notes.total)} %</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {stats.nbFlashcards > 0 && (
        <section className="stats-bloc">
          <h2 className="stats-bloc-titre">Où en sont tes cartes</h2>
          <p className="stats-bloc-aide">
            Intervalle actuel de tes {stats.nbFlashcards} {pluriel(stats.nbFlashcards, 'flashcard')} : le
            délai avant qu'elles ne reviennent. Plus une carte progresse vers 60 jours, plus elle est ancrée.
            {cartesPlanifiees > 0 && (
              <>
                {' '}
                {cartesPlanifiees} {pluriel(cartesPlanifiees, 'carte a', 'cartes ont')} déjà quitté le point
                de départ.
              </>
            )}
          </p>
          <div className="stats-barres">
            {paliers.map((palier) => (
              <div className="stats-barre-ligne" key={palier.jours}>
                <span className="stats-barre-libelle">{palier.libelle}</span>
                <span className="stats-barre-piste">
                  <span
                    className={
                      palier.jours === 0
                        ? 'stats-barre-remplissage stats-barre-remplissage-neutre'
                        : 'stats-barre-remplissage'
                    }
                    style={{ width: `${(palier.nb / maxPalier) * 100}%` }}
                  />
                </span>
                <span className="stats-barre-valeur">{palier.nb}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {!periodeVide && (
        <section className="stats-bloc">
          <h2 className="stats-bloc-titre">Par matière</h2>
          <p className="stats-bloc-aide">
            Longueur de la barre : nombre de révisions. Couleurs : les notes données dans cette matière.
          </p>
          <div className="stats-barres">
            {matieres.map((matiere) => (
              <div className="stats-barre-ligne" key={matiere.cours || '__sans_matiere__'}>
                <span className="stats-barre-libelle" title={matiere.libelle}>
                  {matiere.libelle}
                </span>
                <span className="stats-barre-piste">
                  <BarreNotes compte={matiere} largeur={(matiere.total / maxMatiere) * 100} />
                </span>
                <span className="stats-barre-valeur">{matiere.total}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <BlocDonnees />
    </div>
  )
}
