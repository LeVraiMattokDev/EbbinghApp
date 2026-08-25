import { ipcMain } from 'electron'
import { IPC } from '@lib/ipcContract'
import type { Difficulte } from '@lib/spacedRepetition'
import type { NouvelleFiche } from '@lib/db'
import { getDb } from './database'

/** Enregistre l'ensemble des handlers IPC (invoke/handle) exposant la DB au renderer via le preload. */
export function registerIpcHandlers(): void {
  const db = getDb()

  ipcMain.handle(IPC.fichesList, () => db.listerFichesAvecStatut())
  ipcMain.handle(IPC.fichesListToday, () => db.listerFichesAujourdHui())
  ipcMain.handle(IPC.fichesGet, (_event, id: number) => db.obtenirFiche(id))
  ipcMain.handle(IPC.fichesCreate, (_event, input: NouvelleFiche) => db.creerFiche(input))
  ipcMain.handle(IPC.fichesUpdate, (_event, id: number, input: Partial<NouvelleFiche>) =>
    db.modifierFiche(id, input)
  )
  ipcMain.handle(IPC.fichesDelete, (_event, id: number) => db.supprimerFiche(id))

  ipcMain.handle(IPC.flashcardsList, (_event, ficheId: number) => db.listerFlashcards(ficheId))
  ipcMain.handle(IPC.flashcardsCreate, (_event, ficheId: number, question: string, reponse: string) =>
    db.ajouterFlashcard(ficheId, question, reponse)
  )
  ipcMain.handle(IPC.flashcardsUpdate, (_event, id: number, question: string, reponse: string) =>
    db.modifierFlashcard(id, question, reponse)
  )
  ipcMain.handle(IPC.flashcardsDelete, (_event, id: number) => db.supprimerFlashcard(id))

  ipcMain.handle(IPC.revisionsRecord, (_event, ficheId: number, difficulte: Difficulte) =>
    db.enregistrerRevision(ficheId, difficulte)
  )
  ipcMain.handle(IPC.revisionsHistory, (_event, ficheId: number) => db.historiqueFiche(ficheId))
}
