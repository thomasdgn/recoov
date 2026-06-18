# Checklist de déploiement — Recoov (démo Vercel)

Objectif : publier une démo partageable par lien, **toujours en mode sandbox** (aucun envoi réel).

## 1. Base de données managée

- [ ] Créer un PostgreSQL managé (**Neon** ou **Supabase**, offre gratuite suffisante).
- [ ] Récupérer la connection string (`postgresql://…?sslmode=require`).

## 2. Variables d'environnement Vercel

| Variable | Valeur | Notes |
|---|---|---|
| `DATABASE_URL` | connection string managée | Production + Preview |

> Le mode sandbox/live est porté par `Organization.channelsMode` en base (valeur
> `sandbox` par défaut via la seed) — **aucune** variable ne doit activer un envoi réel.

## 3. Build & migrations

- [ ] Build command : `prisma generate && next build`.
- [ ] Appliquer le schéma sur la base managée : `npx prisma migrate deploy`
      (avec `DATABASE_URL` pointant sur la base de prod).
- [ ] Exécuter la seed **une fois** : `npm run db:seed` (données de démo).

> `prisma generate` doit tourner au build car le client est généré dans
> `lib/generated/prisma` (git-ignored).

## 4. Vérifications post-déploiement

- [ ] `/` (landing) s'affiche avec le bandeau **« Mode démo — aucun envoi réel »**.
- [ ] `/dashboard` affiche les KPIs et le top débiteurs.
- [ ] `/import` : prévisualisation d'un CSV OK.
- [ ] `/reminders/approval` : la relance « compte sensible » est présente.
- [ ] « Lancer le moteur » puis « Valider la relance » fonctionnent.
- [ ] Logs Vercel : présence des lignes `[…][SANDBOX] … (aucun envoi réel)`,
      **aucune** trace d'envoi réel.

## 5. Garde-fous (à NE PAS faire pour la démo)

- [ ] Ne pas ajouter de provider réel (Resend, Twilio, Maileva, Stripe…).
- [ ] Ne pas exposer d'identifiants réels.
- [ ] Ne pas activer `channelsMode = "live"` (les canaux lèvent une erreur de toute façon).

## 6. Limites connues à assumer

- Pas d'authentification : l'app utilise une **organisation de démo** unique.
  → Avant un usage multi-clients réel, câbler l'auth (Auth.js) et le scoping par session.
- Le moteur de relance se lance **manuellement** (bouton ou `npm run reminders:run`) ;
  pas de cron en Phase 0.
- DSO **simplifié** (créances / CA TTC 365j × 365), à affiner avec de vraies données.

## 7. Prochaine étape

Brancher l'authentification (organisation par session) pour passer d'une démo
mono-tenant à un vrai multi-tenant, puis envisager un cron Vercel pour le moteur.
