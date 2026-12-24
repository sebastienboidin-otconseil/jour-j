# Jour J

Gestion de tournois de hockey sur glace pour les associations : inscriptions des équipes, planning de la glace, table de marque et scores en direct.

React, TypeScript et Vite. Base de données et comptes : Supabase (Paris). Site : Netlify. Frais Jour J : Stripe.

## Lancer en local
```bash
npm install
cp .env.example .env.local   # adresse et clé publique du projet Supabase
npm run dev
```

## Organisation
- `src/config.ts` : nom du service, contact, éditeur. Le nom apparaît aussi dans `index.html` et dans le logo de `src/App.tsx`.
- `src/moteur/` : calcul des poules, du planning, des classements et de la phase finale.
- `src/pages/` : un fichier par page.
- `supabase/migrations/` : tables, règles et contrôles. Le navigateur ne lit aucune table : il appelle seulement des fonctions, qui vérifient les droits.
- `supabase/functions/` : `frais-checkout` ouvre le paiement, `stripe-webhook` reçoit la confirmation.

## Règles à connaître
- Deux formules. Direct (planning et scores seulement) : 6 € jusqu'à 8 équipes, puis 2 € par équipe supplémentaire, 30 € au maximum. Complète : 0,20 € par joueur inscrit. Après règlement, 5 ajouts offerts ; dès le 6e, tous les ajouts sont dus.
- Le premier jour, sans règlement, le programme et les listes sont fermés. Un tournoi commencé n'est jamais coupé.
- Le public ne voit jamais le nom d'un joueur.

## Tests
```bash
npm test                  # moteur : 2 à 64 équipes, toutes les formules
npm run test:base         # droits d'accès et règles, sur un Postgres local (rôle « jj »)
bash tests/e2e.sh         # parcours complet dans un navigateur, ordinateur puis téléphone (Playwright pour Python)
```

## Réglages hors du code
- Secrets des fonctions Supabase : `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
- Supabase, Authentication : adresse du site, redirections autorisées et serveur d'envoi d'e-mails.

## Pas encore fait
Paiement en ligne des inscriptions par HelloAsso (clé partenaire à demander), envoi automatique des e-mails d'invitation, tutoriel animé.

## Démonstration
`npm run build` produit aussi `dist/demo/`, servie sous `/demo/` : les vrais écrans, avec une base fictive en mémoire (`src/demo/`). Aucun appel réseau. Une règle changée dans les fonctions SQL doit l'être aussi dans `src/demo/client.ts`.
- Page autonome : `python3 scripts/demo-page.py sortie.html`, vérifiée par `python3 tests/demo.py sortie.html 375`.
- Logos des clubs connus : `public/clubs/`, reconnaissance dans `src/moteur/clubs.js`.

## E-mails
Envoi par Resend (SMTP saisi dans Supabase, Authentication). Modèles français : `supabase/templates/`.

## Appli de suivi
`/live` : tournois en cours, matchs à venir par jour (programmes publiés), scan du QR code (`BarcodeDetector`, sinon `jsqr`) et espace participant. Installable depuis le navigateur (`public/appli.webmanifest`). Les QR codes imprimés mènent à `/live/<tournoi>`. Test du scan : `python3 tests/scanner.py`.

## Données fictives dans la vraie base
`supabase/demo/charger.sql` installe `interne.demo()` (tout recharger) et `interne.demo_effacer()`. **Effacer avant l'ouverture au public.**
