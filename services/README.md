# services/

Logique métier **de recouvrement**, centralisée et testable.

Règles (cf. `CLAUDE.md`) :

- Code **pur**, agnostique du framework : pas de `Request`/`Response`, pas d'accès direct à Next.js ici.
- Chaque service est **testable** indépendamment (un fichier `*.test.ts` à côté).
- Les effets de bord externes (email, SMS, LRAR, paiement) passent par les **ports mockables** de `server/channels/`, jamais par un appel direct à une API.

Services prévus pour le MVP :

| Service | Rôle |
|---|---|
| `import/` | Parsing + validation CSV, création des factures/débiteurs |
| `scenarios/` | Gestion des scénarios de relance et de leurs paliers |
| `reminders/` | Planification (`Planner`) et exécution (`Runner`) des relances |
| `sensitivity/` | Règles des comptes sensibles |
| `dso/` | Calcul du DSO et des encours |

> Aucune feature n'est encore développée — ces dossiers seront créés étape par étape, après validation du plan.
