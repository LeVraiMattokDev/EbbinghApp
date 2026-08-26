/**
 * Contrat IPC partagé entre main, preload et renderer.
 * Aucune dépendance à Electron ici : uniquement des types et des noms de canaux,
 * pour que ce fichier reste importable depuis les trois processus sans ambiguïté.
 */
import type { Difficulte } from './spacedRepetition'
import type {
  Evenement,
  Fiche,
  FicheAvecStatut,
  Flashcard,
  HistoriqueEntree,
  Note,
  NouvelEvenement,
  NouvelleFiche,
  NouvelleNote,
  PieceJointe,
  Profil,
  StatistiquesBrutes
} from './db'

export const IPC = {
  fichesList: 'fiches:list',
  fichesListToday: 'fiches:list-today',
  fichesGet: 'fiches:get',
  fichesCreate: 'fiches:create',
  fichesUpdate: 'fiches:update',
  fichesDelete: 'fiches:delete',
  flashcardsList: 'flashcards:list',
  flashcardsCreate: 'flashcards:create',
  flashcardsCreateMany: 'flashcards:create-many',
  flashcardsUpdate: 'flashcards:update',
  flashcardsDelete: 'flashcards:delete',
  revisionsRecord: 'revisions:record',
  revisionsRecordCard: 'revisions:record-card',
  revisionsHistory: 'revisions:history',
  attachmentsChoisirEtAjouter: 'attachments:choisir-et-ajouter',
  attachmentsList: 'attachments:list',
  attachmentsOuvrir: 'attachments:ouvrir',
  attachmentsDelete: 'attachments:delete',
  notesList: 'notes:list',
  notesListFiche: 'notes:list-fiche',
  notesGet: 'notes:get',
  notesCreate: 'notes:create',
  notesUpdate: 'notes:update',
  notesDelete: 'notes:delete',
  evenementsList: 'evenements:list',
  evenementsCreate: 'evenements:create',
  evenementsUpdate: 'evenements:update',
  evenementsDelete: 'evenements:delete',
  profilGet: 'profil:get',
  statistiquesGet: 'statistiques:get',
  donneesEmplacement: 'donnees:emplacement',
  donneesOuvrirDossier: 'donnees:ouvrir-dossier',
  donneesExporter: 'donnees:exporter',
  donneesSauvegarder: 'donnees:sauvegarder'
} as const

/** Résultat d'un export : `annule` quand l'utilisateur ferme le sélecteur de fichier. */
export interface ResultatExport {
  annule: boolean
  chemin?: string
  nbFiches?: number
  nbCartes?: number
}

export interface EmplacementDonnees {
  dossier: string
  fichierDb: string
}

/** API exposée au renderer via le preload (window.api). */
export interface EbbinghApi {
  fiches: {
    list(): Promise<FicheAvecStatut[]>
    listToday(): Promise<FicheAvecStatut[]>
    get(id: number): Promise<Fiche | undefined>
    create(input: NouvelleFiche): Promise<Fiche>
    update(id: number, input: Partial<NouvelleFiche>): Promise<Fiche | undefined>
    delete(id: number): Promise<void>
  }
  flashcards: {
    list(ficheId: number): Promise<Flashcard[]>
    create(ficheId: number, question: string, reponse: string): Promise<Flashcard>
    /** Import en masse (ex: JSON généré par une IA) — voir ImportJsonModal.tsx. */
    createMany(ficheId: number, cartes: { question: string; reponse: string }[]): Promise<Flashcard[]>
    update(id: number, question: string, reponse: string): Promise<void>
    delete(id: number): Promise<void>
  }
  revisions: {
    /** Fiches SANS flashcards uniquement (le résumé seul est noté) — voir recordCard sinon. */
    record(ficheId: number, difficulte: Difficulte): Promise<Fiche>
    /** Note une carte précise ; chaque flashcard suit son propre cycle de répétition espacée. */
    recordCard(flashcardId: number, difficulte: Difficulte): Promise<{ flashcard: Flashcard; fiche: Fiche }>
    history(ficheId: number): Promise<HistoriqueEntree[]>
  }
  attachments: {
    /** Ouvre le sélecteur de fichiers natif, copie les fichiers choisis, et les enregistre pour la fiche. */
    choisirEtAjouter(ficheId: number): Promise<PieceJointe[]>
    list(ficheId: number): Promise<PieceJointe[]>
    /** Ouvre la pièce jointe avec l'application par défaut du système. */
    ouvrir(id: number): Promise<void>
    delete(id: number): Promise<void>
  }
  notes: {
    list(): Promise<Note[]>
    listFiche(ficheId: number): Promise<Note[]>
    get(id: number): Promise<Note | undefined>
    create(input: NouvelleNote): Promise<Note>
    update(id: number, input: Partial<Pick<NouvelleNote, 'titre' | 'contenu' | 'fiche_id'>>): Promise<Note | undefined>
    delete(id: number): Promise<void>
  }
  evenements: {
    list(depuisISO?: string, jusquaISO?: string): Promise<Evenement[]>
    create(input: NouvelEvenement): Promise<Evenement>
    update(id: number, input: Partial<NouvelEvenement>): Promise<Evenement | undefined>
    delete(id: number): Promise<void>
  }
  profil: {
    get(): Promise<Profil>
  }
  statistiques: {
    /** Lignes brutes + compteurs pour la vue Statistiques ; l'agrégation se fait dans @lib/statistiques. */
    get(depuisISO?: string): Promise<StatistiquesBrutes>
  }
  /** Sauvegarde locale : l'app n'ayant ni compte ni synchronisation, l'utilisateur doit pouvoir récupérer ses données. */
  donnees: {
    emplacement(): Promise<EmplacementDonnees>
    /** Ouvre le dossier de données dans l'explorateur de fichiers du système. */
    ouvrirDossier(): Promise<void>
    /** Propose un sélecteur "Enregistrer sous" et écrit un export JSON lisible de toute la base. */
    exporter(): Promise<ResultatExport>
    /**
     * Propose un sélecteur "Enregistrer sous" et y écrit une copie fidèle du fichier SQLite
     * (via l'API backup, sûre en mode WAL) — contrairement à `exporter()`, ce fichier peut
     * directement remplacer `ebbinghapp.db` pour restaurer une sauvegarde.
     * Retourne le chemin choisi, ou null si la boîte de dialogue a été annulée.
     */
    sauvegarder(): Promise<string | null>
  }
}
