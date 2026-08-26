/**
 * Lecture du JSON de flashcards généré par un assistant IA externe (voir
 * components/ImportJsonModal.tsx). Module pur, sans React ni IPC, pour être testable
 * directement — c'est le point d'entrée de données non maîtrisées de l'app.
 */

export interface CarteImportee {
  question: string
  reponse: string
}

/**
 * Retire l'enrobage habituel des réponses d'assistants IA : bloc de code ```json … ``` et
 * texte introductif avant l'objet/tableau JSON.
 *
 * Le prompt généré promet explicitement « je les supprimerai moi-même » à propos des balises
 * de code, mais le parseur ne les enlevait pas : un collage tel quel de la réponse de l'IA
 * échouait systématiquement avec « JSON invalide ».
 */
export function nettoyerJsonColle(texte: string): string {
  let nettoye = texte.trim()

  const blocCode = /^```[a-zA-Z]*\s*\n?([\s\S]*?)\n?```$/.exec(nettoye)
  if (blocCode) nettoye = blocCode[1].trim()

  // Reste éventuel d'un préambule ("Voici tes flashcards :") : on garde du premier { ou [
  // jusqu'au dernier } ou ] rencontré.
  if (nettoye && nettoye[0] !== '{' && nettoye[0] !== '[') {
    const debuts = [nettoye.indexOf('{'), nettoye.indexOf('[')].filter((i) => i >= 0)
    if (debuts.length > 0) {
      const debut = Math.min(...debuts)
      const fin = Math.max(nettoye.lastIndexOf('}'), nettoye.lastIndexOf(']'))
      if (fin > debut) nettoye = nettoye.slice(debut, fin + 1)
    }
  }

  return nettoye
}

export function parserJsonFlashcards(texte: string): { cartes: CarteImportee[] } | { erreur: string } {
  let data: unknown
  try {
    data = JSON.parse(nettoyerJsonColle(texte))
  } catch {
    return { erreur: "JSON invalide : vérifie que tu as bien collé uniquement le JSON, sans texte autour ni balises ```." }
  }

  let brut: unknown
  if (Array.isArray(data)) {
    brut = data
  } else if (data && typeof data === 'object' && Array.isArray((data as { flashcards?: unknown }).flashcards)) {
    brut = (data as { flashcards: unknown[] }).flashcards
  } else {
    return { erreur: 'Structure inattendue : attendu { "flashcards": [...] } ou directement un tableau [...].' }
  }

  const liste = brut as unknown[]
  if (liste.length === 0) {
    return { erreur: 'Aucune flashcard trouvée dans le JSON.' }
  }

  const cartes: CarteImportee[] = []
  for (let i = 0; i < liste.length; i++) {
    const item = liste[i]
    if (
      !item ||
      typeof item !== 'object' ||
      typeof (item as { question?: unknown }).question !== 'string' ||
      typeof (item as { reponse?: unknown }).reponse !== 'string'
    ) {
      return { erreur: `Élément ${i + 1} invalide : chaque flashcard doit avoir "question" et "reponse" en texte.` }
    }
    const question = (item as { question: string }).question.trim()
    const reponse = (item as { reponse: string }).reponse.trim()
    if (!question || !reponse) {
      return { erreur: `Élément ${i + 1} invalide : "question" et "reponse" ne peuvent pas être vides.` }
    }
    cartes.push({ question, reponse })
  }

  return { cartes }
}
