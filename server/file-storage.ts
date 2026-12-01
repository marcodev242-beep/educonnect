import fs from 'node:fs/promises'
import path from 'node:path'
import type { Response } from 'express'
import type pg from 'pg'

type StoredFile = {
  nom_fichier: string
  type_mime: string
  contenu: Buffer
}

const safeFileName = (value: string) => path.basename(value.replace(/\\/g, '/')).replace(/[\r\n\0]/g, '') || 'document'

export const storeFileBytes = async (
  pool: pg.Pool,
  storageKey: string,
  fileName: string,
  mimeType: string,
  content: Buffer,
) => {
  await pool.query(
    `INSERT INTO fichiers_stockes (cle_stockage, nom_fichier, type_mime, contenu, taille_octets)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (cle_stockage) DO UPDATE
       SET nom_fichier = EXCLUDED.nom_fichier,
           type_mime = EXCLUDED.type_mime,
           contenu = EXCLUDED.contenu,
           taille_octets = EXCLUDED.taille_octets`,
    [storageKey, safeFileName(fileName), mimeType || 'application/octet-stream', content, content.byteLength],
  )
}

export const storeUploadedFile = async (pool: pg.Pool, file: Express.Multer.File, storageKey = file.path) => {
  const content = await fs.readFile(file.path)
  await storeFileBytes(pool, storageKey, file.originalname, file.mimetype, content)
}

export const findStoredFile = async (pool: pg.Pool, storageKey: string): Promise<StoredFile | null> => {
  if (!storageKey) return null
  const result = await pool.query<StoredFile>(
    `SELECT nom_fichier, type_mime, contenu
     FROM fichiers_stockes WHERE cle_stockage = $1 LIMIT 1`,
    [storageKey],
  )
  return result.rows[0] ?? null
}

export const sendStoredFile = async (
  pool: pg.Pool,
  storageKey: string,
  res: Response,
  inline = false,
  downloadName?: string,
) => {
  const file = await findStoredFile(pool, storageKey)
  if (!file) return null

  const fileName = safeFileName(downloadName || file.nom_fichier)
  res.setHeader('Content-Type', file.type_mime || 'application/octet-stream')
  res.setHeader('Content-Disposition', inline
    ? 'inline'
    : `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`)
  res.setHeader('X-Content-Type-Options', 'nosniff')
  return res.send(file.contenu)
}
