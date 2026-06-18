# CLAUDE.md — Règles de développement Recoov

Ce fichier définit les règles de travail pour tout développement sur **Recoov**, un SaaS B2B français de recouvrement amiable pour PME.

## Langue & communication

- **Répondre en français.**
- Toujours **proposer un plan avant les grosses modifications** (nouvelle feature, changement de modèle de données, refactor structurant). Ne pas coder tant que le plan n'est pas validé.

## Intégrations & sécurité

- **Ne jamais intégrer une API payante ou externe sans passer par une interface de service mockable** (pattern Port/Adapter). L'adapter mock est le comportement par défaut.
- **Ne jamais envoyer de vrais emails, SMS, LRAR ou paiements en environnement local.** Le mode `sandbox` est le défaut ; le passage en `live` est un flag de configuration explicite, jamais implicite.

## Qualité du code

- **Utiliser TypeScript strict** (`strict: true`).
- **Garder le code simple, lisible et testable.** Pas d'abstraction prématurée.
- **Toute logique métier de recouvrement doit être centralisée dans des services testables** (`services/`), purs et agnostiques du framework (pas de `Request`/`Response` dans la couche métier). L'infrastructure serveur (client Prisma, ports de canaux) vit dans `server/`.

## Périmètre MVP (Phase 0)

Priorité MVP, dans cet ordre :

1. Import CSV
2. Factures
3. Débiteurs
4. Scénarios de relance
5. Comptes sensibles
6. Dashboard

**Ne pas développer** les éléments suivants avant **demande explicite** :

- Connecteurs Pennylane / Sage / Cegid
- Agent Vocal IA
- Embedded Finance
- Creditsafe

On peut prévoir la **place** dans le modèle de données (ex. `source`, `enum`) sans coder ces intégrations.

## Interface

- L'interface doit être **professionnelle, sobre, B2B, en français**.

## Cohérence des données

- **Avant chaque feature, vérifier que le modèle de données reste cohérent** (intégrité référentielle, enums, scoping multi-tenant par `organizationId`, montants en centimes).
