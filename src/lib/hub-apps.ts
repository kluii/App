/**
 * Klui Hub app registry.
 *
 * Reads configured Klui apps from environment variables. Each app is
 * enabled by setting its URL env var; unset or empty means the app is
 * omitted from both the launcher and the widgets.
 *
 * Pure functions — no server-only imports, fully unit-testable.
 */

export interface HubApp {
  id: 'todo' | 'board' | 'note'
  name: string
  description: string
  url: string
  icon: string
  /** JWT audience used when signing widget tokens for this app. */
  aud: string
}

/** Raw env var name → app metadata. */
const APP_DEFS: Record<
  string,
  { id: 'todo' | 'board' | 'note'; name: string; description: string; icon: string; aud: string }
> = {
  KLUI_TODO_URL: {
    id: 'todo',
    name: 'Klui Todo',
    description: 'Vos tâches du jour, en un coup d’œil',
    icon: 'check-square',
    aud: 'klui-todo',
  },
  KLUI_BOARD_URL: {
    id: 'board',
    name: 'Klui Board',
    description: 'Vos tableaux et cartes récentes',
    icon: 'kanban',
    aud: 'klui-board',
  },
  KLUI_NOTE_URL: {
    id: 'note',
    name: 'Klui Note',
    description: 'Markdown notes & folder-scoped MCP',
    icon: 'notebook-pen',
    aud: 'klui-note',
  },
}

/**
 * Normalize a raw URL string: trim, strip trailing slashes, validate scheme,
 * reject embedded credentials, strip query/hash.
 * Returns null when the value is empty, invalid, or has credentials.
 */
export function normalizeAppUrl(raw: string | undefined | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (url.username || url.password) return null
    // Normalize to origin + clean pathname (no query, no hash, no trailing slash)
    const pathname = url.pathname.replace(/\/+$/, '')
    return url.origin + pathname
  } catch {
    return null
  }
}

/**
 * Resolve the list of configured Klui apps from the environment.
 * Apps whose env var is unset, empty, or invalid are omitted.
 */
export function getHubApps(
  env: Record<string, string | undefined> = process.env,
): HubApp[] {
  const apps: HubApp[] = []
  for (const [envVar, def] of Object.entries(APP_DEFS)) {
    const url = normalizeAppUrl(env[envVar])
    if (!url) continue
    apps.push({
      id: def.id,
      name: def.name,
      description: def.description,
      url,
      icon: def.icon,
      aud: def.aud,
    })
  }
  return apps
}

/** Look up a single configured app by id. */
export function getHubApp(
  id: 'todo' | 'board' | 'note',
  env: Record<string, string | undefined> = process.env,
): HubApp | null {
  return getHubApps(env).find((a) => a.id === id) ?? null
}
