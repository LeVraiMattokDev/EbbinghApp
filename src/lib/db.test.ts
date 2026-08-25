import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { EbbinghDB, versDateISO } from './db'

const REF = new Date(2026, 0, 1)

describe('EbbinghDB', () => {
  let db: EbbinghDB

  beforeEach(() => {
    db = new EbbinghDB(':memory:')
  })

  afterEach(() => {
    db.close()
  })

  it('crée une fiche due dès aujourd\'hui', () => {
    const fiche = db.creerFiche(
      { titre: 'Thermodynamique', cours: 'Physique', pages: '12-18', resume: 'Résumé...' },
      REF
    )
    expect(fiche.id).toBeGreaterThan(0)
    expect(fiche.prochaine_revision).toBe(versDateISO(REF))
    expect(fiche.intervalle_actuel).toBe(0)
    expect(fiche.nb_revisions).toBe(0)
  })

  it('liste les fiches dues aujourd\'hui', () => {
    db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const demain = new Date(2026, 0, 2)
    db.creerFiche({ titre: 'B', cours: '', pages: '', resume: '' }, demain)

    const dues = db.listerFichesAujourdHui(REF)
    expect(dues).toHaveLength(1)
    expect(dues[0].titre).toBe('A')
    expect(dues[0].statut).toBe('a_jour')
  })

  it('ajoute et liste des flashcards pour une fiche', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    db.ajouterFlashcard(fiche.id, 'Q1', 'R1')
    db.ajouterFlashcard(fiche.id, 'Q2', 'R2')

    const cartes = db.listerFlashcards(fiche.id)
    expect(cartes).toHaveLength(2)
    expect(cartes[0].question).toBe('Q1')
  })

  it('enregistrerRevision met à jour intervalle, prochaine_revision, nb_revisions et journalise', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)

    const revise = db.enregistrerRevision(fiche.id, 'moyen', REF)
    expect(revise.intervalle_actuel).toBe(1)
    expect(revise.prochaine_revision).toBe(versDateISO(new Date(2026, 0, 2)))
    expect(revise.nb_revisions).toBe(1)

    const historique = db.historiqueFiche(fiche.id)
    expect(historique).toHaveLength(1)
    expect(historique[0].difficulte).toBe('moyen')
  })

  it('une révision "dur" revient au palier précédent', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    db.enregistrerRevision(fiche.id, 'facile', REF) // -> 3 jours
    db.enregistrerRevision(fiche.id, 'facile', REF) // -> 14 jours
    const apresDur = db.enregistrerRevision(fiche.id, 'dur', REF)
    expect(apresDur.intervalle_actuel).toBe(7)
  })

  it('une révision "dur" sur une fiche jamais révisée reset au premier palier (J+1)', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const apresDur = db.enregistrerRevision(fiche.id, 'dur', REF)
    expect(apresDur.intervalle_actuel).toBe(1)
  })

  it('supprime une fiche et ses flashcards en cascade', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    db.ajouterFlashcard(fiche.id, 'Q1', 'R1')
    db.supprimerFiche(fiche.id)
    expect(db.obtenirFiche(fiche.id)).toBeUndefined()
    expect(db.listerFlashcards(fiche.id)).toHaveLength(0)
  })
})
