import { app, dialog, ipcMain, shell } from 'electron'
import { join } from 'path'
import { writeFileSync } from 'fs'
import { IPC, type EmplacementDonnees, type ResultatExport } from '@lib/ipcContract'
import { versDateISO, type Difficulte } from '@lib/spacedRepetition'
import type { NouvelEvenement, NouvelleFiche, NouvelleNote } from '@lib/db'
import { getDb } from './database'
import { cheminPieceJointeStockee, copierFichierVersStockage, supprimerFichierStocke } from './attachments'
import { getMainWindow } from './window'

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
  ipcMain.handle(
    IPC.flashcardsCreateMany,
    (_event, ficheId: number, cartes: { question: string; reponse: string }[]) =>
      db.ajouterFlashcardsEnMasse(ficheId, cartes)
  )
  ipcMain.handle(IPC.flashcardsUpdate, (_event, id: number, question: string, reponse: string) =>
    db.modifierFlashcard(id, question, reponse)
  )
  ipcMain.handle(IPC.flashcardsDelete, (_event, id: number) => db.supprimerFlashcard(id))

  ipcMain.handle(IPC.revisionsRecord, (_event, ficheId: number, difficulte: Difficulte) =>
    db.enregistrerRevision(ficheId, difficulte)
  )
  ipcMain.handle(IPC.revisionsRecordCard, (_event, flashcardId: number, difficulte: Difficulte) =>
    db.enregistrerRevisionCarte(flashcardId, difficulte)
  )
  ipcMain.handle(IPC.revisionsHistory, (_event, ficheId: number) => db.historiqueFiche(ficheId))

  ipcMain.handle(IPC.attachmentsChoisirEtAjouter, async (_event, ficheId: number) => {
    const win = getMainWindow()
    const options: Electron.OpenDialogOptions = {
      properties: ['openFile', 'multiSelections'],
      title: 'Choisir des pièces jointes'
    }
    const resultat = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (resultat.canceled) return []
    const fichiers = resultat.filePaths.map((chemin) => copierFichierVersStockage(chemin))
    return db.ajouterPiecesJointesEnMasse(ficheId, fichiers)
  })
  ipcMain.handle(IPC.attachmentsList, (_event, ficheId: number) => db.listerPiecesJointes(ficheId))
  ipcMain.handle(IPC.attachmentsOuvrir, async (_event, id: number) => {
    const piece = db.obtenirPieceJointe(id)
    if (!piece) return
    await shell.openPath(cheminPieceJointeStockee(piece.nom_stocke))
  })
  ipcMain.handle(IPC.attachmentsDelete, (_event, id: number) => {
    const piece = db.obtenirPieceJointe(id)
    if (piece) supprimerFichierStocke(piece.nom_stocke)
    db.supprimerPieceJointe(id)
  })

  ipcMain.handle(IPC.notesList, () => db.listerNotes())
  ipcMain.handle(IPC.notesListFiche, (_event, ficheId: number) => db.listerNotesFiche(ficheId))
  ipcMain.handle(IPC.notesGet, (_event, id: number) => db.obtenirNote(id))
  ipcMain.handle(IPC.notesCreate, (_event, input: NouvelleNote) => db.creerNote(input))
  ipcMain.handle(
    IPC.notesUpdate,
    (_event, id: number, input: Partial<Pick<NouvelleNote, 'titre' | 'contenu' | 'fiche_id'>>) =>
      db.modifierNote(id, input)
  )
  ipcMain.handle(IPC.notesDelete, (_event, id: number) => db.supprimerNote(id))

  ipcMain.handle(IPC.evenementsList, (_event, depuisISO?: string, jusquaISO?: string) =>
    db.listerEvenements(depuisISO, jusquaISO)
  )
  ipcMain.handle(IPC.evenementsCreate, (_event, input: NouvelEvenement) => db.creerEvenement(input))
  ipcMain.handle(IPC.evenementsUpdate, (_event, id: number, input: Partial<NouvelEvenement>) =>
    db.modifierEvenement(id, input)
  )
  ipcMain.handle(IPC.evenementsDelete, (_event, id: number) => db.supprimerEvenement(id))

  ipcMain.handle(IPC.profilGet, () => db.obtenirProfil())

  ipcMain.handle(IPC.donneesEmplacement, (): EmplacementDonnees => {
    const dossier = app.getPath('userData')
    return { dossier, fichierDb: join(dossier, 'ebbinghapp.db') }
  })

  ipcMain.handle(IPC.donneesOuvrirDossier, async () => {
    await shell.openPath(app.getPath('userData'))
  })

  ipcMain.handle(IPC.donneesExporter, async (): Promise<ResultatExport> => {
    const win = getMainWindow()
    const options: Electron.SaveDialogOptions = {
      title: 'Exporter mes données',
      defaultPath: `ebbinghapp-sauvegarde-${versDateISO(new Date())}.json`,
      filters: [{ name: 'Sauvegarde JSON', extensions: ['json'] }]
    }
    const resultat = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
    if (resultat.canceled || !resultat.filePath) return { annule: true }

    const donnees = db.exporterTout()
    writeFileSync(resultat.filePath, JSON.stringify(donnees, null, 2), 'utf-8')
    return {
      annule: false,
      chemin: resultat.filePath,
      nbFiches: donnees.fiches.length,
      nbCartes: donnees.flashcards.length
    }
  })
}
