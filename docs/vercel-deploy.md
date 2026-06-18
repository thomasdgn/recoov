# Déploiement Vercel — Recoov (démo)

Objectif : un **lien de démo public**, base PostgreSQL **hébergée**, **sans Docker**, **sans base locale**, **aucun envoi réel**, **mode démo visible**.

> Rien n'est déployé automatiquement. Suivez les étapes ci-dessous.

---

## Prérequis
- Un compte **GitHub**, un compte **Vercel**, un compte **Neon** (ou Supabase).
- Le client Prisma est généré dans `lib/generated/` (git-ignored) → il est **régénéré au build** (`build = prisma generate && next build`).
- Les migrations (`prisma/migrations/`) **doivent être committées** (déjà le cas).
- `.env` n'est **jamais** committé (`.gitignore` ignore `.env*`, sauf `.env.example`).

---

## 0. Vérifications locales (avant de pousser)
```powershell
npm run typecheck
npm run lint
npm test
npm run build
npx prisma validate
```
Tout doit être vert.

---

## 1. Pousser sur GitHub
```powershell
git add -A
git commit -m "Préparation déploiement Vercel (démo Recoov)"
# créer le repo distant (ou via l'UI GitHub), puis :
git remote add origin https://github.com/<vous>/recoov.git
git push -u origin demo/phase-0
```
> Vérifiez sur GitHub que **`prisma/migrations/`** est présent et que **`.env` est absent**.

---

## 2. Créer la base PostgreSQL hébergée (Neon — recommandé)
1. Sur **neon.tech** → *New Project* → région proche (ex. `eu-west`).
2. Dans **Connection Details**, récupérez **deux** chaînes :
   - **Pooled connection** (avec `-pooler` dans l'hôte) → ce sera `DATABASE_URL`.
   - **Direct connection** (sans `-pooler`) → ce sera `DIRECT_URL`.
   - Les deux doivent finir par `?sslmode=require`.

> Supabase équivalent : `DATABASE_URL` = pooler **port 6543** (pgbouncer), `DIRECT_URL` = direct **port 5432**.

---

## 3. Créer le projet Vercel
1. **vercel.com** → *Add New… → Project* → importez le repo GitHub `recoov`.
2. Framework : **Next.js** (auto-détecté).
3. Build Command : `npm run build` (laisser par défaut — il lance `prisma generate && next build`).
4. Install Command : `npm install` (défaut).
5. **Ne pas déployer tout de suite** : ajoutez d'abord les variables d'env (étape 4).

---

## 4. Variables d'environnement (Vercel → Settings → Environment Variables)
À créer pour **Production** (et Preview si voulu) :

| Variable | Valeur | Rôle |
|---|---|---|
| `DATABASE_URL` | URL **poolée** Neon (`...-pooler...?sslmode=require`) | Runtime serverless (Prisma adapter pg) |
| `DIRECT_URL` | URL **directe** Neon (`...?sslmode=require`) | Migrations Prisma |
| `DEMO_MODE` | `true` | Bandeau « Mode démo — aucun envoi réel » |

> N'ajoutez **aucune** clé d'API d'envoi (Resend/Twilio/Maileva/Stripe…). Les canaux restent mockés.

Puis lancez le **premier déploiement** (Deploy).

---

## 5. Appliquer le schéma + seed à la base distante — **recommandé** (`vercel env pull`)

> Cette étape corrige l'erreur **Prisma P2021 — « The table `public.Organization` does not exist »** :
> les tables n'existent pas encore sur la base Neon. À faire **une fois**, depuis votre machine
> (pas de Docker, pas la base locale). **Jamais `migrate dev` sur la base distante.**

**PowerShell (Windows) :**
```powershell
# 1. Lier le dossier au projet Vercel (une seule fois)
npx vercel link

# 2. Récupérer les variables de PRODUCTION dans .env.vercel (fichier git-ignored)
npx vercel env pull .env.vercel --environment=production

# 3. Charger DATABASE_URL + DIRECT_URL depuis .env.vercel dans la session courante
Get-Content .env.vercel | ForEach-Object {
  if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
    Set-Item -Path ("Env:" + $matches[1]) -Value ($matches[2].Trim('"'))
  }
}

# 4. Appliquer les migrations à la base distante
npx prisma migrate deploy

# 5. Charger les données de démo
npx prisma db seed
```

**bash (macOS / Linux) :**
```bash
npx vercel link
npx vercel env pull .env.vercel --environment=production
set -a; . ./.env.vercel; set +a
npx prisma migrate deploy
npx prisma db seed
```

Attendu : `All migrations have been applied`, puis `✅ Seed terminé`
(Métallerie Dupont, 3 débiteurs, 10 factures, 1 relance à valider…).

> - `DIRECT_URL` **doit** être définie côté Vercel : `migrate deploy` n'utilise pas le pooler.
> - `.env.vercel` est **ignoré par Git** — ne le committez jamais.
> - `prisma db seed` fonctionne car la seed est déclarée dans `prisma.config.ts` (`migrations.seed`).

### Alternative — valeurs en ligne (sans `vercel env pull`)
```powershell
$env:DATABASE_URL="<URL_POOLEE>"; $env:DIRECT_URL="<URL_DIRECTE>"; npm run db:deploy
$env:DATABASE_URL="<URL_POOLEE>"; $env:DIRECT_URL="<URL_DIRECTE>"; npm run db:seed
```

---

## 7. Vérifier les routes (sur l'URL Vercel)
Ouvrez `https://<projet>.vercel.app` :
- `/` — landing + bandeau **Mode démo**.
- `/dashboard`, `/import`, `/invoices`, `/invoices/[id]`, `/debtors`, `/imports`, `/reminders/approval`, `/settings/scenarios`, `/demo`.

---

## ✅ Checklist post-déploiement
- [ ] **Dashboard** (`/dashboard`) : KPIs (montant en retard, DSO), top 5 débiteurs, activité récente.
- [ ] **Import CSV** (`/import`) : glisser `docs/samples/factures_exemple.csv` → prévisualisation + erreurs ligne par ligne.
- [ ] **Relances à valider** (`/reminders/approval`) : 1 relance « compte sensible » (Garnier 15 000 €) ; « Lancer le moteur » puis « Valider la relance » fonctionnent.
- [ ] **Fiche facture** (`/invoices/[id]`) : montant, prochaine relance, historique.
- [ ] **Historique** : timeline d'activité enrichie (import + relances).
- [ ] **Absence d'envoi réel** : logs Vercel (Functions) → lignes `[…][SANDBOX] … (aucun envoi réel)`, **aucune** trace d'envoi externe.
- [ ] **Bandeau démo** visible sur toutes les pages.

---

## Dépannage
- **`@prisma/client did not initialize` / client introuvable** → le build n'a pas lancé `prisma generate`. Vérifier `build` = `prisma generate && next build`.
- **Erreur de migration via pooler** → `DIRECT_URL` manquante ou poolée par erreur. Utiliser la connexion **directe** pour `db:deploy`.
- **`SSL/connection`** → vérifier `?sslmode=require` dans les URLs.
- **Tables manquantes en prod** → l'étape 5 (`db:deploy`) n'a pas été exécutée contre la bonne base.
