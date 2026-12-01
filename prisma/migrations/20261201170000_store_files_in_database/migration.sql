CREATE TABLE IF NOT EXISTS public.fichiers_stockes (
  cle_stockage TEXT PRIMARY KEY,
  nom_fichier TEXT NOT NULL,
  type_mime TEXT NOT NULL DEFAULT 'application/octet-stream',
  contenu BYTEA NOT NULL,
  taille_octets BIGINT NOT NULL CHECK (taille_octets > 0),
  date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fichiers_stockes_date_creation
  ON public.fichiers_stockes (date_creation);
