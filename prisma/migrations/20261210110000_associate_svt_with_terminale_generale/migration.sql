BEGIN;

DO $migration$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM niveaux WHERE id_classe = 'terminale_generale') THEN
    RAISE EXCEPTION 'Niveau terminale_generale introuvable';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM matieres WHERE id_matiere = 'svt') THEN
    RAISE EXCEPTION 'Matière svt introuvable';
  END IF;

  INSERT INTO classes_matieres (id_classe, id_matiere)
  VALUES ('terminale_generale', 'svt')
  ON CONFLICT (id_classe, id_matiere) DO NOTHING;
END;
$migration$;

COMMIT;
