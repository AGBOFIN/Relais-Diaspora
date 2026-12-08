# Relais Diaspora

PWA (React 19 + TypeScript) et API (Laravel 13) pour commander, suivre et payer à distance des courses et services au Togo, **sans jamais échanger de contacts** (téléphone, e-mail, réseaux sociaux). Conçue pour la diaspora : le client décrit son besoin, des intervenants locaux font des offres, le client choisit, la mission est suivie par frise, payée en séquestre simulé et clôturée par double confirmation. Paiement simulé (aucun argent réel).

> **Statut** : frontend **et** backend implémentés. `docker compose up`
> démarre la stack complète (WAF → PWA + API Laravel + PostgreSQL + Redis +
> Reverb + LiveKit + PSP simulé). En dev frontend, `VITE_USE_MSW=true`
> (défaut de `.env.example`) fait tourner l'API simulée MSW ; mettre
> `false` pour viser la vraie API.

## Binôme
**Apprenant A** : _à compléter_ · **Apprenant B** : _à compléter_

## Répartition des rôles
| Période | Apprenant A | Apprenant B |
|---|---|---|
| J1–J4 | `backend/`, `psp-simulator/`, `docs/`, `docker/` | `frontend/` |
| J5–J8 | rotation des rôles | rotation des rôles |

Détail des branches, commits et relectures : `CONTRIBUTING.md`. Proprietaires de fichiers : `.github/CODEOWNERS`.

## Consignes pour le binôme (à lire avant de commencer)

1. **Clone le dépôt** et place-toi sur la branche de travail convenue (`main` ou `feat/skeleton`), jamais de travail direct sur `main`.
2. **Lis `CONTRIBUTING.md`** : il définit les branches (`feat/*`, `fix/*`, `docs/*`), la convention Conventional Commits et la définition de « terminé ».
3. **Respecte ta zone de code** (voir `.github/CODEOWNERS`) : ne modifie pas les dossiers de ton coéquipier sans accord ; les zones partagées (`docs/`, `docker/`, `.github/`) se valident à deux.
4. **Commits et push se font à la main, sous ton identité** — ne les confie pas à un outil. Messages au format `type(portée): description`.
5. **Jamais de secret dans Git** (pas de `.env`, clés, mots de passe) : utilise `.env.example` comme modèle et `.env` local uniquement. gitleaks bloque la CI sinon.
6. **Chaque fonctionnalité passe par une pull request** avec la checklist de `.github/PULL_REQUEST_TEMPLATE.md` remplie, relue et approuvée par l'autre membre. Aucune fusion sans relecture.
7. **Mets à jour `openapi.yaml`** dans la même PR que tout changement d'API.
8. **Tests** : ajoute ou mets à jour les tests Pest/Vitest et vérifie que la fonctionnalité tourne dans Docker (`docker compose up --build`).
9. **Déclare l'usage de l'IA** dans la PR si tu en as utilisé (oui/non + quelle partie).
10. **Tiens ton journal** (`docs/journal/JOURNAL_A.md` ou `JOURNAL_B.md`) : une entrée Fait / Bloqué / Compris par jour.
11. **Ne merge pas toi-même** : c'est l'autre qui approuve. En cas de désaccord, note-le dans la PR et remonte-le à l'encadrant.

## Déclaration d'usage de l'IA
Assistant IA utilisé pour apprendre et relire ; chaque ligne livrée est expliquée par son auteur. Toute utilisation d'IA est déclarée dans la pull request (voir `.github/PULL_REQUEST_TEMPLATE.md`).

## Lancement en une commande

```bash
cp .env.example .env      # puis renseigner les secrets (jamais dans Git)
docker compose up --build
```

- PWA + API (via WAF) : http://localhost:8080
- Swagger UI : http://localhost:8080/docs
- Comptes de démonstration (seeders) : voir tableau ci-dessous.

| Rôle | E-mail (fictif) | Mot de passe | Usage |
|---|---|---|---|
| Client | `client@demo.test` | `Demo#2026` | Publier des demandes, choisir des offres, payer, noter |
| Intervenant | `livreur@demo.test` | `Demo#2026` | Faire des offres, exécuter les missions, déposer preuves |
| Prestataire | `prestataire@demo.test` | `Demo#2026` | Second intervenant de démonstration |
| Responsable | `responsable@demo.test` | `Demo#2026` | Valider les intervenants, traiter alertes/litiges, supervision |
| Administrateur | `admin@demo.test` | `Demo#2026` | Idem + gestion des comptes (restrictions) |

Code OTP simulé en démo : `000000`.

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
- **Paiement** : séquestre simulé, double OTP (remise côté client,
  réception côté intervenant), webhook PSP signé HMAC + horodatage,
  ledger append-only (trigger PostgreSQL), litiges tranchés par le
  responsable avec motif journalisé.
- **Messagerie** : chat par mission, **détection de contacts** (numéros
  FR composés, e-mails, réseaux sociaux, contournements) — masquage,
  signalement, journal `detection_events`, restriction automatique après
  récidive.
- **Back-office** : validation des intervenants, file d'alertes traitables,
  litiges, tableau de supervision, gestion des comptes.
- **PWA** : installable (manifest `fr` + icônes maskable, guide iOS), page
  hors connexion, missions consultables sans réseau (IndexedDB), file
  d'actions rejouée au retour réseau, Web Push (abonnement + gestionnaire
  `push`/`notificationclick`), toast de mise à jour.
- **Appel** : audio/vidéo LiveKit dans l'application, sans numéro
  (identité = pseudonyme).
- **Avis** : note 1–5 + commentaire après clôture, alimente la réputation.
- **RGPD / loi togolaise 2019-014** : consentement à l'inscription
  (`consent_at`), suppression de compte (409 si mission active), aucune
  coordonnée exposée.

## Bonus

- **Classifieur Python** (`classifieur/`) : détection de contacts hors-ligne,
  stdlib uniquement — `python evaluate.py` → rappel 96,7 % / précision 100 %
  sur le corpus CDC (60 messages). Voir `classifieur/README.md`.
- **Tests** : Pest (backend, 194 tests), Vitest (unitaire + intégration),
  Playwright (parcours complet, message bloqué, appel, hors connexion),
  Lighthouse a11y.

## Structure

```
backend/        API Laravel 13 (couches : Presentation / Application / Domain / Infrastructure)
frontend/       PWA React 19 + TS + Vite + Tailwind + TanStack Query + MSW (dev)
  src/mocks/    API simulée : handlers (règles métier) + db seedée
  src/lib/      client API typé, session Sanctum, offline (IndexedDB), Echo
psp-simulator/  simulateur de prestataire de paiement (succès, échec, retard, rejeu)
classifieur/    Détecteur Python de contacts (bonus)
docker/         configuration Nginx, WAF, LiveKit
docs/           CDC : besoin, modélisation, architecture/ADR, maquettes, tests
openapi.yaml    Contrat d'API v1 (source de vérité → schema.d.ts généré)
docker-compose.yml  stack complète : edge/app/data (WAF, api, frontend, postgres, redis, reverb, livekit, psp, worker)
```

## Scripts utiles

```bash
# Stack complète
docker compose up --build          # http://localhost:8080

# Frontend seul (dev)
cd frontend
npm run dev          # dev (MSW actif si VITE_USE_MSW=true)
npm run build        # tsc + build PWA (service worker Workbox)
npm test             # Vitest
npm run test:e2e     # Playwright
npm run api:types    # régénère src/api/schema.d.ts depuis ../openapi.yaml
npm run lint         # ESLint

# Backend (tests dans l'image Docker)
docker run --rm --network relais-diaspora_data \
  -v "$PWD/backend:/app" -v rd-backend-vendor:/app/vendor -w //app \
  -e DB_CONNECTION=pgsql -e DB_HOST=postgres -e DB_DATABASE=relais_test \
  -e DB_USERNAME=relais -e DB_PASSWORD="$DB_PASSWORD" -e APP_KEY="$APP_KEY" \
  relais-diaspora-api:latest php artisan test

# Classifieur
cd classifieur
python evaluate.py   # corpus CDC : rappel/précision
python -m unittest discover -s tests
python service.py    # API HTTP : POST /classify, GET /health
```

## Branchement frontend ↔ API réelle

En production, le frontend est construit avec `VITE_USE_MSW=false` et
`VITE_API_URL` vide : les appels `/api/v1/*` sont proxyés par Nginx vers le
service `api`. En développement, `VITE_USE_MSW=true` (défaut) sert les
handlers MSW — qui restent la **spécification exécutable** des règles métier.

## Documentation

- `docs/01-analyse-besoin.md` : personas, user stories US1–US18, cas d'usage
- `docs/02-modelisation.md` : MCD/MLD, diagrammes d'états mission/paiement
- `docs/03-architecture-adr.md` : architecture cible, ADR, STRIDE, sécurité
- `docs/04-maquettes.md` : écrans et parcours
- `docs/05-planning-tests.md` : planning J1-J8, stratégie de tests, détection
- `docs/ecarts-contrat.md` : écarts contrat ↔ implémentation (à jour)
- `CONTRIBUTING.md` : branches, commits, relectures, rôles du binôme
- `docs/journal/` : journaux d'apprentissage J1–J8 (un par apprenant)
- `docs/veille/` : fiches de veille technologique
- `docs/preuves-competences.md` : correspondance compétences ↔ commits
- `docs/protection-main.md` : réglages GitHub de protection de `main`
- `openapi.yaml` : contrat REST v1

## Limites connues

- **Temps réel** : Reverb tourne et le frontend a un client Echo prêt, mais
  aucun événement broadcast n'est encore émis par le backend — le chat
  frontend utilise le polling React Query en attendant.
- **Appels** : LiveKit démarre et le jeton est délivré par l'API, mais la
  session média côté client est simulée.
- **Web Push** : abonnements enregistrés (`POST /push/subscriptions`), mais
  l'envoi serveur des notifications n'est pas encore câblé.
- **PSP** : webhook HMAC + ledger implémentés ; le simulateur `psp-simulator`
  rejoue les scénarios démo.
