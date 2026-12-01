BEGIN;

-- Preserve receipts, provider transactions, subscriptions and withdrawals.
-- Accounts and content with financial history must be archived instead of deleted.
ALTER TABLE paiements DROP CONSTRAINT paiements_id_sujet_fkey;
ALTER TABLE paiements ADD CONSTRAINT paiements_id_sujet_fkey
  FOREIGN KEY (id_sujet) REFERENCES sujets(id_sujet) ON DELETE RESTRICT NOT VALID;
ALTER TABLE paiements DROP CONSTRAINT paiements_id_utilisateur_fkey;
ALTER TABLE paiements ADD CONSTRAINT paiements_id_utilisateur_fkey
  FOREIGN KEY (id_utilisateur) REFERENCES utilisateurs(id_utilisateur) ON DELETE RESTRICT NOT VALID;

ALTER TABLE transactions DROP CONSTRAINT transactions_id_sujet_fkey;
ALTER TABLE transactions ADD CONSTRAINT transactions_id_sujet_fkey
  FOREIGN KEY (id_sujet) REFERENCES sujets(id_sujet) ON DELETE RESTRICT NOT VALID;
ALTER TABLE transactions DROP CONSTRAINT transactions_id_utilisateur_fkey;
ALTER TABLE transactions ADD CONSTRAINT transactions_id_utilisateur_fkey
  FOREIGN KEY (id_utilisateur) REFERENCES utilisateurs(id_utilisateur) ON DELETE RESTRICT NOT VALID;
ALTER TABLE transactions DROP CONSTRAINT transactions_id_etablissement_fkey;
ALTER TABLE transactions ADD CONSTRAINT transactions_id_etablissement_fkey
  FOREIGN KEY (id_etablissement) REFERENCES etablissements(id_etablissement) ON DELETE RESTRICT NOT VALID;

ALTER TABLE paiements_examens DROP CONSTRAINT paiements_examens_id_eleve_fkey;
ALTER TABLE paiements_examens ADD CONSTRAINT paiements_examens_id_eleve_fkey
  FOREIGN KEY (id_eleve) REFERENCES utilisateurs(id_utilisateur) ON DELETE RESTRICT NOT VALID;
ALTER TABLE paiements_examens DROP CONSTRAINT paiements_examens_id_enseignant_fkey;
ALTER TABLE paiements_examens ADD CONSTRAINT paiements_examens_id_enseignant_fkey
  FOREIGN KEY (id_enseignant) REFERENCES utilisateurs(id_utilisateur) ON DELETE RESTRICT NOT VALID;
ALTER TABLE paiements_examens DROP CONSTRAINT paiements_examens_id_examen_fkey;
ALTER TABLE paiements_examens ADD CONSTRAINT paiements_examens_id_examen_fkey
  FOREIGN KEY (id_examen) REFERENCES examens(id_examen) ON DELETE RESTRICT NOT VALID;

ALTER TABLE abonnements_enseignants DROP CONSTRAINT abonnements_enseignants_id_eleve_fkey;
ALTER TABLE abonnements_enseignants ADD CONSTRAINT abonnements_enseignants_id_eleve_fkey
  FOREIGN KEY (id_eleve) REFERENCES utilisateurs(id_utilisateur) ON DELETE RESTRICT NOT VALID;
ALTER TABLE abonnements_enseignants DROP CONSTRAINT abonnements_enseignants_id_enseignant_fkey;
ALTER TABLE abonnements_enseignants ADD CONSTRAINT abonnements_enseignants_id_enseignant_fkey
  FOREIGN KEY (id_enseignant) REFERENCES utilisateurs(id_utilisateur) ON DELETE RESTRICT NOT VALID;

ALTER TABLE school_subscription_payments DROP CONSTRAINT school_subscription_payments_id_etablissement_fkey;
ALTER TABLE school_subscription_payments ADD CONSTRAINT school_subscription_payments_id_etablissement_fkey
  FOREIGN KEY (id_etablissement) REFERENCES etablissements(id_etablissement) ON DELETE RESTRICT NOT VALID;
ALTER TABLE abonnements DROP CONSTRAINT abonnements_etablissement_fkey;
ALTER TABLE abonnements ADD CONSTRAINT abonnements_etablissement_fkey
  FOREIGN KEY (id_etablissement) REFERENCES etablissements(id_etablissement) ON DELETE RESTRICT NOT VALID;
ALTER TABLE retraits_enseignants DROP CONSTRAINT retraits_enseignants_id_enseignant_fkey;
ALTER TABLE retraits_enseignants ADD CONSTRAINT retraits_enseignants_id_enseignant_fkey
  FOREIGN KEY (id_enseignant) REFERENCES profils_enseignants(id_utilisateur) ON DELETE RESTRICT NOT VALID;

ALTER TABLE paiements VALIDATE CONSTRAINT paiements_id_sujet_fkey;
ALTER TABLE paiements VALIDATE CONSTRAINT paiements_id_utilisateur_fkey;
ALTER TABLE transactions VALIDATE CONSTRAINT transactions_id_sujet_fkey;
ALTER TABLE transactions VALIDATE CONSTRAINT transactions_id_utilisateur_fkey;
ALTER TABLE transactions VALIDATE CONSTRAINT transactions_id_etablissement_fkey;
ALTER TABLE paiements_examens VALIDATE CONSTRAINT paiements_examens_id_eleve_fkey;
ALTER TABLE paiements_examens VALIDATE CONSTRAINT paiements_examens_id_enseignant_fkey;
ALTER TABLE paiements_examens VALIDATE CONSTRAINT paiements_examens_id_examen_fkey;
ALTER TABLE abonnements_enseignants VALIDATE CONSTRAINT abonnements_enseignants_id_eleve_fkey;
ALTER TABLE abonnements_enseignants VALIDATE CONSTRAINT abonnements_enseignants_id_enseignant_fkey;
ALTER TABLE school_subscription_payments VALIDATE CONSTRAINT school_subscription_payments_id_etablissement_fkey;
ALTER TABLE abonnements VALIDATE CONSTRAINT abonnements_etablissement_fkey;
ALTER TABLE retraits_enseignants VALIDATE CONSTRAINT retraits_enseignants_id_enseignant_fkey;

COMMIT;
