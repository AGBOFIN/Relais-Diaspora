# Relais Diaspora

PWA (React 19 + TypeScript) et API (Laravel 13) pour commander, suivre et payer à distance des courses et services au pays, **sans jamais échanger de contacts**. Paiement simulé (aucun argent réel).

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

| Rôle | E-mail (fictif) | Mot de passe |
|---|---|---|
| Client | client@demo.test | Demo#2026 |
| Intervenant | livreur@demo.test | Demo#2026 |
| Responsable | responsable@demo.test | Demo#2026 |
| Administrateur | admin@demo.test | Demo#2026 |
Code OTP simulé en démo : `000000`.

## Structure
```
backend/    API Laravel (couches : Presentation / Application / Domain / Infrastructure)
frontend/   PWA React (Vite, Tailwind, TanStack Query, vite-plugin-pwa)
psp-simulator/  simulateur de prestataire de paiement (succès, échec, retard, rejeu)
docker/     configuration Nginx, WAF, LiveKit
docs/       conception, architecture, ADR, maquettes, sécurité
openapi.yaml  contrat d'API
```
## Documentation
- `docs/01-analyse-besoin.md` : personas, user stories, cas d'utilisation
- `docs/02-modelisation.md` : dictionnaire, MCD, MLD, diagrammes d'états et de séquence
- `docs/03-architecture-adr.md` : architecture, ADR, STRIDE, sécurité
- `docs/04-maquettes.md` : écrans et parcours
- `docs/05-planning-tests.md` : planning J1-J8, stratégie de tests, détection
- `CONTRIBUTING.md` : branches, commits, relectures, rôles du binôme
- `docs/journal/` : journaux d'apprentissage J1–J8 (un par apprenant)
- `docs/veille/` : fiches de veille technologique
- `docs/preuves-competences.md` : correspondance compétences ↔ commits
- `docs/protection-main.md` : réglages GitHub de protection de `main`
