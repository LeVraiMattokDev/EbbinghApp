import Database from 'better-sqlite3'
// Le contenu du schéma est inliné au build (chaîne brute) par Vite/electron-vite.
import schemaSql from './schema.sql?raw'
import { calculerProchaineRevision, joursAvantRevision, statutFiche, type Difficulte, type StatutFiche } from './spacedRepetition'
import { calculerNiveau, calculerSerie, xpBonusSerie, xpPourDifficulte } from './gamification'

export interface Fiche {
  id: number
  titre: string
  cours: string
  pages: string
  resume: string
  date_creation: string
  prochaine_revision: string
  intervalle_actuel: number
  nb_revisions: number
}

export interface FicheAvecStatut extends Fiche {
  statut: StatutFiche
  joursAvantRevision: number
}

export interface Flashcard {
  id: number
  fiche_id: number
  question: string
  reponse: string
}

export interface HistoriqueEntree {
  id: number
  fiche_id: number
  date: string
  difficulte: Difficulte
}

export interface NouvelleFiche {
  titre: string
  cours: string
  pages: string
  resume: string
}

export interface PieceJointe {
  id: number
  fiche_id: number
  nom_original: string
  nom_stocke: string
  type_mime: string
  taille_octets: number
  date_ajout: string
}

export interface Note {
  id: number
  fiche_id: number | null
  titre: string
  contenu: string
  date_creation: string
  date_modification: string
}

export interface NouvelleNote {
  fiche_id: number | null
  titre: string
  contenu: string
}

export interface Evenement {
  id: number
  fiche_id: number | null
  titre: string
  description: string
  date_debut: string
  date_fin: string | null
  toute_la_journee: 0 | 1
}

export interface NouvelEvenement {
  fiche_id: number | null
  titre: string
  description: string
  date_debut: string
  date_fin: string | null
  toute_la_journee: boolean
}

export interface Profil {
  id: 1
  xp: number
  niveau: number
  serie_actuelle: number
  meilleure_serie: number
  derniere_activite: string | null
}

/** Formate une Date en 'YYYY-MM-DD' (granularité jour, utilisée pour toutes les dates métier). */
export function versDateISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Parse une date 'YYYY-MM-DD' (locale, sans décalage de fuseau). */
export function depuisDateISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export class EbbinghDB {
  private db: Database.Database

  constructor(dbPath: string) {
    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    this.db.exec(schemaSql)
  }

  close(): void {
    this.db.close()
  }

  // ---------------------------------------------------------------------
  // Fiches
  // ---------------------------------------------------------------------

  creerFiche(input: NouvelleFiche, aujourdHui: Date = new Date()): Fiche {
    const dateCreation = versDateISO(aujourdHui)
    const stmt = this.db.prepare(`
      INSERT INTO fiches (titre, cours, pages, resume, date_creation, prochaine_revision, intervalle_actuel, nb_revisions)
      VALUES (@titre, @cours, @pages, @resume, @dateCreation, @prochaineRevision, 0, 0)
    `)
    const result = stmt.run({
      titre: input.titre,
      cours: input.cours,
      pages: input.pages,
      resume: input.resume,
      dateCreation,
      // Une fiche fraîchement créée est due dès aujourd'hui pour sa 1ère révision.
      prochaineRevision: dateCreation
    })
    return this.obtenirFiche(Number(result.lastInsertRowid))!
  }

  obtenirFiche(id: number): Fiche | undefined {
    return this.db.prepare('SELECT * FROM fiches WHERE id = ?').get(id) as Fiche | undefined
  }

  listerFiches(): Fiche[] {
    return this.db.prepare('SELECT * FROM fiches ORDER BY prochaine_revision ASC').all() as Fiche[]
  }

  listerFichesAvecStatut(aujourdHui: Date = new Date()): FicheAvecStatut[] {
    return this.listerFiches().map((fiche) => this.avecStatut(fiche, aujourdHui))
  }

  /** Fiches dont la révision est due aujourd'hui ou en retard, triées par urgence (plus en retard d'abord). */
  listerFichesAujourdHui(aujourdHui: Date = new Date()): FicheAvecStatut[] {
    const dateISO = versDateISO(aujourdHui)
    const fiches = this.db
      .prepare('SELECT * FROM fiches WHERE prochaine_revision <= ? ORDER BY prochaine_revision ASC')
      .all(dateISO) as Fiche[]
    return fiches.map((fiche) => this.avecStatut(fiche, aujourdHui))
  }

  modifierFiche(id: number, input: Partial<NouvelleFiche>): Fiche | undefined {
    const fiche = this.obtenirFiche(id)
    if (!fiche) return undefined
    const majoree = { ...fiche, ...input }
    this.db
      .prepare('UPDATE fiches SET titre = ?, cours = ?, pages = ?, resume = ? WHERE id = ?')
      .run(majoree.titre, majoree.cours, majoree.pages, majoree.resume, id)
    return this.obtenirFiche(id)
  }

  supprimerFiche(id: number): void {
    this.db.prepare('DELETE FROM fiches WHERE id = ?').run(id)
  }

  private avecStatut(fiche: Fiche, aujourdHui: Date): FicheAvecStatut {
    const prochaine = depuisDateISO(fiche.prochaine_revision)
    return {
      ...fiche,
      statut: statutFiche(prochaine, aujourdHui),
      joursAvantRevision: joursAvantRevision(prochaine, aujourdHui)
    }
  }

  // ---------------------------------------------------------------------
  // Flashcards
  // ---------------------------------------------------------------------

  ajouterFlashcard(ficheId: number, question: string, reponse: string): Flashcard {
    const result = this.db
      .prepare('INSERT INTO flashcards (fiche_id, question, reponse) VALUES (?, ?, ?)')
      .run(ficheId, question, reponse)
    return this.db.prepare('SELECT * FROM flashcards WHERE id = ?').get(result.lastInsertRowid) as Flashcard
  }

  listerFlashcards(ficheId: number): Flashcard[] {
    return this.db
      .prepare('SELECT * FROM flashcards WHERE fiche_id = ? ORDER BY id ASC')
      .all(ficheId) as Flashcard[]
  }

  modifierFlashcard(id: number, question: string, reponse: string): void {
    this.db.prepare('UPDATE flashcards SET question = ?, reponse = ? WHERE id = ?').run(question, reponse, id)
  }

  supprimerFlashcard(id: number): void {
    this.db.prepare('DELETE FROM flashcards WHERE id = ?').run(id)
  }

  /** Insertion en masse (import JSON généré par une IA, cf. src/renderer/src/components/ImportJsonModal.tsx). */
  ajouterFlashcardsEnMasse(ficheId: number, cartes: { question: string; reponse: string }[]): Flashcard[] {
    const inserer = this.db.transaction((liste: { question: string; reponse: string }[]) => {
      const stmt = this.db.prepare('INSERT INTO flashcards (fiche_id, question, reponse) VALUES (?, ?, ?)')
      for (const carte of liste) stmt.run(ficheId, carte.question, carte.reponse)
    })
    inserer(cartes)
    return this.listerFlashcards(ficheId)
  }

  // ---------------------------------------------------------------------
  // Pièces jointes
  // ---------------------------------------------------------------------

  ajouterPieceJointe(
    ficheId: number,
    nomOriginal: string,
    nomStocke: string,
    typeMime: string,
    tailleOctets: number,
    aujourdHui: Date = new Date()
  ): PieceJointe {
    const result = this.db
      .prepare(`
        INSERT INTO pieces_jointes (fiche_id, nom_original, nom_stocke, type_mime, taille_octets, date_ajout)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(ficheId, nomOriginal, nomStocke, typeMime, tailleOctets, versDateISO(aujourdHui))
    return this.db.prepare('SELECT * FROM pieces_jointes WHERE id = ?').get(result.lastInsertRowid) as PieceJointe
  }

  listerPiecesJointes(ficheId: number): PieceJointe[] {
    return this.db
      .prepare('SELECT * FROM pieces_jointes WHERE fiche_id = ? ORDER BY id ASC')
      .all(ficheId) as PieceJointe[]
  }

  obtenirPieceJointe(id: number): PieceJointe | undefined {
    return this.db.prepare('SELECT * FROM pieces_jointes WHERE id = ?').get(id) as PieceJointe | undefined
  }

  supprimerPieceJointe(id: number): void {
    this.db.prepare('DELETE FROM pieces_jointes WHERE id = ?').run(id)
  }

  // ---------------------------------------------------------------------
  // Notes
  // ---------------------------------------------------------------------

  creerNote(input: NouvelleNote, aujourdHui: Date = new Date()): Note {
    const maintenant = aujourdHui.toISOString()
    const result = this.db
      .prepare(`
        INSERT INTO notes (fiche_id, titre, contenu, date_creation, date_modification)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(input.fiche_id, input.titre, input.contenu, maintenant, maintenant)
    return this.obtenirNote(Number(result.lastInsertRowid))!
  }

  obtenirNote(id: number): Note | undefined {
    return this.db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as Note | undefined
  }

  listerNotes(): Note[] {
    return this.db.prepare('SELECT * FROM notes ORDER BY date_modification DESC').all() as Note[]
  }

  listerNotesFiche(ficheId: number): Note[] {
    return this.db
      .prepare('SELECT * FROM notes WHERE fiche_id = ? ORDER BY date_modification DESC')
      .all(ficheId) as Note[]
  }

  modifierNote(id: number, input: Partial<Pick<NouvelleNote, 'titre' | 'contenu' | 'fiche_id'>>, aujourdHui: Date = new Date()): Note | undefined {
    const note = this.obtenirNote(id)
    if (!note) return undefined
    const majoree = { ...note, ...input }
    this.db
      .prepare('UPDATE notes SET titre = ?, contenu = ?, fiche_id = ?, date_modification = ? WHERE id = ?')
      .run(majoree.titre, majoree.contenu, majoree.fiche_id, aujourdHui.toISOString(), id)
    return this.obtenirNote(id)
  }

  supprimerNote(id: number): void {
    this.db.prepare('DELETE FROM notes WHERE id = ?').run(id)
  }

  // ---------------------------------------------------------------------
  // Planning / agenda
  // ---------------------------------------------------------------------

  creerEvenement(input: NouvelEvenement): Evenement {
    const result = this.db
      .prepare(`
        INSERT INTO evenements (fiche_id, titre, description, date_debut, date_fin, toute_la_journee)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(input.fiche_id, input.titre, input.description, input.date_debut, input.date_fin, input.toute_la_journee ? 1 : 0)
    return this.obtenirEvenement(Number(result.lastInsertRowid))!
  }

  obtenirEvenement(id: number): Evenement | undefined {
    return this.db.prepare('SELECT * FROM evenements WHERE id = ?').get(id) as Evenement | undefined
  }

  /** Liste les événements dans une plage de dates 'YYYY-MM-DD' (bornes incluses). */
  listerEvenements(depuisISO?: string, jusquaISO?: string): Evenement[] {
    if (depuisISO && jusquaISO) {
      return this.db
        .prepare('SELECT * FROM evenements WHERE date_debut >= ? AND date_debut <= ? ORDER BY date_debut ASC')
        .all(depuisISO, jusquaISO) as Evenement[]
    }
    return this.db.prepare('SELECT * FROM evenements ORDER BY date_debut ASC').all() as Evenement[]
  }

  modifierEvenement(id: number, input: Partial<NouvelEvenement>): Evenement | undefined {
    const evenement = this.obtenirEvenement(id)
    if (!evenement) return undefined
    const majore = { ...evenement, ...input, toute_la_journee: input.toute_la_journee !== undefined ? (input.toute_la_journee ? 1 : 0) : evenement.toute_la_journee }
    this.db
      .prepare('UPDATE evenements SET fiche_id = ?, titre = ?, description = ?, date_debut = ?, date_fin = ?, toute_la_journee = ? WHERE id = ?')
      .run(majore.fiche_id, majore.titre, majore.description, majore.date_debut, majore.date_fin, majore.toute_la_journee, id)
    return this.obtenirEvenement(id)
  }

  supprimerEvenement(id: number): void {
    this.db.prepare('DELETE FROM evenements WHERE id = ?').run(id)
  }

  // ---------------------------------------------------------------------
  // Profil (gamification : XP, niveau, série)
  // ---------------------------------------------------------------------

  obtenirProfil(): Profil {
    return this.db.prepare('SELECT * FROM profil WHERE id = 1').get() as Profil
  }

  /**
   * Ajoute de l'XP au profil (appelé depuis enregistrerRevision), met à jour la
   * série de jours consécutifs et recalcule le niveau. Voir src/lib/gamification.ts.
   */
  private ajouterXp(montant: number, aujourdHui: Date): Profil {
    const profil = this.obtenirProfil()
    const derniereActivite = profil.derniere_activite ? depuisDateISO(profil.derniere_activite.slice(0, 10)) : null
    const { serieActuelle, meilleureSerie } = calculerSerie(
      { serieActuelle: profil.serie_actuelle, meilleureSerie: profil.meilleure_serie },
      derniereActivite,
      aujourdHui
    )
    const bonusSerie = xpBonusSerie(serieActuelle)
    const nouveauXp = profil.xp + montant + bonusSerie
    const nouveauNiveau = calculerNiveau(nouveauXp)

    this.db
      .prepare(`
        UPDATE profil
        SET xp = ?, niveau = ?, serie_actuelle = ?, meilleure_serie = ?, derniere_activite = ?
        WHERE id = 1
      `)
      .run(nouveauXp, nouveauNiveau, serieActuelle, meilleureSerie, versDateISO(aujourdHui))

    return this.obtenirProfil()
  }

  // ---------------------------------------------------------------------
  // Révisions
  // ---------------------------------------------------------------------

  /**
   * Enregistre le résultat d'une révision : calcule le nouvel intervalle et la
   * prochaine date de révision (src/lib/spacedRepetition.ts), met à jour la fiche,
   * et journalise l'événement dans historique_revisions.
   */
  enregistrerRevision(ficheId: number, difficulte: Difficulte, aujourdHui: Date = new Date()): Fiche {
    const fiche = this.obtenirFiche(ficheId)
    if (!fiche) throw new Error(`Fiche introuvable: ${ficheId}`)

    const { intervalleJours, prochaineRevision } = calculerProchaineRevision(
      fiche.intervalle_actuel,
      difficulte,
      aujourdHui
    )

    const maj = this.db.transaction(() => {
      this.db
        .prepare(`
          UPDATE fiches
          SET intervalle_actuel = ?, prochaine_revision = ?, nb_revisions = nb_revisions + 1
          WHERE id = ?
        `)
        .run(intervalleJours, versDateISO(prochaineRevision), ficheId)

      this.db
        .prepare('INSERT INTO historique_revisions (fiche_id, date, difficulte) VALUES (?, ?, ?)')
        .run(ficheId, aujourdHui.toISOString(), difficulte)

      this.ajouterXp(xpPourDifficulte(difficulte), aujourdHui)
    })
    maj()

    return this.obtenirFiche(ficheId)!
  }

  historiqueFiche(ficheId: number): HistoriqueEntree[] {
    return this.db
      .prepare('SELECT * FROM historique_revisions WHERE fiche_id = ? ORDER BY date DESC')
      .all(ficheId) as HistoriqueEntree[]
  }
}
