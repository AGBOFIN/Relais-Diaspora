# Écarts et points d'attention — contrat `openapi.yaml`

Le contrat `openapi.yaml` (écrit par le coéquipier, frontend) fait foi.
Ce fichier liste les **interprétations** retenues côté backend et les
**écarts/incohérences** à discuter, sans jamais modifier le contrat.

## Interprétations retenues (LOT 1 — Identity)

1. **Statut `pending` du compte**
   - `pending` = OTP non vérifié **ou** intervenant en attente de validation.
   - Un client devient `active` dès l'OTP vérifié.
   - Un provider reste `pending` après l'OTP ; il passe `active` quand le
     responsable valide son profil (`POST /manager/providers/{id}/validate`
     avec `decision: validated`). Cohérent avec la description du contrat :
     « Le compte reste `pending` jusqu'à validation ».
   - `rejected` : le profil passe `rejected`, le compte reste `pending`
     (l'utilisateur peut redéposer un profil, qui repasse `pending`).

2. **Création du compte à l'inscription**
   - Le mock MSW ne crée l'utilisateur qu'à la vérification OTP ; le backend
     crée le compte dès `POST /auth/register` (avec `status: pending`),
     ce qui permet de lier le défi OTP au compte et de hacher le mot de passe
     immédiatement. L'API exposée est identique.

3. **`GET /manager/providers`**
   - Retourne uniquement les profils `status: pending` (« en attente de
     validation »), comme le mock. Le champ `user_pseudonym` est exposé,
     jamais l'e-mail/téléphone.

4. **`POST /providers/me/profile`**
   - **Réservé au rôle `provider`** (403 « Action non autorisée pour ce
     rôle. » pour client/manager/admin) — durcissement décidé en revue.
   - Un nouveau dépôt **remplace** le profil existant et repasse `pending`
     (revalidation nécessaire).
   - `fictive_doc` : `image` jpeg/png/webp, max 5 Mo ; stocké sur le
     disque **`private`** (`serve=false` → aucune URL publique possible),
     nom aléatoire 48 car., contenu ré-encodé via GD pour supprimer les
     métadonnées EXIF (repli : contenu brut si GD absent). Le chemin n'est
     jamais exposé dans les réponses.

5. **OTP**
   - Code fixe `000000` **uniquement** si `APP_ENV` ∈ {`local`, `demo`,
     `testing`} ; sinon code aléatoire à 6 chiffres
     (`OtpCodeGenerator`, `config/relais.php` → `OTP_SIMULATED_CODE`).
   - `simulated_code` n'est renvoyé dans `AuthChallenge` que pour les
     environnements de démo — jamais en production.
   - TTL 600 s, 5 tentatives — valeurs du mock.
   - `otp_sent_to_hint` : `premièreLettre***@domaine` (même masque que le mock).

6. **Limitation de débit**
   - `POST /auth/login` : 5 tentatives/minute par e-mail+IP → 429.
   - `POST /auth/otp/resend` : 5 renvois/10 min par IP **+ 3 renvois/10 min
     par défi** → 429. Un renvoi ne réinitialise **pas** `attempts_left`.
   - `POST /auth/otp/verify` : 10 requêtes/minute **par défi** + 30/min
     par IP → 429 ; la limite applicative (`attempts_left` → 422) reste
     en place en dessous du seuil.

7. **Hygiène des comptes**
   - `php artisan identity:prune-unverified-users` (planifié `daily()`)
     supprime les comptes `email_verified_at NULL` de plus de 24 h
     (défis OTP et profils supprimés en cascade).

8. **Intervenant non validé**
   - Middleware `provider.validated` (`EnsureProviderValidated`) : 403
     pour tout `provider` dont le profil n'est pas `validated` ;
     clients/managers/admins non concernés. À brancher sur les routes
     métier des lots suivants (offres, missions, preuves…).

## Interprétations retenues (LOT 2 — Requests, offres, missions)

9. **`GET /requests/{id}` — adresse des maisons**
   - Le contrat dit « adresse jamais incluse » dans `Request` et
     `Mission.address` « révélée seulement après choix d'offre (maisons) ».
   - Le mock affiche `location` partout. **Décision backend** : pour
     `type=maison`, `RequestResource.location` vaut toujours `null` ;
     l'adresse n'apparaît que dans `Mission.address` (la mission
     n'existe qu'après le choix d'une offre). Pour les autres types,
     `location` (quartier, marché…) reste visible.

10. **`POST /requests/{id}/choose-offer` — idempotence**
    - Le mock renvoie la mission existante si la demande est déjà
      attribuée ; le contrat documente **409** « Offre déjà pourvue ou
      demande clôturée ». **Le contrat fait foi** : 409.

11. **Erreurs 409 vs 403**
    - Proposer une offre sur une demande clôturée → **409** (pas 403) :
      le droit « intervenant » est respecté, c'est l'état de la demande
      qui bloque. Idem pour un second `choose-offer`.
    - `GET /requests/{id}/offers` : le mock ne vérifie aucun droit ;
      policy = visibilité de la demande (propriétaire, provider si
      `published`, manager/admin).

12. **`details.items` (courses)**
    - Source de vérité : table `request_items` ; `details.items` est
      reconstruit à la lecture pour coller au schéma du contrat.

13. **`Offer.note`** : acceptée en entrée (OfferCreate) mais **jamais
    exposée** — absente du schéma `Offer`.

14. **`MissionDetail`** : `steps` (frise `published` + `attributed`
    créées à l'attribution, comme le mock), `proofs: []`,
    `payment_state: null` — lots suivants.

15. **Machine à états** : `MissionStateMachine` (Domain) centralise
    les transitions ; seules la création (`attribuee`) et l'annulation
    sont câblées à ce lot, la table complète est prête.

16. **ContactDetector** : interface Domain vide (no-op) consommée par
    `CreateRequest`/`SubmitOffer` — le lot Moderation y branchera la
    détection de coordonnées.

## Écarts / questions pour le coéquipier

- **`/auth/me` et `Session.user`** : le schéma `User` impose
  `additionalProperties: false` avec 6 clés (`avatar_url`, `rating_avg`
  incluses, nullables). Le mock `publicUser()` n'en renvoie que 4
  (sans `avatar_url`/`rating_avg`). Le backend renvoie les 6 clés du
  contrat (les 2 manquantes à `null`). À valider côté frontend :
  accepter des clés supplémentaires nulles ou les omettre.

- **`POST /auth/otp/resend` sur défi expiré** : le mock renvoie 404
  « Défi introuvable » pour un id inconnu ; le contrat ne documente
  que 200/429. Le backend renvoie 404 pour id inconnu **ou consommé**,
  et 200 ( défi prolongé ) pour un défi expiré non consommé.
  Comportement à confirmer.

- **Pagination** : les listes du contrat (`/manager/providers`,
  `/requests`, etc.) renvoient `{ data: [...] }` sans méta de pagination
  dans les schémemas. À trancher pour les gros volumes (LOTS suivants).

- **`POST /manager/users`** (gestion des rôles, admin) : présent au
  contrat mais **aucun schéma de corps de requête** n'est défini.
  À préciser avant implémentation (LOT ultérieur).
