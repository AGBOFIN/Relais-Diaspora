# Module Requests — Demandes, offres et missions

Bout en bout du cœur métier : le client publie une demande (course,
service, maison, construction), les intervenants validés proposent des
offres, le client en choisit une → une mission est créée.

- `Domain/` : enums (types, statuts), exceptions HTTP, `MissionStateMachine`
  (transitions autorisées), `ContactDetector` (point d'extension anti-contacts,
  no-op en attendant le lot Moderation), policies.
- `Application/Actions/` : `CreateRequest`, `ListRequests`, `SubmitOffer`,
  `ChooseOffer`, `ListMissions`.
- `Infrastructure/Models/` : `Request`, `RequestItem`, `Offer`, `Mission`,
  `MissionStep`.
- `Presentation/` : contrôleurs, FormRequests (validation par type),
  Resources (confidentialité : jamais d'e-mail/téléphone, adresse des
  maisons révélée seulement via `Mission.address` après choix d'offre).
