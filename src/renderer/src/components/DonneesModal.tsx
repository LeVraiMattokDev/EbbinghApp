import { useEffect, useState } from 'react'
import type { EmplacementDonnees } from '@lib/ipcContract'
import { api } from '../api'
import { useFermetureEchap } from '../useModale'
import { IconeExport } from './IconesUI'

interface Props {
  onFermer: () => void
}

export default function DonneesModal({ onFermer }: Props): JSX.Element {
  const [emplacement, setEmplacement] = useState<EmplacementDonnees | null>(null)
  const [exportEnCours, setExportEnCours] = useState(false)
  const [resultatExport, setResultatExport] = useState<string | null>(null)
  useFermetureEchap(onFermer)

  useEffect(() => {
    let annule = false
    api.donnees.emplacement().then((res) => {
      if (!annule) setEmplacement(res)
    })
    return () => {
      annule = true
    }
  }, [])

  async function exporter(): Promise<void> {
    setExportEnCours(true)
    setResultatExport(null)
    try {
      const resultat = await api.donnees.exporter()
      if (resultat.annule) return
      setResultatExport(
        `Sauvegarde enregistrée : ${resultat.chemin} (${resultat.nbFiches} fiche${
          (resultat.nbFiches ?? 0) > 1 ? 's' : ''
        }, ${resultat.nbCartes} flashcard${(resultat.nbCartes ?? 0) > 1 ? 's' : ''}).`
      )
    } finally {
      setExportEnCours(false)
    }
  }

  return (
    <div className="modale-overlay" onClick={onFermer}>
      <div
        className="modale-contenu"
        role="dialog"
        aria-modal="true"
        aria-label="Mes données"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modale-entete">
          <h3>Mes données</h3>
          <button className="btn btn-discret btn-petit" onClick={onFermer} type="button" aria-label="Fermer">
            ✕
          </button>
        </div>

        <div className="modale-etape-corps">
          <p className="etat-vide-sous-texte">
            Fiches, flashcards, notes, événements et progression sont enregistrés dans un seul fichier
            de base de données sur cet ordinateur. Rien n'est envoyé sur internet, et il n'y a pas de
            copie ailleurs : une sauvegarde régulière protège de la perte du poste.
          </p>

          <div className="bloc-donnees">
            <p className="bloc-donnees-label">Dossier de données</p>
            <p className="bloc-donnees-chemin">{emplacement?.dossier ?? 'Chargement…'}</p>
            <p className="bloc-donnees-detail">
              Contient <code>ebbinghapp.db</code> et le sous-dossier <code>attachments</code> (les
              pièces jointes copiées depuis tes fiches).
            </p>
          </div>

          {resultatExport && <p className="modale-succes">{resultatExport}</p>}

          <div className="formulaire-actions">
            <button
              className="btn btn-discret"
              type="button"
              disabled={!emplacement}
              onClick={() => void api.donnees.ouvrirDossier()}
            >
              Ouvrir le dossier
            </button>
            <button className="btn btn-primaire" type="button" disabled={exportEnCours} onClick={() => void exporter()}>
              <IconeExport className="btn-icone" />
              {exportEnCours ? 'Export…' : 'Exporter une sauvegarde'}
            </button>
          </div>

          <p className="etat-vide-sous-texte">
            L'export produit un fichier JSON lisible contenant tout le contenu de la base. Les fichiers
            joints ne sont pas inclus dedans : les copier depuis le dossier ci-dessus pour une sauvegarde complète.
          </p>
        </div>
      </div>
    </div>
  )
}
