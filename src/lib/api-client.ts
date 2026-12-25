/**
 * Client-side API helpers for Klui.
 */

import type {
  HubAppDTO,
  HubWidgetsDTO,
  OidcClientDTO,
  OidcClientCreatedDTO,
  PublicConfigDTO,
  UserDTO,
} from '~/types/auth'

async function fetchJson<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
    credentials: 'same-origin',
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(body.error ?? `Request failed: ${res.status}`)
  }
  return res.json() as Promise<T>
}

export function getConfig(): Promise<PublicConfigDTO> {
  return fetchJson<PublicConfigDTO>('/api/config')
}

export function getMe(): Promise<{ user: UserDTO }> {
  return fetchJson<{ user: UserDTO }>('/api/me')
}

export function updateMe(input: {
  name?: string
  winkfoldStyle?: string | null
}): Promise<{ user: UserDTO }> {
  return fetchJson<{ user: UserDTO }>('/api/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function uploadAvatar(dataUrl: string): Promise<{ user: UserDTO }> {
  return fetchJson<{ user: UserDTO }>('/api/me/avatar', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  })
}

export function removeAvatar(): Promise<{ user: UserDTO }> {
  return fetchJson<{ user: UserDTO }>('/api/me/avatar', {
    method: 'DELETE',
  })
}

// ---------------------------------------------------------------------------
// Admin OIDC client management
// ---------------------------------------------------------------------------

export function listClients(): Promise<{ clients: OidcClientDTO[] }> {
  return fetchJson<{ clients: OidcClientDTO[] }>('/api/admin/clients')
}

export function createClient(input: {
  name: string
  redirectUris: string[]
  postLogoutRedirectUris?: string[]
  skipConsent?: boolean
  enableEndSession?: boolean
}): Promise<{ client: OidcClientCreatedDTO }> {
  return fetchJson<{ client: OidcClientCreatedDTO }>('/api/admin/clients', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateClient(
  clientId: string,
  input: {
    name?: string
    redirectUris?: string[]
    postLogoutRedirectUris?: string[]
    skipConsent?: boolean
    enableEndSession?: boolean
    disabled?: boolean
  },
): Promise<{ client: OidcClientDTO }> {
  return fetchJson<{ client: OidcClientDTO }>(
    `/api/admin/clients/${encodeURIComponent(clientId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  )
}

export function deleteClient(
  clientId: string,
): Promise<{ ok: boolean }> {
  return fetchJson<{ ok: boolean }>(
    `/api/admin/clients/${encodeURIComponent(clientId)}`,
    { method: 'DELETE' },
  )
}

// ---------------------------------------------------------------------------
// Klui Hub
// ---------------------------------------------------------------------------

export function getHubApps(): Promise<{ apps: HubAppDTO[] }> {
  return fetchJson<{ apps: HubAppDTO[] }>('/api/hub/apps')
}

export function getHubWidgets(): Promise<HubWidgetsDTO> {
  return fetchJson<HubWidgetsDTO>('/api/hub/widgets')
}
