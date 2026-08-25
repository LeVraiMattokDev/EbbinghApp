/**
 * Contrat IPC partagé entre main, preload et renderer.
 * Aucune dépendance à Electron ici : uniquement des types et des noms de canaux,
 * pour que ce fichier reste importable depuis les trois processus sans ambiguïté.
 */
import type { Difficulte } from './spacedRepetition'
import type { Fiche, FicheAvecStatut, Flashcard, HistoriqueEntree, NouvelleFiche } from './db'

export const IPC = {
  fichesList: 'fiches:list',
  fichesListToday: 'fiches:list-today',
  fichesGet: 'fiches:get',
  fichesCreate: 'fiches:create',
  fichesUpdate: 'fiches:update',
  fichesDelete: 'fiches:delete',
  flashcardsList: 'flashcards:list',
  flashcardsCreate: 'flashcards:create',
  flashcardsUpdate: 'flashcards:update',
  flashcardsDelete: 'flashcards:delete',
  revisionsRecord: 'revisions:record',
  revisionsHistory: 'revisions:history'
} as const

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
    update(id: number, question: string, reponse: string): Promise<void>
    delete(id: number): Promise<void>
  }
  revisions: {
    record(ficheId: number, difficulte: Difficulte): Promise<Fiche>
    history(ficheId: number): Promise<HistoriqueEntree[]>
  }
}
