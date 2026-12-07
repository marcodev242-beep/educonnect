import type pg from 'pg'

export const ensureCourseSchema = async (pool: pg.Pool): Promise<void> => {
  await pool.query(`
    CREATE SEQUENCE IF NOT EXISTS cours_id_seq;
    CREATE SEQUENCE IF NOT EXISTS lecons_cours_id_seq;

    CREATE TABLE IF NOT EXISTS cours (
      id_cours TEXT PRIMARY KEY DEFAULT ('CO' || lpad(nextval('cours_id_seq')::text, 9, '0')),
      titre TEXT NOT NULL CHECK (char_length(titre) BETWEEN 1 AND 160),
      description TEXT NOT NULL DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'PUBLIE' CHECK (statut IN ('PUBLIE', 'ARCHIVE')),
      date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      id_enseignant TEXT NOT NULL REFERENCES utilisateurs(id_utilisateur) ON DELETE CASCADE,
      id_classe TEXT NOT NULL REFERENCES niveaux(id_classe) ON DELETE CASCADE,
      id_matiere TEXT NOT NULL REFERENCES matieres(id_matiere) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lecons_cours (
      id_lecon TEXT PRIMARY KEY DEFAULT ('LE' || lpad(nextval('lecons_cours_id_seq')::text, 9, '0')),
      id_cours TEXT NOT NULL REFERENCES cours(id_cours) ON DELETE CASCADE,
      titre TEXT NOT NULL CHECK (char_length(titre) BETWEEN 1 AND 160),
      contenu TEXT NOT NULL DEFAULT '',
      video_url TEXT NOT NULL DEFAULT '',
      ordre INTEGER NOT NULL CHECK (ordre BETWEEN 1 AND 10),
      cle_fichier TEXT REFERENCES fichiers_stockes(cle_stockage) ON DELETE SET NULL,
      UNIQUE (id_cours, ordre)
    );

    CREATE INDEX IF NOT EXISTS idx_cours_catalogue
      ON cours (statut, id_classe, id_matiere, date_creation DESC);
    CREATE INDEX IF NOT EXISTS idx_cours_enseignant
      ON cours (id_enseignant, date_creation DESC);
    CREATE INDEX IF NOT EXISTS idx_lecons_cours_ordre
      ON lecons_cours (id_cours, ordre);
  `)
}
