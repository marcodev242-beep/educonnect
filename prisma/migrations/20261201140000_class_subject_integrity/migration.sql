BEGIN;

-- L'audit du 1 décembre 2026 a trouvé 0 association configurée, mais 16 examens
-- et 8 sujets. Préserve d'abord chaque couple déjà utilisé comme association valide.
INSERT INTO classes_matieres (id_classe, id_matiere)
SELECT id_classe, id_matiere
FROM (
  SELECT id_classe, id_matiere FROM sujets
  UNION
  SELECT id_classe, id_matiere FROM examens
) AS couples_utilises
ON CONFLICT (id_classe, id_matiere) DO NOTHING;

ALTER TABLE examens DROP CONSTRAINT IF EXISTS examens_id_classe_fkey;
ALTER TABLE examens DROP CONSTRAINT IF EXISTS examens_id_matiere_fkey;
ALTER TABLE sujets DROP CONSTRAINT IF EXISTS sujets_id_classe_fkey;
ALTER TABLE sujets DROP CONSTRAINT IF EXISTS sujets_id_matiere_fkey;

ALTER TABLE examens
  ADD CONSTRAINT examens_classe_matiere_fk
  FOREIGN KEY (id_classe, id_matiere)
  REFERENCES classes_matieres (id_classe, id_matiere)
  ON UPDATE CASCADE ON DELETE RESTRICT NOT VALID;
ALTER TABLE sujets
  ADD CONSTRAINT sujets_classe_matiere_fk
  FOREIGN KEY (id_classe, id_matiere)
  REFERENCES classes_matieres (id_classe, id_matiere)
  ON UPDATE CASCADE ON DELETE RESTRICT NOT VALID;

ALTER TABLE examens VALIDATE CONSTRAINT examens_classe_matiere_fk;
ALTER TABLE sujets VALIDATE CONSTRAINT sujets_classe_matiere_fk;

CREATE INDEX IF NOT EXISTS idx_examens_classe_matiere ON examens (id_classe, id_matiere);
CREATE INDEX IF NOT EXISTS idx_sujets_classe_matiere ON sujets (id_classe, id_matiere);

COMMIT;
