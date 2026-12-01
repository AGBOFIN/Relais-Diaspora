# 01 · Analyse du besoin

## Problématique
Permettre à une personne à l'étranger de confier une mission au pays, d'en vérifier chaque étape et de la payer en confiance, sans que les parties connaissent leurs contacts personnels.

## Personas
| Persona | Profil | Besoin | Frustration |
|---|---|---|---|
| **Akouvi** (Client, Montréal) | 34 ans, active, mobile d'abord | Ravitailler sa mère, faire veiller la maison, suivre un chantier | Aucune preuve, argent envoyé avant le travail |
| **Kofi** (Intervenant, Lomé) | 27 ans, livreur | Missions régulières, paiement sans contestation | Clients qui contestent, paiements tardifs |
| **Ama** (Responsable) | Modératrice | Valider les comptes, traiter alertes et litiges | Pas d'outil, pas de traçabilité |
| **Admin** | Technique | Rôles et paramètres (seuils, délais) | — |

## Acteurs et droits
Client · Intervenant (livreur, prestataire, gardien) · Responsable · Administrateur.

## User stories priorisées (M = obligatoire, S = important, C = bonus)
| ID | En tant que… | Je veux… | Afin de… | Prio |
|---|---|---|---|---|
| US1 | visiteur | m'inscrire et me connecter avec un OTP simulé | accéder à mon espace | M |
| US2 | intervenant | joindre ma pièce fictive | être validé par un responsable | M |
| US3 | responsable | valider ou refuser un intervenant | garantir la confiance | M |
| US4 | client | publier une demande (course, service, maison, construction) en < 3 min | confier une mission | M |
| US5 | intervenant | proposer un prix et un délai | obtenir la mission | M |
| US6 | client | comparer et choisir une offre | attribuer la mission | M |
| US7 | intervenant | déclarer les étapes avec preuve photo | prouver l'avancement | M |
| US8 | client | suivre la frise d'étapes en temps réel | rester informé | M |
| US9 | client | donner un code de remise à usage unique | valider la livraison | M |
| US10 | client/intervenant | discuter dans le chat de la mission | coordonner | M |
| US11 | plateforme | masquer tout contact échangé et alerter | protéger les parties | M |
| US12 | client/intervenant | s'appeler en audio sans numéro | échanger oralement | M |
| US13 | client | payer en séquestre simulé puis confirmer | sécuriser l'argent | M |
| US14 | responsable | traiter litiges et alertes, verser ou rembourser | trancher | M |
| US15 | utilisateur | installer la PWA et consulter mes missions hors connexion | usage sans réseau | M |
| US16 | utilisateur | recevoir des notifications Web Push | être prévenu | S |
| US17 | client | noter après clôture ; payer par jalon en construction | feedback, sécurité | S |
| US18 | responsable | classifieur Python, appel vidéo, supervision | aller plus loin | C |

## Cas d'utilisation (résumé)
- **CU1 Publier une demande** : Client → formulaire (type + champs spécifiques) → détection de contact → publication.
- **CU2 Proposer / choisir une offre** : Intervenant propose → Client choisit → mission créée (« attribuée »).
- **CU3 Dérouler la mission** : étapes + preuves → code de remise → livrée → confirmée.
- **CU4 Payer** : initier → séquestre → versement → confirmation intervenant → clôture ; ou litige.
- **CU5 Communiquer** : chat filtré, appel audio par jeton.
- **CU6 Modérer** : valider comptes, alertes, litiges, restrictions (récidive).

## Objectifs mesurables (J8)
Publier une demande en moins de 3 min · mission complète avec preuves · aucun numéro ou e-mail visible · ≥ 90 % de rappel de détection · `docker compose up`.
