# 04 · Maquettes (à reproduire dans Figma, mobile d'abord)

## Parcours client
`Connexion → Accueil (missions) → Nouvelle demande → Offres reçues → Mission (frise + chat + appel) → Paiement → Code de remise → Avis`

## Écrans
| # | Écran | Contenu clé |
|---|---|---|
| 1 | Connexion / OTP | e-mail, mot de passe, saisie OTP simulé |
| 2 | Accueil client | liste des missions, bouton « Nouvelle demande » |
| 3 | Nouvelle demande | sélecteur de type, champs communs + champs du type, budget plafond |
| 4 | Offres reçues | cartes prix / délai / pseudonyme / note, bouton « Choisir » |
| 5 | Détail mission | frise horodatée, photos de preuve, boutons chat et appel |
| 6 | Chat | bulles, avertissement politique « contacts interdits » |
| 7 | Appel audio | pseudonyme, couper/réactiver le micro, raccrocher |
| 8 | Paiement | montant FCFA, état séquestre, saisie OTP |
| 9 | Code de remise | champ code à usage unique |
| 10 | Accueil intervenant | demandes ouvertes, formulaire d'offre |
| 11 | Écran étapes intervenant | boutons d'étape + téléversement photo |
| 12 | Back-office | comptes à valider, alertes, litiges, décision |
| 13 | Hors connexion | page de secours, missions en cache |

## Wireframe (écran 5)
```
┌──────────────────────────┐
│ ← Course : provisions    │
│ Kofi · 12 500 FCFA       │
├──────────────────────────┤
│ ● Attribuée     09:12    │
│ ● En cours      09:40    │
│ ● Preuve 📷     10:05    │
│ ○ En route               │
│ ○ Livrée / Confirmée     │
├──────────────────────────┤
│ [ 💬 Chat ]  [ 📞 Appel ]│
│ [ Payer / Confirmer ]    │
└──────────────────────────┘
```
Accessibilité : contraste AA, cibles tactiles ≥ 44 px, libellés de formulaire, navigation clavier (objectif Lighthouse ≥ 90). Interface en français.
