# Setup Guide

Everything you need to run Klui App locally or in production.

## Prerequisites

- Node.js 22+
- PostgreSQL 17+ (or use the Docker Compose setup below)

## Local Development

```bash
npm install
cp .env.example .env
# Edit .env — at minimum set DATABASE_URL and BETTER_AUTH_SECRET
npm run db:migrate
npm run dev
```

The app runs on `http://localhost:3004`.

## Docker Compose

```bash
# Generate a secret first:
openssl rand -hex 32

# Set BETTER_AUTH_SECRET in your environment or a .env file, then:
docker compose up -d
```

The compose stack starts the app on port `3004` alongside a PostgreSQL 17 container. Database migrations run automatically on startup via the Docker entrypoint.

## Configuration

All configuration is via environment variables. See [`.env.example`](../.env.example) for a commented template.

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
| `KLUI_NOTE_URL` | Base URL of Klui Note (e.g. `https://note.klui.fr`). Enables the app in the hub launcher and widgets. | — (omitted) |
| `KLUI_OAUTH_INSECURE_REDIRECT_ORIGINS` | Comma-separated list of client app origins allowed to use plain-`http://` OAuth redirect URIs. **For local LAN/test deployments only** — leave empty in production to keep the strict HTTPS-only policy. | — (strict) |
| `PORT` | HTTP port to listen on. | `3004` |
| `HOST` | Host interface to bind. | `0.0.0.0` |
| `NODE_ENV` | Set to `production` for production deployments (enforces secret strength). | `development` |

## Connecting Klui Apps

Each Klui app (Board, Todo, etc.) authenticates against this server as an OIDC client.

### 1. Register the Client

Either use the admin UI at `/admin/clients`, or seed the default clients:

```bash
npm run seed:clients
```

This idempotently registers **Klui Board** and **Klui Todo** with their redirect URIs. New client secrets are printed to stdout exactly once — store them securely.

The seed script reads `DATABASE_URL`, `KLUI_BOARD_URL` (default `http://localhost:3001`), and `KLUI_TODO_URL` (default `http://localhost:3003`).

### 2. Configure the Client App

On the Klui app side (e.g. Klui Board or Klui Todo), set:

```bash
KLUI_AUTH_ISSUER=https://app.klui.fr
KLUI_AUTH_CLIENT_ID=<client_id from seeding or admin UI>
KLUI_AUTH_CLIENT_SECRET=<client_secret shown once at creation>
```

The app will discover all endpoints automatically via `https://app.klui.fr/.well-known/openid-configuration`.

### 3. Hub Integration (Optional)

To make an app appear in the hub launcher and enable widget data, set its URL on **this** server:

```bash
KLUI_TODO_URL=https://todo.klui.fr
KLUI_BOARD_URL=https://board.klui.fr
KLUI_NOTE_URL=https://note.klui.fr
```

The hub then fetches `${KLUI_TODO_URL}/api/v1/widget` (and likewise for Board and Note) using a short-lived EdDSA JWT bearing the app's audience (`klui-todo` / `klui-board` / `klui-note`), signed with the same key published at `/api/auth/jwks`.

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
