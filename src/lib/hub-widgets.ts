/**
 * Widget fetching logic for Klui Hub apps.
 *
 * Pure async functions — no route/request coupling, fully testable.
 */

import type { HubApp } from '~/lib/hub-apps'
import { signWidgetToken } from '~/lib/widget-jwt'

export interface WidgetResult {
  status: 'ok' | 'unlinked' | 'error'
  url: string
  data?: unknown
}

const FETCH_TIMEOUT_MS = 4000

export interface FetchWidgetOptions {
  signToken?: (aud: string) => Promise<string>
  fetchFn?: typeof fetch
  timeoutMs?: number
}

/**
 * Fetch the widget data for a single Klui app.
 *
 * Signs a short-lived JWT with the app's audience, then GETs
 * `${app.url}/api/v1/widget` with `Authorization: Bearer <token>`.
 *
 * Returns `unlinked` on 401/403, `error` on any failure or timeout,
 * `ok` with parsed JSON data on success. Never throws.
 */
export async function fetchAppWidget(
  app: HubApp,
  user: { id: string; email: string },
  options: FetchWidgetOptions = {},
): Promise<WidgetResult> {
  const signToken =
    options.signToken ??
    ((aud: string) => signWidgetToken({ sub: user.id, email: user.email, aud }))
  const fetchFn = options.fetchFn ?? fetch
  const timeoutMs = options.timeoutMs ?? FETCH_TIMEOUT_MS

  try {
    const token = await signToken(app.aud)

    const res = await fetchFn(`${app.url}/api/v1/widget`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    })

    if (res.status === 401 || res.status === 403) {
      return { status: 'unlinked', url: app.url }
    }
    if (!res.ok) {
      return { status: 'error', url: app.url }
    }

    const data = await res.json()

    // Upstream returns HTTP 200 with { linked: false } when the user
    // has not yet authenticated to that app via SSO.
    if (
      typeof data === 'object' &&
      data !== null &&
      'linked' in data &&
      (data as { linked: unknown }).linked === false
    ) {
      return { status: 'unlinked', url: app.url }
    }

    return { status: 'ok', url: app.url, data }
  } catch {
    return { status: 'error', url: app.url }
  }
}

/**
 * Fetch widgets for all configured apps in parallel.
 * Returns a record keyed by app id. Never throws — one app being down
 * must not break the others.
 */
export async function fetchAllWidgets(
  apps: HubApp[],
  user: { id: string; email: string },
  options: FetchWidgetOptions = {},
): Promise<Record<string, WidgetResult>> {
  const results = await Promise.allSettled(
    apps.map((app) => fetchAppWidget(app, user, options)),
  )

  const widgets: Record<string, WidgetResult> = {}
  for (let i = 0; i < apps.length; i++) {
    const result = results[i]
    widgets[apps[i].id] =
      result.status === 'fulfilled'
        ? result.value
        : { status: 'error', url: apps[i].url }
  }
  return widgets
}
