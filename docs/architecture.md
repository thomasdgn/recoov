# Architecture Recoov (MVP — Phase 0)

Monolithe modulaire **Next.js (App Router) + TypeScript strict**, structuré pour rester simple aujourd'hui et extractible demain.

## Structure des dossiers

```
recoov/
├─ app/            # Routes Next.js (App Router) : pages, layouts, route handlers
├─ components/     # Composants UI réutilisables
│  └─ ui/          # Primitives shadcn/ui
├─ lib/            # Utilitaires partagés (utils, client Prisma généré)
│  └─ generated/   # Client Prisma généré (git-ignored)
├─ server/         # Infrastructure côté serveur
│  └─ db.ts        # Singleton Prisma
├─ services/       # LOGIQUE MÉTIER de recouvrement (pure, testable)
├─ types/          # Types et DTO partagés
├─ prisma/         # schema.prisma + migrations
├─ tests/          # Tests (Vitest)
└─ docs/           # Documentation projet
```

## Principes

- **Séparation métier / framework** : toute la logique de recouvrement vit dans `services/`, sans dépendance à Next.js, pour être testée en isolation.
- **Ports & adapters** : les canaux externes (email, SMS, LRAR, paiement) seront des interfaces mockables dans `server/channels/`. Mode `sandbox` par défaut → **aucun envoi réel en local**.
- **Multi-tenant** : chaque donnée métier est scopée par `organizationId`.
- **Montants en centimes** (entiers), jamais en flottant.

## Stack

| Domaine | Choix |
|---|---|
| Framework | Next.js 16 (App Router) |
| Langage | TypeScript (strict) |
| Style | Tailwind CSS v4 |
| UI | shadcn/ui |
| ORM | Prisma 7 |
| Base de données | PostgreSQL |
| Tests | Vitest |
| Lint | ESLint (eslint-config-next) |

## Périmètre

Voir `CLAUDE.md` pour le périmètre MVP et les éléments explicitement hors scope
(Pennylane, Agent Vocal IA, Embedded Finance, Creditsafe).
