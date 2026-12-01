# 05 · Planning, tests et détection

| Jour | Back-end | Front-end | Preuve du soir |
|---|---|---|---|
| J1 | MCD/MLD, OpenAPI | personas, maquettes | conception validée |
| J2 | Laravel, migrations, rôles | coquille PWA, connexion | Docker, 3 réseaux, WAF, CI vert |
| J3 | 4 types, offres, droits | formulaires, listes | demande publiée et attribuée |
| J4 | états, preuves, code de remise | frise temps réel | course complète |
| J5 | chat, détection | chat, alertes | rappel et précision mesurés |
| J6 | paiement, webhooks, ledger | paiement, litige | succès, échec, rejeu, litige |
| J7 | jeton LiveKit, WAF `On` | appel, hors connexion, a11y | Playwright + appel réussi |
| J8 | images, déploiement, retour arrière | recette, guide, vidéo | gel du code, soutenance |

## Tests
- **Pest** : toutes les transitions de paiement ; accès interdit par rôle et par objet ; l'API ne renvoie jamais email/téléphone d'autrui ; détection sur le corpus.
- **Vitest** : composants et hooks (formulaire de demande, frise).
- **Playwright** : (1) course complète, (2) message avec contact bloqué.
- **Lighthouse** : accessibilité ≥ 90, installation PWA, mode hors connexion.

## Détection de contacts : chaîne
1. **Normaliser** : minuscules, suppression d'accents, remplacement `O→0`, `l/I→1`, `arobase→@`, mots-nombres FR/EN → chiffres, suppression des séparateurs entre chiffres.
2. **Règles** : ≥ 8 chiffres consécutifs après normalisation, e-mail, URL, `@pseudo`, mots-clés (whatsapp, telegram, facebook, « hors de l'appli »), demande de contact d'un responsable.
3. **Score** : somme pondérée des règles touchées.
4. **Décision** : score ≥ seuil → masquer + avertir ; contournement → alerte ; 3 détections en 7 jours (paramétrable) → restriction, décision humaine.
5. **Journal** : enregistrement dans `detection_events`.

À laisser passer : prix (« 12 500 FCFA »), quantités, dates, numéros de commande.
Corpus de preuve : 60 messages (30 à bloquer, 30 légitimes), rappel ≥ 90 %, précision ≥ 85 %.
