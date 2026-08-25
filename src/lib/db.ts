import Database from 'better-sqlite3'
// Le contenu du schéma est inliné au build (chaîne brute) par Vite/electron-vite.
import schemaSql from './schema.sql?raw'
import { calculerProchaineRevision, joursAvantRevision, statutFiche, type Difficulte, type StatutFiche } from './spacedRepetition'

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
