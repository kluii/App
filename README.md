<div align="center">

[![Klui App — OIDC](./docs/banner.png)](https://app.klui.fr)

</div>

# Klui App

Central minimalist hub launcher and OIDC 2.1 identity provider for the self-hostable [Klui](https://github.com/kluii) ecosystem. Runs at `app.klui.fr` in production.

Built with [TanStack Start](https://tanstack.com/start), [Better Auth](https://better-auth.com), [`@better-auth/oauth-provider`](https://www.better-auth.com/docs/plugins/oauth-provider), Drizzle ORM, and PostgreSQL.

## Features

### Hub homepage (`/`)

A minimalist launcher for your Klui apps:

- **Featured app carousel** with interactive ASCII art banners — three deterministic presets: *Aurore* (aurora waves), *Nébuleuse* (nebula clouds), and *Prisme* (light beams), each with character-level hover interaction.
- **Dynamic clock** showing local browser time, refreshed every 30 seconds.
- **Daily task count** from Klui Todo, fetched via short-lived (30s) EdDSA widget JWTs signed with the same key published at `/api/auth/jwks`.
- **`Cmd/Ctrl+K` command palette** for quick navigation to apps, account, admin, and sign-out.
- **Compact monochrome app list** below the carousel.

### OIDC 2.1 / OpenID Connect provider

A full identity provider powered by `@better-auth/oauth-provider` and the Better Auth `jwt` plugin:

- **EdDSA** ID token signing (keys published at `/api/auth/jwks`).
- **PKCE** required (`S256` code challenge method).
- **Discovery** at `/.well-known/openid-configuration` and `/.well-known/oauth-authorization-server`.
- **Scopes**: `openid`, `profile`, `email`, `offline_access`.
- **Grant types**: `authorization_code`, `refresh_token`, `client_credentials`.
- **RP-initiated global logout** at `/api/auth/oauth2/end-session`.
- Consent screen at `/oauth/consent` with human-readable French scope descriptions.

### Account management (`/account`)

- Edit **display name**.
- **Avatars**: deterministic local [minidenticons](https://github.com/laurentpayot/minidenticons) SVG identicons generated from the user ID, or upload a custom PNG/JPEG/WebP picture — served at the stable public URL `/api/avatar/:userId`.
- **Linked OAuth accounts** (GitHub, Discord) with automatic account linking.
- **Active sessions** overview.

### Admin (`/admin/clients`)

- Create, edit, enable/disable, and delete **OIDC clients** from the web UI.
- Client secrets are shown exactly once at creation.
- Idempotent seeding helper: `npm run seed:clients` registers Klui Board and Klui Todo without duplicates.

## Quick start

### Prerequisites

- Node.js 22+
- PostgreSQL 17+ (or use the Docker Compose setup below)

### Local development

```bash
npm install
cp .env.example .env
# Edit .env — at minimum set DATABASE_URL and BETTER_AUTH_SECRET
npm run db:migrate
npm run dev
```

The app runs on `http://localhost:3004`.

### Docker Compose

```bash
# Generate a secret first:
openssl rand -hex 32

# Set BETTER_AUTH_SECRET in your environment or a .env file, then:
docker compose up -d
```

The compose stack starts the app on port `3004` alongside a PostgreSQL 17 container. Database migrations run automatically on startup via the Docker entrypoint.

## Configuration

All configuration is via environment variables. See [`.env.example`](./.env.example) for a commented template.

| Variable | Description | Default |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string | `postgres://postgres:postgres@localhost:5432/klui_auth` |
| `BETTER_AUTH_SECRET` | Secret for signing session tokens and JWTs. **Must be 32+ random characters in production** — generate with `openssl rand -hex 32`. The server refuses to start in production with a missing, short, or placeholder secret. | dev fallback (non-production only) |
| `BETTER_AUTH_URL` | Public base URL of this server, used for OAuth callbacks and OIDC issuer. Set to `https://app.klui.fr` in production. | `http://localhost:3004` |
| `ALLOW_SIGNUP` | Set to `false` to disable new signups once at least one user exists. The first user always becomes admin. | `true` |
| `ADMIN_EMAIL` | Email address that automatically receives the `admin` role on signup (when verified, or when it is the first user). | — |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth app credentials. Callback URL: `https://app.klui.fr/api/auth/callback/github`. | — (disabled) |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Discord OAuth app credentials. Callback URL: `https://app.klui.fr/api/auth/callback/discord`. | — (disabled) |
| `KLUI_TODO_URL` | Base URL of Klui Todo (e.g. `https://todo.klui.fr`). Enables the app in the hub launcher and widgets. | — (omitted) |
| `KLUI_BOARD_URL` | Base URL of Klui Board (e.g. `https://board.klui.fr`). Enables the app in the hub launcher and widgets. | — (omitted) |
| `KLUI_OAUTH_INSECURE_REDIRECT_ORIGINS` | Comma-separated list of client app origins allowed to use plain-`http://` OAuth redirect URIs. **For local LAN/test deployments only** — leave empty in production to keep the strict HTTPS-only policy. | — (strict) |
| `PORT` | HTTP port to listen on. | `3004` |
| `HOST` | Host interface to bind. | `0.0.0.0` |
| `NODE_ENV` | Set to `production` for production deployments (enforces secret strength). | `development` |

## Connecting Klui apps

Each Klui app (Board, Todo, etc.) authenticates against this server as an OIDC client.

### 1. Register the client

Either use the admin UI at `/admin/clients`, or seed the default clients:

```bash
npm run seed:clients
```

This idempotently registers **Klui Board** and **Klui Todo** with their redirect URIs. New client secrets are printed to stdout exactly once — store them securely.

The seed script reads `DATABASE_URL`, `KLUI_BOARD_URL` (default `http://localhost:3001`), and `KLUI_TODO_URL` (default `http://localhost:3003`).

### 2. Configure the client app

On the Klui app side (e.g. Klui Board or Klui Todo), set:

```bash
KLUI_AUTH_ISSUER=https://app.klui.fr
KLUI_AUTH_CLIENT_ID=<client_id from seeding or admin UI>
KLUI_AUTH_CLIENT_SECRET=<client_secret shown once at creation>
```

The app will discover all endpoints automatically via `https://app.klui.fr/.well-known/openid-configuration`.

### 3. Hub integration (optional)

To make an app appear in the hub launcher and enable widget data, set its URL on **this** server:

```bash
KLUI_TODO_URL=https://todo.klui.fr
KLUI_BOARD_URL=https://board.klui.fr
```

The hub then fetches `${KLUI_TODO_URL}/api/v1/widget` (and likewise for Board) using a short-lived EdDSA JWT bearing the app's audience (`klui-todo` / `klui-board`), signed with the same key published at `/api/auth/jwks`.

## API reference

### Public endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/config` | Public runtime config: signup allowed, enabled OAuth providers, whether any users exist |
| `GET` | `/api/health` | Health check — `{ ok: true }` when server and database are reachable |
| `GET` | `/api/avatar/:userId` | Stable public avatar — custom uploaded image or generated minidenticon SVG |
| `GET` | `/api/hub/apps` | List of configured Klui apps (id, name, description, url, icon) |

### Authenticated endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/me` | Current user profile |
| `PATCH` | `/api/me` | Update display name — body `{ name }` |
| `POST` | `/api/me/avatar` | Upload custom avatar — body `{ dataUrl }` (PNG/JPEG/WebP data URL) |
| `DELETE` | `/api/me/avatar` | Remove custom avatar (reverts to generated identicon) |
| `GET` | `/api/hub/widgets` | Aggregated widget data from all configured Klui apps |

### Admin endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/admin/clients` | List OIDC clients (no secrets) |
| `POST` | `/api/admin/clients` | Create OIDC client — returns `clientSecret` once |
| `GET` | `/api/admin/clients/:clientId` | Get client details |
| `PATCH` | `/api/admin/clients/:clientId` | Update client |
| `DELETE` | `/api/admin/clients/:clientId` | Delete client |

### OIDC endpoints

All OIDC endpoints are served under `/api/auth` by Better Auth and `@better-auth/oauth-provider`:

| Path | Description |
| --- | --- |
| `/.well-known/openid-configuration` | OIDC discovery document |
| `/.well-known/oauth-authorization-server` | OAuth 2.0 authorization server metadata |
| `/api/auth/oauth2/authorize` | Authorization endpoint |
| `/api/auth/oauth2/token` | Token endpoint |
| `/api/auth/oauth2/userinfo` | UserInfo endpoint |
| `/api/auth/jwks` | JWKS (public signing keys) |
| `/api/auth/oauth2/end-session` | RP-initiated logout |
| `/api/auth/oauth2/register` | Dynamic client registration (disabled by default) |
| `/api/auth/oauth2/revoke` | Token revocation |
| `/api/auth/oauth2/introspect` | Token introspection |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server on port 3004 |
| `npm run build` | Build for production (Vite) |
| `npm run start` | Start the production server (`node scripts/serve.mjs`) |
| `npm run db:generate` | Generate Drizzle migrations from schema changes |
| `npm run db:migrate` | Apply pending database migrations |
| `npm run db:studio` | Open Drizzle Studio (database GUI) |
| `npm run seed:clients` | Idempotently seed Klui Board and Klui Todo OIDC clients |
| `npm test` | Run the test suite (Vitest) |
| `npm run typecheck` | Type-check with `tsc --noEmit` |

## Pages

| Route | Description |
| --- | --- |
| `/` | Hub homepage — app launcher, ASCII banners, clock, command palette |
| `/login` | Sign in (email/password + optional GitHub/Discord OAuth) |
| `/signup` | Create an account — the first user becomes admin |
| `/account` | Profile: display name, avatar, linked accounts, sessions |
| `/settings` | Redirects to `/account` |
| `/admin/clients` | Admin: OIDC client management |
| `/oauth/consent` | OAuth consent screen (French scope descriptions) |

## Documentation

- [LISEZMOI.md](./LISEZMOI.md) — documentation en français
- [DESIGN.md](./DESIGN.md) — Klui ecosystem design system
