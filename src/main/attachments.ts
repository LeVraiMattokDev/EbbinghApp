import { app } from 'electron'
import { basename, extname, join } from 'path'
import { copyFileSync, mkdirSync, statSync, unlinkSync } from 'fs'
import { randomUUID } from 'crypto'

function getAttachmentsDir(): string {
  const dir = join(app.getPath('userData'), 'attachments')
  mkdirSync(dir, { recursive: true })
  return dir
}

const TYPES_MIME_PAR_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
}

export function typeMimePourFichier(cheminSource: string): string {
  return TYPES_MIME_PAR_EXTENSION[extname(cheminSource).toLowerCase()] ?? ''
}

export interface FichierCopie {
  nomOriginal: string
  nomStocke: string
  typeMime: string
  tailleOctets: number
}

/** Copie un fichier choisi par l'utilisateur dans le dossier de stockage local de l'app. */
export function copierFichierVersStockage(cheminSource: string): FichierCopie {
  const dir = getAttachmentsDir()
  const nomOriginal = basename(cheminSource)
  const nomStocke = `${randomUUID()}${extname(cheminSource)}`
  copyFileSync(cheminSource, join(dir, nomStocke))
  const { size } = statSync(join(dir, nomStocke))
  return { nomOriginal, nomStocke, typeMime: typeMimePourFichier(cheminSource), tailleOctets: size }
}

export function cheminPieceJointeStockee(nomStocke: string): string {
  return join(getAttachmentsDir(), nomStocke)
}

export function supprimerFichierStocke(nomStocke: string): void {
  try {
    unlinkSync(cheminPieceJointeStockee(nomStocke))
  } catch {
    // Fichier déjà absent du disque : rien à faire, la ligne DB sera tout de même supprimée.
  }
}
