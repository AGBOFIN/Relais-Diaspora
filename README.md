# Relais Diaspora

PWA (React 19 + TypeScript) pour commander, suivre et payer à distance des
courses et services au Togo, **sans jamais échanger de contacts** (téléphone,
e-mail, réseaux sociaux). Conçue pour la diaspora : le client décrit son
besoin, des intervenants locaux font des offres, le client choisit, la mission
est suivie par frise, payée en séquestre simulé et clôturée par double
confirmation.

> **Statut** : le **frontend est complet** (toutes les fonctionnalités du CDC
> implémentées et vérifiées) et tourne sur une **API simulée (MSW)** qui
> reproduit les règles métier. Le **backend Laravel n'existe pas encore** —
> `docker compose up` ne fonctionne pas en l'état (squelette prévu, voir
> `docker-compose.yml`).

## Démarrage rapide (2 minutes, sans backend)

```bash
cd frontend
cp .env.example .env     # VITE_USE_MSW=true par défaut
npm install
npm run dev              # http://localhost:5173
```

Comptes de démonstration (mot de passe `Demo#2026`, OTP simulé `000000`) :

| Rôle | E-mail | Usage |
|---|---|---|
| Client | `client@demo.test` | Publier des demandes, choisir des offres, payer, noter |
| Intervenant | `livreur@demo.test` | Faire des offres, exécuter les missions, déposer preuves |
| Responsable | `responsable@demo.test` | Valider les intervenants, traiter alertes/litges, supervision |
| Administrateur | `admin@demo.test` | Idem + gestion des comptes (restrictions) |

Autres comptes seedés : `prestataire@demo.test` (restreint), `intervenant@demo.test`
(en attente de validation).

## Fonctionnalités livrées (cahier des charges `docs/`)

- **Demandes** : 4 types (course, service, maison, construction) avec champs
  métier — articles + reçu exigé, catégorie + compte rendu, période + adresse
  masquée jusqu'au choix d'offre, jalons de devis.
- **Offres** : prix + délai + note, comparaison avec détails complets de la
  demande, choix par le client.
- **Missions** : frise d'étapes (attribuée → confirmée), preuves photo
  (EXIF supprimées, file hors ligne), compte rendu post-intervention,
  annulation par le client avec remboursement.
- **Remise** : code à usage unique `RD-XXXX` généré par mission, expirant,
  tentatives limitées.
- **Paiement** : séquestre simulé avec machine à états
  (`initie → sequestre → verse → attente_confirmation → cloture`),
  `Idempotency-Key` obligatoire, **double confirmation OTP** (client puis
  intervenant), **paiement par jalons** séquentiel, reçus, litiges.
- **Chat** : par mission, filtrage automatique des coordonnées
  (e-mail, téléphone, applis, contournement) avec masquage/ blocage,
  notifications au correspondant, polling 15 s.
- **Détection** : score pondéré, journal `detection_events` (texte
  normalisé, jamais brut), alertes au responsable, **restriction auto après
  3 détections / 7 j**, réactivation par l'admin.
- **Back-office** : validation des intervenants, file d'alertes traitables,
  litiges tranchés (versement/remboursement + motif journalisé), tableau de
  supervision (KPI + journal + utilisateurs à risque), gestion des comptes.
- **PWA** : installable (`beforeinstallprompt` + guide iOS), page hors
  connexion, **missions consultables sans réseau** (IndexedDB), file
  d'actions rejouée au retour réseau, Web Push (abonnement + gestionnaire
  `push`/`notificationclick` dans le service worker).
- **Appel** : audio/vidéo LiveKit dans l'application, sans numéro
  (identité = pseudonyme), fallback audio seul.
- **Avis** : note 1–5 + commentaire après clôture, alimente la réputation.
- **RGPD / loi togolaise 2019-014** : consentement à l'inscription
  (`consent_at`), suppression de compte (409 si mission active), aucune
  coordonnée exposée.

## Bonus

- **Classifieur Python** (`classifieur/`) : détection de contacts hors-ligne,
  stdlib uniquement — `python evaluate.py` → rappel 96,7 % / précision 100 %
  sur le corpus CDC (60 messages). Voir `classifieur/README.md`.
- **Tests** : Vitest (unitaire + intégration MSW), Playwright (parcours
  complet, message bloqué, appel, gardes de route), Lighthouse a11y.

## Structure

```
frontend/       PWA React 19 + TS + Vite + Tailwind + TanStack Query + MSW
  src/mocks/    API simulée : handlers (règles métier) + db seedée
  src/lib/      hooks TanStack Query, session, offline (IndexedDB), détection
docs/           CDC : besoin, modélisation, architecture/ADR, maquettes, tests
openapi.yaml    Contrat d'API v1 (source de vérité → schema.d.ts généré)
classifieur/    Détecteur Python de contacts (bonus)
docker/         squelettes Nginx/WAF pour la future stack backend
docker-compose.yml  squelette 3 réseaux (edge/app/data) — backend à venir
```

## Scripts utiles

```bash
# Frontend
cd frontend
npm run dev          # dev (MSW actif)
npm run build        # tsc + build PWA (service worker Workbox)
npm test             # Vitest (unitaires + intégration API mockée)
npm run test:e2e     # Playwright
npm run api:types    # régénère src/api/schema.d.ts depuis ../openapi.yaml
npm run lint         # ESLint

# Classifieur
cd classifieur
python evaluate.py   # corpus CDC : rappel/précision
python -m unittest discover -s tests
python service.py    # API HTTP : POST /classify, GET /health
```

## Branchement sur la vraie API

`VITE_USE_MSW=false` + `VITE_API_URL` dans `frontend/.env`. Les handlers MSW
servent de **spécification exécutable** des règles métier à porter en Laravel
(machine à états paiement, idempotence, code de remise hashé, journal de
détection, notifications, restrictions).

## Documentation

- `docs/01-analyse-besoin.md` : personas, user stories US1–US18, cas d'usage
- `docs/02-modelisation.md` : MCD/MLD, diagrammes d'états mission/paiement
- `docs/03-architecture-adr.md` : architecture cible, ADR, STRIDE, sécurité
- `docs/04-maquettes.md` : écrans et parcours
- `docs/05-planning-tests.md` : planning, stratégie de tests, chaîne de détection
- `openapi.yaml` : contrat REST v1

## Limites connues (à traiter côté backend)

Mot de passe comparé en clair dans le mock (bcrypt requis), limitation de
débit, webhooks PSP signés HMAC + ledger, Reverb (temps réel), LiveKit serveur
+ jetons signés, Web Push VAPID + envoi serveur, tables `request_items`,
`settings`, `delivery_code_hash`.
