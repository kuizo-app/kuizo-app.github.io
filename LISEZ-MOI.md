# Kuizo, étape 1 : la base

Ce dossier contient la première version de Kuizo : la connexion, la création du restaurant, l'invitation de l'équipe et les rôles (patron, cuisine, salle).

## Ce qu'il y a dedans

- `index.html` : la page de l'appli
- `css/style.css` : le design Inox
- `js/app.js` : tout le fonctionnement
- `js/config.js` : l'adresse et la clé de ton projet Supabase, à remplir
- `supabase/schema.sql` : la base de données, avec la sécurité

## Mise en route (environ 15 minutes)

### 1. Créer le projet Supabase

1. Va sur supabase.com et crée un **nouveau projet** nommé `kuizo`. Garde celui de Kapsul séparé.
2. Choisis la région **West EU (Paris)**.

### 2. Créer la base de données

1. Dans Supabase, ouvre **SQL Editor**, puis **New query**.
2. Colle tout le contenu de `supabase/schema.sql` et clique sur **Run**.
3. Le message « Success. No rows returned » doit s'afficher. Tu peux relancer le fichier sans risque si besoin.

### 3. Brancher l'appli

1. Dans Supabase, ouvre **Project Settings**, puis **API**.
2. Copie la **Project URL** et la clé **anon public**.
3. Colle-les dans `js/config.js`, à la place de `COLLE_ICI…`.

La clé « anon public » peut être visible sur le site : c'est normal, la sécurité est gérée dans la base. Ne mets **jamais** la clé « service_role » dans ce fichier.

### 4. Mettre en ligne sur GitHub Pages

1. Crée un dépôt GitHub `kuizo` et mets-y tous les fichiers du dossier.
2. Va dans **Settings**, puis **Pages**, choisis la branche `main` et le dossier `/ (root)`.
3. L'adresse sera du type `https://TON-COMPTE.github.io/kuizo/`.

### 5. Régler les adresses dans Supabase

1. Ouvre **Authentication**, puis **URL Configuration**.
2. Dans **Site URL**, mets l'adresse GitHub Pages de Kuizo.
3. Dans **Redirect URLs**, ajoute la même adresse. Sans ça, les liens de confirmation et de mot de passe oublié ne marchent pas.

### 6. Connexion avec Google (facultatif)

C'est le même réglage que pour Kapsul. Ouvre **Authentication**, puis **Providers**, puis **Google**, et mets l'identifiant et le secret de ton projet Google Cloud. Ajoute aussi l'adresse de Kuizo dans les origines autorisées côté Google.

## Tester l'étape 1

1. Inscris-toi, confirme ton e-mail, puis crée ton restaurant : tu es patron.
2. Dans **Équipe**, invite une deuxième adresse e-mail à toi avec le rôle **Cuisine**.
3. Dans une fenêtre de navigation privée, inscris-toi avec cette deuxième adresse : tu arrives directement dans le restaurant, avec le menu de la cuisine.
4. Invite une troisième adresse en **Salle** : elle ne voit que l'accueil, le planning et les réglages.
5. Change un rôle et retire un membre depuis le compte patron.

## Comment marchent les invitations

Le patron note le prénom, l'e-mail et le rôle de la personne. Il lui envoie ensuite le lien de Kuizo, par SMS ou WhatsApp. Quand la personne crée son compte avec cet e-mail et le confirme, elle rejoint le restaurant automatiquement. L'envoi automatique de l'e-mail d'invitation viendra plus tard.

## Sécurité déjà en place

- Chacun ne voit que les restaurants dont il fait partie.
- Seul le patron peut inviter, changer un rôle ou retirer quelqu'un.
- Un employé ne peut ni changer son rôle, ni passer dans un autre restaurant.
- Il reste toujours au moins un patron par restaurant.
- Une invitation n'est acceptée qu'avec un e-mail confirmé.
