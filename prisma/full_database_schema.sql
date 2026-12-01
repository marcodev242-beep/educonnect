--
-- PostgreSQL database dump
--

\restrict Yw00GdflgmRynhUbmgbRtqT8eqRSSrfV8qfMmYDNmCBQaGopeYjCWSFaiaBOyn1

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: generate_class_reference_code(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_class_reference_code() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF coalesce(NEW.code_classe, '') = '' THEN
    NEW.code_classe := trim(both '-' FROM regexp_replace(upper(coalesce(NEW.nom_classe, '')), '[^A-Z0-9]+', '-', 'g'));
    IF NEW.code_classe = '' THEN
      NEW.code_classe := 'CL-' || regexp_replace(upper(NEW.id_classe), '[^A-Z0-9]+', '', 'g');
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('classe:' || NEW.code_classe));
    IF EXISTS (SELECT 1 FROM niveaux WHERE code_classe = NEW.code_classe) THEN
      NEW.code_classe := NEW.code_classe || '-' || regexp_replace(upper(NEW.id_classe), '[^A-Z0-9]+', '', 'g');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: generate_matiere_reference_code(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_matiere_reference_code() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF coalesce(NEW.code_matiere, '') = '' THEN
    NEW.code_matiere := trim(both '-' FROM regexp_replace(upper(coalesce(NEW.nom_matiere, '')), '[^A-Z0-9]+', '-', 'g'));
    IF NEW.code_matiere = '' THEN
      NEW.code_matiere := 'MAT-' || regexp_replace(upper(NEW.id_matiere), '[^A-Z0-9]+', '', 'g');
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('matiere:' || NEW.code_matiere));
    IF EXISTS (SELECT 1 FROM matieres WHERE code_matiere = NEW.code_matiere) THEN
      NEW.code_matiere := NEW.code_matiere || '-' || regexp_replace(upper(NEW.id_matiere), '[^A-Z0-9]+', '', 'g');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: generate_subject_reference(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_subject_reference() RETURNS trigger
    LANGUAGE plpgsql
    AS $_$
DECLARE
  reference_prefix TEXT;
  next_number BIGINT;
BEGIN
  SELECT n.code_classe || '-' || m.code_matiere
  INTO reference_prefix
  FROM niveaux n CROSS JOIN matieres m
  WHERE n.id_classe = NEW.id_classe AND m.id_matiere = NEW.id_matiere;

  IF reference_prefix IS NULL THEN
    RAISE EXCEPTION 'Niveau ou matière introuvable pour le sujet';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(reference_prefix));
  SELECT coalesce(max(substring(reference_sujet FROM '([0-9]+)$')::BIGINT), 0) + 1
  INTO next_number
  FROM sujets
  WHERE reference_sujet LIKE reference_prefix || '-%'
    AND reference_sujet ~ '-[0-9]+$';

  NEW.reference_sujet := reference_prefix || '-' ||
    lpad(next_number::text, greatest(5, length(next_number::text)), '0');
  RETURN NEW;
END;
$_$;


--
-- Name: register_business_reference(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_business_reference(reference_type text, reference_value text) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF coalesce(reference_value, '') = '' THEN
    RETURN;
  END IF;
  INSERT INTO reference (type_reference, valeur)
  VALUES (reference_type, reference_value)
  ON CONFLICT (type_reference, valeur) DO NOTHING;
END;
$$;


--
-- Name: register_payment_reference(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_payment_reference() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  PERFORM register_business_reference('paiement', NEW.reference);
  PERFORM register_business_reference('achat', NEW.numero_achat);
  RETURN NEW;
END;
$$;


--
-- Name: register_school_payment_references(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_school_payment_references() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  PERFORM register_business_reference('abonnement_interne', NEW.reference);
  PERFORM register_business_reference('abonnement_externe', NEW.reference_externe);
  RETURN NEW;
END;
$$;


--
-- Name: register_subject_reference(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_subject_reference() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  PERFORM register_business_reference('sujet', NEW.reference_sujet);
  RETURN NEW;
END;
$$;


--
-- Name: register_transaction_references(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_transaction_references() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  PERFORM register_business_reference('transaction_interne', NEW.ref_interne);
  PERFORM register_business_reference('transaction_externe', NEW.ref_externe);
  PERFORM register_business_reference('transaction_groupe', NEW.reference_groupe);
  PERFORM register_business_reference('transaction_operateur', NEW.ref_operateur);
  PERFORM register_business_reference('transaction_sujet', NEW.reference_sujet);
  RETURN NEW;
END;
$$;


--
-- Name: set_transaction_subject_reference(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_transaction_subject_reference() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  SELECT s.reference_sujet INTO NEW.reference_sujet
  FROM sujets s WHERE s.id_sujet = NEW.id_sujet;
  IF NEW.reference_sujet IS NULL THEN
    RAISE EXCEPTION 'Sujet introuvable pour la transaction %', NEW.id_transaction;
  END IF;
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


--
-- Name: abonnements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.abonnements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: abonnements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.abonnements (
    id_abonnement text DEFAULT ('AB'::text || lpad((nextval('public.abonnements_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    id_etablissement text NOT NULL,
    plan text DEFAULT 'Mensuel'::text NOT NULL,
    date_debut timestamp with time zone NOT NULL,
    date_fin timestamp with time zone NOT NULL,
    fuseau_horaire text DEFAULT 'Africa/Brazzaville'::text NOT NULL,
    statut text DEFAULT 'ACTIVE'::text NOT NULL,
    date_creation timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: abonnements_enseignants_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.abonnements_enseignants_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: abonnements_enseignants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.abonnements_enseignants (
    id_abonnement text DEFAULT ('AE'::text || lpad((nextval('public.abonnements_enseignants_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    id_eleve text NOT NULL,
    id_enseignant text NOT NULL,
    plan text DEFAULT 'Mensuel'::text NOT NULL,
    date_debut timestamp with time zone NOT NULL,
    date_fin timestamp with time zone NOT NULL,
    montant numeric(10,2) DEFAULT 0 NOT NULL,
    statut text DEFAULT 'ACTIVE'::text NOT NULL,
    date_creation timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT abonnements_enseignants_statut_check CHECK ((statut = ANY (ARRAY['ACTIVE'::text, 'EXPIRE'::text, 'ANNULE'::text])))
);


--
-- Name: avis_enseignants_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.avis_enseignants_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: avis_enseignants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.avis_enseignants (
    id_avis text DEFAULT ('AV'::text || lpad((nextval('public.avis_enseignants_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    id_enseignant text NOT NULL,
    id_eleve text NOT NULL,
    id_examen text NOT NULL,
    etoiles integer NOT NULL,
    commentaire text DEFAULT ''::text NOT NULL,
    date_avis timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT avis_enseignants_etoiles_check CHECK (((etoiles >= 1) AND (etoiles <= 5)))
);


--
-- Name: classes_matieres; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.classes_matieres (
    id_classe text NOT NULL,
    id_matiere text NOT NULL
);


--
-- Name: copies_examens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.copies_examens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: copies_examens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.copies_examens (
    id_copie text DEFAULT ('CP'::text || lpad((nextval('public.copies_examens_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    id_examen text NOT NULL,
    id_eleve text NOT NULL,
    url_fichier text NOT NULL,
    type_fichier text,
    nom_fichier text,
    date_depot timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: enseignant_etablissements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.enseignant_etablissements (
    id_enseignant text NOT NULL,
    id_etablissement text NOT NULL,
    statut_approbation text DEFAULT 'EN_ATTENTE'::text NOT NULL,
    date_ajout timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: enseignants_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.enseignants_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: etablissements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.etablissements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: etablissements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.etablissements (
    id_etablissement text DEFAULT ('EC'::text || lpad((nextval('public.etablissements_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    nom_etablissement text NOT NULL,
    numero_agrement text,
    email_officiel text NOT NULL,
    mot_de_passe text NOT NULL,
    telephone_contact text,
    ville text DEFAULT 'Brazzaville'::text NOT NULL,
    code_verification_otp text,
    est_verifie boolean DEFAULT false NOT NULL,
    date_creation timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fuseau_horaire text DEFAULT 'Africa/Brazzaville'::text NOT NULL
);


--
-- Name: examens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.examens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: examens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.examens (
    id_examen text DEFAULT ('EX'::text || lpad((nextval('public.examens_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    titre text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    id_enseignant text NOT NULL,
    id_classe text NOT NULL,
    id_matiere text NOT NULL,
    prix_inscription numeric(10,2) DEFAULT 0 NOT NULL,
    duree_minutes integer DEFAULT 60 NOT NULL,
    date_debut timestamp with time zone NOT NULL,
    date_fin timestamp with time zone NOT NULL,
    places_max integer,
    url_sujet text DEFAULT '#'::text NOT NULL,
    statut text DEFAULT 'ANNOUNCE'::text NOT NULL,
    date_creation timestamp with time zone DEFAULT now() NOT NULL,
    fichiers_sujets jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT examens_dates_check CHECK ((date_fin > date_debut)),
    CONSTRAINT examens_duree_check CHECK (((duree_minutes >= 15) AND (duree_minutes <= 300))),
    CONSTRAINT examens_statut_check CHECK ((statut = ANY (ARRAY['ANNOUNCE'::text, 'EN_COURS'::text, 'TERMINE'::text, 'ANNULE'::text])))
);


--
-- Name: inscriptions_examens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.inscriptions_examens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: inscriptions_examens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inscriptions_examens (
    id_inscription text DEFAULT ('IN'::text || lpad((nextval('public.inscriptions_examens_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    id_examen text NOT NULL,
    id_eleve text NOT NULL,
    statut text DEFAULT 'EN_ATTENTE_PAIEMENT'::text NOT NULL,
    reference_paiement text,
    date_inscription timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT inscriptions_examens_statut_check CHECK ((statut = ANY (ARRAY['EN_ATTENTE_PAIEMENT'::text, 'PAYE'::text, 'GRATUIT_ABONNEMENT'::text, 'ANNULE'::text])))
);


--
-- Name: matieres; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.matieres (
    id_matiere text NOT NULL,
    nom_matiere text NOT NULL,
    code_matiere text NOT NULL
);


--
-- Name: niveaux; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.niveaux (
    id_classe text CONSTRAINT classes_id_classe_not_null NOT NULL,
    nom_classe text CONSTRAINT classes_nom_classe_not_null NOT NULL,
    cycle text CONSTRAINT classes_cycle_not_null NOT NULL,
    code_classe text CONSTRAINT classes_code_classe_not_null NOT NULL
);


--
-- Name: notes_examens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notes_examens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notes_examens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notes_examens (
    id_note text DEFAULT ('NT'::text || lpad((nextval('public.notes_examens_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    id_examen text NOT NULL,
    id_eleve text NOT NULL,
    valeur numeric(5,2) NOT NULL,
    appreciation text DEFAULT ''::text NOT NULL,
    url_corrige text DEFAULT ''::text NOT NULL,
    statut text DEFAULT 'PUBLIE'::text NOT NULL,
    date_correction timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notes_examens_statut_check CHECK ((statut = ANY (ARRAY['CORRIGE'::text, 'PUBLIE'::text]))),
    CONSTRAINT notes_examens_valeur_check CHECK (((valeur >= (0)::numeric) AND (valeur <= (20)::numeric)))
);


--
-- Name: paiements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.paiements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: paiements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.paiements (
    id_paiement text DEFAULT ('PA'::text || lpad((nextval('public.paiements_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    type_utilisateur text NOT NULL,
    date_paiement timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_sujet text CONSTRAINT paiements_id_document_not_null NOT NULL,
    id_utilisateur text NOT NULL,
    numero_achat text NOT NULL,
    reference text NOT NULL,
    montant numeric(10,2) DEFAULT 0.00 NOT NULL
);


--
-- Name: paiements_examens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.paiements_examens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: paiements_examens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.paiements_examens (
    id_paiement_examen text DEFAULT ('PX'::text || lpad((nextval('public.paiements_examens_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    reference text NOT NULL,
    reference_externe text,
    type_paiement text NOT NULL,
    id_examen text,
    id_eleve text NOT NULL,
    id_enseignant text,
    montant numeric(10,2) DEFAULT 0 NOT NULL,
    statut text DEFAULT 'PENDING'::text NOT NULL,
    date_creation timestamp with time zone DEFAULT now() NOT NULL,
    date_initiation timestamp with time zone,
    date_traitement timestamp with time zone,
    CONSTRAINT paiements_examens_statut_check CHECK ((statut = ANY (ARRAY['PENDING'::text, 'SUCCESS'::text, 'FAILED'::text]))),
    CONSTRAINT paiements_examens_type_check CHECK ((type_paiement = ANY (ARRAY['INSCRIPTION'::text, 'ABONNEMENT_ENSEIGNANT'::text])))
);


--
-- Name: password_resets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.password_resets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    token text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: profils_enseignants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profils_enseignants (
    id_utilisateur text NOT NULL,
    cycle text NOT NULL,
    matiere_principale text NOT NULL,
    solde_gagne numeric(10,2) DEFAULT 0.00 NOT NULL,
    statut_approbation text DEFAULT 'EN_ATTENTE'::text NOT NULL,
    photo_url text DEFAULT ''::text,
    biographie text DEFAULT ''::text,
    telephone text DEFAULT ''::text
);


--
-- Name: reference; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reference (
    type_reference text NOT NULL,
    valeur text NOT NULL,
    date_creation timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: retraits_enseignants_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.retraits_enseignants_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: retraits_enseignants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.retraits_enseignants (
    id_retrait text DEFAULT ('RT'::text || lpad((nextval('public.retraits_enseignants_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    id_enseignant text NOT NULL,
    montant numeric(10,2) NOT NULL,
    numero_mobile text NOT NULL,
    statut text DEFAULT 'EN_ATTENTE'::text NOT NULL,
    motif_rejet text,
    date_demande timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    date_traitement timestamp with time zone,
    CONSTRAINT retraits_enseignants_montant_check CHECK ((montant > (0)::numeric)),
    CONSTRAINT retraits_enseignants_statut_check CHECK ((statut = ANY (ARRAY['EN_ATTENTE'::text, 'PAYE'::text, 'REJETE'::text])))
);


--
-- Name: school_subscription_payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.school_subscription_payments (
    reference text NOT NULL,
    reference_externe text,
    id_etablissement text NOT NULL,
    montant numeric(10,2) NOT NULL,
    statut text DEFAULT 'PENDING'::text NOT NULL,
    date_creation timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    date_confirmation timestamp with time zone,
    date_initiation timestamp with time zone
);


--
-- Name: sujets_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sujets_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sujets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sujets (
    id_sujet text DEFAULT ('DOC'::text || lpad((nextval('public.sujets_id_seq'::regclass))::text, 9, '0'::text)) CONSTRAINT documents_id_document_not_null NOT NULL,
    titre text CONSTRAINT documents_titre_not_null NOT NULL,
    type_document text CONSTRAINT documents_type_document_not_null NOT NULL,
    url_fichier text DEFAULT '#'::text CONSTRAINT documents_url_fichier_not_null NOT NULL,
    prix numeric(10,2) DEFAULT 0.00 CONSTRAINT documents_prix_not_null NOT NULL,
    statut text DEFAULT 'EN_ATTENTE'::text CONSTRAINT documents_statut_not_null NOT NULL,
    motif_refus text DEFAULT ''::text,
    date_televersement timestamp with time zone DEFAULT CURRENT_TIMESTAMP CONSTRAINT documents_date_televersement_not_null NOT NULL,
    id_enseignant text CONSTRAINT documents_id_enseignant_not_null NOT NULL,
    id_etablissement text,
    id_classe text CONSTRAINT documents_id_classe_not_null NOT NULL,
    id_matiere text CONSTRAINT documents_id_matiere_not_null NOT NULL,
    periode text DEFAULT ''::text,
    description text DEFAULT ''::text,
    reference_sujet text NOT NULL
);


--
-- Name: transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transactions (
    id_transaction text DEFAULT (gen_random_uuid())::text NOT NULL,
    montant numeric(10,2) NOT NULL,
    statut_paiement text DEFAULT '1'::text NOT NULL,
    ref_externe text,
    date_achat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_sujet text CONSTRAINT transactions_id_document_not_null NOT NULL,
    type_utilisateur integer DEFAULT 1 NOT NULL,
    id_utilisateur text,
    id_etablissement text,
    ref_interne text NOT NULL,
    ref_operateur text,
    msisdn text,
    message_statut text,
    reference_groupe text,
    reference_sujet text NOT NULL,
    CONSTRAINT transactions_type_utilisateur_check CHECK ((type_utilisateur = ANY (ARRAY[1, 2, 3])))
);


--
-- Name: transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.transactions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: utilisateurs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.utilisateurs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: utilisateurs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.utilisateurs (
    id_utilisateur text DEFAULT ('US'::text || lpad((nextval('public.utilisateurs_id_seq'::regclass))::text, 9, '0'::text)) NOT NULL,
    nom text NOT NULL,
    prenom text NOT NULL,
    email text NOT NULL,
    mot_de_passe text NOT NULL,
    role text NOT NULL,
    date_creation timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_etablissement text,
    telephone text DEFAULT ''::text
);


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: abonnements_enseignants abonnements_enseignants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abonnements_enseignants
    ADD CONSTRAINT abonnements_enseignants_pkey PRIMARY KEY (id_abonnement);


--
-- Name: abonnements abonnements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abonnements
    ADD CONSTRAINT abonnements_pkey PRIMARY KEY (id_abonnement);


--
-- Name: avis_enseignants avis_enseignants_id_examen_id_eleve_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.avis_enseignants
    ADD CONSTRAINT avis_enseignants_id_examen_id_eleve_key UNIQUE (id_examen, id_eleve);


--
-- Name: avis_enseignants avis_enseignants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.avis_enseignants
    ADD CONSTRAINT avis_enseignants_pkey PRIMARY KEY (id_avis);


--
-- Name: classes_matieres classes_matieres_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.classes_matieres
    ADD CONSTRAINT classes_matieres_pkey PRIMARY KEY (id_classe, id_matiere);


--
-- Name: copies_examens copies_examens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.copies_examens
    ADD CONSTRAINT copies_examens_pkey PRIMARY KEY (id_copie);


--
-- Name: enseignant_etablissements enseignant_etablissements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enseignant_etablissements
    ADD CONSTRAINT enseignant_etablissements_pkey PRIMARY KEY (id_enseignant, id_etablissement);


--
-- Name: etablissements etablissements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.etablissements
    ADD CONSTRAINT etablissements_pkey PRIMARY KEY (id_etablissement);


--
-- Name: examens examens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examens
    ADD CONSTRAINT examens_pkey PRIMARY KEY (id_examen);


--
-- Name: inscriptions_examens inscriptions_examens_id_examen_id_eleve_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inscriptions_examens
    ADD CONSTRAINT inscriptions_examens_id_examen_id_eleve_key UNIQUE (id_examen, id_eleve);


--
-- Name: inscriptions_examens inscriptions_examens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inscriptions_examens
    ADD CONSTRAINT inscriptions_examens_pkey PRIMARY KEY (id_inscription);


--
-- Name: matieres matieres_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.matieres
    ADD CONSTRAINT matieres_pkey PRIMARY KEY (id_matiere);


--
-- Name: niveaux niveaux_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.niveaux
    ADD CONSTRAINT niveaux_pkey PRIMARY KEY (id_classe);


--
-- Name: notes_examens notes_examens_id_examen_id_eleve_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes_examens
    ADD CONSTRAINT notes_examens_id_examen_id_eleve_key UNIQUE (id_examen, id_eleve);


--
-- Name: notes_examens notes_examens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes_examens
    ADD CONSTRAINT notes_examens_pkey PRIMARY KEY (id_note);


--
-- Name: paiements_examens paiements_examens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paiements_examens
    ADD CONSTRAINT paiements_examens_pkey PRIMARY KEY (id_paiement_examen);


--
-- Name: paiements_examens paiements_examens_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paiements_examens
    ADD CONSTRAINT paiements_examens_reference_key UNIQUE (reference);


--
-- Name: paiements paiements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paiements
    ADD CONSTRAINT paiements_pkey PRIMARY KEY (id_paiement);


--
-- Name: paiements paiements_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paiements
    ADD CONSTRAINT paiements_reference_key UNIQUE (reference);


--
-- Name: profils_enseignants profils_enseignants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profils_enseignants
    ADD CONSTRAINT profils_enseignants_pkey PRIMARY KEY (id_utilisateur);


--
-- Name: reference reference_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reference
    ADD CONSTRAINT reference_pkey PRIMARY KEY (type_reference, valeur);


--
-- Name: retraits_enseignants retraits_enseignants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retraits_enseignants
    ADD CONSTRAINT retraits_enseignants_pkey PRIMARY KEY (id_retrait);


--
-- Name: school_subscription_payments school_subscription_payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.school_subscription_payments
    ADD CONSTRAINT school_subscription_payments_pkey PRIMARY KEY (reference);


--
-- Name: school_subscription_payments school_subscription_payments_reference_externe_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.school_subscription_payments
    ADD CONSTRAINT school_subscription_payments_reference_externe_key UNIQUE (reference_externe);


--
-- Name: sujets sujets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sujets
    ADD CONSTRAINT sujets_pkey PRIMARY KEY (id_sujet);


--
-- Name: transactions transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id_transaction);


--
-- Name: utilisateurs utilisateurs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.utilisateurs
    ADD CONSTRAINT utilisateurs_pkey PRIMARY KEY (id_utilisateur);


--
-- Name: abonnements_etablissement_fin_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX abonnements_etablissement_fin_idx ON public.abonnements USING btree (id_etablissement, date_fin);


--
-- Name: classes_matieres_id_classe_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX classes_matieres_id_classe_idx ON public.classes_matieres USING btree (id_classe);


--
-- Name: classes_matieres_id_matiere_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX classes_matieres_id_matiere_idx ON public.classes_matieres USING btree (id_matiere);


--
-- Name: etablissements_email_officiel_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX etablissements_email_officiel_key ON public.etablissements USING btree (email_officiel);


--
-- Name: etablissements_numero_agrement_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX etablissements_numero_agrement_key ON public.etablissements USING btree (numero_agrement);


--
-- Name: idx_abonnements_enseignants_eleve; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_abonnements_enseignants_eleve ON public.abonnements_enseignants USING btree (id_eleve, id_enseignant, date_fin);


--
-- Name: idx_avis_enseignant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_avis_enseignant ON public.avis_enseignants USING btree (id_enseignant, date_avis);


--
-- Name: idx_copies_examen_eleve; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_copies_examen_eleve ON public.copies_examens USING btree (id_examen, id_eleve);


--
-- Name: idx_examens_enseignant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_examens_enseignant ON public.examens USING btree (id_enseignant, date_creation);


--
-- Name: idx_examens_statut_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_examens_statut_date ON public.examens USING btree (statut, date_debut);


--
-- Name: idx_inscriptions_eleve; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inscriptions_eleve ON public.inscriptions_examens USING btree (id_eleve, date_inscription);


--
-- Name: idx_paiements_examens_eleve; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_paiements_examens_eleve ON public.paiements_examens USING btree (id_eleve, date_creation);


--
-- Name: matieres_code_matiere_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX matieres_code_matiere_key ON public.matieres USING btree (code_matiere);


--
-- Name: niveaux_code_classe_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX niveaux_code_classe_key ON public.niveaux USING btree (code_classe);


--
-- Name: retraits_enseignants_id_enseignant_date_demande_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX retraits_enseignants_id_enseignant_date_demande_idx ON public.retraits_enseignants USING btree (id_enseignant, date_demande);


--
-- Name: retraits_enseignants_statut_date_demande_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX retraits_enseignants_statut_date_demande_idx ON public.retraits_enseignants USING btree (statut, date_demande);


--
-- Name: school_subscription_payments_school_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX school_subscription_payments_school_date_idx ON public.school_subscription_payments USING btree (id_etablissement, date_creation DESC);


--
-- Name: sujets_reference_sujet_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX sujets_reference_sujet_key ON public.sujets USING btree (reference_sujet);


--
-- Name: transactions_ref_externe_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX transactions_ref_externe_key ON public.transactions USING btree (ref_externe);


--
-- Name: transactions_ref_interne_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX transactions_ref_interne_key ON public.transactions USING btree (ref_interne);


--
-- Name: transactions_reference_groupe_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX transactions_reference_groupe_idx ON public.transactions USING btree (reference_groupe);


--
-- Name: transactions_type_utilisateur_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX transactions_type_utilisateur_idx ON public.transactions USING btree (type_utilisateur);


--
-- Name: utilisateurs_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX utilisateurs_email_key ON public.utilisateurs USING btree (email);


--
-- Name: matieres matieres_reference_code_before_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER matieres_reference_code_before_insert BEFORE INSERT ON public.matieres FOR EACH ROW EXECUTE FUNCTION public.generate_matiere_reference_code();


--
-- Name: niveaux niveaux_reference_code_before_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER niveaux_reference_code_before_insert BEFORE INSERT ON public.niveaux FOR EACH ROW EXECUTE FUNCTION public.generate_class_reference_code();


--
-- Name: paiements paiements_reference_after_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER paiements_reference_after_write AFTER INSERT OR UPDATE OF reference, numero_achat ON public.paiements FOR EACH ROW EXECUTE FUNCTION public.register_payment_reference();


--
-- Name: school_subscription_payments school_subscription_references_after_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER school_subscription_references_after_write AFTER INSERT OR UPDATE OF reference, reference_externe ON public.school_subscription_payments FOR EACH ROW EXECUTE FUNCTION public.register_school_payment_references();


--
-- Name: sujets sujets_reference_after_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER sujets_reference_after_write AFTER INSERT OR UPDATE OF reference_sujet ON public.sujets FOR EACH ROW EXECUTE FUNCTION public.register_subject_reference();


--
-- Name: sujets sujets_reference_before_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER sujets_reference_before_insert BEFORE INSERT ON public.sujets FOR EACH ROW EXECUTE FUNCTION public.generate_subject_reference();


--
-- Name: transactions transactions_references_after_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER transactions_references_after_write AFTER INSERT OR UPDATE OF ref_interne, ref_externe, reference_groupe, ref_operateur, reference_sujet ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.register_transaction_references();


--
-- Name: transactions transactions_subject_reference_before_write; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER transactions_subject_reference_before_write BEFORE INSERT OR UPDATE OF id_sujet, reference_sujet ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.set_transaction_subject_reference();


--
-- Name: abonnements_enseignants abonnements_enseignants_id_eleve_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abonnements_enseignants
    ADD CONSTRAINT abonnements_enseignants_id_eleve_fkey FOREIGN KEY (id_eleve) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE RESTRICT;


--
-- Name: abonnements_enseignants abonnements_enseignants_id_enseignant_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abonnements_enseignants
    ADD CONSTRAINT abonnements_enseignants_id_enseignant_fkey FOREIGN KEY (id_enseignant) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE RESTRICT;


--
-- Name: abonnements abonnements_etablissement_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abonnements
    ADD CONSTRAINT abonnements_etablissement_fkey FOREIGN KEY (id_etablissement) REFERENCES public.etablissements(id_etablissement) ON DELETE RESTRICT;


--
-- Name: avis_enseignants avis_enseignants_id_eleve_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.avis_enseignants
    ADD CONSTRAINT avis_enseignants_id_eleve_fkey FOREIGN KEY (id_eleve) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE CASCADE;


--
-- Name: avis_enseignants avis_enseignants_id_enseignant_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.avis_enseignants
    ADD CONSTRAINT avis_enseignants_id_enseignant_fkey FOREIGN KEY (id_enseignant) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE CASCADE;


--
-- Name: avis_enseignants avis_enseignants_id_examen_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.avis_enseignants
    ADD CONSTRAINT avis_enseignants_id_examen_fkey FOREIGN KEY (id_examen) REFERENCES public.examens(id_examen) ON DELETE CASCADE;


--
-- Name: classes_matieres classes_matieres_id_classe_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.classes_matieres
    ADD CONSTRAINT classes_matieres_id_classe_fkey FOREIGN KEY (id_classe) REFERENCES public.niveaux(id_classe) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: classes_matieres classes_matieres_id_matiere_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.classes_matieres
    ADD CONSTRAINT classes_matieres_id_matiere_fkey FOREIGN KEY (id_matiere) REFERENCES public.matieres(id_matiere) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: copies_examens copies_examens_id_eleve_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.copies_examens
    ADD CONSTRAINT copies_examens_id_eleve_fkey FOREIGN KEY (id_eleve) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE CASCADE;


--
-- Name: copies_examens copies_examens_id_examen_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.copies_examens
    ADD CONSTRAINT copies_examens_id_examen_fkey FOREIGN KEY (id_examen) REFERENCES public.examens(id_examen) ON DELETE CASCADE;


--
-- Name: examens examens_id_classe_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examens
    ADD CONSTRAINT examens_id_classe_fkey FOREIGN KEY (id_classe) REFERENCES public.niveaux(id_classe) ON DELETE CASCADE;


--
-- Name: examens examens_id_enseignant_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examens
    ADD CONSTRAINT examens_id_enseignant_fkey FOREIGN KEY (id_enseignant) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE CASCADE;


--
-- Name: examens examens_id_matiere_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examens
    ADD CONSTRAINT examens_id_matiere_fkey FOREIGN KEY (id_matiere) REFERENCES public.matieres(id_matiere) ON DELETE CASCADE;


--
-- Name: inscriptions_examens inscriptions_examens_id_eleve_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inscriptions_examens
    ADD CONSTRAINT inscriptions_examens_id_eleve_fkey FOREIGN KEY (id_eleve) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE CASCADE;


--
-- Name: inscriptions_examens inscriptions_examens_id_examen_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inscriptions_examens
    ADD CONSTRAINT inscriptions_examens_id_examen_fkey FOREIGN KEY (id_examen) REFERENCES public.examens(id_examen) ON DELETE CASCADE;


--
-- Name: notes_examens notes_examens_id_eleve_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes_examens
    ADD CONSTRAINT notes_examens_id_eleve_fkey FOREIGN KEY (id_eleve) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE CASCADE;


--
-- Name: notes_examens notes_examens_id_examen_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notes_examens
    ADD CONSTRAINT notes_examens_id_examen_fkey FOREIGN KEY (id_examen) REFERENCES public.examens(id_examen) ON DELETE CASCADE;


--
-- Name: paiements_examens paiements_examens_id_eleve_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paiements_examens
    ADD CONSTRAINT paiements_examens_id_eleve_fkey FOREIGN KEY (id_eleve) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE RESTRICT;


--
-- Name: paiements_examens paiements_examens_id_enseignant_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paiements_examens
    ADD CONSTRAINT paiements_examens_id_enseignant_fkey FOREIGN KEY (id_enseignant) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE RESTRICT;


--
-- Name: paiements_examens paiements_examens_id_examen_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paiements_examens
    ADD CONSTRAINT paiements_examens_id_examen_fkey FOREIGN KEY (id_examen) REFERENCES public.examens(id_examen) ON DELETE RESTRICT;


--
-- Name: paiements paiements_id_sujet_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paiements
    ADD CONSTRAINT paiements_id_sujet_fkey FOREIGN KEY (id_sujet) REFERENCES public.sujets(id_sujet) ON DELETE RESTRICT;


--
-- Name: paiements paiements_id_utilisateur_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paiements
    ADD CONSTRAINT paiements_id_utilisateur_fkey FOREIGN KEY (id_utilisateur) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE RESTRICT;


--
-- Name: profils_enseignants profils_enseignants_id_utilisateur_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profils_enseignants
    ADD CONSTRAINT profils_enseignants_id_utilisateur_fkey FOREIGN KEY (id_utilisateur) REFERENCES public.utilisateurs(id_utilisateur) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: retraits_enseignants retraits_enseignants_id_enseignant_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retraits_enseignants
    ADD CONSTRAINT retraits_enseignants_id_enseignant_fkey FOREIGN KEY (id_enseignant) REFERENCES public.profils_enseignants(id_utilisateur) ON DELETE RESTRICT;


--
-- Name: school_subscription_payments school_subscription_payments_id_etablissement_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.school_subscription_payments
    ADD CONSTRAINT school_subscription_payments_id_etablissement_fkey FOREIGN KEY (id_etablissement) REFERENCES public.etablissements(id_etablissement) ON DELETE RESTRICT;


--
-- Name: sujets sujets_id_classe_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sujets
    ADD CONSTRAINT sujets_id_classe_fkey FOREIGN KEY (id_classe) REFERENCES public.niveaux(id_classe) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: sujets sujets_id_enseignant_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sujets
    ADD CONSTRAINT sujets_id_enseignant_fkey FOREIGN KEY (id_enseignant) REFERENCES public.utilisateurs(id_utilisateur) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: sujets sujets_id_etablissement_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sujets
    ADD CONSTRAINT sujets_id_etablissement_fkey FOREIGN KEY (id_etablissement) REFERENCES public.etablissements(id_etablissement) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: sujets sujets_id_matiere_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sujets
    ADD CONSTRAINT sujets_id_matiere_fkey FOREIGN KEY (id_matiere) REFERENCES public.matieres(id_matiere) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: transactions transactions_id_etablissement_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_id_etablissement_fkey FOREIGN KEY (id_etablissement) REFERENCES public.etablissements(id_etablissement) ON DELETE RESTRICT;


--
-- Name: transactions transactions_id_sujet_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_id_sujet_fkey FOREIGN KEY (id_sujet) REFERENCES public.sujets(id_sujet) ON DELETE RESTRICT;


--
-- Name: transactions transactions_id_utilisateur_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_id_utilisateur_fkey FOREIGN KEY (id_utilisateur) REFERENCES public.utilisateurs(id_utilisateur) ON DELETE RESTRICT;


--
-- Name: utilisateurs utilisateurs_id_etablissement_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.utilisateurs
    ADD CONSTRAINT utilisateurs_id_etablissement_fkey FOREIGN KEY (id_etablissement) REFERENCES public.etablissements(id_etablissement) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict Yw00GdflgmRynhUbmgbRtqT8eqRSSrfV8qfMmYDNmCBQaGopeYjCWSFaiaBOyn1


-- Extensions du schéma jusqu'au 1 décembre 2026.
-- Ce fichier contient uniquement la structure SQL, aucun enregistrement métier.

CREATE TABLE IF NOT EXISTS public.auth_otps (
  target TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register', 'reset')),
  salt TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts SMALLINT NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  request_count SMALLINT NOT NULL DEFAULT 1 CHECK (request_count BETWEEN 1 AND 5),
  request_window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (target, purpose)
);
CREATE INDEX IF NOT EXISTS idx_auth_otps_expiry ON public.auth_otps (expires_at);

-- Sessions d'authentification ajoutées après le dump de novembre.
CREATE TABLE IF NOT EXISTS public.auth_sessions (
  token TEXT PRIMARY KEY,
  id_user TEXT NOT NULL,
  role TEXT NOT NULL,
  id_school TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expiry ON public.auth_sessions (expires_at);

-- État d'inscription utilisé pour les demandes d'annulation.
ALTER TABLE public.inscriptions_examens
  DROP CONSTRAINT IF EXISTS inscriptions_examens_statut_check;
ALTER TABLE public.inscriptions_examens
  ADD CONSTRAINT inscriptions_examens_statut_check
  CHECK (statut IN ('EN_ATTENTE_PAIEMENT', 'PAYE', 'GRATUIT_ABONNEMENT', 'DEMANDE_ANNULATION', 'ANNULE'));

-- Références de paiement groupées et suivi du crédit enseignant.
ALTER TABLE public.paiements_examens
  ADD COLUMN IF NOT EXISTS reference_groupe TEXT;
ALTER TABLE public.paiements_examens
  ADD COLUMN IF NOT EXISTS montant_enseignant DECIMAL(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.paiements_examens
  ADD COLUMN IF NOT EXISTS enseignant_credite BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_paiements_examens_reference_groupe
  ON public.paiements_examens (reference_groupe);

-- Contraintes financières : les tables de paiement ne représentent que des paiements payants.
ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_montant_positive CHECK (montant > 0);
ALTER TABLE public.paiements
  ADD CONSTRAINT paiements_montant_positive CHECK (montant > 0);
ALTER TABLE public.paiements_examens
  ADD CONSTRAINT paiements_examens_montant_positive CHECK (montant > 0);
ALTER TABLE public.school_subscription_payments
  ADD CONSTRAINT school_subscription_payments_montant_positive CHECK (montant > 0);
ALTER TABLE public.school_subscription_payments
  ADD CONSTRAINT school_subscription_payments_statut_check
  CHECK (statut IN ('PENDING', 'SUCCESS', 'FAILED'));

-- Clés étrangères des rattachements enseignant/établissement.
ALTER TABLE public.enseignant_etablissements
  ADD CONSTRAINT enseignant_etablissements_enseignant_fk
  FOREIGN KEY (id_enseignant) REFERENCES public.utilisateurs(id_utilisateur)
  ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public.enseignant_etablissements
  ADD CONSTRAINT enseignant_etablissements_etablissement_fk
  FOREIGN KEY (id_etablissement) REFERENCES public.etablissements(id_etablissement)
  ON UPDATE CASCADE ON DELETE CASCADE;

-- Les nouvelles installations doivent configurer les associations classe/matière
-- avant de créer un sujet ou un examen.
ALTER TABLE public.examens DROP CONSTRAINT IF EXISTS examens_id_classe_fkey;
ALTER TABLE public.examens DROP CONSTRAINT IF EXISTS examens_id_matiere_fkey;
ALTER TABLE public.sujets DROP CONSTRAINT IF EXISTS sujets_id_classe_fkey;
ALTER TABLE public.sujets DROP CONSTRAINT IF EXISTS sujets_id_matiere_fkey;
ALTER TABLE public.examens
  ADD CONSTRAINT examens_classe_matiere_fk
  FOREIGN KEY (id_classe, id_matiere)
  REFERENCES public.classes_matieres (id_classe, id_matiere)
  ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE public.sujets
  ADD CONSTRAINT sujets_classe_matiere_fk
  FOREIGN KEY (id_classe, id_matiere)
  REFERENCES public.classes_matieres (id_classe, id_matiere)
  ON UPDATE CASCADE ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_examens_classe_matiere ON public.examens (id_classe, id_matiere);
CREATE INDEX IF NOT EXISTS idx_sujets_classe_matiere ON public.sujets (id_classe, id_matiere);
