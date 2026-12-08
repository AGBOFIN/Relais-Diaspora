# Protection de la branche `main`

Paramètres à activer **à la main** dans GitHub :
`Settings → Branches → Add branch ruleset` (ou « Add rule ») pour la branche `main`.

## Règles à cocher

- [ ] **Require a pull request before merging** — pull request obligatoire.
- [ ] **Require approvals** — minimum **1 approbation** (l'autre membre du binôme ; voir `.github/CODEOWNERS`).
- [ ] **Require status checks to pass before merging** — sélectionner les checks CI : `backend`, `frontend`, `security`, `images`, `e2e` (workflow `.github/workflows/ci.yml`).
- [ ] **Do not allow bypassing the above settings** — interdiction de contourner.
- [ ] **Restrict pushes that create files** / pas de push direct : avec « Require a pull request », aucun push direct sur `main` n'est possible ; vérifier qu'aucun rôle n'a le droit de push direct (Settings → Collaborators : rôle en écriture sans exemption).
- [ ] Éventuellement : **Require conversation resolution before merging** et **Require linear history** (optionnel).

## Vérification

Après activation, tester : `git push origin main` depuis une copie locale doit être **refusé**.
