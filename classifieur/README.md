# Classifieur de contacts — bonus US18

Service Python **stdlib uniquement** (aucune dépendance) implémentant la
chaîne de détection de contacts décrite dans `docs/03-architecture-adr.md`
(ADR-002) et `docs/05-planning-tests.md`.

## Chaîne

1. **Normaliser** : minuscules, suppression d'accents, `arobase`→`@`,
   mots-nombres FR/EN→chiffres, leetspeak dans les jetons chiffrés
   (`l8o5`→`1805`), compactage des espaces.
2. **Règles pondérées** : e-mail, lien, téléphone (≥ 9 chiffres après
   normalisation), applications de contact (whatsapp, telegram, instagram,
   insta, tiktok, snapchat, discord, signal), `@pseudo`, contournement
   (« hors de l'appli/site… »), demande de contact à un responsable.
3. **Score** : somme des poids (règles principales = 2 pts,
   `@pseudo` = 1 pt informatif).
4. **Décision** : score ≥ 2 → `block` (masquer + avertir) ; sinon `allow`.
5. **Journal** : `classify()` retourne `normalized` + `rule_hits` pour
   alimenter `detection_events` côté backend.

## Utilisation

```bash
cd classifieur

# Évaluation sur le corpus (60 messages : 30 bloqués / 30 légitimes)
python evaluate.py            # ou python evaluate.py corpus.json

# Tests unitaires
python -m unittest discover -s tests -v

# Service HTTP (POST /classify, GET /health)
python service.py --port 8080
curl -s localhost:8080/classify -d '{"text":"mon mail a@b.com"}' -H 'Content-Type: application/json'
```

Le backend Laravel (quand il existera) appellera `POST /classify` avant
diffusion d'un message en base.

## Limites connues

- **Fragmentation** (contact découpé entre plusieurs messages) non couverte :
  nécessite le contexte de conversation — à brancher côté backend sur le
  texte agrégé des N derniers messages.
- Le seuil et les poids sont des constantes (`THRESHOLD`, `_RULES`) à
  caler sur le corpus réel ; le corpus de preuve garantit rappel ≥ 90 %
  et précision ≥ 85 % (actuellement 96,7 % / 100 %).
