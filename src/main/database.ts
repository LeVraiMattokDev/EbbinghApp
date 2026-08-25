import { app } from 'electron'
import { join } from 'path'
import { EbbinghDB } from '@lib/db'

let instance: EbbinghDB | null = null

/** Instance unique de la base SQLite locale (fichier dans le dossier userData de l'app). */
export function getDb(): EbbinghDB {
  if (!instance) {
    const dbPath = join(app.getPath('userData'), 'ebbinghapp.db')
    instance = new EbbinghDB(dbPath)
  }
  return instance
}

export function closeDb(): void {
  instance?.close()
  instance = null
}
