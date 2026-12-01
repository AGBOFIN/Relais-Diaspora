# 03 · Architecture, ADR et sécurité

## Vue d'ensemble
Monolithe modulaire API d'abord (Identité, Demandes, Messagerie, Modération, Paiement). Couches : Presentation → Application (cas d'usage) → Domain → Infrastructure.

```mermaid
flowchart TB
  PWA[PWA React] -->|HTTPS/WS| WAF
  PWA -->|WebRTC| LK[LiveKit]
  subgraph edge
    WAF --> NGX[Nginx]
    LK
  end
  subgraph app
    NGX --> API[API Laravel]
    NGX --> RV[Reverb]
    API --> WK[Worker]
    API <--> PSP[Simulateur paiement]
  end
  subgraph data [data - internal]
    PG[(PostgreSQL)]
    RD[(Redis)]
  end
  API --> PG
  API --> RD
  WK --> RD
```

## ADR
### ADR-001 · Monolithe modulaire plutôt que microservices
- **Contexte** : 8 jours, 2 personnes. **Décision** : un monolithe Laravel découpé en modules. **Conséquences** : déploiement simple et tests rapides ; séparation future possible grâce aux couches.

### ADR-002 · Détection de contacts côté serveur, par règles
- **Contexte** : le client ne doit jamais être de confiance, et un service externe est interdit. **Décision** : chaîne normaliser → règles + dictionnaire → score → décision → journal, exécutée dans l'API avant diffusion. **Conséquences** : le chat passe par l'API (pas par un message WebSocket brut), car le WAF n'inspecte pas les WebSocket.

### ADR-003 · Séquestre simulé avec machine à états et journal immuable
- **Décision** : états explicites, transitions refusées si non prévues, idempotency key, webhook signé HMAC avec horodatage, `ledger_entries` en ajout seul (trigger). **Conséquences** : un double clic ou un rejeu ne produit qu'un effet.

### ADR-004 · LiveKit pour l'audio
- **Décision** : jetons courts délivrés aux participants, pseudonymes, TURN, aucun enregistrement. **Conséquences** : pas de numéro exposé ; HTTPS requis en ligne.

### ADR-005 · Trois réseaux Docker
- `edge` (WAF, Nginx, LiveKit), `app` (privé), `data` (`internal: true`). Postgres et Redis jamais publiés.

## Menaces (STRIDE)
| Surface | Menace | Parade |
|---|---|---|
| Chat | **I** fuite de contact ; **T** contournement par fragments | détection serveur, alerte sur fragmentation, restriction en cas de récidive |
| Chat | **D** spam | limitation de débit |
| Appel | **S** usurpation de participant | jeton court, vérification de participation |
| Appel | **I** IP exposée | relais TURN |
| Paiement | **T** rejeu / double effet | idempotence, HMAC + horodatage |
| Paiement | **R** déni | ledger append-only, décisions tracées |
| Paiement | **E** clôture sans confirmation | machine à états serveur |
| API | **E** accès à l'objet d'autrui | policies par rôle et objet, tests 403 |

## Liste de contrôle sécurité
Mots de passe hachés (bcrypt/argon2) · jetons Sanctum révocables · policies par rôle et objet · validation serveur · en-têtes de sécurité · limitation de débit (login, OTP, chat, paiement) · WAF `DetectionOnly` à J2, `On` à J7, paranoïa 1 · upload : type et taille contrôlés, EXIF supprimé · secrets en variables d'environnement, gitleaks · test automatisé : l'API ne renvoie jamais e-mail ou téléphone d'autrui · loi togolaise n° 2019-014 : consentement, finalité, durée de conservation, suppression.
