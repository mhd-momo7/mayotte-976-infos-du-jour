# MAYOTTE 976 – Infos du jour

Prototype initial d'une application web progressive (PWA) pour centraliser :
- Trafic routier
- Sécurité et dangers
- Météo
- Perturbations des barges

## Pré-requis
- Node.js 20+
- Un compte Supabase

## Installation locale
```bash
npm install
cp .env.example .env.local
npm run dev
```
Puis ouvrir http://localhost:3000.

## Connexion Supabase
1. Créer un projet Supabase et ouvrir **Project Settings → API**.
2. Copier Project URL et la clé publique `anon`/publishable dans `.env.local` (modèle : `.env.example`). Ne jamais mettre une clé `service_role` dans l’application.
3. Dans **Authentication → URL Configuration**, définir la Site URL de l’application et autoriser les URL de redirection locale et de production qui se terminent par `/auth/callback` (par exemple `http://localhost:3000/auth/callback`).
4. Dans **Authentication → Providers → Email**, activer le fournisseur e-mail et la confirmation d’adresse. Configurer SMTP de production pour la délivrabilité; le service e-mail par défaut de Supabase est limité.
5. Dans le SQL Editor, exécuter `supabase/schema.sql` une seule fois si le schéma initial n’a pas déjà été appliqué. Ensuite exécuter `supabase/migrations/003_auth_profiles.sql`. Cette migration crée le profil automatiquement à l’inscription, protège l’identité réelle par RLS et fournit la vérification de disponibilité du pseudonyme.
6. Si les médias doivent être envoyés dans Storage, exécuter également `supabase/migrations/002_report_media_storage.sql`.
7. Créer `.env.local` à partir de `.env.example`, renseigner l’URL et la clé publique, puis redémarrer `npm run dev`.

L’inscription demande e-mail, mot de passe, prénom, nom, pseudonyme et consentement. Le compte n’est utilisable qu’après confirmation de l’adresse. Le lien reçu échange le code de confirmation sur `/auth/callback`; la page `/compte` est protégée. La consultation de l’accueil et de la carte reste publique.

Les signalements ne sont pas encore enregistrés en base ni publiés : le formulaire connecté crée toujours un brouillon local de session. Une future publication devra être ajoutée avec des politiques RLS sur `reports` et une étape explicite de soumission/modération; rien n’est publié automatiquement par cette étape.

### Médias des signalements
Les photos et vidéos peuvent être choisies depuis la galerie du téléphone et prévisualisées avant validation. Pour les envoyer dans Supabase Storage :
1. Renseigner `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` dans `.env.local` (modèle : `.env.example`).
2. Appliquer `supabase/migrations/002_report_media_storage.sql` au projet Supabase.
3. Utiliser une session Supabase authentifiée : le bucket `report-media` est privé et les politiques limitent l’accès aux fichiers de chaque propriétaire.

Les limites côté formulaire sont de 4 photos, 1 vidéo, 10 Mo par photo et 50 Mo par vidéo. Sans configuration ou session, les médias restent uniquement dans l’aperçu du navigateur. Les signalements et les chemins de stockage ne sont pas encore enregistrés dans une table de signalements.

## État du prototype
La carte satellite interactive, la connexion/inscription Supabase avec confirmation d’adresse et la page de compte sont implémentées. Après configuration et application des migrations, les visiteurs peuvent consulter la carte sans compte et les utilisateurs confirmés peuvent enregistrer des brouillons locaux. Les signalements ne sont pas encore persistés ni publiés; la modération, les notifications et les flux météo/barges restent à connecter.

## Sécurité et confidentialité
- Ne jamais exposer la clé `service_role` dans le navigateur.
- Garder les signalements en attente de modération avant publication.
- Limiter taille, durée et formats des médias.
- Vérifier les contenus et retirer les données personnelles visibles.
- Prévoir une politique de confidentialité et une durée de conservation des données.
