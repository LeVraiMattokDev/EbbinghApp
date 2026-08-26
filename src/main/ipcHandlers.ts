import { app, dialog, ipcMain, shell } from 'electron'
import { basename, join } from 'path'
import { writeFileSync } from 'fs'
import { IPC, type EmplacementDonnees, type ResultatExport } from '@lib/ipcContract'
import { versDateISO, type Difficulte } from '@lib/spacedRepetition'
import type { NouvelEvenement, NouvelleFiche, NouvelleNote } from '@lib/db'
import { getDb } from './database'
import { cheminPieceJointeStockee, copierFichierVersStockage, supprimerFichierStocke } from './attachments'
import { getMainWindow } from './window'

let handlersEnregistres = false

/** Enregistre l'ensemble des handlers IPC (invoke/handle) exposant la DB au renderer via le preload. */
export function registerIpcHandlers(): void {
  // ipcMain.handle lève « Attempted to register a second handler » sur un canal déjà pris :
  // un second appel (relance après ré-activation de l'app, refactor futur) ferait planter le
  // démarrage. On sort simplement, les handlers en place restent valides.
  if (handlersEnregistres) return

  const db = getDb()
  handlersEnregistres = true

  ipcMain.handle(IPC.fichesList, () => db.listerFichesAvecStatut())
  ipcMain.handle(IPC.fichesListToday, () => db.listerFichesAujourdHui())
  ipcMain.handle(IPC.fichesGet, (_event, id: number) => db.obtenirFiche(id))
  ipcMain.handle(IPC.fichesCreate, (_event, input: NouvelleFiche) => db.creerFiche(input))
  ipcMain.handle(IPC.fichesUpdate, (_event, id: number, input: Partial<NouvelleFiche>) =>
    db.modifierFiche(id, input)
  )
  ipcMain.handle(IPC.fichesDelete, (_event, id: number) => {
    // ON DELETE CASCADE efface les lignes `pieces_jointes` de la fiche, mais pas les fichiers
    // copiés dans le dossier `attachments` : sans ce nettoyage préalable ils restaient sur le
    // disque indéfiniment, sans plus aucune ligne en base pour les retrouver.
    for (const piece of db.listerPiecesJointes(id)) {
      supprimerFichierStocke(piece.nom_stocke)
    }
    db.supprimerFiche(id)
  })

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

    // Copie fichier par fichier : si l'un échoue (verrouillé par une autre application, droits
    // insuffisants, disque plein), les autres sont tout de même attachés. L'ancienne version
    // faisait échouer tout l'ajout et laissait sur le disque les fichiers déjà copiés.
    const fichiers: ReturnType<typeof copierFichierVersStockage>[] = []
    const echecs: string[] = []
    for (const chemin of resultat.filePaths) {
      try {
        fichiers.push(copierFichierVersStockage(chemin))
      } catch (err) {
        console.error(`Copie de la pièce jointe impossible : ${chemin}`, err)
        echecs.push(basename(chemin))
      }
    }

    const ajoutees = fichiers.length > 0 ? db.ajouterPiecesJointesEnMasse(ficheId, fichiers) : []
    if (echecs.length > 0) {
      const liste = echecs.join(', ')
      if (ajoutees.length === 0) throw new Error(`Impossible de copier : ${liste}`)
      const avertissement: Electron.MessageBoxOptions = {
        type: 'warning',
        title: 'Pièces jointes partiellement ajoutées',
        message: `Ces fichiers n'ont pas pu être copiés : ${liste}`
      }
      void (win ? dialog.showMessageBox(win, avertissement) : dialog.showMessageBox(avertissement))
    }
    return ajoutees
  })
  ipcMain.handle(IPC.attachmentsList, (_event, ficheId: number) => db.listerPiecesJointes(ficheId))
  ipcMain.handle(IPC.attachmentsOuvrir, async (_event, id: number) => {
    const piece = db.obtenirPieceJointe(id)
    if (!piece) throw new Error('Pièce jointe introuvable.')
    // shell.openPath ne rejette pas : il renvoie un message d'erreur non vide. Sans ce test,
    // cliquer sur « Ouvrir » pour un fichier disparu du disque ne faisait strictement rien.
    const erreur = await shell.openPath(cheminPieceJointeStockee(piece.nom_stocke))
    if (erreur) throw new Error(`Impossible d'ouvrir « ${piece.nom_original} » : ${erreur}`)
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

  ipcMain.handle(IPC.statistiquesGet, (_event, depuisISO?: string) => db.statistiquesBrutes(depuisISO))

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

  ipcMain.handle(IPC.donneesSauvegarder, async () => {
    const win = getMainWindow()
    const options: Electron.SaveDialogOptions = {
      title: 'Sauvegarder mes données',
      defaultPath: join(app.getPath('documents'), `ebbinghapp-sauvegarde-${versDateISO(new Date())}.db`),
      filters: [{ name: 'Base EbbinghApp', extensions: ['db'] }]
    }
    const resultat = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
    if (resultat.canceled || !resultat.filePath) return null
    await db.sauvegarderVers(resultat.filePath)
    return resultat.filePath
  })
}
