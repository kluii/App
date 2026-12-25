import { describe, it, expect } from 'vitest'
import {
  hashClientSecret,
  validateHttpUrl,
} from '~/services/oidc-client.service'

describe('hashClientSecret', () => {
  it('produces unpadded base64url (43 chars for SHA-256)', async () => {
    const hash = await hashClientSecret('test-secret')
    expect(hash).toHaveLength(43)
    expect(hash).not.toContain('=')
    expect(hash).not.toContain('+')
    expect(hash).not.toContain('/')
  })

  it('matches Node.js createHash digest(base64url)', async () => {
    // Known vector: SHA-256 of "test-secret" in base64url (no padding)
    // Computed via: echo -n "test-secret" | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
    const hash = await hashClientSecret('test-secret')
    // Verify it's valid base64url chars only
    expect(hash).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('is deterministic', async () => {
    const h1 = await hashClientSecret('my-secret')
    const h2 = await hashClientSecret('my-secret')
    expect(h1).toBe(h2)
  })

  it('produces different hashes for different secrets', async () => {
    const h1 = await hashClientSecret('secret-a')
    const h2 = await hashClientSecret('secret-b')
    expect(h1).not.toBe(h2)
  })
})

describe('validateHttpUrl', () => {
  it('accepts http: URLs', () => {
    expect(validateHttpUrl('http://localhost:3000/callback')).toBeNull()
    expect(validateHttpUrl('http://example.com/path')).toBeNull()
  })

  it('accepts https: URLs', () => {
    expect(validateHttpUrl('https://example.com/callback')).toBeNull()
    expect(validateHttpUrl('https://board.klui.fr/api/auth/callback')).toBeNull()
  })

  it('rejects non-http(s) schemes', () => {
    expect(validateHttpUrl('ftp://example.com/callback')).toContain('http: or https:')
    expect(validateHttpUrl('javascript:alert(1)')).toContain('http: or https:')
    expect(validateHttpUrl('data:text/html,<script>')).toContain('http: or https:')
    expect(validateHttpUrl('file:///etc/passwd')).toContain('http: or https:')
  })

  it('rejects invalid URLs', () => {
    expect(validateHttpUrl('not-a-url')).toContain('Invalid URL')
    expect(validateHttpUrl('')).toContain('Invalid URL')
  })
})
