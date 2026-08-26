import { describe, it, expect } from 'vitest'
import { nettoyerJsonColle, parserJsonFlashcards } from './importFlashcards'

describe('nettoyerJsonColle', () => {
  it('retire un bloc de code ```json (cas le plus fréquent des réponses d\'IA)', () => {
    const colle = '```json\n{ "flashcards": [] }\n```'
    expect(nettoyerJsonColle(colle)).toBe('{ "flashcards": [] }')
  })

  it('retire un bloc de code sans langage', () => {
    expect(nettoyerJsonColle('```\n[1, 2]\n```')).toBe('[1, 2]')
  })

  it('retire un préambule en texte avant le JSON', () => {
    expect(nettoyerJsonColle('Voici tes flashcards :\n{ "flashcards": [] }')).toBe('{ "flashcards": [] }')
  })

  it('laisse un JSON déjà propre intact', () => {
    expect(nettoyerJsonColle('  { "a": 1 }  ')).toBe('{ "a": 1 }')
  })
})

describe('parserJsonFlashcards', () => {
  const CARTES = '{ "flashcards": [ { "question": "Q1", "reponse": "R1" } ] }'

  it('accepte une réponse entourée de balises ```json', () => {
    // Régression : le prompt promet que les balises seront retirées côté app, mais le parseur
    // les passait telles quelles à JSON.parse, qui échouait avec « JSON invalide ».
    const resultat = parserJsonFlashcards('```json\n' + CARTES + '\n```')
    expect(resultat).toEqual({ cartes: [{ question: 'Q1', reponse: 'R1' }] })
  })

  it('accepte un tableau direct', () => {
    const resultat = parserJsonFlashcards('[{ "question": "Q", "reponse": "R" }]')
    expect(resultat).toEqual({ cartes: [{ question: 'Q', reponse: 'R' }] })
  })

  it('rejette un JSON malformé avec un message explicite', () => {
    const resultat = parserJsonFlashcards('{ "flashcards": [')
    expect('erreur' in resultat).toBe(true)
  })

  it('rejette une carte dont la réponse est vide', () => {
    const resultat = parserJsonFlashcards('[{ "question": "Q", "reponse": "   " }]')
    expect(resultat).toEqual({ erreur: 'Élément 1 invalide : "question" et "reponse" ne peuvent pas être vides.' })
  })

  it('rejette une carte dont la question n\'est pas du texte', () => {
    const resultat = parserJsonFlashcards('[{ "question": 42, "reponse": "R" }]')
    expect('erreur' in resultat).toBe(true)
  })

  it('rejette une liste vide', () => {
    expect(parserJsonFlashcards('{ "flashcards": [] }')).toEqual({ erreur: 'Aucune flashcard trouvée dans le JSON.' })
  })
})
