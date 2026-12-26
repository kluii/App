<div align="center">

[![Klui App — OIDC](./docs/banner.png)](https://app.klui.fr)

</div>

# Klui App

Hub central minimaliste et fournisseur d’identité OIDC 2.1 pour l’écosystème [Klui](https://github.com/kluii) auto-hébergeable. Accessible en production sur `app.klui.fr`.

Construit avec [TanStack Start](https://tanstack.com/start), [Better Auth](https://better-auth.com), [`@better-auth/oauth-provider`](https://www.better-auth.com/docs/plugins/oauth-provider), Drizzle ORM et PostgreSQL.

## Fonctionnalités

### Page d’accueil Hub (`/`)

Un lanceur minimaliste pour vos applications Klui :

- **Carrousel d’applications à la une** avec des bannières en art ASCII interactif — trois préréglages déterministes : *Aurore* (vagues aurorales), *Nébuleuse* (nuages de nébuleuse) et *Prisme* (faisceaux lumineux), chacun avec interaction au survol caractère par caractère.
- **Horloge dynamique** affichant l’heure locale du navigateur, actualisée toutes les 30 secondes.
- **Nombre de tâches du jour** depuis Klui Todo, récupéré via des JWT widgets EdDSA de courte durée (30 s) signés avec la même clé publiée sur `/api/auth/jwks`.
- **Palette de commandes `Cmd/Ctrl+K`** pour naviguer rapidement vers les apps, le compte, l’administration et la déconnexion.
- **Liste compacte monochrome** des applications sous le carrousel.

### Fournisseur OIDC 2.1 / OpenID Connect

Un fournisseur d’identité complet propulsé par `@better-auth/oauth-provider` et le plugin `jwt` de Better Auth :

- Signature des jetons ID en **EdDSA** (clés publiées sur `/api/auth/jwks`).
- **PKCE** obligatoire (méthode `S256`).
- **Découverte** sur `/.well-known/openid-configuration` et `/.well-known/oauth-authorization-server`.
- **Scopes** : `openid`, `profile`, `email`, `offline_access`.
- **Types de subvention** : `authorization_code`, `refresh_token`, `client_credentials`.
- **Déconnexion globale initiée par le RP** sur `/api/auth/oauth2/end-session`.
- Écran de consentement sur `/oauth/consent` avec des descriptions de scopes en français.

### Gestion du compte (`/account`)

- Modification du **nom d’affichage**.
- **Avatars** : identicons SVG [minidenticons](https://github.com/laurentpayot/minidenticons) déterministes générés localement à partir de l’identifiant utilisateur, ou téléversement d’une image PNG/JPEG/WebP personnalisée — servie à l’URL publique stable `/api/avatar/:userId`.
- **Comptes OAuth liés** (GitHub, Discord) avec liaison automatique de comptes.
- Vue des **sessions actives**.

### Administration (`/admin/clients`)

- Création, modification, activation/désactivation et suppression de **clients OIDC** depuis l’interface web.
- Les secrets clients ne sont affichés qu’une seule fois à la création.
- Script de seed idempotent : `npm run seed:clients` enregistre Klui Board et Klui Todo sans doublons.

## Démarrage rapide

### Prérequis

- Node.js 22+
- PostgreSQL 17+ (ou utilisez la configuration Docker Compose ci-dessous)

### Développement local

```bash
npm install
cp .env.example .env
# Éditez .env — au minimum DATABASE_URL et BETTER_AUTH_SECRET
npm run db:migrate
npm run dev
```

L’application tourne sur `http://localhost:3004`.

### Docker Compose

```bash
# Générez d’abord un secret :
openssl rand -hex 32

# Définissez BETTER_AUTH_SECRET dans votre environnement ou un fichier .env, puis :
docker compose up -d
```

La stack Compose démarre l’application sur le port `3004` aux côtés d’un conteneur PostgreSQL 17. Les migrations de base de données s’exécutent automatiquement au démarrage via le point d’entrée Docker.

## Configuration

Toute la configuration se fait par variables d’environnement. Voir [`.env.example`](./.env.example) pour un modèle commenté.

| Variable | Description | Défaut |
| --- | --- | --- |
| `DATABASE_URL` | Chaîne de connexion PostgreSQL | `postgres://postgres:postgres@localhost:5432/klui_auth` |
| `BETTER_AUTH_SECRET` | Secret de signature des jetons de session et JWT. **Doit faire 32+ caractères aléatoires en production** — générez avec `openssl rand -hex 32`. Le serveur refuse de démarrer en production avec un secret manquant, trop court ou générique. | valeur de dev (hors production uniquement) |
| `BETTER_AUTH_URL` | URL publique de base de ce serveur, utilisée pour les callbacks OAuth et l’émetteur OIDC. Définissez `https://app.klui.fr` en production. | `http://localhost:3004` |
| `ALLOW_SIGNUP` | Définissez `false` pour désactiver les nouvelles inscriptions une fois qu’au moins un utilisateur existe. Le premier utilisateur devient toujours administrateur. | `true` |
| `ADMIN_EMAIL` | Adresse e-mail recevant automatiquement le rôle `admin` à l’inscription (si vérifiée, ou s’il s’agit du premier utilisateur). | — |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Identifiants de l’app OAuth GitHub. URL de callback : `https://app.klui.fr/api/auth/callback/github`. | — (désactivé) |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Identifiants de l’app OAuth Discord. URL de callback : `https://app.klui.fr/api/auth/callback/discord`. | — (désactivé) |
| `KLUI_TODO_URL` | URL de base de Klui Todo (ex. `https://todo.klui.fr`). Active l’app dans le lanceur du hub et les widgets. | — (omise) |
| `KLUI_BOARD_URL` | URL de base de Klui Board (ex. `https://board.klui.fr`). Active l’app dans le lanceur du hub et les widgets. | — (omise) |
| `KLUI_OAUTH_INSECURE_REDIRECT_ORIGINS` | Liste séparée par des virgules d’origines d’apps clientes autorisées à utiliser des URI de redirection OAuth en `http://` simple. **Réservé aux déploiements locaux/LAN de test** — laissez vide en production pour conserver la politique stricte HTTPS uniquement. | — (strict) |
| `PORT` | Port d’écoute HTTP. | `3004` |
| `HOST` | Interface réseau d’écoute. | `0.0.0.0` |
| `NODE_ENV` | Définissez `production` pour les déploiements de production (impose la robustesse du secret). | `development` |

## Connecter les applications Klui

Chaque application Klui (Board, Todo, etc.) s’authentifie auprès de ce serveur en tant que client OIDC.

### 1. Enregistrer le client

Utilisez l’interface d’administration sur `/admin/clients`, ou seed les clients par défaut :

```bash
npm run seed:clients
```

Cette commande enregistre de manière idempotente **Klui Board** et **Klui Todo** avec leurs URI de redirection. Les nouveaux secrets clients sont affichés sur stdout une seule fois — conservez-les précieusement.

Le script de seed lit `DATABASE_URL`, `KLUI_BOARD_URL` (défaut `http://localhost:3001`) et `KLUI_TODO_URL` (défaut `http://localhost:3003`).

### 2. Configurer l’application cliente

Sur l’application Klui (par ex. Klui Board ou Klui Todo), définissez :

```bash
KLUI_AUTH_ISSUER=https://app.klui.fr
KLUI_AUTH_CLIENT_ID=<client_id issu du seed ou de l’UI d’admin>
KLUI_AUTH_CLIENT_SECRET=<client_secret affiché une seule fois à la création>
```

L’application découvrira automatiquement tous les endpoints via `https://app.klui.fr/.well-known/openid-configuration`.

### 3. Intégration au Hub (optionnel)

Pour qu’une app apparaisse dans le lanceur du hub et active les données widgets, définissez son URL sur **ce** serveur :

```bash
KLUI_TODO_URL=https://todo.klui.fr
KLUI_BOARD_URL=https://board.klui.fr
```

Le hub interroge alors `${KLUI_TODO_URL}/api/v1/widget` (et de même pour Board) avec un JWT EdDSA de courte durée portant l’audience de l’app (`klui-todo` / `klui-board`), signé avec la même clé publiée sur `/api/auth/jwks`.

## Référence API

### Endpoints publics

| Méthode | Chemin | Description |
| --- | --- | --- |
| `GET` | `/api/config` | Configuration publique : inscriptions autorisées, fournisseurs OAuth activés, existence d’utilisateurs |
| `GET` | `/api/health` | État de santé — `{ ok: true }` quand le serveur et la base sont joignables |
| `GET` | `/api/avatar/:userId` | Avatar public stable — image téléversée ou identicon SVG minidenticons généré |
| `GET` | `/api/hub/apps` | Liste des apps Klui configurées (id, nom, description, url, icône) |

### Endpoints authentifiés

| Méthode | Chemin | Description |
| --- | --- | --- |
| `GET` | `/api/me` | Profil de l’utilisateur courant |
| `PATCH` | `/api/me` | Mettre à jour le nom d’affichage — corps `{ name }` |
| `POST` | `/api/me/avatar` | Téléverser un avatar personnalisé — corps `{ dataUrl }` (data URL PNG/JPEG/WebP) |
| `DELETE` | `/api/me/avatar` | Supprimer l’avatar personnalisé (retour à l’identicon généré) |
| `GET` | `/api/hub/widgets` | Données widgets agrégées de toutes les apps Klui configurées |

### Endpoints administrateur

| Méthode | Chemin | Description |
| --- | --- | --- |
| `GET` | `/api/admin/clients` | Lister les clients OIDC (sans secrets) |
| `POST` | `/api/admin/clients` | Créer un client OIDC — retourne `clientSecret` une seule fois |
| `GET` | `/api/admin/clients/:clientId` | Détails d’un client |
| `PATCH` | `/api/admin/clients/:clientId` | Modifier un client |
| `DELETE` | `/api/admin/clients/:clientId` | Supprimer un client |

### Endpoints OIDC

Tous les endpoints OIDC sont servis sous `/api/auth` par Better Auth et `@better-auth/oauth-provider` :

| Chemin | Description |
| --- | --- |
| `/.well-known/openid-configuration` | Document de découverte OIDC |
| `/.well-known/oauth-authorization-server` | Métadonnées du serveur d’autorisation OAuth 2.0 |
| `/api/auth/oauth2/authorize` | Endpoint d’autorisation |
| `/api/auth/oauth2/token` | Endpoint de jeton |
| `/api/auth/oauth2/userinfo` | Endpoint UserInfo |
| `/api/auth/jwks` | JWKS (clés publiques de signature) |
| `/api/auth/oauth2/end-session` | Déconnexion initiée par le RP |
| `/api/auth/oauth2/register` | Enregistrement dynamique de clients (désactivé par défaut) |
| `/api/auth/oauth2/revoke` | Révocation de jetons |
| `/api/auth/oauth2/introspect` | Introspection de jetons |

## Scripts

| Commande | Description |
| --- | --- |
| `npm run dev` | Démarrer le serveur de dev Vite sur le port 3004 |
| `npm run build` | Compiler pour la production (Vite) |
| `npm run start` | Démarrer le serveur de production (`node scripts/serve.mjs`) |
| `npm run db:generate` | Générer les migrations Drizzle depuis les changements de schéma |
| `npm run db:migrate` | Appliquer les migrations de base de données en attente |
| `npm run db:studio` | Ouvrir Drizzle Studio (interface de base de données) |
| `npm run seed:clients` | Seeder idempotemment les clients OIDC Klui Board et Klui Todo |
| `npm test` | Lancer la suite de tests (Vitest) |
| `npm run typecheck` | Vérification de types avec `tsc --noEmit` |

## Pages

| Route | Description |
| --- | --- |
| `/` | Page d’accueil Hub — lanceur d’apps, bannières ASCII, horloge, palette de commandes |
| `/login` | Connexion (e-mail/mot de passe + OAuth GitHub/Discord optionnel) |
| `/signup` | Création de compte — le premier utilisateur devient administrateur |
| `/account` | Profil : nom d’affichage, avatar, comptes liés, sessions |
| `/settings` | Redirige vers `/account` |
| `/admin/clients` | Administration : gestion des clients OIDC |
| `/oauth/consent` | Écran de consentement OAuth (descriptions de scopes en français) |

## Documentation

- [README.md](./README.md) — documentation in English
- [DESIGN.md](./DESIGN.md) — système de design de l’écosystème Klui
