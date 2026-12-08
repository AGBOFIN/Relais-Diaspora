# CONTRIBUTING — Relais Diaspora

Projet réalisé en binôme. Chaque apprenant est évalué individuellement sur ses commits et sa capacité à expliquer son code.

## Modèle de branches

- `main` est **protégée** : aucun push direct, uniquement via pull request.
- `feat/<sujet>` : nouvelle fonctionnalité (ex. `feat/checkout`, `feat/chat`).
- `fix/<sujet>` : correction de bug.
- `docs/<sujet>` : documentation uniquement.

Une branche = un sujet = une PR. Pas de PR fourre-tout.

## Commits et push

- **Les commits et les push sont faits manuellement par chaque apprenant**, sous sa propre identité Git. Ne jamais déléguer cette étape à un outil ou à un coéquipier.
- Convention **Conventional Commits** : `type(portée): description`
  - types : `feat`, `fix`, `docs`, `chore`, `test`, `refactor`, `ci`
  - ex. `feat(api): ajout de la machine à états du paiement`

## Règles de collaboration

- **Aucune fusion sans relecture de l'autre membre du binôme** (case obligatoire dans la PR).
- Le propriétaire du dossier modifié (voir `.github/CODEOWNERS`) approuve la PR.
- `openapi.yaml` doit être mis à jour dans la même PR que tout changement d'API.
- Aucun secret dans Git (vérifié par gitleaks en CI).

## Répartition et rotation

| Période | Apprenant A | Apprenant B |
|---|---|---|
| J1–J4 | backend/ + psp-simulator/ + docs + docker | frontend/ |
| J5–J8 | **rotation** : les rôles s'inversent | **rotation** : les rôles s'inversent |

Après J4, chacun reprend le code de l'autre : relecture systématique, binômes de relecture croisée sur les PR.

## Définition de « terminé »

Une tâche est terminée quand :

1. le code est écrit et respecte les conventions du projet (Pint / ESLint) ;
2. les tests Pest/Vitest correspondants sont ajoutés ou mis à jour et passent ;
3. la fonctionnalité est vérifiée dans Docker (`docker compose up`) ;
4. la PR est relue et approuvée par l'autre membre ;
5. l'usage de l'IA (si utilisé) est déclaré dans la PR.
