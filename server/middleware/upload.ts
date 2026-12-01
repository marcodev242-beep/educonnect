import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import multer from 'multer'

export const uploadDirectory = path.resolve(process.env.UPLOADS_DIR || 'uploads')
fs.mkdirSync(uploadDirectory, { recursive: true })
const legacyUploadDirectory = path.resolve('uploads')
const allowedUploadDirectories = [...new Set([uploadDirectory, legacyUploadDirectory])]

const isInsideUploadDirectory = (filePath: string) =>
  allowedUploadDirectories.some(directory => filePath.startsWith(`${directory}${path.sep}`))

export const isAllowedUploadPath = isInsideUploadDirectory

export const resolveUploadPath = (storedPath: string) => {
  const directPath = path.resolve(storedPath)
  const candidates = [
    ...(isInsideUploadDirectory(directPath) ? [directPath] : []),
    ...allowedUploadDirectories.map(directory => path.join(directory, path.basename(storedPath))),
  ].filter((candidate, index, all) => all.indexOf(candidate) === index)

  // Existing rows may point to uploads stored before Render's persistent disk
  // was configured. Prefer whichever allowed storage location still has the file.
  return candidates.find(candidate => fs.existsSync(candidate)) || candidates[0]
}

const storage = multer.diskStorage({
  destination: uploadDirectory,
  filename: (_req, file, cb) => {
    const extension = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase()
    cb(null, `${crypto.randomUUID()}${extension}`)
  },
})

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = new Set([
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/markdown',
      'text/plain',
      'image/jpeg',
      'image/png',
      'image/webp',
    ])
    cb(null, allowed.has(file.mimetype))
  },
})
