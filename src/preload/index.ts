import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type EbbinghApi } from '@lib/ipcContract'
import type { Difficulte } from '@lib/spacedRepetition'
import type { NouvelEvenement, NouvelleFiche, NouvelleNote } from '@lib/db'

/**
 * Pont IPC exposé au renderer sous `window.api`. contextIsolation est activé et
 * nodeIntegration désactivé (voir src/main/window.ts) : le renderer n'a jamais
 * d'accès direct à Node/Electron, seulement à cette surface explicite et typée.
 */
const api: EbbinghApi = {
  fiches: {
    list: () => ipcRenderer.invoke(IPC.fichesList),
    listToday: () => ipcRenderer.invoke(IPC.fichesListToday),
    get: (id: number) => ipcRenderer.invoke(IPC.fichesGet, id),
    create: (input: NouvelleFiche) => ipcRenderer.invoke(IPC.fichesCreate, input),
    update: (id: number, input: Partial<NouvelleFiche>) => ipcRenderer.invoke(IPC.fichesUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IPC.fichesDelete, id)
  },
  flashcards: {
    list: (ficheId: number) => ipcRenderer.invoke(IPC.flashcardsList, ficheId),
    create: (ficheId: number, question: string, reponse: string) =>
      ipcRenderer.invoke(IPC.flashcardsCreate, ficheId, question, reponse),
    createMany: (ficheId: number, cartes: { question: string; reponse: string }[]) =>
      ipcRenderer.invoke(IPC.flashcardsCreateMany, ficheId, cartes),
    update: (id: number, question: string, reponse: string) =>
      ipcRenderer.invoke(IPC.flashcardsUpdate, id, question, reponse),
    delete: (id: number) => ipcRenderer.invoke(IPC.flashcardsDelete, id)
  },
  revisions: {
    record: (ficheId: number, difficulte: Difficulte) => ipcRenderer.invoke(IPC.revisionsRecord, ficheId, difficulte),
    recordCard: (flashcardId: number, difficulte: Difficulte) =>
      ipcRenderer.invoke(IPC.revisionsRecordCard, flashcardId, difficulte),
    history: (ficheId: number) => ipcRenderer.invoke(IPC.revisionsHistory, ficheId)
  },
  attachments: {
    choisirEtAjouter: (ficheId: number) => ipcRenderer.invoke(IPC.attachmentsChoisirEtAjouter, ficheId),
    list: (ficheId: number) => ipcRenderer.invoke(IPC.attachmentsList, ficheId),
    ouvrir: (id: number) => ipcRenderer.invoke(IPC.attachmentsOuvrir, id),
    delete: (id: number) => ipcRenderer.invoke(IPC.attachmentsDelete, id)
  },
  notes: {
    list: () => ipcRenderer.invoke(IPC.notesList),
    listFiche: (ficheId: number) => ipcRenderer.invoke(IPC.notesListFiche, ficheId),
    get: (id: number) => ipcRenderer.invoke(IPC.notesGet, id),
    create: (input: NouvelleNote) => ipcRenderer.invoke(IPC.notesCreate, input),
    update: (id: number, input: Partial<Pick<NouvelleNote, 'titre' | 'contenu' | 'fiche_id'>>) =>
      ipcRenderer.invoke(IPC.notesUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IPC.notesDelete, id)
  },
  evenements: {
    list: (depuisISO?: string, jusquaISO?: string) => ipcRenderer.invoke(IPC.evenementsList, depuisISO, jusquaISO),
    create: (input: NouvelEvenement) => ipcRenderer.invoke(IPC.evenementsCreate, input),
    update: (id: number, input: Partial<NouvelEvenement>) => ipcRenderer.invoke(IPC.evenementsUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IPC.evenementsDelete, id)
  },
  profil: {
    get: () => ipcRenderer.invoke(IPC.profilGet)
  },
  statistiques: {
    get: (depuisISO?: string) => ipcRenderer.invoke(IPC.statistiquesGet, depuisISO)
  },
  donnees: {
    emplacement: () => ipcRenderer.invoke(IPC.donneesEmplacement),
    ouvrirDossier: () => ipcRenderer.invoke(IPC.donneesOuvrirDossier),
    exporter: () => ipcRenderer.invoke(IPC.donneesExporter),
    sauvegarder: () => ipcRenderer.invoke(IPC.donneesSauvegarder)
  }
}

contextBridge.exposeInMainWorld('api', api)
