import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { Express, NextFunction, Request, Response } from 'express'
import type pg from 'pg'
import { sendStoredFile } from './file-storage.js'
import { upload } from './middleware/upload.js'

type UserRole = 'student' | 'teacher' | 'school' | 'admin'
type SessionUser = { id: string; role: UserRole }
type AuthenticatedRequest = Request & { auth?: SessionUser }
type LessonInput = { title: string; content: string; videoUrl: string; fileIndex: number | null }
type CourseInput = { title: string; description: string; classId: string; subjectId: string; lessons: LessonInput[] }

type CourseRouteDeps = {
  app: Express
  pool: pg.Pool
  requireAuth: (req: Request, res: Response, next: NextFunction) => unknown
  requireRole: (...roles: UserRole[]) => (req: Request, res: Response, next: NextFunction) => unknown
}

const MAX_LESSONS_PER_COURSE = 10
const MAX_COURSE_DESCRIPTION_LENGTH = 2_000
const MAX_LESSON_CONTENT_LENGTH = 50_000

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const parseCourseInput = (value: unknown): CourseInput | null => {
  if (typeof value !== 'string') return null

  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    return null
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.lessons)) return null

  const lessons: LessonInput[] = []
  for (const rawLesson of parsed.lessons) {
    if (!isRecord(rawLesson)) return null
    const rawFileIndex = rawLesson.fileIndex
    const fileIndex = rawFileIndex === null || rawFileIndex === undefined
      ? null
      : typeof rawFileIndex === 'number' && Number.isInteger(rawFileIndex)
        ? rawFileIndex
        : Number.NaN
    if (Number.isNaN(fileIndex)) return null
    lessons.push({
      title: typeof rawLesson.title === 'string' ? rawLesson.title.trim() : '',
      content: typeof rawLesson.content === 'string' ? rawLesson.content.trim() : '',
      videoUrl: typeof rawLesson.videoUrl === 'string' ? rawLesson.videoUrl.trim() : '',
      fileIndex,
    })
  }

  return {
    title: typeof parsed.title === 'string' ? parsed.title.trim() : '',
    description: typeof parsed.description === 'string' ? parsed.description.trim() : '',
    classId: typeof parsed.classId === 'string' ? parsed.classId.trim() : '',
    subjectId: typeof parsed.subjectId === 'string' ? parsed.subjectId.trim() : '',
    lessons,
  }
}

const isHttpsUrl = (value: string): boolean => {
  if (!value) return true
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

const cleanupUploads = async (files: Express.Multer.File[]): Promise<void> => {
  await Promise.all(files.map(async file => {
    try {
      await fs.unlink(file.path)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error('Impossible de supprimer un fichier temporaire de cours:', error)
      }
    }
  }))
}

const courseSummaryQuery = `
  SELECT c.id_cours, c.titre, c.description, c.id_classe, c.id_matiere, c.date_creation,
         n.nom_classe, m.nom_matiere,
         concat_ws(' ', u.prenom, u.nom) AS nom_enseignant,
         COUNT(l.id_lecon)::int AS nombre_lecons
  FROM cours c
  JOIN niveaux n ON n.id_classe = c.id_classe
  JOIN matieres m ON m.id_matiere = c.id_matiere
  JOIN utilisateurs u ON u.id_utilisateur = c.id_enseignant
  LEFT JOIN lecons_cours l ON l.id_cours = c.id_cours
`

const mapCourseSummary = (row: Record<string, unknown>) => ({
  id: row.id_cours,
  title: row.titre,
  description: row.description,
  classId: row.id_classe,
  level: row.nom_classe,
  subjectId: row.id_matiere,
  subject: row.nom_matiere,
  teacher: row.nom_enseignant,
  lessonCount: Number(row.nombre_lecons),
  createdAt: row.date_creation instanceof Date ? row.date_creation.toISOString() : row.date_creation,
})

export const registerCourseRoutes = ({ app, pool, requireAuth, requireRole }: CourseRouteDeps): void => {
  app.get('/api/courses', async (_req, res) => {
    try {
      const result = await pool.query(`
        ${courseSummaryQuery}
        WHERE c.statut = 'PUBLIE'
        GROUP BY c.id_cours, n.nom_classe, m.nom_matiere, u.prenom, u.nom
        ORDER BY c.date_creation DESC
      `)
      return res.json({ courses: result.rows.map(mapCourseSummary) })
    } catch (error) {
      console.error('Erreur chargement des cours:', error)
      return res.status(500).json({ error: 'Impossible de charger les cours.' })
    }
  })

  app.get('/api/courses/:courseId', async (req, res) => {
    try {
      const courseResult = await pool.query(`
        ${courseSummaryQuery}
        WHERE c.id_cours = $1 AND c.statut = 'PUBLIE'
        GROUP BY c.id_cours, n.nom_classe, m.nom_matiere, u.prenom, u.nom
        LIMIT 1
      `, [req.params.courseId])
      if (!courseResult.rowCount) return res.status(404).json({ error: 'Cours introuvable.' })

      const lessonsResult = await pool.query(`
        SELECT l.id_lecon, l.titre, l.contenu, l.video_url, l.ordre,
               f.nom_fichier, l.cle_fichier
        FROM lecons_cours l
        LEFT JOIN fichiers_stockes f ON f.cle_stockage = l.cle_fichier
        WHERE l.id_cours = $1
        ORDER BY l.ordre
      `, [req.params.courseId])

      const lessons = lessonsResult.rows.map(lesson => ({
        id: lesson.id_lecon,
        title: lesson.titre,
        content: lesson.contenu,
        videoUrl: lesson.video_url,
        fileUrl: lesson.cle_fichier
          ? `/api/courses/${encodeURIComponent(req.params.courseId)}/lessons/${encodeURIComponent(lesson.id_lecon)}/file`
          : null,
        fileName: lesson.cle_fichier ? lesson.nom_fichier : null,
        order: lesson.ordre,
      }))
      return res.json({ course: { ...mapCourseSummary(courseResult.rows[0]), lessons } })
    } catch (error) {
      console.error('Erreur chargement du cours:', error)
      return res.status(500).json({ error: 'Impossible de charger ce cours.' })
    }
  })

  app.get('/api/courses/:courseId/lessons/:lessonId/file', async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT l.cle_fichier, f.nom_fichier
        FROM lecons_cours l
        JOIN cours c ON c.id_cours = l.id_cours
        LEFT JOIN fichiers_stockes f ON f.cle_stockage = l.cle_fichier
        WHERE l.id_cours = $1 AND l.id_lecon = $2 AND c.statut = 'PUBLIE'
        LIMIT 1
      `, [req.params.courseId, req.params.lessonId])
      const file = result.rows[0]
      if (!file?.cle_fichier) return res.status(404).json({ error: 'Document introuvable.' })

      const response = await sendStoredFile(pool, file.cle_fichier, res, true, file.nom_fichier)
      if (!response) return res.status(404).json({ error: 'Document introuvable.' })
      return response
    } catch (error) {
      console.error('Erreur ouverture du document de cours:', error)
      return res.status(500).json({ error: 'Impossible d’ouvrir ce document.' })
    }
  })

  app.get('/api/teacher/courses', requireAuth, requireRole('teacher'), async (req, res) => {
    try {
      const auth = (req as AuthenticatedRequest).auth
      if (!auth) return res.status(401).json({ error: 'Authentification requise.' })
      const result = await pool.query(`
        ${courseSummaryQuery}
        WHERE c.id_enseignant = $1
        GROUP BY c.id_cours, n.nom_classe, m.nom_matiere, u.prenom, u.nom
        ORDER BY c.date_creation DESC
      `, [auth.id])
      return res.json({ courses: result.rows.map(mapCourseSummary) })
    } catch (error) {
      console.error('Erreur chargement des cours enseignant:', error)
      return res.status(500).json({ error: 'Impossible de charger vos cours.' })
    }
  })

  app.post(
    '/api/teacher/courses',
    requireAuth,
    requireRole('teacher'),
    upload.array('lessonFiles', MAX_LESSONS_PER_COURSE),
    async (req, res) => {
      const files = Array.isArray(req.files) ? req.files : []
      let client: pg.PoolClient | null = null
      try {
        const auth = (req as AuthenticatedRequest).auth
        if (!auth) return res.status(401).json({ error: 'Authentification requise.' })

        const course = parseCourseInput(req.body.course)
        if (!course) return res.status(400).json({ error: 'Les informations du cours sont invalides.' })
        if (!course.title || course.title.length > 160) {
          return res.status(400).json({ error: 'Le titre du cours doit contenir au maximum 160 caractères.' })
        }
        if (course.description.length > MAX_COURSE_DESCRIPTION_LENGTH) {
          return res.status(400).json({ error: 'La description du cours ne doit pas dépasser 2 000 caractères.' })
        }
        if (!course.classId || !course.subjectId) {
          return res.status(400).json({ error: 'Choisissez un niveau et une matière.' })
        }
        if (course.lessons.length < 1 || course.lessons.length > MAX_LESSONS_PER_COURSE) {
          return res.status(400).json({ error: `Un cours doit contenir entre 1 et ${MAX_LESSONS_PER_COURSE} leçons.` })
        }
        if (course.lessons.some(lesson =>
          !lesson.title
          || lesson.title.length > 160
          || lesson.content.length > MAX_LESSON_CONTENT_LENGTH
          || lesson.videoUrl.length > 2_048
          || !isHttpsUrl(lesson.videoUrl),
        )) {
          return res.status(400).json({ error: 'Vérifiez les titres, le contenu et les liens vidéo des leçons.' })
        }
        if (files.some(file => file.mimetype !== 'application/pdf' || path.extname(file.originalname).toLowerCase() !== '.pdf')) {
          return res.status(400).json({ error: 'Les pièces jointes de cours doivent être au format PDF.' })
        }

        const fileIndexes = course.lessons
          .map(lesson => lesson.fileIndex)
          .filter((index): index is number => index !== null)
        if (
          fileIndexes.some(index => index < 0 || index >= files.length)
          || new Set(fileIndexes).size !== fileIndexes.length
          || new Set(fileIndexes).size !== files.length
        ) {
          return res.status(400).json({ error: 'Une pièce jointe doit correspondre à une seule leçon.' })
        }
        if (course.lessons.some(lesson =>
          !lesson.content && !lesson.videoUrl && lesson.fileIndex === null,
        )) {
          return res.status(400).json({ error: 'Chaque leçon doit contenir du texte, un PDF ou un lien vidéo.' })
        }

        const classSubjectResult = await pool.query<{
          nom_classe: string
          nom_matiere: string
          prenom: string
          nom: string
        }>(
          `SELECT n.nom_classe, m.nom_matiere, u.prenom, u.nom
           FROM classes_matieres cm
           JOIN niveaux n ON n.id_classe = cm.id_classe
           JOIN matieres m ON m.id_matiere = cm.id_matiere
           JOIN utilisateurs u ON u.id_utilisateur = $3
           WHERE cm.id_classe = $1 AND cm.id_matiere = $2
           LIMIT 1`,
          [course.classId, course.subjectId, auth.id],
        )
        if (!classSubjectResult.rowCount) {
          return res.status(400).json({ error: 'Cette matière n’est pas associée au niveau choisi.' })
        }

        client = await pool.connect()
        await client.query('BEGIN')
        const courseResult = await client.query<{ id_cours: string; date_creation: Date }>(
          `INSERT INTO cours (titre, description, id_enseignant, id_classe, id_matiere, statut)
           VALUES ($1, $2, $3, $4, $5, 'PUBLIE')
           RETURNING id_cours, date_creation`,
          [course.title, course.description, auth.id, course.classId, course.subjectId],
        )
        const courseId = courseResult.rows[0].id_cours

        for (const [index, lesson] of course.lessons.entries()) {
          let storageKey: string | null = null
          if (lesson.fileIndex !== null) {
            const file = files[lesson.fileIndex]
            const fileName = path.basename(file.originalname.replace(/\\/g, '/')).replace(/[\r\n\0]/g, '') || 'document.pdf'
            const content = await fs.readFile(file.path)
            storageKey = `courses/${courseId}/${randomUUID()}.pdf`
            await client.query(
              `INSERT INTO fichiers_stockes (cle_stockage, nom_fichier, type_mime, contenu, taille_octets)
               VALUES ($1, $2, $3, $4, $5)`,
              [storageKey, fileName, file.mimetype, content, content.byteLength],
            )
          }
          await client.query(
            `INSERT INTO lecons_cours (id_cours, titre, contenu, video_url, ordre, cle_fichier)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [courseId, lesson.title, lesson.content, lesson.videoUrl, index + 1, storageKey],
          )
        }
        await client.query('COMMIT')
        const courseContext = classSubjectResult.rows[0]
        return res.status(201).json({
          course: {
            id: courseId,
            title: course.title,
            description: course.description,
            classId: course.classId,
            level: courseContext.nom_classe,
            subjectId: course.subjectId,
            subject: courseContext.nom_matiere,
            teacher: [courseContext.prenom, courseContext.nom].filter(Boolean).join(' '),
            lessonCount: course.lessons.length,
            createdAt: courseResult.rows[0].date_creation,
          },
        })
      } catch (error) {
        if (client) {
          try {
            await client.query('ROLLBACK')
          } catch (rollbackError) {
            console.error('Erreur annulation de création de cours:', rollbackError)
          }
        }
        console.error('Erreur création de cours:', error)
        return res.status(500).json({ error: 'Impossible de publier le cours.' })
      } finally {
        if (client) client.release()
        await cleanupUploads(files)
      }
    },
  )
}
