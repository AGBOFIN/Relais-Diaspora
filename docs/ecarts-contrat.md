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

## Interprétations retenues (LOT 3 — cycle mission, messaging, paiement, modération)

17. **Détection de contacts** (`RegexContactDetector`, module Moderation)
    - Patterns calqués sur `frontend/src/mocks/handlers.ts` (`detectContact`) :
      e-mail, ≥8 chiffres, liens `http(s)://`, mots-clés (whatsapp,
      telegram, hors appli…). Masquage quand score ≥ 2 : texte masqué
      + `Alert` créée. Utilisée sur `description`/`note` (demandes,
      offres) **et** sur les messages (`Message`, avant persistance).
    - `inspect()` retourne un DTO `ContactDetection` (score + motifs),
    `null` si rien détecté — interface Domain mise à jour en LOT 3.

18. **Machine à états mission complétée** (`MissionStateMachine`)
    - Transitions câblées : `attribuee → en_cours` (première preuve ou
      déclaration d'étape), `en_cours → preuve_deposee` (preuve
      déposée), `preuve_deposee → en_route` (code de remise),
      `en_route → livree` (code vérifié), `livree → confirmee`
      (paiement `cloture`), `→ annulee` depuis tout statut non
      terminal, `→ litige` depuis `livree`/`confirmee`.
    - `confirmee` exige `payment_state = cloture` : la confirmation
      client après paiement clôturé. `POST /missions/{id}/review` exige
      un statut terminal (`confirmee` ou `annulee`).

19. **Code de remise** (`DeliveryCodeService`)
    - Code 6 caractères alphanum. généré côté intervenant ; consultable
      par le client ; vérifié par l'intervenant (`delivery-code/verify`)
      ou saisie par le client selon le mock → **le client saisit le code
      affiché par l'intervenant** (`submit`) ; le verify sert de contrôle.
      5 tentatives max → blocage (`attempts`, `locked_at`).
    - L'incrément des tentatives est **hors transaction** (bug corrigé :
      un rollback annulait le compteur).

20. **Preuves** (`POST /missions/{id}/proofs`)
    - Upload image sur disque `private`, nom aléatoire, métadonnées
      EXIF/GPS supprimées via `ImageSanitizer` (GD). `taken_at` extrait
      d'EXIF quand disponible, sinon `now()`. `mime` whitelist
      jpeg/png/webp, 10 Mo max.
    - Le dépôt d'une preuve passe la mission `en_cours → preuve_deposee`
      et crée une étape `proof` automatique (comme le mock).

21. **Appel LiveKit** (`POST /missions/{id}/call-token`)
    - Réservé aux participants (client/intervenant). Génère un access
      token JWT LiveKit signé en HS256 (`config/livekit.php`,
      `LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET`). Sans secrets configurés,
      réponse 503 explicite — le frontend doit gérer ce cas.

22. **Messages** (`GET|POST /missions/{id}/messages`)
    - Participants uniquement (403 tiers). Le texte passe par
    `RegexContactDetector` : si masqué, `masked_text` stocké et `Alert`
    créée ; la réponse expose `text` masqué + `masked: true`. Pagination
    `?page=` côté liste (dernier en premier). `mine` = expéditeur = viewer.

23. **Paiements** (`PaymentStateMachine`)
    - Machine : `initie → sequestre → verse → attente_confirmation →
      cloture`, + `litige` et `rembourse`/`echec` en branches. Toute
      transition non prévue → `InvalidPaymentTransitionException` → 409.
    - `POST /payments` : le **client** initie le séquestre sur une mission
      `attribuee`/`en_cours`/`preuve_deposee`/`en_route`/`livree`
      (409 si déjà existant). `confirm` : client, uniquement après
      `verse` → `attente_confirmation → cloture` + mission `confirmee`.
    - `receipt` : PDF brut (jamais de chemin), 409 tant que le paiement
      n'est pas `cloture`.
    - `dispute` : client ou intervenant sur `verse`/`attente_confirmation`
      → `litige` + `Dispute` ouverte.

24. **Back-office**
    - `GET /manager/alerts` (admin/responsable) : alertes modération
      non résolues, plus récentes d'abord. `GET /manager/disputes` :
      litiges ouverts ; `POST /manager/disputes/{id}/resolve` exige
      `decision` ∈ {`pay`,`refund`} et `motive` ≥ 10 caractères.
    - `GET /manager/users` : recherche par pseudonym (admin/responsable).
    - `POST /push/subscriptions` : enregistre un endpoint Web Push
      (endpoint + keys p256dh/auth, token ou utilisateur authentifié).

25. **`payment_state` dans `MissionDetail`** : chaîne
    (`initie|sequestre|verse|attente_confirmation|cloture|litige|
    rembourse|echec`), `null` si pas de paiement. `delivery_code` exposé
    `null` au client (le vrai code n'est jamais renvoyé), `can_deliver`
    calculé.

## Interprétations retenues (LOT 4A — cœur du paiement)

26. **`POST /api/v1/webhooks/psp` — ABSENT DU CONTRAT OPENAPI**
    - Le contrat ne documente aucun endpoint webhook (le frontend
      n'en a pas besoin : c'est un flux serveur↔PSP). La route
      existe quand même côté backend, publique, authentifiée par
      `x-psp-signature` (HMAC-SHA256 du corps brut, `hash_equals`)
      + `x-psp-timestamp` (±5 min) → 401 sinon. `webhook_events`
      dédoublonne par `event_id` UNIQUE (rejeu → 200 sans effet).
    - Le simulateur `psp-simulator/` appelle cette URL
      (`PSP_WEBHOOK_URL`), scénarios `success|failure|delayed|replay`
      (replay = même `event_id` envoyé deux fois).

27. **Cycle de paiement réel** : `initie → attente_fonds` (appel HTTP
    `POST {PSP_URL}/charge` depuis `InitiatePayment`) ; le webhook
    `succeeded` → `sequestre` (+ ledger), `failed` → `echec`. PSP
    injoignable → `echec` + 502.
    - Le simulateur acquitte `/charge` (202) **avant** d'appeler le
      webhook : la notification est asynchrone, comme un vrai PSP.
      Sans cela, le serveur PHP mono-processus (`artisan serve`)
      attendait le webhook pendant que le webhook attendait la fin
      de `/payments` → timeout → faux `echec`. `PHP_CLI_SERVER_WORKERS=4`
      est aussi posé dans le Dockerfile pour la concurrence.

28. **Deux OTP distincts** : `remise_otp` (client, sequestre → verse)
    et `reception_otp` (intervenant, attente_confirmation → cloture),
    avec `remise_confirmed_at` / `reception_confirmed_at`. En démo
    les deux valent `000000`. `verse → attente_confirmation` est
    appliqué dans le même appel client (libération effective).

29. **`ledger_entries` append-only** : trigger PostgreSQL
    `ledger_no_change` (BEFORE UPDATE OR DELETE → exception), écrit
    à chaque mouvement d'argent (`sequestre`, `versement`, `cloture`,
    `remboursement`). Trigger créé uniquement sous pgsql (sqlite CI
    sans triggers → test ignoré).

30. **Litige « non reçu »** : depuis `sequestre` à tout moment ;
    depuis `attente_confirmation` seulement après
    `payment.dispute_delay_hours` (défaut 72 h, table `settings`).
    `payments:open-expired-disputes` (horaire) ouvre le litige +
    alerte `payment_dispute_auto` pour le back-office.

31. **Throttle paiement** : `throttle:payment` (30/min par
    utilisateur+IP) sur POST /payments, /confirm, /dispute ;
    `throttle:payment-webhook` (60/min par IP) sur le webhook public.

32. **Machine à états mission** : `litige` désormais atteignable
    depuis `attribuee`, `en_cours`, `preuve_deposee`, `en_route`
    (le CDC ne prévoyait que `en_cours → litige` ; un litige de
    paiement peut éclater avant la livraison).

## Interprétations retenues (LOT 4B — détection de contacts)

33. **Chaîne de détection** (`app/Modules/Moderation/Domain/Detection/`) :
    `Normalizer` → `ScoreCalculator` (6 règles : phone, email, link,
    social, manager_contact, bypass) → `DecisionMaker` → journal.
    Deux décisions : `masked` (coordonnée partageable → contenu
    masqué + alerte) et `flagged` (demande de contact responsable /
    contournement → contenu conservé + alerte humaine).

34. **`detection_events`** : journal de CHAQUE inspection (même
    propre) — `user_id`, `mission_id`, `source`, `raw_hash` (SHA-256
    du brut, jamais le texte), `normalized`, `rule_hits`, `score`,
    `decision`. Table absente du contrat (interne backend).

35. **Fragmentation** : les 5 derniers messages NON masqués du même
    expéditeur dans la mission sont concaténés au nouveau texte —
    un numéro coupé (« 90 12 » puis « 34 56 ») est détecté.

36. **Hors chat** : coordonnées dans une description de demande,
    une note d'offre, un avis ou la ville de profil → **422**
    (impossible de masquer un titre sans tout perdre). Le chat reste
    le seul endroit où le contenu est remplacé par l'avertissement.

37. **Récidive** : `detection.recidive_threshold` (3) détections non
    propres dans `detection.recidive_window_days` (7 j) →
    `users.status = restricted` + alerte `repeated_detection`.
    **Aucun endpoint de levée n'existe dans le contrat** : la
    restriction est posée automatiquement, la décision de lever est
    manuelle en back-office (base de données) — à documenter si un
    endpoint `manager/users/{id}/unrestrict` est souhaité.

38. **Corpus de détection** : `tests/Fixtures/detection_corpus.json`
    (60 messages : 30 à bloquer, 30 légitimes, FR/EN, contexte
    togolais). Le test unitaire exige rappel ≥ 90 % et précision
    ≥ 85 % (actuellement 100 % / 100 %) et affiche les messages mal
    classés. Garde-fous : prix (FCFA/XOF/CFA/francs), dates
    structurellement valides, n° de commande/facture/suivi,
    quantités avec unité — jamais bloqués.

39. **Throttle chat** : `throttle:chat` (30 msg/min par
    utilisateur+IP) sur POST /missions/{id}/messages.

40. **Patterns non issus du mock** : le mock `handlers.ts` est
    remplacé par une vraie chaîne (normalisation des variantes
    « watsap », chiffres en lettres, « arobase »/« point »,
    négations « pas de whatsapp », fenêtre de fragmentation).

41. **Nombres composés français** (correctif post-corpus externe) :
    `Normalizer` convertit les formes 0-99 (« quatre-vingt-dix-neuf »,
    « vingt et un », « soixante et onze », « septante-deux »,
    « nonante-cinq », avec/sans traits d'union) avant le remplacement
    mot à mot. « cent » et « mille » ne sont PAS convertis : ils
    cassent la suite de chiffres et protègent les prix en lettres.
    Le seuil « 8 chiffres minimum » reste assuré par `PhoneRule`
    après blanchiment des prix/dates/références.

42. **`BypassRule` par familles** : sortie explicite de la
    plateforme (toutes formes, interrogatives incluses), poursuite
    sur un canal privé (« en privé », « en direct », « ailleurs »,
    « par message direct », « dm », « inbox », « mp »), verbe de
    communication + canal privé, et coordonnée « en deux temps »
    (exige un mot de contact : « numéro finit par… », « je t'envoie
    le début après », « la suite plus tard »). Cette dernière famille
    produit `flagged` (alerte), pas `masked`, tant que le message ne
    contient pas la coordonnée elle-même.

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

- **`POST /missions/{id}/delivery-code/verify`** : le mock vérifie un
  code saisi par le client ; le contrat ne documente que `submit`.
  Le backend expose les deux : `submit` (client saisit → mission
  `livree`) et `verify` (contrôle interne). À confirmer avec le
  frontend lequel est réellement utilisé.

- **`POST /push/subscriptions`** : le contrat documente l'endpoint
  mais aucune authentification n'est précisée. Le backend accepte un
  utilisateur authentifié **ou** un `token` dans le corps
  (service-worker push sans session). À valider.

- **`call-token` sans LiveKit configuré** : 503 `LiveKit non configuré`
  si `LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET` absents — comportement à
  documenter côté frontend (feature flag).

- **Messages** : le contrat définit `id`, `sender_pseudonym`,
  `is_mine`, `body`, `masked`, `created_at` — le backend renvoie
  exactement ces clés (`body` = texte nettoyé ou avertissement si
  masqué). Pagination `?page=` ajoutée côté backend, absente du
  contrat — à valider.

- **`POST /payments` : état initial** : la réponse est désormais
  `attente_fonds` (et non `sequestre`) tant que le webhook PSP
  n'est pas arrivé — le mock frontend pouvait renvoyer `sequestre`
  directement. Le frontend doit traiter `attente_fonds` comme un
  état transitoire (polling ou event temps réel à venir, LOT 4B).

- **`POST /payments/{id}/confirm`** : même endpoint pour les deux
  confirmations, mais l'OTP attendu dépend du rôle (client →
  `remise_otp`, intervenant → `reception_otp`). En démo les deux
  valent `000000` ; en prod ils diffèrent — le frontend doit
  demander le bon code à la bonne personne.

- **Détection de contacts — sémantique des réponses** :
  - chat : `masked: true` + `body` = avertissement (comportement
    inchangé) ; les décisions `flagged` (contact responsable,
    contournement) laissent le message visible et créent une alerte ;
  - demande / offre / avis / profil : coordonnées → **422**
    `Les coordonnées ne sont pas autorisées sur la plateforme.`
    Le frontend doit afficher cette erreur de validation sur le
    champ concerné (`details` pour la demande, `note` pour l'offre,
    `comment` pour l'avis, `city` pour le profil).

## LOT 5 — Gestion du profil (PATCH /auth/me, avatar)

Implémenté côté backend conformément au contrat `openapi.yaml`
(`/auth/me` PATCH, `/auth/me/avatar` POST/DELETE) **plus** l'endpoint
de service de l'image `GET /users/{user}/avatar` (ajouté au contrat :
`avatar_url` est une URL signée, il faut bien une route pour la
servir). Choix et écarts :

1. **`GET /auth/me` renvoie `MeUser`** (User + `email`), pas `User`.
   Le contrat liste déjà `MeUser` pour cet endpoint (« e-mail visible
   uniquement pour soi ») : c'est désormais implémenté. Les réponses
   `Session.user` et les ressources `User` des autres endpoints restent
   sans e-mail.

2. **Avatar : 2 Mo max, pas 5 Mo.** Le contrat annonce 5 Mo pour
   `/auth/me/avatar` ; le backend applique **2 Mo** (recommandation
   produit : une photo de profil n'a pas besoin de plus, et ça limite
   l'abus d'upload). Le contrat n'a pas été modifié (règle : ajouts
   uniquement) — à aligner dans une prochaine révision. Le frontend
   doit afficher l'erreur 422 `avatar` si le fichier dépasse 2 Mo.

3. **`avatar_url` = URL signée temporaire (~5 min)** vers
   `GET /users/{user}/avatar`, jamais le chemin de stockage. La route
   exige **à la fois** le jeton Bearer et une signature Laravel
   (`signed`) ; l'accès est ensuite vérifié par `AvatarAccess` :
   titulaire, rôle manager/admin, ou partage d'une demande (offre
   déposée), d'une offre (offre reçue sur sa demande) ou d'une mission.
   Étranger → 403 ; signature expirée → 403 ; pas de photo → 404.
   Réponse `image/jpeg` avec `Cache-Control: no-store` (la PWA ne doit
   pas cacher ces images personnelles).

4. **Changement d'e-mail en deux temps.** `PATCH /auth/me` avec un
   `email` différent → `pending_email` stocké sur le compte + défi OTP
   émis **vers la nouvelle adresse** (l'indice `otp_sent_to_hint`
   montre la nouvelle, masquée). L'ancienne adresse reste utilisable
   pour login jusqu'à `POST /auth/otp/verify` réussi sur ce défi ;
   `VerifyAuthChallenge` n'applique `pending_email` que si
   `challenge.email` correspond (un défi de login ne valide jamais un
   changement). Un défi plus ancien devient caduc si un second PATCH
   écrase `pending_email` — limite connue, acceptable.

5. **Pseudonyme et e-mail dans la même requête** : le pseudonyme est
   appliqué immédiatement même si la réponse est 202 (le changement
   d'e-mail reste suspendu à l'OTP). Le pseudonyme passe par
   `ScreenText` (source `profile`) : coordonnées → 422
   `pseudonym`, comme `city` sur le profil intervenant.

6. **Limitation de débit** : `throttle:profile` (10/min par
   utilisateur+IP) sur PATCH /auth/me et POST/DELETE avatar — non
   précisé dans le contrat (qui n'exige 429 que sur login/OTP).

7. **Re-encodage avatar** : toute image est décodée, recadrée en carré
   centré et ré-encodée en **JPEG 512×512** (qualité 85) — les PNG/WebP
   ressortent en JPEG. EXIF/GPS supprimés par construction (GD ne
   ré-écrit pas les métadonnées). Nom de fichier aléatoire UUID sur le
   disque `private`, ancien fichier supprimé au remplacement.

---

## LOT 6 — DELETE /auth/me (suppression de compte)

Le contrat prévoit `DELETE /api/v1/auth/me` → 204, refus 409 « tant
qu'une mission est en cours ou une demande est publiée ». Implémenté
dans `DeleteAccount` + `AuthController::destroy`, sous
`throttle:profile`.

1. **Anonymisation, pas suppression de ligne.** Toutes les FK
   utilisateur sont `cascadeOnDelete` : détruire la ligne effacerait
   les missions, paiements, messages et avis de l'AUTRE partie au
   marché. On efface donc les données personnelles et on pseudonymise :
   pseudonyme → « Utilisateur supprimé » (visible dans l'historique et
   les avis), e-mail → alias unique `supprime-{uuid}@deleted.local`,
   téléphone/pending_email → null, mot de passe → aléatoire, tous les
   jetons Sanctum révoqués. Le compte ne peut plus se connecter ni
   apparaître avec de données personnelles, mais les enregistrements
   transactionnels des deux parties restent intèges (comptabilité,
   preuves, litiges).

2. **Données liées effacées** : avatar (fichier + chemin), profil
   intervenant (`ProviderProfile` + document `fictive_doc_path`),
   défis OTP et abonnements push. `email_verified_at` est CONSERVÉ :
   `PruneUnverifiedUsers` supprimerait la ligne anonymisée
   (`created_at` > 24 h) et ses cascades détruiraient l'historique
   partagé — la ligne anonymisée doit survivre.

3. **Périmètre du 409** : mission « en cours » = tout statut hors
   `confirmee`/`annulee` (attribuée → litige inclus), côté client OU
   fournisseur ; « demande publiée » = `requests.status = published`
   côté client uniquement (les offres d'un fournisseur ne bloquent pas :
   une offre `proposed` est retirable mais le contrat ne l'exige pas —
   elle reste visible, rattachée au compte anonymisé).

## LOT 7 — Correction `GET /api/v1/payments` (forme de réponse)

Le contrat prévoit `GET /payments?mission_id=…` → `{ data: Payment[] }`
(tableau : un paiement par jalon possible pour les missions
« construction », `milestone_index`/`milestone_label` dans le schéma).

L'implémentation initiale renvoyait un `Payment` simple (404 si absent) :
le frontend (`usePayments` → `select: d.data`) recevait `undefined` et
la section paiement de MissionDetail était vide — y compris le bouton
« Reçu ». Corrigé : la route renvoie désormais
`{ data: [...] }` (collection, `PaymentResource::collection`), 404
seulement si la liste est vide, autorisation `view` vérifiée sur
chaque paiement.

Écart restant connu : les colonnes `milestone_index` /
`milestone_label` du schéma `Payment` n'existent pas en base
(`payments.mission_id` est UNIQUE — un seul paiement par mission) et
`InitiatePaymentRequest` ne valide pas `milestone_index`. À traiter
dans un lot « jalons construction » si le besoin est confirmé.
