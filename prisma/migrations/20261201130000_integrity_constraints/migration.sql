BEGIN;

-- Les contrôles en lecture seule du 1 décembre 2026 n'ont trouvé
-- aucun montant nul/négatif dans ces tables ni de rattachement scolaire orphelin.
ALTER TABLE transactions
  ADD CONSTRAINT transactions_montant_positive CHECK (montant > 0) NOT VALID;
ALTER TABLE paiements
  ADD CONSTRAINT paiements_montant_positive CHECK (montant > 0) NOT VALID;
ALTER TABLE paiements_examens
  ADD CONSTRAINT paiements_examens_montant_positive CHECK (montant > 0) NOT VALID;
ALTER TABLE school_subscription_payments
  ADD CONSTRAINT school_subscription_payments_montant_positive CHECK (montant > 0) NOT VALID;
ALTER TABLE school_subscription_payments
  ADD CONSTRAINT school_subscription_payments_statut_check
  CHECK (statut IN ('PENDING', 'SUCCESS', 'FAILED')) NOT VALID;

ALTER TABLE enseignant_etablissements
  ADD CONSTRAINT enseignant_etablissements_enseignant_fk
  FOREIGN KEY (id_enseignant) REFERENCES utilisateurs(id_utilisateur)
  ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;
ALTER TABLE enseignant_etablissements
  ADD CONSTRAINT enseignant_etablissements_etablissement_fk
  FOREIGN KEY (id_etablissement) REFERENCES etablissements(id_etablissement)
  ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;

ALTER TABLE transactions VALIDATE CONSTRAINT transactions_montant_positive;
ALTER TABLE paiements VALIDATE CONSTRAINT paiements_montant_positive;
ALTER TABLE paiements_examens VALIDATE CONSTRAINT paiements_examens_montant_positive;
ALTER TABLE school_subscription_payments VALIDATE CONSTRAINT school_subscription_payments_montant_positive;
ALTER TABLE school_subscription_payments VALIDATE CONSTRAINT school_subscription_payments_statut_check;
ALTER TABLE enseignant_etablissements VALIDATE CONSTRAINT enseignant_etablissements_enseignant_fk;
ALTER TABLE enseignant_etablissements VALIDATE CONSTRAINT enseignant_etablissements_etablissement_fk;

COMMIT;
