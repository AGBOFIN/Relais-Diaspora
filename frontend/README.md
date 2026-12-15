# Relais Diaspora — Front-end (PWA)

PWA React 19 + TypeScript pour commander, suivre et payer à distance des courses et
services au Togo, **sans jamais échanger de contacts**. Interface en français, mobile
d'abord (360–430 px).

## Lancement

```bash
cd frontend
cp .env.example .env        # VITE_USE_MSW=true par défaut : aucun back-end requis
npm install
npm run dev                 # http://localhost:5173
```

Comptes de démonstration (MSW) :

| Rôle           | E-mail                  | Mot de passe | OTP      |
| -------------- | ----------------------- | ------------ | -------- |
| Client         | `client@demo.test`      | `Demo#2026`  | `000000` |
| Intervenant    | `livreur@demo.test`     | `Demo#2026`  | `000000` |
| Responsable    | `responsable@demo.test` | `Demo#2026`  | `000000` |
| Administrateur | `admin@demo.test`       | `Demo#2026`  | `000000` |

## Variables d'environnement

| Variable           | Rôle                                                            |
| ------------------ | --------------------------------------------------------------- |
| `VITE_API_URL`     | Base de l'API (vide = même origine via proxy Vite/Nginx)        |
| `VITE_USE_MSW`     | `true` = API simulée par MSW (défaut dev)                       |
| `VITE_REVERB_*`    | Connexion temps réel (Laravel Echo / Reverb) — vide = désactivé |
| `VITE_LIVEKIT_URL` | URL du serveur LiveKit pour l'appel audio/vidéo                |
| `VITE_VAPID_PUBLIC_KEY` | Clé VAPID pour le Web Push — vide = abonnement factice (démo) |

Pour brancher la vraie API : renseigner `VITE_API_URL` et `VITE_USE_MSW=false`.
Le contrat est `openapi.yaml` à la racine ; régénérer les types :
`npm run api:types`.

## Scripts

| Commande            | Rôle                                               |
| ------------------- | -------------------------------------------------- |
| `npm run dev`       | Serveur de dev Vite                                |
| `npm run build`     | `tsc --noEmit` + build de production (PWA incluse) |
| `npm run lint`      | ESLint                                             |
| `npm run test`      | Vitest + Testing Library                           |
| `npm run test:e2e`  | Playwright (mobile + desktop)                      |
| `npm run api:types` | Génère `src/api/schema.d.ts` depuis `openapi.yaml` |

## Fonctionnalités

Demandes (course/service/maison/construction), offres et choix, frise de
mission avec preuves photo et compte rendu, code de remise à usage unique,
chat filtré des coordonnées, paiement séquestré à double confirmation OTP
(paiement par jalons en construction), litiges, appel LiveKit sans numéro,
notifications in-app + Web Push, PWA installable et hors ligne (IndexedDB +
file d'actions), back-office (validation, alertes, litiges, supervision,
restrictions de comptes), suppression de compte et consentement (loi
togolaise 2019-014).

## Architecture (décisions)

- **Jeton Sanctum en mémoire uniquement** (`src/lib/session.ts`) — jamais en
  `localStorage`. Expiration → redirection `/connexion`.
- **MSW comme source de vérité tant que le back-end n'existe pas** : les handlers
  (`src/mocks/handlers.ts`) reproduisent les règles métier (OTP `000000`, masquage
  des contacts, machine à états paiement, code de remise à usage unique,
  `Idempotency-Key`). Un flag bascule vers la vraie API.
- **Hors connexion** : IndexedDB (`src/lib/offline.ts`) met en cache les missions
  consultées et met en file les actions ; rejeu au retour réseau (`online`).
- **Aucun contact exposé** : l'UI n'affiche que le pseudonyme ; la détection de
  coordonnées est côté serveur (mockée ici) et les messages masqués portent
  `masked: true`.
- **Paiement** : l'UI affiche l'état renvoyé par l'API sans jamais inventer de
  transition ; `Idempotency-Key` + bouton désactivé pendant la requête.
- **Temps réel** : Laravel Echo en import dynamique (reception seule) ; sans
  configuration Reverb, TanStack Query rafraîchit au focus.
- **Accessibilité** : cibles ≥ 44 px, labels sur tous les champs, focus visible,
  `aria-live` sur erreurs et chat, `dangerouslySetInnerHTML` interdit par ESLint.

## Docker

`Dockerfile` multi-étage : build Vite → `nginxinc/nginx-unprivileged` (non root,
port 8080). Le service `frontend` du `docker-compose.yml` racine le référence ;
il sert l'API sous `/api/` et Reverb sous `/app` (voir `frontend/nginx.conf`).

## Tests

- Vitest : formatage FCFA, détection de contacts, composants UI, et une suite
  d'intégration MSW (login/OTP, masquage chat, idempotence paiement, code de
  remise, gardes back-office, absence d'email/téléphone dans les réponses).
- Playwright (`e2e/`) : parcours complet mission (étapes → code de remise →
  versement OTP → réception OTP → avis), message avec coordonnées bloqué,
  appel vidéo, gardes de route, specs mobiles + desktop.

### Tests contre la pile réelle (sans mock)

`e2e/reel-stack.spec.ts` s'exécute contre la pile Docker Compose (WAF + API +
frontend buildé), projets `reel-chromium` (Pixel 7) et `reel-webkit`
(iPhone 14) : mauvais mot de passe, inscription client + OTP
(`attempts_left`), accueil `/bienvenue`, inscription intervenant + dépôt de
pièce fictive (PNG valide, PDF et fichier trop gros rejetés avec message),
débordement horizontal et erreurs console.

```bash
docker compose up -d
# frontend buildé servi sur :18081 (voir .audit/nginx-spa.conf)
PW_REAL_API=1 PW_BASE_URL=http://localhost:18081 npm run test:e2e:reel
# PowerShell : $env:PW_REAL_API='1'; $env:PW_BASE_URL='http://localhost:18081'; npm run test:e2e:reel
```

Sans `PW_REAL_API=1`, ces tests sont ignorés : `npm run test:e2e` reste la
suite MSW habituelle.
