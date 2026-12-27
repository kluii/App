<div align="center">

[![Klui App — OIDC](./docs/banner.png)](https://app.klui.fr)

### Central hub launcher and OIDC 2.1 identity provider for Klui.

**One account, unified SSO, and a minimalist launcher for every self-hosted Klui app.**

[English](./README.md) · [Français](./LISEZMOI.md)

<img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT License" />
<img src="https://img.shields.io/badge/TanStack-Start-FF4154?logo=tanstack&logoColor=white" alt="TanStack Start" />
<img src="https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&logoColor=white" alt="PostgreSQL" />
<img src="https://img.shields.io/badge/MCP-Native-6B46C1" alt="MCP Native" />
<img src="https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white" alt="Docker" />

</div>

## Overview

Klui App is the central identity provider and hub launcher for the self-hostable [Klui](https://github.com/kluii) ecosystem. It provides unified SSO across all Klui apps via OIDC 2.1, plus a minimalist homepage that aggregates your apps into one calm, monochrome launcher. Runs at `app.klui.fr` in production.

## Key Features

- **OIDC 2.1 provider** — EdDSA-signed tokens, PKCE, discovery, refresh tokens, and RP-initiated global logout.
- **Hub launcher** — featured app carousel with interactive ASCII art, dynamic clock, and `Cmd/Ctrl+K` command palette.
- **Widget JWTs** — short-lived EdDSA tokens let the hub fetch live data (e.g. daily task count) from connected Klui apps.
- **Account management** — display name, custom avatars or generated minidenticons, linked OAuth accounts, active sessions.
- **Admin client management** — create, edit, and delete OIDC clients from the web UI; idempotent seeding for Klui Board and Todo.

## Quick Start

```bash
# Generate a secret first:
openssl rand -hex 32

# Set BETTER_AUTH_SECRET in your environment or a .env file, then:
docker compose up -d
```

The app starts on `http://localhost:3004` alongside PostgreSQL 17. See [docs/setup.md](./docs/setup.md) for local development, environment variables, and client seeding.

## Documentation

| Guide | Description |
| --- | --- |
| [Setup](./docs/setup.md) | Prerequisites, environment variables, local dev, Docker Compose, client seeding |
| [OIDC Provider](./docs/oidc.md) | Endpoints, EdDSA/JWKS, PKCE, scopes, grants, consent, admin client management |
| [Architecture](./docs/architecture.md) | Hub homepage, ASCII carousel, widget JWTs, avatars, OAuth linking |
| [Design](./DESIGN.md) | Visual guidelines and Klui monochrome design rules |
| [Credits](./docs/credits.md) | Open-source libraries and tools powering Klui App |

## License

MIT — see [LICENSE](./LICENSE).
