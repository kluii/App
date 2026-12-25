# Klui

Hub central, widgets de données en direct et fournisseur d’identité OIDC pour l’écosystème Klui (`app.klui.fr`).

Construit avec TanStack Start, Better Auth et `@better-auth/oauth-provider`.

## Démarrage rapide

```bash
npm install
cp .env.example .env
npm run db:generate
npm run db:migrate
npm run dev
```

L’application tourne sur `http://localhost:3004` par défaut.

## Variables d’environnement

| Variable | Description | Défaut |
| --- | --- | --- |
| `DATABASE_URL` | Chaîne de connexion PostgreSQL | `postgres://postgres:postgres@localhost:5432/klui_auth` |
| `BETTER_AUTH_SECRET` | Secret de signature (32+ caractères en production) | — |
| `BETTER_AUTH_URL` | URL publique du serveur | `http://localhost:3004` |
| `ALLOW_SIGNUP` | Autoriser les nouvelles inscriptions (`true`/`false`) | `true` |
| `ADMIN_EMAIL` | E-mail recevant le rôle administrateur automatiquement | — |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | OAuth GitHub (optionnel) | — |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | OAuth Discord (optionnel) | — |
| `WINKFOLD_STYLE` | Pack de style d’avatar Winkfold | `stamps` |
| `KLUI_TODO_URL` | URL de Klui Todo (optionnel, ex. `https://todo.klui.fr`) | — |
| `KLUI_BOARD_URL` | URL de Klui Board (optionnel, ex. `https://board.klui.fr`) | — |
| `PORT` | Port d’écoute | `3004` |
| `HOST` | Hôte d’écoute | `0.0.0.0` |

## Endpoints OIDC

- `/.well-known/openid-configuration` — document de découverte OIDC
- `/.well-known/oauth-authorization-server` — métadonnées du serveur d’autorisation OAuth 2.0
- `/api/auth/oauth2/authorize` — endpoint d’autorisation
- `/api/auth/oauth2/token` — endpoint de jeton
- `/api/auth/oauth2/userinfo` — informations utilisateur
- `/api/auth/jwks` — clés publiques JWKS
- `/api/auth/oauth2/end-session` — déconnexion

## API

### Publique

- `GET /api/config` — configuration publique (flags, fournisseurs OAuth)
- `GET /api/health` — état du serveur et de la base de données
- `GET /api/avatar/:userId` — avatar public stable (SVG Winkfold ou image téléversée)
- `GET /api/hub/apps` — liste des applications Klui configurées

### Authentifiée

- `GET /api/me` — profil de l’utilisateur courant
- `PATCH /api/me` — mettre à jour le nom ou le style Winkfold
- `POST /api/me/avatar` — téléverser une photo de profil
- `DELETE /api/me/avatar` — réinitialiser la photo de profil
- `GET /api/hub/widgets` — widgets de données des applications Klui

### Administrateur

- `GET /api/admin/clients` — lister les clients OIDC
- `POST /api/admin/clients` — créer un client OIDC (secret affiché une seule fois)
- `GET /api/admin/clients/:clientId` — détails d’un client
- `PATCH /api/admin/clients/:clientId` — modifier un client
- `DELETE /api/admin/clients/:clientId` — supprimer un client

## Seed des clients

```bash
npm run seed:clients
```

Enregistre idempotemment les clients `Klui Board` et `Klui Todo`.

## Docker

```bash
docker compose up -d
```

## Documentation

Voir [DESIGN.md](./DESIGN.md) pour le système de design Klui.
