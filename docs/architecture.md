# Architecture Guide

Technical deep-dive into the Klui App hub launcher and identity provider.

## Hub Homepage (`/`)

A minimalist launcher for your Klui apps:

- **Featured app carousel** with interactive ASCII art banners — three deterministic presets: *Aurore* (aurora waves), *Nébuleuse* (nebula clouds), and *Prisme* (light beams), each with character-level hover interaction.
- **Dynamic clock** showing local browser time, refreshed every 30 seconds.
- **Daily task count** from Klui Todo, fetched via short-lived (30s) EdDSA widget JWTs signed with the same key published at `/api/auth/jwks`.
- **`Cmd/Ctrl+K` command palette** for quick navigation to apps, account, admin, and sign-out.
- **Compact monochrome app list** below the carousel.

### ASCII Art Carousel

The carousel renders deterministic ASCII art banners generated from three presets defined in `src/lib/ascii-art.ts`. Each preset produces a unique visual pattern rendered character-by-character on a canvas with hover interaction. The presets are:

| Preset | Description |
| --- | --- |
| *Aurore* | Aurora wave patterns |
| *Nébuleuse* | Nebula cloud patterns |
| *Prisme* | Light beam patterns |

### Widget JWTs

The hub fetches widget data (e.g. daily task count from Klui Todo) by signing short-lived (30-second) EdDSA JWTs with the same key published at `/api/auth/jwks`. Each JWT bears the target app's audience (`klui-todo` / `klui-board`). The signing logic lives in `src/lib/widget-jwt.ts`.

## Account Management (`/account`)

- Edit **display name**.
- **Avatars**: deterministic local [minidenticons](https://github.com/laurentpayot/minidenticons) SVG identicons generated from the user ID, or upload a custom PNG/JPEG/WebP picture — served at the stable public URL `/api/avatar/:userId`.
- **Linked OAuth accounts** (GitHub, Discord) with automatic account linking.
- **Active sessions** overview.

### Avatar System

Two avatar modes are supported:

1. **Generated identicons** — deterministic SVG identicons from `minidenticons`, seeded by the user ID. Always available as a fallback.
2. **Custom uploads** — PNG/JPEG/WebP images stored and served at `/api/avatar/:userId`. Removing a custom avatar reverts to the generated identicon.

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

## Tech Stack

Built with [TanStack Start](https://tanstack.com/start), [Better Auth](https://better-auth.com), [`@better-auth/oauth-provider`](https://www.better-auth.com/docs/plugins/oauth-provider), Drizzle ORM, and PostgreSQL.
