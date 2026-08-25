import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type EbbinghApi } from '@lib/ipcContract'
import type { Difficulte } from '@lib/spacedRepetition'
import type { NouvelleFiche } from '@lib/db'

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
    update: (id: number, question: string, reponse: string) =>
      ipcRenderer.invoke(IPC.flashcardsUpdate, id, question, reponse),
    delete: (id: number) => ipcRenderer.invoke(IPC.flashcardsDelete, id)
  },
  revisions: {
    record: (ficheId: number, difficulte: Difficulte) => ipcRenderer.invoke(IPC.revisionsRecord, ficheId, difficulte),
    history: (ficheId: number) => ipcRenderer.invoke(IPC.revisionsHistory, ficheId)
  }
}

contextBridge.exposeInMainWorld('api', api)
