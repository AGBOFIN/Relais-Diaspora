# Relais Diaspora

PWA (React 19 + TypeScript) et API (Laravel 13) pour commander, suivre et payer à distance des courses et services au pays, **sans jamais échanger de contacts**. Paiement simulé (aucun argent réel).

**Binôme** : Apprenant A : _à compléter_ · Apprenant B : _à compléter_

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

## Déclaration d'usage de l'IA
Assistant IA utilisé pour apprendre et relire ; chaque ligne livrée est expliquée par son auteur.
