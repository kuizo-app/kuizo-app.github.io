# Kuizo

L'appli des équipes de restaurant : stock, commandes, coût des plats et planning.

Site : https://kuizo-app.github.io/

## Les fichiers

- `index.html` : la page du site, avec l'animation d'ouverture
- `style.css` : le design (palette Potager : vert forêt, menthe, corail)
- `app.js` : tout le fonctionnement (présentation, connexion, restaurant, équipe, rôles)
- `vitrine.js` et `vitrine.css` : la page de présentation, avec la démo jouable
- `config.js` : l'adresse du projet Supabase et la clé publique (publishable)
- `schema.sql` : la base de données et ses règles de sécurité, à lancer dans Supabase > SQL Editor
- `schema-stock.sql` : étape 2, le stock (à lancer après `schema.sql`)
- `schema-commandes.sql` : étape 3, fournisseurs et commandes (à lancer après `schema-stock.sql`)
- `schema-admin.sql` : outils réservés (resto démo, codes gratuits à vie)
- `schema-postes.sql` : les postes de l'équipe (cuisinier, serveur, autre)
- `schema-fiches.sql` : étape 4, plats, recettes et coûts
- `schema-cartes.sql` : cartes du resto (PDF ou photos) et QR code des clients
- `schema-planning.sql` : étape 5, planning, dispos, congés, échanges, pointage
- `schema-accueil.sql` : étape 6, plat du jour du midi
- `schema-ia.sql` : étape 7, ce que coûte l'IA et l'entrée des factures lues
- `schema-formules.sql` : étape 8, l'essai de 14 jours, les formules Essentiel et Pro, et le paiement
- `schema-fournisseurs.sql` : fiche contact des fournisseurs (nom du contact, notes)
- `schema-demo.sql` : le resto démo complet (équipe, planning, pointages, fiches, plat du jour)
- `schema-inventaire.sql` : l'inventaire du mois (comptage par zone à plusieurs, validation du patron, rappel)
- `fonction-kuizo-paiement.ts` et `fonction-kuizo-stripe.ts` : les fonctions Supabase du paiement Stripe (secrets `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET`)
- `fonction-kuizo-ia.ts` : la fonction Supabase « kuizo-ia » (Edge Functions) qui parle à l'IA. Sa clé est un secret Supabase `ANTHROPIC_API_KEY`, jamais dans les fichiers

Ne mets jamais la clé « secret » ou « service_role » de Supabase dans ces fichiers.

## Ce qui marche aujourd'hui

1. Page de présentation, avec les boutons « Créer mon compte » et « Se connecter »
2. Inscription et connexion par e-mail, et mot de passe oublié
3. Création du restaurant : le créateur devient patron
4. Ajout de toute l'équipe d'un coup (prénom, e-mail, rôle), avec un message à envoyer par SMS ou WhatsApp
5. Rôles Patron, Cuisine et Salle : chacun voit seulement ce qui le concerne
6. Page Équipe : inviter, changer un rôle, retirer quelqu'un
7. Stock : produits, scan du code-barres, dates de péremption, alertes
8. Fournisseurs et commandes : panier à racheter, envoi par WhatsApp, SMS ou e-mail, réception, dépenses
9. Menu, onglet Plats : coût de chaque plat, sous-recettes, objectif de coût matière
10. Planning : semaine, services types, contrats, dispos, congés, échanges, pointage
11. Accueil : qui travaille aujourd'hui, à valider, chiffres du patron, plat du jour du midi proposé par Kuizo
12. IA (formule Pro) : facture en photo ou PDF (stock, prix, dépenses, commande cochée) et idées de plat du jour, 3 € maximum par jour et par restaurant
13. Menu, onglet Cartes : cartes en PDF ou en photo, visibles par l'équipe, et par les clients avec un QR code qui ne change jamais
14. Essai gratuit de 14 jours, formules Essentiel (19 €/mois) et Pro (39 €/mois), paiement Stripe, pages légales

## Réglages Supabase

- Authentication > URL Configuration : Site URL et Redirect URL = `https://kuizo-app.github.io/`
- Connexion Google : pas encore branchée

## Mettre à jour le site

Après une modification, augmente le numéro `?v=` dans `index.html` (par exemple `?v=3` devient `?v=4`). Comme ça, les navigateurs chargent tout de suite la nouvelle version.

## Prochaine étape

Fin du lancement : créer la micro-entreprise, compléter les pages légales (constante `LEGAL` dans `app.js`), brancher Stripe, le nom de domaine, les e-mails et Google.
