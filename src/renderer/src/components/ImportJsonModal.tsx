import { useEffect, useRef, useState } from 'react'
import { useFermetureEchap } from '../useModale'
import { messageErreur } from '../erreurs'
import { parserJsonFlashcards, type CarteImportee } from '../importFlashcards'

interface Props {
  ficheTitre: string
  onFermer: () => void
  onImporter: (cartes: CarteImportee[]) => Promise<void>
}

const PROMPT_IA = (titre: string): string => `Tu es un assistant qui crée des flashcards de révision (méthode de répétition espacée) à partir d'un cours.

Voici le titre de la fiche de révision : "${titre}"

Je vais te coller ci-dessous le contenu de mon cours. À partir de ce texte :
1. Identifie les notions, définitions, dates, formules ou faits importants à mémoriser.
2. Crée des flashcards claires et pertinentes, une notion par carte (question courte et précise / réponse concise).
3. Évite les questions trop vagues ou les réponses trop longues.

IMPORTANT — format de réponse :
Réponds UNIQUEMENT avec un objet JSON brut, strictement au format suivant, sans aucun texte avant ou après, et SANS balises de code (pas de \`\`\`json ni \`\`\`) :

{
  "flashcards": [
    { "question": "...", "reponse": "..." },
    { "question": "...", "reponse": "..." }
  ]
}

Si ton outil ajoute quand même des balises \`\`\`json autour de la réponse, je les supprimerai moi-même avant de coller le résultat.

Voici le contenu du cours :
<colle ton texte de cours ici>`

export default function ImportJsonModal({ ficheTitre, onFermer, onImporter }: Props): JSX.Element {
  const [etape, setEtape] = useState<1 | 2>(1)
  const [copie, setCopie] = useState(false)
  const [jsonTexte, setJsonTexte] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [cartesValides, setCartesValides] = useState<CarteImportee[] | null>(null)
  const [importEnCours, setImportEnCours] = useState(false)
  const minuteurCopieRef = useRef<ReturnType<typeof setTimeout>>()
  useFermetureEchap(onFermer)

  useEffect(() => {
    return () => {
      if (minuteurCopieRef.current) clearTimeout(minuteurCopieRef.current)
    }
  }, [])

  const prompt = PROMPT_IA(ficheTitre)

  async function copierPrompt(): Promise<void> {
    try {
      await navigator.clipboard.writeText(prompt)
    } catch (err) {
      // Presse-papier refusé : le bouton restait muet et affichait « Copier le prompt »
      // sans que l'utilisateur sache que rien n'avait été copié.
      console.error('Copie du prompt impossible :', err)
      setErreur('Copie impossible : sélectionne le texte du prompt ci-dessus et copie-le à la main.')
      return
    }
    setErreur(null)
    setCopie(true)
    if (minuteurCopieRef.current) clearTimeout(minuteurCopieRef.current)
    minuteurCopieRef.current = setTimeout(() => setCopie(false), 2000)
  }

  /** Change d'étape en effaçant l'erreur de l'étape précédente (elle ne s'y applique plus). */
  function allerEtape(cible: 1 | 2): void {
    setErreur(null)
    setEtape(cible)
  }

  function verifierJson(texte: string): void {
    setJsonTexte(texte)
    if (!texte.trim()) {
      setErreur(null)
      setCartesValides(null)
      return
    }
    const resultat = parserJsonFlashcards(texte)
    if ('erreur' in resultat) {
      setErreur(resultat.erreur)
      setCartesValides(null)
    } else {
      setErreur(null)
      setCartesValides(resultat.cartes)
    }
  }

  async function importer(): Promise<void> {
    if (!cartesValides || cartesValides.length === 0) return
    setImportEnCours(true)
    try {
      await onImporter(cartesValides)
    } catch (err) {
      // L'échec d'import était avalé : la modale restait ouverte avec le message « prêtes à
      // importer », sans qu'aucune carte n'ait été créée.
      setErreur(`Import impossible : ${messageErreur(err)}`)
    } finally {
      setImportEnCours(false)
    }
  }

  return (
    <div className="modale-overlay" onClick={onFermer}>
      <div
        className="modale-contenu"
        role="dialog"
        aria-modal="true"
        aria-label="Importer des flashcards via IA"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modale-entete">
          <h3>Importer des flashcards via IA</h3>
          <button className="btn btn-discret btn-petit" onClick={onFermer} type="button" aria-label="Fermer">
            ✕
          </button>
        </div>

        <div className="modale-etapes">
          <button
            className={`modale-etape-tab ${etape === 1 ? 'modale-etape-tab-active' : ''}`}
            onClick={() => allerEtape(1)}
            type="button"
          >
            1. Copier le prompt
          </button>
          <button
            className={`modale-etape-tab ${etape === 2 ? 'modale-etape-tab-active' : ''}`}
            onClick={() => allerEtape(2)}
            type="button"
          >
            2. Coller le résultat
          </button>
        </div>

        {etape === 1 && (
          <div className="modale-etape-corps">
            <p className="etat-vide-sous-texte">
              Copie ce prompt, colle-le dans ton assistant IA préféré (ChatGPT, Claude…), ajoute ton
              texte de cours à la fin, puis récupère le JSON généré pour l'étape 2.
            </p>
            <pre className="modale-prompt">{prompt}</pre>
            {erreur && <p className="modale-erreur">{erreur}</p>}
            <div className="formulaire-actions">
              <button className="btn btn-primaire" onClick={() => void copierPrompt()} type="button">
                {copie ? 'Copié !' : 'Copier le prompt'}
              </button>
              <button className="btn btn-secondaire" onClick={() => allerEtape(2)} type="button">
                Suivant →
              </button>
            </div>
          </div>
        )}

        {etape === 2 && (
          <div className="modale-etape-corps">
            <p className="etat-vide-sous-texte">
              Colle ci-dessous le JSON renvoyé par l'IA (format {'{ "flashcards": [...] }'} ou un tableau
              directement).
            </p>
            <textarea
              className="modale-textarea-json"
              value={jsonTexte}
              onChange={(e) => verifierJson(e.target.value)}
              placeholder='{ "flashcards": [ { "question": "...", "reponse": "..." } ] }'
            />
            {erreur && <p className="modale-erreur">{erreur}</p>}
            {cartesValides && (
              <p className="modale-succes">{cartesValides.length} flashcard(s) détectée(s), prête(s) à importer.</p>
            )}
            <div className="formulaire-actions">
              <button
                className="btn btn-primaire"
                disabled={!cartesValides || importEnCours}
                onClick={() => void importer()}
                type="button"
              >
                {importEnCours ? 'Import…' : 'Importer'}
              </button>
              <button className="btn btn-discret" onClick={() => allerEtape(1)} type="button">
                ← Retour au prompt
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
