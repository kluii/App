# OIDC Provider Guide

Klui App is a full OpenID Connect 2.1 identity provider powered by [`@better-auth/oauth-provider`](https://www.better-auth.com/docs/plugins/oauth-provider) and the Better Auth `jwt` plugin.

## Core Features

- **EdDSA** ID token signing (keys published at `/api/auth/jwks`).
- **PKCE** required (`S256` code challenge method).
- **Discovery** at `/.well-known/openid-configuration` and `/.well-known/oauth-authorization-server`.
- **Scopes**: `openid`, `profile`, `email`, `offline_access`.
- **Grant types**: `authorization_code`, `refresh_token`, `client_credentials`.
- **RP-initiated global logout** at `/api/auth/oauth2/end-session`.
- Consent screen at `/oauth/consent` with human-readable French scope descriptions.

## OIDC Endpoints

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

## Admin Client Management

Manage OIDC clients from the web UI at `/admin/clients`:

- Create, edit, enable/disable, and delete **OIDC clients**.
- Client secrets are shown exactly once at creation.
- Idempotent seeding helper: `npm run seed:clients` registers Klui Board and Klui Todo without duplicates.

### Admin API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/admin/clients` | List OIDC clients (no secrets) |
| `POST` | `/api/admin/clients` | Create OIDC client — returns `clientSecret` once |
| `GET` | `/api/admin/clients/:clientId` | Get client details |
| `PATCH` | `/api/admin/clients/:clientId` | Update client |
| `DELETE` | `/api/admin/clients/:clientId` | Delete client |

## API Reference

### Public Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/config` | Public runtime config: signup allowed, enabled OAuth providers, whether any users exist |
| `GET` | `/api/health` | Health check — `{ ok: true }` when server and database are reachable |
| `GET` | `/api/avatar/:userId` | Stable public avatar — custom uploaded image or generated minidenticon SVG |
| `GET` | `/api/hub/apps` | List of configured Klui apps (id, name, description, url, icon) |

### Authenticated Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/me` | Current user profile |
| `PATCH` | `/api/me` | Update display name — body `{ name }` |
| `POST` | `/api/me/avatar` | Upload custom avatar — body `{ dataUrl }` (PNG/JPEG/WebP data URL) |
| `DELETE` | `/api/me/avatar` | Remove custom avatar (reverts to generated identicon) |
| `GET` | `/api/hub/widgets` | Aggregated widget data from all configured Klui apps |
