<div align="center">

[![Klui App — OIDC](./docs/banner.png)](https://app.klui.fr)

### Lanceur central et fournisseur d’identité OIDC 2.1 pour Klui.

**Un seul compte, un SSO unifié et un lanceur minimaliste pour chaque application Klui auto-hébergée.**

[English](./README.md) · [Français](./LISEZMOI.md)

<img src="https://img.shields.io/badge/License-MIT-blue" alt="Licence MIT" />
<img src="https://img.shields.io/badge/TanStack-Start-FF4154?logo=tanstack&logoColor=white" alt="TanStack Start" />
<img src="https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&logoColor=white" alt="PostgreSQL" />
<img src="https://img.shields.io/badge/MCP-Native-6B46C1" alt="MCP Natif" />
<img src="https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white" alt="Docker" />

</div>

## Vue d’ensemble

Klui App est le fournisseur d’identité central et le lanceur hub de l’écosystème [Klui](https://github.com/kluii) auto-hébergeable. Il fournit un SSO unifié pour toutes les applications Klui via OIDC 2.1, ainsi qu’une page d’accueil minimaliste qui regroupe vos applications dans un lanceur monochrome et apaisant. Accessible en production sur `app.klui.fr`.

## Fonctionnalités clés

- **Fournisseur OIDC 2.1** — jetons signés EdDSA, PKCE, découverte, refresh tokens et déconnexion globale initiée par le RP.
- **Lanceur hub** — carrousel d’applications à la une avec art ASCII interactif, horloge dynamique et palette de commandes `Cmd/Ctrl+K`.
- **JWT widgets** — des jetons EdDSA de courte durée permettent au hub de récupérer des données en direct (ex. nombre de tâches du jour) depuis les applications Klui connectées.
- **Gestion du compte** — nom d’affichage, avatars personnalisés ou minidenticons générés, comptes OAuth liés, sessions actives.
- **Administration des clients** — création, modification et suppression de clients OIDC depuis l’interface web ; seed idempotent pour Klui Board et Todo.

## Démarrage rapide

```bash
# Générez d’abord un secret :
openssl rand -hex 32

# Définissez BETTER_AUTH_SECRET dans votre environnement ou un fichier .env, puis :
docker compose up -d
```

L’application démarre sur `http://localhost:3004` aux côtés de PostgreSQL 17. Voir [docs/setup.md](./docs/setup.md) pour le développement local, les variables d’environnement et le seeding des clients.

## Documentation

| Guide | Description |
| --- | --- |
| [Installation](./docs/setup.md) | Prérequis, variables d’environnement, dev local, Docker Compose, seeding des clients |
| [Fournisseur OIDC](./docs/oidc.md) | Endpoints, EdDSA/JWKS, PKCE, scopes, grants, consentement, gestion des clients admin |
| [Architecture](./docs/architecture.md) | Page d’accueil hub, carrousel ASCII, JWT widgets, avatars, liaison OAuth |
| [Design](./DESIGN.md) | Règles visuelles et design system monochrome Klui |
| [Crédits](./docs/credits.md) | Bibliothèques et outils open-source propulsant Klui App |

## Licence

MIT — voir [LICENSE](./LICENSE).
