# 02 · Modélisation

## Dictionnaire de données (principal)
| Table | Champs clés | Remarque |
|---|---|---|
| users | id, pseudonym, email, phone, password, role, status, consent_at | `email`/`phone` jamais exposés par l'API |
| provider_profiles | user_id, kind (livreur/prestataire/gardien), fictive_doc_path, validated_by, validated_at | validation par un responsable |
| requests | id, client_id, type (course/service/maison/construction), title, description, budget_cap_xof, location, deadline_at, status, details (jsonb) | un seul moteur, `details` varie selon le type |
| request_items | request_id, label, quantity | pour les courses |
| offers | id, request_id, provider_id, price_xof, delay_hours, status | prix entier en FCFA |
| missions | id, request_id, offer_id, client_id, provider_id, status, delivery_code_hash, address_revealed_at | adresse visible après choix (maisons) |
| mission_steps | id, mission_id, kind, note, proof_id, created_at | frise horodatée |
| proofs | id, mission_id, path, mime, size, taken_at | EXIF supprimé, disque privé |
| messages | id, mission_id, sender_id, body_clean, detection_id | seul le texte nettoyé est diffusé |
| detection_events | id, user_id, mission_id, raw_hash, normalized, rule_hits, score, decision, created_at | journal d'audit |
| alerts | id, user_id, kind, status, handled_by | alimente le back-office |
| payments | id, mission_id, amount_xof, state, idempotency_key, otp_confirmed_at, reference | machine à états |
| ledger_entries | id, payment_id, kind, amount_xof, created_at | **append-only** (trigger interdit UPDATE/DELETE) |
| webhook_events | id, event_id (unique), signature, received_at, processed_at | idempotence du rejeu |
| disputes | id, payment_id, opened_by, reason, state, decided_by, decision | décision tracée |
| reviews | id, mission_id, author_id, rating, comment | après clôture |
| settings | key, value | seuils : 3 détections / 7 jours, délai 72 h |

## MCD (Mermaid)
```mermaid
erDiagram
  USERS ||--o| PROVIDER_PROFILES : possede
  USERS ||--o{ REQUESTS : publie
  REQUESTS ||--o{ REQUEST_ITEMS : contient
  REQUESTS ||--o{ OFFERS : recoit
  USERS ||--o{ OFFERS : propose
  OFFERS ||--o| MISSIONS : devient
  MISSIONS ||--o{ MISSION_STEPS : declare
  MISSIONS ||--o{ PROOFS : stocke
  MISSIONS ||--o{ MESSAGES : echange
  MISSIONS ||--o| PAYMENTS : regle
  PAYMENTS ||--o{ LEDGER_ENTRIES : journalise
  PAYMENTS ||--o{ DISPUTES : ouvre
  USERS ||--o{ DETECTION_EVENTS : declenche
  DETECTION_EVENTS ||--o{ ALERTS : genere
  MISSIONS ||--o{ REVIEWS : evalue
```

## MLD (extrait SQL PostgreSQL)
```sql
CREATE TYPE role_t AS ENUM ('client','provider','manager','admin');
CREATE TYPE req_type_t AS ENUM ('course','service','maison','construction');
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY, pseudonym VARCHAR(40) UNIQUE NOT NULL,
  email VARCHAR(190) UNIQUE NOT NULL, phone VARCHAR(30),
  password VARCHAR(255) NOT NULL, role role_t NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending', consent_at TIMESTAMPTZ);
CREATE TABLE requests (
  id BIGSERIAL PRIMARY KEY, client_id BIGINT NOT NULL REFERENCES users,
  type req_type_t NOT NULL, title VARCHAR(150) NOT NULL, description TEXT,
  budget_cap_xof INTEGER CHECK (budget_cap_xof >= 0), location VARCHAR(190),
  deadline_at TIMESTAMPTZ, status VARCHAR(20) NOT NULL DEFAULT 'published',
  details JSONB NOT NULL DEFAULT '{}');
CREATE TABLE offers (
  id BIGSERIAL PRIMARY KEY, request_id BIGINT NOT NULL REFERENCES requests,
  provider_id BIGINT NOT NULL REFERENCES users,
  price_xof INTEGER NOT NULL CHECK (price_xof > 0), delay_hours INTEGER NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'proposed', UNIQUE (request_id, provider_id));
CREATE TABLE payments (
  id BIGSERIAL PRIMARY KEY, mission_id BIGINT UNIQUE NOT NULL,
  amount_xof INTEGER NOT NULL CHECK (amount_xof > 0), state VARCHAR(30) NOT NULL,
  idempotency_key VARCHAR(64) UNIQUE NOT NULL, reference VARCHAR(80));
CREATE TABLE ledger_entries (
  id BIGSERIAL PRIMARY KEY, payment_id BIGINT NOT NULL REFERENCES payments,
  kind VARCHAR(30) NOT NULL, amount_xof INTEGER NOT NULL, created_at TIMESTAMPTZ DEFAULT now());
CREATE FUNCTION ledger_immutable() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'ledger_entries is append-only'; END $$ LANGUAGE plpgsql;
CREATE TRIGGER ledger_no_change BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION ledger_immutable();
CREATE TABLE webhook_events (
  id BIGSERIAL PRIMARY KEY, event_id VARCHAR(80) UNIQUE NOT NULL,
  received_at TIMESTAMPTZ DEFAULT now(), processed_at TIMESTAMPTZ);
```
Les autres tables suivent le dictionnaire ci-dessus (clés étrangères, index sur `mission_id`, `request_id`, `user_id`).

## Diagramme d'états : mission
```mermaid
stateDiagram-v2
  [*] --> publiee
  publiee --> attribuee: offre choisie
  attribuee --> en_cours: paiement sequestre
  en_cours --> preuve_deposee
  preuve_deposee --> en_route
  en_route --> livree: code de remise saisi
  livree --> confirmee: reception confirmee
  publiee --> annulee
  attribuee --> annulee
  en_cours --> litige
  litige --> confirmee: decision responsable
  litige --> annulee: remboursement
```

## Diagramme d'états : paiement
```mermaid
stateDiagram-v2
  [*] --> initie
  initie --> attente_fonds
  attente_fonds --> sequestre: webhook signe OK
  attente_fonds --> echec: webhook echec
  sequestre --> verse: client valide la remise (OTP)
  verse --> attente_confirmation
  attente_confirmation --> cloture: intervenant confirme (OTP)
  sequestre --> litige: contestation
  attente_confirmation --> litige: non recu apres 72 h
  litige --> cloture: versement decide
  litige --> rembourse: remboursement decide
```
Toute transition absente de ce graphe est refusée côté serveur (`PaymentStateMachine`).

## Séquence : paiement
```mermaid
sequenceDiagram
  Client->>API: POST /payments (Idempotency-Key)
  API->>PSP: ordre de paiement
  PSP-->>API: webhook signe HMAC + horodatage
  API->>API: verifie HMAC, fenetre de temps, event_id unique
  API->>DB: etat sequestre + ecriture ledger
  API-->>Client: notification temps reel
  Client->>API: POST /payments/{id}/confirm (OTP)
  API->>DB: etat verse, ecriture ledger
  Provider->>API: confirmation de reception (OTP)
  API->>DB: etat cloture, recu genere
```

## Séquence : appel audio
```mermaid
sequenceDiagram
  Client->>API: POST /missions/{id}/call-token
  API->>API: participant de la mission ? sinon 403
  API-->>Client: jeton LiveKit court, identite = pseudonyme
  Client->>LiveKit: connexion WebRTC (TURN, sans enregistrement)
  Provider->>LiveKit: rejoint la meme salle
```
