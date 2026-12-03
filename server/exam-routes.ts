
import crypto from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import type pg from 'pg'
import { serverConfig } from './config.js'
import { upload } from './middleware/upload.js'
import {
  findYabisoStatus,
  getYabisoStatus,
  isFailedYabisoStatus,
  isSuccessfulYabisoStatus,
  requestYabisoPayment,
} from './services/yabiso-pay.js'

type SessionUser = {
  id: string
  role: 'student' | 'teacher' | 'school' | 'admin'
  schoolId?: string | null
}

export type ExamRouteDeps = {
  app: Express
  pool: pg.Pool
  requireAuth: (req: Request, res: Response, next: NextFunction) => unknown
  requireRole: (...roles: SessionUser['role'][]) => (req: Request, res: Response, next: NextFunction) => unknown
  normalizeText: (value: unknown) => string
  normalizePhone: (value: unknown) => string
  notifyGlobalCatalog?: () => void
}

type ExamRow = {
  id_examen: string
  titre: string
  description: string
  id_enseignant: string
  id_classe: string
  id_matiere: string
  prix_inscription: string
  duree_minutes: number
  date_debut: string
  date_fin: string
  places_max: number | null
  url_sujet: string
  statut: string
  date_creation: string
}

const PAYMENT_TIMEOUT_MS = 60_000

const buildReference = (prefix: string) =>
  `${prefix}${Date.now()}${crypto.randomBytes(4).toString('hex').toUpperCase()}`

const isPast = (value: string | Date) =>
  new Date(value).getTime() <= Date.now()

/**
 * Enregistre toutes les routes du parcours « examens test en ligne ».
 */
export const registerExamRoutes = (deps: ExamRouteDeps): void => {
  const {
    app,
    pool,
    requireAuth,
    requireRole,
    normalizeText,
    normalizePhone,
    notifyGlobalCatalog,
  } = deps

  const findExam = async (examId: string): Promise<ExamRow | null> => {
    if (!examId) return null

    const result = await pool.query(
      'SELECT * FROM examens WHERE id_examen = $1 LIMIT 1',
      [examId],
    )

    return (result.rows[0] as ExamRow | undefined) ?? null
  }

  const hasActiveSubscription = async (
    studentId: string,
    teacherId: string,
  ): Promise<boolean> => {
    const result = await pool.query(
      `SELECT 1
       FROM abonnements_enseignants
       WHERE id_eleve = $1
         AND id_enseignant = $2
         AND statut = 'ACTIVE'
         AND date_fin > NOW()
       LIMIT 1`,
      [studentId, teacherId],
    )

    return Boolean(result.rowCount)
  }

  const teacherOfExam = async (
    exam: ExamRow | null,
    teacherId: string,
  ) => Boolean(exam) && exam!.id_enseignant === teacherId

  // ---------------------------------------------------------------- catalogue

  app.get('/api/exams', async (req, res) => {
    try {
      const matiere = normalizeText(req.query.matiere)
      const classe = normalizeText(req.query.classe)
      const enseignant = normalizeText(req.query.enseignant)

      const result = await pool.query(
        `SELECT e.*, c.nom_classe, m.nom_matiere, u.nom, u.prenom, p.photo_url,
                (SELECT COUNT(*) FROM inscriptions_examens i
                 WHERE i.id_examen = e.id_examen) AS inscrits,
                (SELECT ROUND(AVG(a.etoiles)::numeric, 2)
                 FROM avis_enseignants a
                 WHERE a.id_enseignant = e.id_enseignant) AS note_enseignant,
                (SELECT COUNT(*) FROM avis_enseignants a
                 WHERE a.id_enseignant = e.id_enseignant) AS nombre_avis
         FROM examens e
         JOIN niveaux c ON c.id_classe = e.id_classe
         JOIN matieres m ON m.id_matiere = e.id_matiere
         JOIN utilisateurs u ON u.id_utilisateur = e.id_enseignant
         LEFT JOIN profils_enseignants p ON p.id_utilisateur = u.id_utilisateur
         WHERE e.statut = 'ANNOUNCE'
           AND e.date_debut > NOW()
           AND ($1 = '' OR m.nom_matiere = $1)
           AND ($2 = '' OR c.nom_classe = $2)
           AND ($3 = '' OR e.id_enseignant = $3)
         ORDER BY e.date_debut ASC
         LIMIT 100`,
        [matiere, classe, enseignant],
      )

      res.json({ exams: result.rows })
    } catch (error) {
      console.error('Erreur catalogue examens:', error)
      res.status(500).json({ error: 'Impossible de charger les examens' })
    }
  })

  app.get(
    '/api/exams/payments/:reference/status',
    requireAuth,
    requireRole('student'),
    async (req, res) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, proxy-revalidate',
      )

      const auth = (req as any).auth as SessionUser
      const reference = normalizeText(req.params.reference)

      try {
        const existing = await pool.query(
          `SELECT *
           FROM paiements_examens
           WHERE reference = $1 AND id_eleve = $2
           LIMIT 1`,
          [reference, auth.id],
        )

        if (!existing.rowCount) {
          return res.status(404).json({ error: 'Paiement introuvable' })
        }

        const payment = existing.rows[0]

        if (payment.statut !== 'PENDING') {
          return res.json({ status: payment.statut })
        }

        const initiatedAt = new Date(
          payment.date_initiation || payment.date_creation,
        ).getTime()

        if (
          Number.isFinite(initiatedAt) &&
          Date.now() - initiatedAt >= PAYMENT_TIMEOUT_MS
        ) {
          const expired = await pool.query(
            `UPDATE paiements_examens
             SET statut = 'FAILED', date_traitement = NOW()
             WHERE reference = $1 AND statut = 'PENDING'
             RETURNING statut`,
            [reference],
          )

          if (expired.rowCount) {
            return res.json({
              status: 'FAILED',
              message: 'Paiement non confirmé après une minute',
            })
          }

          const latest = await pool.query(
            'SELECT statut FROM paiements_examens WHERE reference = $1',
            [reference],
          )

          return res.json({
            status: latest.rows[0]?.statut || 'FAILED',
          })
        }

        const references = [
          ...new Set(
            [payment.reference, payment.reference_externe].filter(Boolean),
          ),
        ] as string[]

        let providerStatus: any
        let lastError: unknown

        for (const candidate of references) {
          try {
            providerStatus = await getYabisoStatus(candidate)
            lastError = undefined

            if (findYabisoStatus(providerStatus)) break
          } catch (error) {
            lastError = error
          }
        }

        if (!providerStatus && lastError) throw lastError

        const succeeded = isSuccessfulYabisoStatus(providerStatus)
        const failed = isFailedYabisoStatus(providerStatus)

        if (!succeeded && !failed) {
          return res.json({ status: 'PENDING' })
        }

        const client = await pool.connect()
        let finalStatus: string | false

        try {
          await client.query('BEGIN')

          finalStatus = await finalizeExamPayment(
            client,
            payment,
            succeeded,
            providerStatus?.IDTrans_Extern,
          )

          await client.query('COMMIT')
        } catch (error) {
          await client.query('ROLLBACK').catch(() => undefined)
          throw error
        } finally {
          client.release()
        }

        if (!finalStatus) {
          throw new Error(`Paiement introuvable (${reference})`)
        }

        return res.json({ status: finalStatus })
      } catch (error) {
        console.error('Erreur vérification paiement examen:', error)

        res.status(502).json({
          error: 'Impossible de vérifier le paiement pour le moment.',
        })
      }
    },
  )

  app.get('/api/exams/:examId', requireAuth, async (req, res) => {
    const auth = (req as any).auth as SessionUser

    try {
      const exam = await findExam(normalizeText(req.params.examId))

      if (!exam) {
        return res.status(404).json({ error: 'Examen introuvable' })
      }

      const [
        enrollment,
        grade,
        rating,
        subscription,
        teacher,
      ] = await Promise.all([
        pool.query(
          `SELECT *
           FROM inscriptions_examens
           WHERE id_examen = $1 AND id_eleve = $2
           LIMIT 1`,
          [exam.id_examen, auth.id],
        ),
        pool.query(
          `SELECT valeur, appreciation, url_corrige, statut
           FROM notes_examens
           WHERE id_examen = $1 AND id_eleve = $2
           LIMIT 1`,
          [exam.id_examen, auth.id],
        ),
        pool.query(
          `SELECT etoiles, commentaire
           FROM avis_enseignants
           WHERE id_examen = $1 AND id_eleve = $2
           LIMIT 1`,
          [exam.id_examen, auth.id],
        ),
        pool.query(
          `SELECT plan, date_fin
           FROM abonnements_enseignants
           WHERE id_eleve = $1
             AND id_enseignant = $2
             AND statut = 'ACTIVE'
             AND date_fin > NOW()
           ORDER BY date_fin DESC
           LIMIT 1`,
          [auth.id, exam.id_enseignant],
        ),
        pool.query(
          `SELECT ROUND(AVG(etoiles)::numeric, 2) AS moyenne, COUNT(*) AS total
           FROM avis_enseignants
           WHERE id_enseignant = $1`,
          [exam.id_enseignant],
        ),
      ])

      res.json({
        exam,
        enrollment: enrollment.rows[0] ?? null,
        grade: grade.rows[0] ?? null,
        rating: rating.rows[0] ?? null,
        subscription: subscription.rows[0] ?? null,
        teacherRating: {
          average: Number(teacher.rows[0]?.moyenne || 0),
          count: Number(teacher.rows[0]?.total || 0),
        },
      })
    } catch (error) {
      console.error('Erreur fiche examen:', error)
      res.status(500).json({ error: "Impossible de charger l'examen" })
    }
  })

  // ---------------------------------------------------------------- teacher

  // Charger les classes et matières disponibles pour les enseignants
  app.get(
    '/api/teacher/exams/options',
    requireAuth,
    requireRole('teacher'),
    async (_req, res) => {
      try {
        const result = await pool.query(
          `SELECT
             c.id_classe,
             c.nom_classe,
             c.cycle,
             m.id_matiere,
             m.nom_matiere
           FROM niveaux c
           JOIN classes_matieres cm
             ON cm.id_classe = c.id_classe
           JOIN matieres m
             ON m.id_matiere = cm.id_matiere
           ORDER BY c.nom_classe, m.nom_matiere`,
        )

        const classesMap = new Map<
          string,
          {
            id_classe: string
            nom_classe: string
            cycle: string | null
            matieres: {
              id_matiere: string
              nom_matiere: string
            }[]
          }
        >()

        for (const row of result.rows) {
          const classId = String(row.id_classe)

          if (!classesMap.has(classId)) {
            classesMap.set(classId, {
              id_classe: classId,
              nom_classe: row.nom_classe,
              cycle: row.cycle ?? null,
              matieres: [],
            })
          }

          classesMap.get(classId)!.matieres.push({
            id_matiere: String(row.id_matiere),
            nom_matiere: row.nom_matiere,
          })
        }

        return res.json({
          classes: Array.from(classesMap.values()),
        })
      } catch (error) {
        console.error('Erreur options examens enseignant:', error)

        return res.status(500).json({
          error: 'Impossible de charger les classes et matières.',
        })
      }
    },
  )

  // Créer un examen
  app.post(
    '/api/teacher/exams',
    requireAuth,
    requireRole('teacher'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const titre = normalizeText(req.body.title)
        const description = normalizeText(req.body.description)

        const classId = Number(req.body.classId)
        const subjectId = Number(req.body.subjectId)
        const duree = Number(req.body.durationMinutes)
        const prix = Number(req.body.price ?? 0)
        const startAt = new Date(req.body.startAt)

        if (!titre) {
          return res.status(400).json({
            error: 'Le titre de l’examen est obligatoire.',
          })
        }

        if (
          !Number.isSafeInteger(classId) ||
          classId <= 0 ||
          !Number.isSafeInteger(subjectId) ||
          subjectId <= 0
        ) {
          return res.status(400).json({
            error: 'Veuillez sélectionner une classe et une matière valides.',
          })
        }

        if (!Number.isFinite(duree) || duree < 15 || duree > 300) {
          return res.status(400).json({
            error: 'La durée doit être comprise entre 15 et 300 minutes.',
          })
        }

        if (!Number.isFinite(prix) || prix < 0) {
          return res.status(400).json({
            error: 'Le prix doit être un nombre positif ou égal à zéro.',
          })
        }

        if (description.length > 1000) {
          return res.status(400).json({
            error: 'La description ne doit pas dépasser 1000 caractères.',
          })
        }

        if (
          !Number.isFinite(startAt.getTime()) ||
          startAt.getTime() <= Date.now()
        ) {
          return res.status(400).json({
            error: 'La date de début doit être dans le futur.',
          })
        }

        let maxSeats: number | null = null

        if (
          req.body.maxSeats !== undefined &&
          req.body.maxSeats !== null &&
          req.body.maxSeats !== ''
        ) {
          maxSeats = Number(req.body.maxSeats)

          if (!Number.isSafeInteger(maxSeats) || maxSeats < 1) {
            return res.status(400).json({
              error: 'Le nombre de places doit être un entier supérieur à zéro.',
            })
          }
        }

        // Vérifier que la matière appartient bien à la classe sélectionnée
        const association = await pool.query(
          `SELECT 1
           FROM classes_matieres
           WHERE id_classe = $1
             AND id_matiere = $2
           LIMIT 1`,
          [classId, subjectId],
        )

        if (!association.rowCount) {
          return res.status(400).json({
            error: 'Cette matière n’est pas associée à la classe sélectionnée.',
          })
        }

        const endAt = new Date(
          startAt.getTime() + duree * 60_000,
        )

        const result = await pool.query(
          `INSERT INTO examens (
             titre,
             description,
             id_enseignant,
             id_classe,
             id_matiere,
             prix_inscription,
             duree_minutes,
             date_debut,
             date_fin,
             places_max,
             statut
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'ANNOUNCE')
           RETURNING *`,
          [
            titre,
            description,
            auth.id,
            classId,
            subjectId,
            prix,
            duree,
            startAt,
            endAt,
            maxSeats,
          ],
        )

        return res.status(201).json({
          message: 'Examen créé avec succès.',
          exam: result.rows[0],
        })
      } catch (error) {
        console.error('Erreur création examen:', error)

        return res.status(500).json({
          error: 'Impossible de créer l’examen.',
        })
      }
    },
  )

  app.patch(
    '/api/teacher/exams/:examId',
    requireAuth,
    requireRole('teacher'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const exam = await findExam(normalizeText(req.params.examId))

        if (!exam) {
          return res.status(404).json({ error: 'Examen introuvable' })
        }

        if (!(await teacherOfExam(exam, auth.id))) {
          return res.status(403).json({ error: 'Accès non autorisé' })
        }

        if (exam.statut !== 'ANNOUNCE') {
          return res.status(409).json({
            error: 'Seul un examen annoncé peut être modifié.',
          })
        }

        const statut = normalizeText(req.body.status)

        if (statut === 'EN_COURS') {
          await pool.query(
            `UPDATE examens
             SET statut = 'EN_COURS'
             WHERE id_examen = $1`,
            [exam.id_examen],
          )

          return res.json({ ok: true, statut: 'EN_COURS' })
        }

        if (statut === 'ANNULE') {
          await pool.query(
            `UPDATE examens
             SET statut = 'ANNULE'
             WHERE id_examen = $1`,
            [exam.id_examen],
          )

          await pool.query(
            `UPDATE inscriptions_examens
             SET statut = 'ANNULE'
             WHERE id_examen = $1 AND statut <> 'ANNULE'`,
            [exam.id_examen],
          )

          return res.json({ ok: true, statut })
        }

        const titre = normalizeText(req.body.title) || exam.titre
        const description = normalizeText(req.body.description)
        const prix = Number(req.body.price)
        const duree = Number(req.body.durationMinutes)

        const startAt = req.body.startAt
          ? new Date(normalizeText(req.body.startAt))
          : new Date(exam.date_debut)

        if (!Number.isFinite(startAt.getTime()) || startAt.getTime() <= Date.now()) {
          return res.status(400).json({
            error: 'La date de début doit être dans le futur.',
          })
        }

        const dureeFinale =
          Number.isFinite(duree) && duree >= 15 && duree <= 300
            ? duree
            : exam.duree_minutes

        const endAt = new Date(
          startAt.getTime() + dureeFinale * 60_000,
        )

        const result = await pool.query(
          `UPDATE examens
           SET titre = $1,
               description = $2,
               prix_inscription = $3,
               duree_minutes = $4,
               date_debut = $5,
               date_fin = $6
           WHERE id_examen = $7
           RETURNING *`,
          [
            titre,
            description || exam.description,
            Number.isFinite(prix) && prix >= 0
              ? prix
              : Number(exam.prix_inscription),
            dureeFinale,
            startAt,
            endAt,
            exam.id_examen,
          ],
        )

        res.json({ exam: result.rows[0] })
      } catch (error) {
        console.error('Erreur mise à jour examen:', error)
        res.status(500).json({
          error: "Impossible de mettre à jour l'examen",
        })
      }
    },
  )

  app.post(
    '/api/teacher/exams/:examId/launch',
    requireAuth,
    requireRole('teacher'),
    upload.single('file'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const exam = await findExam(normalizeText(req.params.examId))

        if (!exam) {
          return res.status(404).json({ error: 'Examen introuvable' })
        }

        if (!(await teacherOfExam(exam, auth.id))) {
          return res.status(403).json({ error: 'Accès non autorisé' })
        }

        if (exam.statut !== 'ANNOUNCE') {
          return res.status(409).json({
            error: 'Examen déjà lancé ou clos',
          })
        }

        if (!req.file) {
          return res.status(400).json({
            error: "Le sujet de l'examen est requis (PDF ou image).",
          })
        }

        const result = await pool.query(
          `UPDATE examens
           SET statut = 'EN_COURS', url_sujet = $1
           WHERE id_examen = $2
           RETURNING *`,
          [req.file.path, exam.id_examen],
        )

        res.json({ exam: result.rows[0] })
      } catch (error) {
        console.error('Erreur lancement examen:', error)
        res.status(500).json({
          error: "Impossible de lancer l'examen",
        })
      }
    },
  )

  // -------------------------------------------------------------- enrollment

  app.post(
    '/api/exams/:examId/enroll',
    requireAuth,
    requireRole('student'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const exam = await findExam(normalizeText(req.params.examId))

        if (!exam) {
          return res.status(404).json({ error: 'Examen introuvable' })
        }

        if (exam.statut !== 'ANNOUNCE') {
          return res.status(409).json({
            error: 'Les inscriptions sont closes.',
          })
        }

        if (isPast(exam.date_debut)) {
          return res.status(409).json({
            error: 'Cet examen a déjà commencé.',
          })
        }

        const existing = await pool.query(
          `SELECT *
           FROM inscriptions_examens
           WHERE id_examen = $1 AND id_eleve = $2
           LIMIT 1`,
          [exam.id_examen, auth.id],
        )

        if (existing.rowCount) {
          return res.status(409).json({
            error: 'Vous êtes déjà inscrit à cet examen.',
            enrollment: existing.rows[0],
          })
        }

        if (exam.places_max) {
          const count = await pool.query(
            `SELECT COUNT(*)::int AS total
             FROM inscriptions_examens
             WHERE id_examen = $1 AND statut <> 'ANNULE'`,
            [exam.id_examen],
          )

          if (Number(count.rows[0].total) >= Number(exam.places_max)) {
            return res.status(409).json({
              error: 'Cet examen est complet.',
            })
          }
        }

        const subscribed = await hasActiveSubscription(
          auth.id,
          exam.id_enseignant,
        )

        const montant = subscribed
          ? 0
          : Number(exam.prix_inscription)

        const statut = montant === 0
          ? 'GRATUIT_ABONNEMENT'
          : 'EN_ATTENTE_PAIEMENT'

        const enrollment = await pool.query(
          `INSERT INTO inscriptions_examens (
             id_examen,
             id_eleve,
             statut,
             reference_paiement
           )
           VALUES ($1, $2, $3, NULL)
           RETURNING *`,
          [exam.id_examen, auth.id, statut],
        )

        res.status(201).json({
          enrollment: enrollment.rows[0],
          requiresPayment: montant > 0,
          amount: montant,
          viaSubscription: subscribed,
        })
      } catch (error) {
        console.error('Erreur inscription examen:', error)
        res.status(500).json({ error: 'Inscription impossible' })
      }
    },
  )

  app.post(
    '/api/exams/:examId/payments/initiate',
    requireAuth,
    requireRole('student'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser
      const phone = normalizePhone(req.body.phone)
      const reference = buildReference('EXA')

      if (!phone) {
        return res.status(400).json({
          error: 'Un numéro Airtel Money est requis.',
        })
      }

      try {
        const exam = await findExam(normalizeText(req.params.examId))

        if (!exam) {
          return res.status(404).json({ error: 'Examen introuvable' })
        }

        const montant = Number(exam.prix_inscription)

        if (!Number.isFinite(montant) || montant <= 0) {
          return res.status(400).json({
            error: 'Cet examen ne requiert pas de paiement.',
          })
        }

        const enrollment = await pool.query(
          `SELECT statut
           FROM inscriptions_examens
           WHERE id_examen = $1 AND id_eleve = $2
           LIMIT 1`,
          [exam.id_examen, auth.id],
        )

        if (!enrollment.rowCount) {
          return res.status(403).json({
            error: 'Inscrivez-vous avant de payer.',
          })
        }

        if (
          ['PAYE', 'GRATUIT_ABONNEMENT'].includes(
            enrollment.rows[0].statut,
          )
        ) {
          return res.status(409).json({
            error: 'Inscription déjà réglée.',
          })
        }

        await pool.query(
          `INSERT INTO paiements_examens (
             reference,
             type_paiement,
             id_examen,
             id_eleve,
             id_enseignant,
             montant
           )
           VALUES ($1, 'INSCRIPTION', $2, $3, $4, $5)`,
          [
            reference,
            exam.id_examen,
            auth.id,
            exam.id_enseignant,
            montant,
          ],
        )

        const externalReference = await requestYabisoPayment(
          reference,
          reference,
          montant,
          phone,
          'airtel',
        )

        await pool.query(
          `UPDATE paiements_examens
           SET reference_externe = $1, date_initiation = NOW()
           WHERE reference = $2`,
          [externalReference, reference],
        )

        await pool.query(
          `UPDATE inscriptions_examens
           SET reference_paiement = $1
           WHERE id_examen = $2 AND id_eleve = $3`,
          [reference, exam.id_examen, auth.id],
        )

        res.status(202).json({
          payment: {
            reference,
            status: 'PENDING',
            amount: montant,
          },
        })
      } catch (error) {
        await pool.query(
          `UPDATE paiements_examens
           SET statut = 'FAILED'
           WHERE reference = $1`,
          [reference],
        ).catch(() => undefined)

        console.error('Erreur initiation paiement examen:', error)

        res.status(502).json({
          error: "Le paiement n'a pas pu être lancé. Réessayez.",
        })
      }
    },
  )

  // ------------------------------------------------------------- submissions

  app.post(
    '/api/exams/:examId/submissions',
    requireAuth,
    requireRole('student'),
    upload.array('files', 5),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const exam = await findExam(normalizeText(req.params.examId))

        if (!exam) {
          return res.status(404).json({ error: 'Examen introuvable' })
        }

        const enrollment = await pool.query(
          `SELECT 1
           FROM inscriptions_examens
           WHERE id_examen = $1
             AND id_eleve = $2
             AND statut IN ('PAYE', 'GRATUIT_ABONNEMENT')
           LIMIT 1`,
          [exam.id_examen, auth.id],
        )

        if (!enrollment.rowCount) {
          return res.status(403).json({
            error: 'Inscription réglée requise.',
          })
        }

        if (exam.statut !== 'EN_COURS') {
          return res.status(409).json({
            error: "L'examen n'est pas en cours.",
          })
        }

        if (isPast(exam.date_fin)) {
          return res.status(409).json({
            error: 'Délai de dépôt dépassé.',
          })
        }

        const files = (req.files as Express.Multer.File[] | undefined) ?? []

        if (files.length === 0) {
          return res.status(400).json({
            error: 'Au moins un fichier est requis.',
          })
        }

        const inserted: any[] = []

        for (const file of files) {
          const row = await pool.query(
            `INSERT INTO copies_examens (
               id_examen,
               id_eleve,
               url_fichier,
               type_fichier,
               nom_fichier
             )
             VALUES ($1,$2,$3,$4,$5)
             RETURNING *`,
            [
              exam.id_examen,
              auth.id,
              file.path,
              file.mimetype,
              file.originalname,
            ],
          )

          inserted.push(row.rows[0])
        }

        res.status(201).json({ submissions: inserted })
      } catch (error) {
        console.error('Erreur dépôt copie:', error)
        res.status(500).json({
          error: "Impossible d'envoyer la copie",
        })
      }
    },
  )

  app.get(
    '/api/exams/:examId/submissions',
    requireAuth,
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const exam = await findExam(normalizeText(req.params.examId))

        if (!exam) {
          return res.status(404).json({ error: 'Examen introuvable' })
        }

        const isOwner = exam.id_enseignant === auth.id

        if (!isOwner && auth.role !== 'student') {
          return res.status(403).json({ error: 'Accès non autorisé' })
        }

        const result = await pool.query(
          `SELECT cp.*, u.nom, u.prenom,
                  n.valeur AS note,
                  n.appreciation,
                  n.url_corrige
           FROM copies_examens cp
           JOIN utilisateurs u ON u.id_utilisateur = cp.id_eleve
           LEFT JOIN notes_examens n
             ON n.id_examen = cp.id_examen
             AND n.id_eleve = cp.id_eleve
           WHERE cp.id_examen = $1
             ${isOwner ? '' : 'AND cp.id_eleve = $2'}
           ORDER BY cp.date_depot ASC`,
          isOwner
            ? [exam.id_examen]
            : [exam.id_examen, auth.id],
        )

        res.json({ submissions: result.rows })
      } catch (error) {
        console.error('Erreur lecture copies:', error)
        res.status(500).json({
          error: 'Impossible de charger les copies',
        })
      }
    },
  )

  app.patch(
    '/api/teacher/exams/:examId/submissions/:studentId',
    requireAuth,
    requireRole('teacher'),
    upload.single('file'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const exam = await findExam(normalizeText(req.params.examId))

        if (!exam) {
          return res.status(404).json({ error: 'Examen introuvable' })
        }

        if (!(await teacherOfExam(exam, auth.id))) {
          return res.status(403).json({ error: 'Accès non autorisé' })
        }

        const studentId = normalizeText(req.params.studentId)
        const valeur = Number(req.body.grade)

        if (!Number.isFinite(valeur) || valeur < 0 || valeur > 20) {
          return res.status(400).json({
            error: 'La note doit être comprise entre 0 et 20.',
          })
        }

        const corrige =
          req.file?.path || normalizeText(req.body.correctionUrl)

        const result = await pool.query(
          `INSERT INTO notes_examens (
             id_examen,
             id_eleve,
             valeur,
             appreciation,
             url_corrige,
             statut
           )
           VALUES ($1,$2,$3,$4,$5,'PUBLIE')
           ON CONFLICT (id_examen, id_eleve)
           DO UPDATE SET
             valeur = EXCLUDED.valeur,
             appreciation = EXCLUDED.appreciation,
             url_corrige = COALESCE(
               NULLIF(EXCLUDED.url_corrige,''),
               notes_examens.url_corrige
             ),
             statut = 'PUBLIE',
             date_correction = NOW()
           RETURNING *`,
          [
            exam.id_examen,
            studentId,
            valeur,
            normalizeText(req.body.appreciation),
            corrige || '',
          ],
        )

        res.json({ grade: result.rows[0] })
      } catch (error) {
        console.error('Erreur correction examen:', error)
        res.status(500).json({
          error: "Impossible d'enregistrer la note",
        })
      }
    },
  )

  // ------------------------------------------------------------- dashboards

  app.get(
    '/api/student/exams',
    requireAuth,
    requireRole('student'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const result = await pool.query(
          `SELECT e.*,
                  i.statut AS statut_inscription,
                  i.id_inscription,
                  i.reference_paiement,
                  c.nom_classe,
                  m.nom_matiere,
                  u.nom,
                  u.prenom,
                  n.valeur AS note,
                  n.appreciation,
                  n.url_corrige,
                  (SELECT COUNT(*) FROM copies_examens cp
                   WHERE cp.id_examen = e.id_examen
                     AND cp.id_eleve = i.id_eleve) AS copies_deposees,
                  (SELECT etoiles FROM avis_enseignants a
                   WHERE a.id_examen = e.id_examen
                     AND a.id_eleve = i.id_eleve) AS mon_avis
           FROM inscriptions_examens i
           JOIN examens e ON e.id_examen = i.id_examen
           JOIN niveaux c ON c.id_classe = e.id_classe
           JOIN matieres m ON m.id_matiere = e.id_matiere
           JOIN utilisateurs u ON u.id_utilisateur = e.id_enseignant
           LEFT JOIN notes_examens n
             ON n.id_examen = e.id_examen
             AND n.id_eleve = i.id_eleve
           WHERE i.id_eleve = $1
           ORDER BY e.date_debut DESC
           LIMIT 100`,
          [auth.id],
        )

        res.json({ exams: result.rows })
      } catch (error) {
        console.error('Erreur examens élève:', error)
        res.status(500).json({
          error: 'Impossible de charger vos examens',
        })
      }
    },
  )

  app.get(
    '/api/teacher/exams',
    requireAuth,
    requireRole('teacher'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const result = await pool.query(
          `SELECT e.*,
                  c.nom_classe,
                  m.nom_matiere,
                  (SELECT COUNT(*) FROM inscriptions_examens i
                   WHERE i.id_examen = e.id_examen) AS inscrits,
                  (SELECT COUNT(DISTINCT cp.id_eleve) FROM copies_examens cp
                   WHERE cp.id_examen = e.id_examen) AS copies_recues,
                  (SELECT COUNT(DISTINCT cp.id_eleve) FROM copies_examens cp
                   WHERE cp.id_examen = e.id_examen
                     AND NOT EXISTS (
                       SELECT 1 FROM notes_examens n
                       WHERE n.id_examen = cp.id_examen
                         AND n.id_eleve = cp.id_eleve
                     )) AS copies_a_corriger
           FROM examens e
           JOIN niveaux c ON c.id_classe = e.id_classe
           JOIN matieres m ON m.id_matiere = e.id_matiere
           WHERE e.id_enseignant = $1
           ORDER BY e.date_debut DESC
           LIMIT 100`,
          [auth.id],
        )

        res.json({ exams: result.rows })
      } catch (error) {
        console.error('Erreur examens enseignant:', error)
        res.status(500).json({
          error: 'Impossible de charger vos examens',
        })
      }
    },
  )

  // ---------------------------------------------------------------- ratings

  app.post(
    '/api/exams/:examId/rating',
    requireAuth,
    requireRole('student'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser

      try {
        const exam = await findExam(normalizeText(req.params.examId))

        if (!exam) {
          return res.status(404).json({ error: 'Examen introuvable' })
        }

        const graded = await pool.query(
          `SELECT 1
           FROM notes_examens
           WHERE id_examen = $1
             AND id_eleve = $2
             AND statut = 'PUBLIE'
           LIMIT 1`,
          [exam.id_examen, auth.id],
        )

        if (!graded.rowCount) {
          return res.status(403).json({
            error: "Votre copie doit être corrigée avant de noter l'enseignant.",
          })
        }

        const etoiles = Number(req.body.stars)

        if (!Number.isInteger(etoiles) || etoiles < 1 || etoiles > 5) {
          return res.status(400).json({
            error: 'La note doit être comprise entre 1 et 5 étoiles.',
          })
        }

        const result = await pool.query(
          `INSERT INTO avis_enseignants (
             id_enseignant,
             id_eleve,
             id_examen,
             etoiles,
             commentaire
           )
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (id_examen, id_eleve)
           DO UPDATE SET
             etoiles = EXCLUDED.etoiles,
             commentaire = EXCLUDED.commentaire
           RETURNING *`,
          [
            exam.id_enseignant,
            auth.id,
            exam.id_examen,
            etoiles,
            normalizeText(req.body.comment).slice(0, 500),
          ],
        )

        if (notifyGlobalCatalog) notifyGlobalCatalog()

        res.status(201).json({ rating: result.rows[0] })
      } catch (error) {
        console.error('Erreur notation enseignant:', error)
        res.status(500).json({
          error: "Impossible d'enregistrer votre avis",
        })
      }
    },
  )

  app.get('/api/teachers/:teacherId/ratings', async (req, res) => {
    try {
      const teacherId = normalizeText(req.params.teacherId)

      const [summary, latest] = await Promise.all([
        pool.query(
          `SELECT ROUND(AVG(etoiles)::numeric, 2) AS moyenne,
                  COUNT(*) AS total
           FROM avis_enseignants
           WHERE id_enseignant = $1`,
          [teacherId],
        ),
        pool.query(
          `SELECT a.etoiles, a.commentaire, a.date_avis, u.prenom, u.nom
           FROM avis_enseignants a
           JOIN utilisateurs u ON u.id_utilisateur = a.id_eleve
           WHERE a.id_enseignant = $1
           ORDER BY a.date_avis DESC
           LIMIT 10`,
          [teacherId],
        ),
      ])

      res.json({
        average: Number(summary.rows[0]?.moyenne || 0),
        count: Number(summary.rows[0]?.total || 0),
        ratings: latest.rows,
      })
    } catch (error) {
      console.error('Erreur avis enseignant:', error)
      res.status(500).json({
        error: 'Impossible de charger les avis',
      })
    }
  })

  // ------------------------------------------------------ teacher subscription

  app.get(
    '/api/students/teacher-subscriptions/:teacherId',
    requireAuth,
    requireRole('student'),
    async (req, res) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, proxy-revalidate',
      )

      const auth = (req as any).auth as SessionUser

      try {
        const result = await pool.query(
          `SELECT plan, date_debut, date_fin, montant, statut
           FROM abonnements_enseignants
           WHERE id_eleve = $1
             AND id_enseignant = $2
             AND statut = 'ACTIVE'
             AND date_fin > NOW()
           ORDER BY date_fin DESC
           LIMIT 1`,
          [auth.id, normalizeText(req.params.teacherId)],
        )

        res.json({
          subscription: result.rows[0] ?? null,
          monthlyPrice: serverConfig.teacherSubscriptionPrice,
        })
      } catch (error) {
        console.error('Erreur abonnement enseignant:', error)
        res.status(500).json({
          error: "Impossible de charger l'abonnement",
        })
      }
    },
  )

  app.post(
    '/api/students/teacher-subscriptions/:teacherId',
    requireAuth,
    requireRole('student'),
    async (req, res) => {
      const auth = (req as any).auth as SessionUser
      const teacherId = normalizeText(req.params.teacherId)
      const phone = normalizePhone(req.body.phone)
      const price = serverConfig.teacherSubscriptionPrice

      if (!phone) {
        return res.status(400).json({
          error: 'Un numéro Airtel Money est requis.',
        })
      }

      if (!Number.isFinite(price) || price <= 0) {
        return res.status(503).json({
          error: "Tarif d'abonnement enseignant non configuré.",
        })
      }

      const reference = buildReference('SUBE')

      try {
        const teacher = await pool.query(
          `SELECT 1
           FROM utilisateurs
           WHERE id_utilisateur = $1
             AND lower(role) LIKE 'enseign%'
           LIMIT 1`,
          [teacherId],
        )

        if (!teacher.rowCount) {
          return res.status(404).json({
            error: 'Enseignant introuvable',
          })
        }

        if (await hasActiveSubscription(auth.id, teacherId)) {
          return res.status(409).json({
            error: 'Abonnement déjà actif.',
          })
        }

        await pool.query(
          `INSERT INTO paiements_examens (
             reference,
             type_paiement,
             id_eleve,
             id_enseignant,
             montant
           )
           VALUES ($1, 'ABONNEMENT_ENSEIGNANT', $2, $3, $4)`,
          [reference, auth.id, teacherId, price],
        )

        const externalReference = await requestYabisoPayment(
          reference,
          reference,
          price,
          phone,
          'airtel',
        )

        await pool.query(
          `UPDATE paiements_examens
           SET reference_externe = $1, date_initiation = NOW()
           WHERE reference = $2`,
          [externalReference, reference],
        )

        res.status(202).json({
          payment: {
            reference,
            status: 'PENDING',
            amount: price,
          },
        })
      } catch (error) {
        await pool.query(
          `UPDATE paiements_examens
           SET statut = 'FAILED'
           WHERE reference = $1`,
          [reference],
        ).catch(() => undefined)

        console.error('Erreur initiation abonnement enseignant:', error)

        res.status(502).json({
          error: "Le paiement de l'abonnement n'a pas pu être lancé. Réessayez.",
        })
      }
    },
  )
}

/**
 * Finalise un paiement d'examen de façon transactionnelle et idempotente.
 */
export const finalizeExamPayment = async (
  client: pg.PoolClient,
  payment: any,
  succeeded: boolean,
  operatorReference?: string | null,
): Promise<string | false> => {
  const updated = await client.query(
    `UPDATE paiements_examens
     SET statut = $1,
         reference_externe = COALESCE(reference_externe, $2),
         date_traitement = NOW()
     WHERE reference = $3
       AND statut = 'PENDING'
     RETURNING *`,
    [
      succeeded ? 'SUCCESS' : 'FAILED',
      operatorReference ?? null,
      payment.reference,
    ],
  )

  if (!updated.rowCount) {
    const current = await client.query(
      'SELECT statut FROM paiements_examens WHERE reference = $1',
      [payment.reference],
    )

    return current.rows[0]?.statut ?? false
  }

  if (!succeeded) return 'FAILED'

  if (payment.type_paiement === 'INSCRIPTION') {
    await client.query(
      `UPDATE inscriptions_examens
       SET statut = 'PAYE'
       WHERE id_examen = $1
         AND id_eleve = $2
         AND statut = 'EN_ATTENTE_PAIEMENT'`,
      [payment.id_examen, payment.id_eleve],
    )
  } else if (payment.type_paiement === 'ABONNEMENT_ENSEIGNANT') {
    const debut = new Date()
    const fin = new Date(
      debut.getTime() + 30 * 24 * 60 * 60 * 1000,
    )

    await client.query(
      `INSERT INTO abonnements_enseignants (
         id_eleve,
         id_enseignant,
         plan,
         date_debut,
         date_fin,
         montant,
         statut
       )
       VALUES ($1, $2, 'Mensuel', $3, $4, $5, 'ACTIVE')`,
      [
        payment.id_eleve,
        payment.id_enseignant,
        debut,
        fin,
        payment.montant,
      ],
    )
  }

  return 'SUCCESS'
}
