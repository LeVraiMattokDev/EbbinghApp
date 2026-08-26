import Database from 'better-sqlite3'
// Le contenu du schéma est inliné au build (chaîne brute) par Vite/electron-vite.
import schemaSql from './schema.sql?raw'
import {
  calculerProchaineRevision,
  depuisDateISO,
  joursAvantRevision,
  statutFiche,
  versDateISO,
  type Difficulte,
  type StatutFiche
} from './spacedRepetition'
// Ré-exportées pour compatibilité : le reste du code (main process, tests) les importe
// historiquement depuis '@lib/db'. Ne PAS les redéfinir ici — elles doivent rester dans
// spacedRepetition.ts (pur, sans dépendance Node) pour que le renderer puisse les
// importer sans jamais tirer better-sqlite3 dans son bundle.
export { versDateISO, depuisDateISO }
import { calculerNiveau, calculerSerie, xpBonusSerie, xpPourDifficulte } from './gamification'
import type { RevisionBrute } from './statistiques'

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
  /** Nombre total de flashcards de la fiche (0 = fiche notée sur son résumé). */
  cartesTotal: number
  /** Cartes réellement dues aujourd'hui : c'est ce que présentera une session de révision. */
  cartesDues: number
}

export interface Flashcard {
  id: number
  fiche_id: number
  question: string
  reponse: string
  /** Chaque carte a son propre cycle de répétition espacée, indépendant des autres cartes de la fiche. */
  intervalle_actuel: number
  prochaine_revision: string
  nb_revisions: number
}

export interface HistoriqueEntree {
  id: number
  fiche_id: number
  /** NULL = révision de la fiche entière (fiche sans flashcards). */
  flashcard_id: number | null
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

/**
 * Matière brute lue en base pour les statistiques. Les agrégations (par jour, par
 * matière, par palier) vivent dans le module pur src/lib/statistiques.ts : la DB ne
 * fournit ici que les lignes et compteurs, sans regroupement par date (cf. le
 * commentaire sur UTC vs jour local en tête de statistiques.ts).
 */
export interface StatistiquesBrutes {
  /** Lignes d'historique de la fenêtre demandée, jointes à la matière de leur fiche. */
  revisions: RevisionBrute[]
  /** Nombre total de révisions enregistrées, toutes périodes confondues. */
  totalRevisions: number
  /** Horodatage ISO de la toute première révision enregistrée (null si aucune). */
  premiereRevision: string | null
  /** intervalle_actuel de chaque flashcard existante (instantané de l'état des cartes). */
  intervallesCartes: number[]
  nbFiches: number
  nbFlashcards: number
}

export interface Profil {
  id: 1
  xp: number
  niveau: number
  serie_actuelle: number
  meilleure_serie: number
  derniere_activite: string | null
}

export class EbbinghDB {
  private db: Database.Database

  constructor(dbPath: string, aujourdHui: Date = new Date()) {
    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    this.db.exec(schemaSql)
    this.migrer(aujourdHui)
  }

  /**
   * CREATE TABLE IF NOT EXISTS n'ajoute pas de colonnes à une table déjà créée par
   * une version antérieure du schéma (ex: flashcards sans son propre cycle SRS avant
   * l'introduction de la révision carte par carte) — on complète ici via ALTER TABLE.
   */
  private migrer(aujourdHui: Date): void {
    const colonnesFlashcards = this.db.prepare("PRAGMA table_info(flashcards)").all() as { name: string }[]
    const nomsFlashcards = new Set(colonnesFlashcards.map((c) => c.name))
    if (!nomsFlashcards.has('intervalle_actuel')) {
      this.db.exec('ALTER TABLE flashcards ADD COLUMN intervalle_actuel INTEGER NOT NULL DEFAULT 0')
    }
    if (!nomsFlashcards.has('prochaine_revision')) {
      this.db.exec("ALTER TABLE flashcards ADD COLUMN prochaine_revision TEXT NOT NULL DEFAULT ''")
    }
    if (!nomsFlashcards.has('nb_revisions')) {
      this.db.exec('ALTER TABLE flashcards ADD COLUMN nb_revisions INTEGER NOT NULL DEFAULT 0')
    }

    const colonnesHistorique = this.db.prepare("PRAGMA table_info(historique_revisions)").all() as { name: string }[]
    if (!colonnesHistorique.some((c) => c.name === 'flashcard_id')) {
      this.db.exec(
        'ALTER TABLE historique_revisions ADD COLUMN flashcard_id INTEGER REFERENCES flashcards(id) ON DELETE CASCADE'
      )
    }

    // Rattrapage des dates vides, exécuté à CHAQUE ouverture et non pas seulement dans la
    // branche qui vient d'ajouter la colonne : si l'app s'est arrêtée entre l'ALTER TABLE et
    // le rattrapage, la colonne existait déjà au lancement suivant et les lignes restaient à
    // '' pour toujours. Une date vide se propage ensuite à la fiche (MIN des cartes) puis à
    // l'affichage, où depuisDateISO('') donne une date invalide (« dans NaN jours »).
    const dateISO = versDateISO(aujourdHui)
    this.db.prepare("UPDATE flashcards SET prochaine_revision = ? WHERE prochaine_revision = ''").run(dateISO)
    this.db
      .prepare("UPDATE fiches SET prochaine_revision = ? WHERE prochaine_revision = '' OR prochaine_revision IS NULL")
      .run(dateISO)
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
    const compteurs = this.compterCartesParFiche(aujourdHui)
    return this.listerFiches().map((fiche) => this.avecStatut(fiche, aujourdHui, compteurs))
  }

  /** Fiches dont la révision est due aujourd'hui ou en retard, triées par urgence (plus en retard d'abord). */
  listerFichesAujourdHui(aujourdHui: Date = new Date()): FicheAvecStatut[] {
    const dateISO = versDateISO(aujourdHui)
    const fiches = this.db
      .prepare('SELECT * FROM fiches WHERE prochaine_revision <= ? ORDER BY prochaine_revision ASC')
      .all(dateISO) as Fiche[]
    const compteurs = this.compterCartesParFiche(aujourdHui)
    return fiches.map((fiche) => this.avecStatut(fiche, aujourdHui, compteurs))
  }

  /**
   * Compte, en une seule requête agrégée, le nombre de cartes total et dues de chaque
   * fiche (plutôt qu'une requête par fiche à l'affichage des listes).
   */
  private compterCartesParFiche(aujourdHui: Date): Map<number, { total: number; dues: number }> {
    const lignes = this.db
      .prepare(`
        SELECT fiche_id,
               COUNT(*) AS total,
               SUM(CASE WHEN prochaine_revision <= ? THEN 1 ELSE 0 END) AS dues
        FROM flashcards
        GROUP BY fiche_id
      `)
      .all(versDateISO(aujourdHui)) as { fiche_id: number; total: number; dues: number }[]
    return new Map(lignes.map((l) => [l.fiche_id, { total: l.total, dues: l.dues }]))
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

  private avecStatut(
    fiche: Fiche,
    aujourdHui: Date,
    compteurs?: Map<number, { total: number; dues: number }>
  ): FicheAvecStatut {
    const prochaine = depuisDateISO(fiche.prochaine_revision)
    const compteur = compteurs?.get(fiche.id) ?? { total: 0, dues: 0 }
    return {
      ...fiche,
      statut: statutFiche(prochaine, aujourdHui),
      joursAvantRevision: joursAvantRevision(prochaine, aujourdHui),
      cartesTotal: compteur.total,
      cartesDues: compteur.dues
    }
  }

  // ---------------------------------------------------------------------
  // Flashcards
  // ---------------------------------------------------------------------

  ajouterFlashcard(ficheId: number, question: string, reponse: string, aujourdHui: Date = new Date()): Flashcard {
    // Insertion + resynchronisation de la fiche parente dans une seule transaction : sinon un
    // échec entre les deux laisse la fiche sur une échéance qui ne correspond plus à ses cartes.
    const inserer = this.db.transaction((): number => {
      const result = this.db
        .prepare(`
          INSERT INTO flashcards (fiche_id, question, reponse, intervalle_actuel, prochaine_revision, nb_revisions)
          VALUES (?, ?, ?, 0, ?, 0)
        `)
        .run(ficheId, question, reponse, versDateISO(aujourdHui))
      this.resynchroniserProchaineRevisionFiche(ficheId, aujourdHui)
      return Number(result.lastInsertRowid)
    })
    const id = inserer()
    return this.db.prepare('SELECT * FROM flashcards WHERE id = ?').get(id) as Flashcard
  }

  listerFlashcards(ficheId: number): Flashcard[] {
    return this.db
      .prepare('SELECT * FROM flashcards WHERE fiche_id = ? ORDER BY id ASC')
      .all(ficheId) as Flashcard[]
  }

  modifierFlashcard(id: number, question: string, reponse: string): void {
    this.db.prepare('UPDATE flashcards SET question = ?, reponse = ? WHERE id = ?').run(question, reponse, id)
  }

  supprimerFlashcard(id: number, aujourdHui: Date = new Date()): void {
    const supprimer = this.db.transaction((): void => {
      const carte = this.db.prepare('SELECT fiche_id FROM flashcards WHERE id = ?').get(id) as
        | { fiche_id: number }
        | undefined
      this.db.prepare('DELETE FROM flashcards WHERE id = ?').run(id)
      if (carte) this.resynchroniserProchaineRevisionFiche(carte.fiche_id, aujourdHui)
    })
    supprimer()
  }

  /** Insertion en masse (import JSON généré par une IA, cf. src/renderer/src/components/ImportJsonModal.tsx). */
  ajouterFlashcardsEnMasse(
    ficheId: number,
    cartes: { question: string; reponse: string }[],
    aujourdHui: Date = new Date()
  ): Flashcard[] {
    // Import vide (JSON sans carte exploitable) : ne rien faire du tout, en particulier ne pas
    // resynchroniser la fiche — cela ramènerait à tort une fiche sans carte à "due aujourd'hui".
    if (cartes.length === 0) return this.listerFlashcards(ficheId)

    const dateISO = versDateISO(aujourdHui)
    const inserer = this.db.transaction((liste: { question: string; reponse: string }[]) => {
      const stmt = this.db.prepare(`
        INSERT INTO flashcards (fiche_id, question, reponse, intervalle_actuel, prochaine_revision, nb_revisions)
        VALUES (?, ?, ?, 0, ?, 0)
      `)
      for (const carte of liste) stmt.run(ficheId, carte.question, carte.reponse, dateISO)
      this.resynchroniserProchaineRevisionFiche(ficheId, aujourdHui)
    })
    inserer(cartes)
    return this.listerFlashcards(ficheId)
  }

  /**
   * Recalcule la date de prochaine révision d'une fiche à partir de la plus proche
   * échéance parmi ses cartes (chacune a son propre cycle, cf. enregistrerRevisionCarte).
   * Une fiche redevenue sans carte retombe "due aujourd'hui" (comme une fiche neuve).
   */
  private resynchroniserProchaineRevisionFiche(ficheId: number, aujourdHui: Date = new Date()): void {
    // NULLIF : une carte dont la date serait vide (base héritée d'une version antérieure, cf.
    // migrer()) ne doit pas gagner le MIN et propager une date invalide à la fiche.
    const min = this.db
      .prepare("SELECT MIN(NULLIF(prochaine_revision, '')) as m FROM flashcards WHERE fiche_id = ?")
      .get(ficheId) as {
      m: string | null
    }
    this.db
      .prepare('UPDATE fiches SET prochaine_revision = ? WHERE id = ?')
      .run(min.m ?? versDateISO(aujourdHui), ficheId)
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

  /** Insertion en masse (import de plusieurs fichiers à la fois via le sélecteur natif). */
  ajouterPiecesJointesEnMasse(
    ficheId: number,
    pieces: { nomOriginal: string; nomStocke: string; typeMime: string; tailleOctets: number }[],
    aujourdHui: Date = new Date()
  ): PieceJointe[] {
    const dateISO = versDateISO(aujourdHui)
    const ids: (number | bigint)[] = []
    const inserer = this.db.transaction(
      (liste: { nomOriginal: string; nomStocke: string; typeMime: string; tailleOctets: number }[]) => {
        const stmt = this.db.prepare(`
          INSERT INTO pieces_jointes (fiche_id, nom_original, nom_stocke, type_mime, taille_octets, date_ajout)
          VALUES (?, ?, ?, ?, ?, ?)
        `)
        for (const p of liste) {
          const result = stmt.run(ficheId, p.nomOriginal, p.nomStocke, p.typeMime, p.tailleOctets, dateISO)
          ids.push(result.lastInsertRowid)
        }
      }
    )
    inserer(pieces)
    const stmtSelect = this.db.prepare('SELECT * FROM pieces_jointes WHERE id = ?')
    return ids.map((id) => stmtSelect.get(id) as PieceJointe)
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
    const profil = this.db.prepare('SELECT * FROM profil WHERE id = 1').get() as Profil | undefined
    if (profil) return profil
    // La ligne unique du profil a disparu (base restaurée partiellement, éditée à la main…) :
    // la recréer plutôt que de renvoyer undefined, qui ferait planter tous les appels lisant
    // profil.xp / profil.niveau (widget de progression, fin de révision, succès).
    this.db
      .prepare(`
        INSERT OR IGNORE INTO profil (id, xp, niveau, serie_actuelle, meilleure_serie, derniere_activite)
        VALUES (1, 0, 1, 0, 0, NULL)
      `)
      .run()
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
    // Le bonus de série est documenté "par jour" (voir gamification.ts) : ne l'ajouter
    // qu'à la première activité du jour, pas à chaque carte/fiche notée dans la session.
    const premiereActiviteDuJour = profil.derniere_activite?.slice(0, 10) !== versDateISO(aujourdHui)
    const bonusSerie = premiereActiviteDuJour ? xpBonusSerie(serieActuelle) : 0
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
   * Enregistre le résultat d'une révision au niveau de la FICHE ENTIÈRE : réservé
   * aux fiches sans flashcards (le résumé seul est noté). Dès qu'une fiche a des
   * cartes, chacune suit son propre cycle via enregistrerRevisionCarte ci-dessous.
   */
  enregistrerRevision(ficheId: number, difficulte: Difficulte, aujourdHui: Date = new Date()): Fiche {
    const fiche = this.obtenirFiche(ficheId)
    if (!fiche) throw new Error(`Fiche introuvable: ${ficheId}`)
    if (this.listerFlashcards(ficheId).length > 0) {
      throw new Error(
        `enregistrerRevision: fiche ${ficheId} a des flashcards, utiliser enregistrerRevisionCarte pour chacune`
      )
    }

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
        .prepare('INSERT INTO historique_revisions (fiche_id, flashcard_id, date, difficulte) VALUES (?, NULL, ?, ?)')
        .run(ficheId, aujourdHui.toISOString(), difficulte)

      this.ajouterXp(xpPourDifficulte(difficulte), aujourdHui)
    })
    maj()

    return this.obtenirFiche(ficheId)!
  }

  /**
   * Enregistre le résultat d'une révision pour UNE SEULE CARTE : chaque flashcard a
   * son propre intervalle, indépendant des autres cartes de la fiche (répétition
   * espacée classique façon Anki, plutôt que noter la fiche entière d'un bloc).
   * Met à jour la carte, journalise, attribue l'XP, puis resynchronise la date de
   * prochaine révision de la fiche parente (= la plus proche échéance de ses cartes).
   */
  enregistrerRevisionCarte(
    flashcardId: number,
    difficulte: Difficulte,
    aujourdHui: Date = new Date()
  ): { flashcard: Flashcard; fiche: Fiche } {
    const carte = this.db.prepare('SELECT * FROM flashcards WHERE id = ?').get(flashcardId) as Flashcard | undefined
    if (!carte) throw new Error(`Flashcard introuvable: ${flashcardId}`)

    const { intervalleJours, prochaineRevision } = calculerProchaineRevision(
      carte.intervalle_actuel,
      difficulte,
      aujourdHui
    )

    const maj = this.db.transaction(() => {
      this.db
        .prepare(`
          UPDATE flashcards
          SET intervalle_actuel = ?, prochaine_revision = ?, nb_revisions = nb_revisions + 1
          WHERE id = ?
        `)
        .run(intervalleJours, versDateISO(prochaineRevision), flashcardId)

      this.db
        .prepare('INSERT INTO historique_revisions (fiche_id, flashcard_id, date, difficulte) VALUES (?, ?, ?, ?)')
        .run(carte.fiche_id, flashcardId, aujourdHui.toISOString(), difficulte)

      this.db.prepare('UPDATE fiches SET nb_revisions = nb_revisions + 1 WHERE id = ?').run(carte.fiche_id)

      this.ajouterXp(xpPourDifficulte(difficulte), aujourdHui)
      this.resynchroniserProchaineRevisionFiche(carte.fiche_id, aujourdHui)
    })
    maj()

    return {
      flashcard: this.db.prepare('SELECT * FROM flashcards WHERE id = ?').get(flashcardId) as Flashcard,
      fiche: this.obtenirFiche(carte.fiche_id)!
    }
  }

  historiqueFiche(ficheId: number): HistoriqueEntree[] {
    return this.db
      .prepare('SELECT * FROM historique_revisions WHERE fiche_id = ? ORDER BY date DESC')
      .all(ficheId) as HistoriqueEntree[]
  }

  // ---------------------------------------------------------------------
  // Export (sauvegarde locale)
  // ---------------------------------------------------------------------

  /**
   * Copie intégrale et lisible du contenu de la base, destinée à être écrite dans un
   * fichier JSON par l'utilisateur (l'app n'a ni compte ni synchronisation : c'est le
   * seul moyen de conserver une sauvegarde ailleurs que dans le dossier de données).
   * Les pièces jointes ne sont pas incluses (fichiers binaires) : seules leurs
   * métadonnées le sont, les fichiers eux-mêmes vivent dans le sous-dossier `attachments`.
   */
  exporterTout(maintenant: Date = new Date()): ExportDonnees {
    return {
      version: VERSION_EXPORT,
      exporte_le: maintenant.toISOString(),
      fiches: this.listerFiches(),
      flashcards: this.db.prepare('SELECT * FROM flashcards ORDER BY fiche_id, id').all() as Flashcard[],
      historique_revisions: this.db
        .prepare('SELECT * FROM historique_revisions ORDER BY date ASC')
        .all() as HistoriqueEntree[],
      pieces_jointes: this.db.prepare('SELECT * FROM pieces_jointes ORDER BY id').all() as PieceJointe[],
      notes: this.listerNotes(),
      evenements: this.listerEvenements(),
      profil: this.obtenirProfil()
    }
  }

  // ---------------------------------------------------------------------
  // Statistiques
  // ---------------------------------------------------------------------

  /**
   * Données brutes de la vue Statistiques.
   *
   * @param depuisISO Horodatage ISO minimal (inclus) des révisions retournées. Les
   *   horodatages étant stockés au format ISO/UTC, la comparaison lexicographique en
   *   SQL équivaut à une comparaison chronologique. Omis = tout l'historique.
   */
  statistiquesBrutes(depuisISO?: string): StatistiquesBrutes {
    const revisions = (
      depuisISO
        ? this.db
            .prepare(`
              SELECT h.date AS date, h.difficulte AS difficulte, COALESCE(f.cours, '') AS cours
              FROM historique_revisions h
              JOIN fiches f ON f.id = h.fiche_id
              WHERE h.date >= ?
              ORDER BY h.date ASC
            `)
            .all(depuisISO)
        : this.db
            .prepare(`
              SELECT h.date AS date, h.difficulte AS difficulte, COALESCE(f.cours, '') AS cours
              FROM historique_revisions h
              JOIN fiches f ON f.id = h.fiche_id
              ORDER BY h.date ASC
            `)
            .all()
    ) as RevisionBrute[]

    const global = this.db
      .prepare('SELECT COUNT(*) AS total, MIN(date) AS premiere FROM historique_revisions')
      .get() as { total: number; premiere: string | null }

    const intervalles = this.db
      .prepare('SELECT intervalle_actuel AS intervalle FROM flashcards')
      .all() as { intervalle: number }[]

    const nbFiches = (this.db.prepare('SELECT COUNT(*) AS n FROM fiches').get() as { n: number }).n

    return {
      revisions,
      totalRevisions: global.total,
      premiereRevision: global.premiere,
      intervallesCartes: intervalles.map((ligne) => ligne.intervalle),
      nbFiches,
      nbFlashcards: intervalles.length
    }
  }

  // ---------------------------------------------------------------------
  // Sauvegarde
  // ---------------------------------------------------------------------

  /**
   * Écrit une copie complète et cohérente de la base vers `chemin` (API backup de
   * SQLite). Une simple copie du fichier .db ne suffirait pas : le mode WAL laisse les
   * écritures récentes dans un fichier -wal séparé, qui serait perdu.
   */
  async sauvegarderVers(chemin: string): Promise<void> {
    await this.db.backup(chemin)
  }
}

/** Version du format d'export, pour qu'un futur import sache à quoi il a affaire. */
export const VERSION_EXPORT = 1

export interface ExportDonnees {
  version: number
  exporte_le: string
  fiches: Fiche[]
  flashcards: Flashcard[]
  historique_revisions: HistoriqueEntree[]
  pieces_jointes: PieceJointe[]
  notes: Note[]
  evenements: Evenement[]
  profil: Profil
}
