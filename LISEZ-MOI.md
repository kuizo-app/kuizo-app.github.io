# Kuizo

L'appli des équipes de restaurant : stock, commandes, coût des plats et planning.

Site : https://kuizo-app.github.io/

## Les fichiers

- `index.html` : la page du site, avec l'animation d'ouverture
- `style.css` : le design (palette Potager : vert forêt, menthe, corail)
- `app.js` : tout le fonctionnement (présentation, connexion, restaurant, équipe, rôles)
- `config.js` : l'adresse du projet Supabase et la clé publique (publishable)
- `schema.sql` : la base de données et ses règles de sécurité, à lancer dans Supabase > SQL Editor
- `schema-stock.sql` : étape 2, le stock (à lancer après `schema.sql`)
- `schema-commandes.sql` : étape 3, fournisseurs et commandes (à lancer après `schema-stock.sql`)
- `schema-admin.sql` : outils réservés (resto démo, codes gratuits à vie), à lancer en dernier

Ne mets jamais la clé « secret » ou « service_role » de Supabase dans ces fichiers.

## Ce qui marche aujourd'hui

1. Page de présentation, avec les boutons « Créer mon compte » et « Se connecter »
2. Inscription et connexion par e-mail, et mot de passe oublié
3. Création du restaurant : le créateur devient patron
4. Ajout de toute l'équipe d'un coup (prénom, e-mail, rôle), avec un message à envoyer par SMS ou WhatsApp
5. Rôles Patron, Cuisine et Salle : chacun voit seulement ce qui le concerne
6. Page Équipe : inviter, changer un rôle, retirer quelqu'un

## Réglages Supabase

- Authentication > URL Configuration : Site URL et Redirect URL = `https://kuizo-app.github.io/`
- Connexion Google : pas encore branchée

## Mettre à jour le site

Après une modification, augmente le numéro `?v=` dans `index.html` (par exemple `?v=3` devient `?v=4`). Comme ça, les navigateurs chargent tout de suite la nouvelle version.

## Prochaine étape

Étape 2 : le stock (saisie à la main, scan du code-barres, dates de péremption, alertes).
