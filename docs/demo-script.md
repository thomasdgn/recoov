# Script de démo — Recoov (Phase 0)

Durée cible : **5 à 7 minutes**. Objectif : montrer un produit crédible et cohérent, sans rien promettre qui n'existe pas. Tout est **simulé** (aucun envoi réel).

## Préparation (avant l'entretien)

```bash
docker compose up -d        # PostgreSQL local
npm run db:migrate          # applique la migration (si base neuve)
npm run db:seed             # données de démo (état propre, histoire pré-remplie)
npm run dev                 # http://localhost:3000
```

Vérifier le bandeau **« Mode démo — aucun envoi réel »** en haut de l'écran.

## Le pitch (15 s)

> « Recoov aide une PME à se faire payer plus vite : on importe les factures en
> retard, on automatise des relances amiables (email, SMS, LRAR), on protège les
> gros comptes, et le dirigeant pilote son DSO. Tout ce que je montre est en mode
> démo : aucun email, SMS ou courrier n'est réellement envoyé. »

## Le parcours (page `/demo` ouverte en second onglet)

1. **Tableau de bord** (`/dashboard`)
   - Montant en retard, nombre de factures en retard, **DSO simplifié**.
   - « À relancer aujourd'hui », « Bloquées (sensibles) », « Validation humaine ».
   - **Top 5 débiteurs** : Construction Garnier en tête (gros compte).
   - **Activité récente** : import + 2 relances envoyées + 1 relance mise en validation.

2. **Import CSV** (`/import`)
   - Glisser `docs/samples/factures_exemple.csv`.
   - Montrer la **prévisualisation** : lignes valides en vert, **erreurs ligne par ligne**
     (montant non numérique, date invalide, doublon).
   - Insister : *« rien n'est enregistré tant qu'on n'a pas confirmé »*.

3. **Factures** (`/invoices`)
   - Liste filtrable, **badges de statut** (en retard, en relance, payée…).
   - Cliquer une facture en retard.

4. **Fiche facture** (`/invoices/[id]`)
   - Montant, échéance, **prochaine relance prévue**, badges (sensible, validation humaine).
   - **Historique des relances** : étapes, canal, statut (envoyée simulée / à valider).

5. **Relances à valider** (`/reminders/approval`)
   - 1 relance en attente : **Construction Garnier, 15 000 €** — bloquée car **compte sensible**.
   - Cliquer **« Lancer le moteur »** → de nouvelles relances dues sont générées
     (envoyées simulées, ou mises en validation pour les comptes sensibles ou les relances fortes > 10 000 €).
   - Cliquer **« Valider la relance »** → l'envoi (simulé) part, la facture avance.
   - Pointer la console du serveur : `[EmailService][SANDBOX] … (aucun envoi réel)`.

6. **Historique / cohérence**
   - Revenir au dashboard : l'**activité récente** s'est enrichie.

## Messages clés à marteler

- **Comptes sensibles** : un gros client n'est jamais relancé automatiquement.
- **Seuil 10 000 €** : toute relance forte (LRAR) passe par une validation humaine.
- **Sandbox** : aucun envoi réel possible — les canaux sont mockés.
- **DSO** : le dirigeant voit enfin l'impact de ses retards de paiement.

## Ce qui n'est PAS dans la démo (à dire honnêtement)

Pas d'authentification (organisation de démo), pas de connecteurs comptables
(Pennylane/Sage/Cegid), pas d'agent vocal, pas d'embedded finance, pas d'envoi réel.
Ce sont des évolutions post-MVP.
