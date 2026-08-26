import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import Database from 'better-sqlite3'
import { EbbinghDB, versDateISO } from './db'
import { xpBonusSerie, xpPourDifficulte } from './gamification'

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

  it('ajoute des flashcards en masse (import JSON)', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const cartes = db.ajouterFlashcardsEnMasse(fiche.id, [
      { question: 'Q1', reponse: 'R1' },
      { question: 'Q2', reponse: 'R2' },
      { question: 'Q3', reponse: 'R3' }
    ])
    expect(cartes).toHaveLength(3)
    expect(db.listerFlashcards(fiche.id)).toHaveLength(3)
  })

  it('enregistrerRevision attribue de l\'XP et démarre une série', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    expect(db.obtenirProfil().xp).toBe(0)

    db.enregistrerRevision(fiche.id, 'moyen', REF)
    const profil = db.obtenirProfil()
    expect(profil.xp).toBeGreaterThan(0)
    expect(profil.serie_actuelle).toBe(1)
    expect(profil.derniere_activite).toBe(versDateISO(REF))
  })

  it('la série continue le jour suivant et reset après un jour manqué', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    db.enregistrerRevision(fiche.id, 'moyen', REF)
    expect(db.obtenirProfil().serie_actuelle).toBe(1)

    const demain = new Date(2026, 0, 2)
    db.enregistrerRevision(fiche.id, 'moyen', demain)
    expect(db.obtenirProfil().serie_actuelle).toBe(2)

    const troisJoursPlusTard = new Date(2026, 0, 5)
    db.enregistrerRevision(fiche.id, 'moyen', troisJoursPlusTard)
    expect(db.obtenirProfil().serie_actuelle).toBe(1)
    expect(db.obtenirProfil().meilleure_serie).toBe(2)
  })

  it('le bonus de série n\'est attribué qu\'une fois par jour, pas par carte notée', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const c1 = db.ajouterFlashcard(fiche.id, 'Q1', 'R1', REF)
    const c2 = db.ajouterFlashcard(fiche.id, 'Q2', 'R2', REF)
    const c3 = db.ajouterFlashcard(fiche.id, 'Q3', 'R3', REF)

    db.enregistrerRevisionCarte(c1.id, 'moyen', REF)
    db.enregistrerRevisionCarte(c2.id, 'moyen', REF)
    db.enregistrerRevisionCarte(c3.id, 'moyen', REF)

    // Le bonus (xpBonusSerie(1) = 1) ne doit s'appliquer qu'à la première carte du jour,
    // pas aux 3 : sinon une session à N cartes gonflerait l'XP proportionnellement à N
    // plutôt qu'à la régularité (voir la régression corrigée dans ajouterXp()).
    const attendu = xpPourDifficulte('moyen') * 3 + xpBonusSerie(1)
    expect(db.obtenirProfil().xp).toBe(attendu)
    expect(db.obtenirProfil().serie_actuelle).toBe(1)
  })

  it('gère les pièces jointes (ajout, liste, suppression)', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const piece = db.ajouterPieceJointe(fiche.id, 'cours.pdf', 'uuid-1.pdf', 'application/pdf', 12345, REF)
    expect(db.listerPiecesJointes(fiche.id)).toHaveLength(1)
    db.supprimerPieceJointe(piece.id)
    expect(db.listerPiecesJointes(fiche.id)).toHaveLength(0)
  })

  it('gère les notes (création, modification, liste globale et par fiche)', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const note = db.creerNote({ fiche_id: fiche.id, titre: 'Idée', contenu: 'À creuser' }, REF)
    const noteLibre = db.creerNote({ fiche_id: null, titre: 'Libre', contenu: '' }, REF)

    expect(db.listerNotes()).toHaveLength(2)
    expect(db.listerNotesFiche(fiche.id)).toHaveLength(1)

    const modifiee = db.modifierNote(note.id, { contenu: 'Approfondi' })
    expect(modifiee?.contenu).toBe('Approfondi')

    db.supprimerNote(noteLibre.id)
    expect(db.listerNotes()).toHaveLength(1)
  })

  it('une flashcard neuve est due dès sa création, et sa création rend la fiche due aussi', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const demain = new Date(2026, 0, 2)
    db.enregistrerRevision(fiche.id, 'facile', REF) // fiche à J+3 (sans carte, aucun effet sur ses futures cartes)
    const carte = db.ajouterFlashcard(fiche.id, 'Q1', 'R1', demain)
    expect(carte.prochaine_revision).toBe(versDateISO(demain))
    // La création d'une carte due aujourd'hui ramène la fiche à "due" (min des cartes), même si
    // sa propre note de fiche-entière avait été repoussée plus tard.
    expect(db.obtenirFiche(fiche.id)!.prochaine_revision).toBe(versDateISO(demain))
  })

  it('enregistrerRevisionCarte planifie chaque carte indépendamment des autres', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const c1 = db.ajouterFlashcard(fiche.id, 'Q1', 'R1', REF)
    const c2 = db.ajouterFlashcard(fiche.id, 'Q2', 'R2', REF)

    const { flashcard: c1Revisee } = db.enregistrerRevisionCarte(c1.id, 'facile', REF) // -> 3 jours
    const { flashcard: c2Revisee } = db.enregistrerRevisionCarte(c2.id, 'dur', REF) // -> reste à 1 jour

    expect(c1Revisee.intervalle_actuel).toBe(3)
    expect(c2Revisee.intervalle_actuel).toBe(1)
    expect(c1Revisee.nb_revisions).toBe(1)

    // La fiche adopte la plus proche échéance parmi ses cartes (ici c2, à J+1).
    const ficheMaj = db.obtenirFiche(fiche.id)!
    expect(ficheMaj.prochaine_revision).toBe(versDateISO(new Date(2026, 0, 2)))
  })

  it('enregistrerRevisionCarte attribue de l\'XP et journalise avec le flashcard_id', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const carte = db.ajouterFlashcard(fiche.id, 'Q1', 'R1', REF)

    db.enregistrerRevisionCarte(carte.id, 'moyen', REF)
    expect(db.obtenirProfil().xp).toBeGreaterThan(0)

    const historique = db.historiqueFiche(fiche.id)
    expect(historique).toHaveLength(1)
    expect(historique[0].flashcard_id).toBe(carte.id)
    expect(historique[0].difficulte).toBe('moyen')
  })

  it('supprimer la carte la plus proche échéance recalcule la date de la fiche', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const c1 = db.ajouterFlashcard(fiche.id, 'Q1', 'R1', REF)
    db.ajouterFlashcard(fiche.id, 'Q2', 'R2', REF)
    db.enregistrerRevisionCarte(c1.id, 'facile', REF) // c1 -> J+3, c2 reste à J+0

    db.supprimerFlashcard(c1.id, REF)
    // Il ne reste que c2, due aujourd'hui : la fiche redevient due aujourd'hui.
    expect(db.obtenirFiche(fiche.id)!.prochaine_revision).toBe(versDateISO(REF))
  })

  it('une fiche qui perd sa dernière carte redevient due au jour de la suppression', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const carte = db.ajouterFlashcard(fiche.id, 'Q1', 'R1', REF)
    db.enregistrerRevisionCarte(carte.id, 'facile', REF) // -> J+3
    const troisJoursPlusTard = new Date(2026, 0, 4)
    db.supprimerFlashcard(carte.id, troisJoursPlusTard)
    expect(db.obtenirFiche(fiche.id)!.prochaine_revision).toBe(versDateISO(troisJoursPlusTard))
  })

  it('compte les cartes totales et dues de chaque fiche', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    const c1 = db.ajouterFlashcard(fiche.id, 'Q1', 'R1', REF)
    db.ajouterFlashcard(fiche.id, 'Q2', 'R2', REF)
    db.ajouterFlashcard(fiche.id, 'Q3', 'R3', REF)
    const sansCarte = db.creerFiche({ titre: 'B', cours: '', pages: '', resume: '' }, REF)

    // c1 part à J+3 : elle n'est plus due aujourd'hui, les deux autres le restent.
    db.enregistrerRevisionCarte(c1.id, 'facile', REF)

    const toutes = db.listerFichesAvecStatut(REF)
    const a = toutes.find((f) => f.id === fiche.id)!
    expect(a.cartesTotal).toBe(3)
    expect(a.cartesDues).toBe(2)

    const b = toutes.find((f) => f.id === sansCarte.id)!
    expect(b.cartesTotal).toBe(0)
    expect(b.cartesDues).toBe(0)

    // Même information sur la liste "aujourd'hui" (c'est elle qui alimente l'écran d'accueil).
    const dues = db.listerFichesAujourdHui(REF)
    expect(dues.find((f) => f.id === fiche.id)!.cartesDues).toBe(2)
  })

  it('exporterTout produit une copie complète et sérialisable de la base', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: 'Physique', pages: '', resume: 'Résumé' }, REF)
    const carte = db.ajouterFlashcard(fiche.id, 'Q1', 'R1', REF)
    db.enregistrerRevisionCarte(carte.id, 'moyen', REF)
    db.creerNote({ fiche_id: fiche.id, titre: 'Idée', contenu: 'À creuser' }, REF)
    db.creerEvenement({
      fiche_id: null,
      titre: 'Examen',
      description: '',
      date_debut: '2026-02-01',
      date_fin: null,
      toute_la_journee: true
    })

    const donnees = db.exporterTout(REF)
    expect(donnees.version).toBe(1)
    expect(donnees.exporte_le).toBe(REF.toISOString())
    expect(donnees.fiches).toHaveLength(1)
    expect(donnees.flashcards).toHaveLength(1)
    expect(donnees.historique_revisions).toHaveLength(1)
    expect(donnees.notes).toHaveLength(1)
    expect(donnees.evenements).toHaveLength(1)
    expect(donnees.profil.xp).toBeGreaterThan(0)
    // Doit pouvoir être écrit tel quel dans un fichier JSON.
    expect(() => JSON.stringify(donnees)).not.toThrow()
  })

  it('un import de 0 carte ne touche pas à l\'échéance de la fiche', () => {
    // Régression : la resynchronisation était appelée même pour une liste vide, ce qui
    // ramenait une fiche sans carte à « due aujourd'hui » alors qu'elle venait d'être notée.
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    db.enregistrerRevision(fiche.id, 'facile', REF) // -> J+3
    const avant = db.obtenirFiche(fiche.id)!.prochaine_revision

    db.ajouterFlashcardsEnMasse(fiche.id, [], REF)
    expect(db.obtenirFiche(fiche.id)!.prochaine_revision).toBe(avant)
  })

  it('recrée la ligne de profil si elle a disparu de la base', () => {
    // Régression : obtenirProfil() renvoyait undefined et tout appel lisant profil.xp plantait
    // (widget de progression, écran de fin de révision, succès).
    db['db'].prepare('DELETE FROM profil').run()
    const profil = db.obtenirProfil()
    expect(profil.id).toBe(1)
    expect(profil.xp).toBe(0)
    expect(profil.niveau).toBe(1)
  })

  it('statistiquesBrutes joint la matière de la fiche et compte les cartes', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: 'Physique', pages: '', resume: '' }, REF)
    const c1 = db.ajouterFlashcard(fiche.id, 'Q1', 'R1', REF)
    db.ajouterFlashcard(fiche.id, 'Q2', 'R2', REF)
    db.enregistrerRevisionCarte(c1.id, 'facile', REF) // c1 -> palier 3 jours

    const stats = db.statistiquesBrutes()
    expect(stats.totalRevisions).toBe(1)
    expect(stats.revisions).toHaveLength(1)
    expect(stats.revisions[0]).toMatchObject({ difficulte: 'facile', cours: 'Physique' })
    expect(stats.premiereRevision).toBe(REF.toISOString())
    expect(stats.nbFiches).toBe(1)
    expect(stats.nbFlashcards).toBe(2)
    // Instantané des cartes : c1 est passée au palier 3 jours, c2 n'a jamais été révisée.
    expect([...stats.intervallesCartes].sort((a, b) => a - b)).toEqual([0, 3])
  })

  it('statistiquesBrutes filtre l\'historique sur la borne depuisISO', () => {
    const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
    db.enregistrerRevision(fiche.id, 'dur', REF)
    const plusTard = new Date(2026, 0, 10)
    db.enregistrerRevision(fiche.id, 'moyen', plusTard)

    const stats = db.statistiquesBrutes(new Date(2026, 0, 5).toISOString())
    // La fenêtre ne garde que la seconde révision, mais le total reste celui de tout l'historique.
    expect(stats.revisions).toHaveLength(1)
    expect(stats.revisions[0].difficulte).toBe('moyen')
    expect(stats.totalRevisions).toBe(2)
  })

  it('statistiquesBrutes reste exploitable sur une base vide', () => {
    const stats = db.statistiquesBrutes()
    expect(stats).toMatchObject({
      revisions: [],
      totalRevisions: 0,
      premiereRevision: null,
      intervallesCartes: [],
      nbFiches: 0,
      nbFlashcards: 0
    })
  })

  it('gère les événements du planning', () => {
    const evt = db.creerEvenement({
      fiche_id: null,
      titre: 'Examen',
      description: '',
      date_debut: '2026-02-01',
      date_fin: null,
      toute_la_journee: true
    })
    expect(db.listerEvenements('2026-01-01', '2026-12-31')).toHaveLength(1)
    const modifie = db.modifierEvenement(evt.id, { titre: 'Examen final' })
    expect(modifie?.titre).toBe('Examen final')
    db.supprimerEvenement(evt.id)
    expect(db.listerEvenements()).toHaveLength(0)
  })
})

describe('EbbinghDB.migrer (bases créées par une version antérieure)', () => {
  let dossier: string
  let chemin: string

  beforeEach(() => {
    dossier = mkdtempSync(join(tmpdir(), 'ebbinghapp-test-'))
    chemin = join(dossier, 'ebbinghapp.db')
  })

  afterEach(() => {
    rmSync(dossier, { recursive: true, force: true })
  })

  /** Base "d'avant la répétition espacée par carte" : flashcards sans colonnes SRS. */
  function creerBaseAncienne(): void {
    const brute = new Database(chemin)
    brute.exec(`
      CREATE TABLE fiches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titre TEXT NOT NULL,
        cours TEXT NOT NULL DEFAULT '',
        pages TEXT NOT NULL DEFAULT '',
        resume TEXT NOT NULL DEFAULT '',
        date_creation TEXT NOT NULL,
        prochaine_revision TEXT NOT NULL,
        intervalle_actuel INTEGER NOT NULL DEFAULT 0,
        nb_revisions INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE flashcards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fiche_id INTEGER NOT NULL REFERENCES fiches(id) ON DELETE CASCADE,
        question TEXT NOT NULL,
        reponse TEXT NOT NULL
      );
      CREATE TABLE historique_revisions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fiche_id INTEGER NOT NULL REFERENCES fiches(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        difficulte TEXT NOT NULL CHECK (difficulte IN ('facile', 'moyen', 'dur'))
      );
      INSERT INTO fiches (titre, date_creation, prochaine_revision) VALUES ('Ancienne', '2025-01-01', '2025-01-01');
      INSERT INTO flashcards (fiche_id, question, reponse) VALUES (1, 'Q1', 'R1');
    `)
    brute.close()
  }

  it('ajoute les colonnes manquantes et donne une date de révision aux cartes existantes', () => {
    creerBaseAncienne()
    const migree = new EbbinghDB(chemin, REF)
    try {
      const cartes = migree.listerFlashcards(1)
      expect(cartes).toHaveLength(1)
      expect(cartes[0].prochaine_revision).toBe(versDateISO(REF))
      expect(cartes[0].intervalle_actuel).toBe(0)
      // La fiche garde sa propre échéance héritée (déjà en retard) : la migration ne
      // resynchronise pas, c'est la première carte notée qui le fera.
      expect(migree.obtenirFiche(1)!.prochaine_revision).toBe('2025-01-01')
    } finally {
      migree.close()
    }
  })

  it('rattrape les dates vides même si la colonne existait déjà (migration interrompue)', () => {
    // Régression : le rattrapage vivait dans la branche « la colonne vient d'être ajoutée ».
    // Si l'app s'arrêtait entre l'ALTER TABLE et l'UPDATE, la colonne existait au lancement
    // suivant et les cartes gardaient une date vide pour toujours, ce qui remontait ensuite
    // dans la fiche (MIN des cartes) et s'affichait « dans NaN jours ».
    creerBaseAncienne()
    const brute = new Database(chemin)
    brute.exec("ALTER TABLE flashcards ADD COLUMN prochaine_revision TEXT NOT NULL DEFAULT ''")
    brute.close()

    const migree = new EbbinghDB(chemin, REF)
    try {
      expect(migree.listerFlashcards(1)[0].prochaine_revision).toBe(versDateISO(REF))
      // Et la carte rattrapée alimente correctement la fiche dès la prochaine resynchronisation.
      migree.ajouterFlashcard(1, 'Q2', 'R2', REF)
      expect(migree.obtenirFiche(1)!.prochaine_revision).toBe(versDateISO(REF))
    } finally {
      migree.close()
    }
  })

  it('la fiche n\'hérite jamais d\'une date vide au moment de la resynchronisation', () => {
    const db = new EbbinghDB(chemin, REF)
    try {
      const fiche = db.creerFiche({ titre: 'A', cours: '', pages: '', resume: '' }, REF)
      const carte = db.ajouterFlashcard(fiche.id, 'Q', 'R', REF)
      db.enregistrerRevisionCarte(carte.id, 'facile', REF) // -> J+3
      // Simule une carte héritée sans date (NULLIF doit l'écarter du MIN).
      db['db'].prepare("UPDATE flashcards SET prochaine_revision = '' WHERE id = ?").run(carte.id)
      const autre = db.ajouterFlashcard(fiche.id, 'Q2', 'R2', REF)

      expect(db.obtenirFiche(fiche.id)!.prochaine_revision).toBe(autre.prochaine_revision)
    } finally {
      db.close()
    }
  })
})
