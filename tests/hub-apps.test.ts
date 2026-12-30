import { describe, it, expect } from 'vitest'
import { normalizeAppUrl, getHubApps, getHubApp } from '~/lib/hub-apps'

describe('normalizeAppUrl', () => {
  it('returns null for undefined, null, empty, whitespace', () => {
    expect(normalizeAppUrl(undefined)).toBeNull()
    expect(normalizeAppUrl(null)).toBeNull()
    expect(normalizeAppUrl('')).toBeNull()
    expect(normalizeAppUrl('   ')).toBeNull()
  })

  it('trims whitespace', () => {
    expect(normalizeAppUrl('  https://todo.klui.fr  ')).toBe('https://todo.klui.fr')
  })

  it('strips trailing slashes', () => {
    expect(normalizeAppUrl('https://todo.klui.fr/')).toBe('https://todo.klui.fr')
    expect(normalizeAppUrl('https://todo.klui.fr///')).toBe('https://todo.klui.fr')
  })

  it('accepts http and https', () => {
    expect(normalizeAppUrl('https://todo.klui.fr')).toBe('https://todo.klui.fr')
    expect(normalizeAppUrl('http://localhost:3001')).toBe('http://localhost:3001')
  })

  it('rejects non-http(s) schemes', () => {
    expect(normalizeAppUrl('ftp://evil.com')).toBeNull()
    expect(normalizeAppUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeAppUrl('data:text/html,<script>')).toBeNull()
  })

  it('rejects invalid URLs', () => {
    expect(normalizeAppUrl('not-a-url')).toBeNull()
    expect(normalizeAppUrl('://missing-protocol')).toBeNull()
  })

  it('rejects URLs with embedded credentials', () => {
    expect(normalizeAppUrl('https://user:pass@todo.klui.fr')).toBeNull()
    expect(normalizeAppUrl('https://user@todo.klui.fr')).toBeNull()
    expect(normalizeAppUrl('https://:pass@todo.klui.fr')).toBeNull()
  })

  it('strips query string and hash', () => {
    expect(normalizeAppUrl('https://todo.klui.fr?foo=bar')).toBe('https://todo.klui.fr')
    expect(normalizeAppUrl('https://todo.klui.fr#section')).toBe('https://todo.klui.fr')
    expect(normalizeAppUrl('https://todo.klui.fr/path?foo=bar#hash')).toBe('https://todo.klui.fr/path')
  })

  it('preserves pathname while stripping query/hash', () => {
    expect(normalizeAppUrl('https://todo.klui.fr/app/')).toBe('https://todo.klui.fr/app')
    expect(normalizeAppUrl('https://todo.klui.fr/app/?x=1#y')).toBe('https://todo.klui.fr/app')
  })
})

describe('getHubApps', () => {
  it('returns empty array when no env vars set', () => {
    expect(getHubApps({})).toEqual([])
  })

  it('returns empty array when env vars are empty strings', () => {
    expect(getHubApps({ KLUI_TODO_URL: '', KLUI_BOARD_URL: '' })).toEqual([])
  })

  it('includes todo when KLUI_TODO_URL is set', () => {
    const apps = getHubApps({ KLUI_TODO_URL: 'https://todo.klui.fr' })
    expect(apps).toHaveLength(1)
    expect(apps[0]).toMatchObject({
      id: 'todo',
      name: 'Klui Todo',
      url: 'https://todo.klui.fr',
      aud: 'klui-todo',
    })
  })

  it('includes board when KLUI_BOARD_URL is set', () => {
    const apps = getHubApps({ KLUI_BOARD_URL: 'https://board.klui.fr' })
    expect(apps).toHaveLength(1)
    expect(apps[0]).toMatchObject({
      id: 'board',
      name: 'Klui Board',
      url: 'https://board.klui.fr',
      aud: 'klui-board',
    })
  })

  it('includes both apps when both env vars are set', () => {
    const apps = getHubApps({
      KLUI_TODO_URL: 'https://todo.klui.fr',
      KLUI_BOARD_URL: 'https://board.klui.fr',
    })
    expect(apps).toHaveLength(2)
    expect(apps.map((a) => a.id)).toEqual(['todo', 'board'])
  })

  it('includes note when KLUI_NOTE_URL is set', () => {
    const apps = getHubApps({ KLUI_NOTE_URL: 'https://note.klui.fr' })
    expect(apps).toHaveLength(1)
    expect(apps[0]).toMatchObject({
      id: 'note',
      name: 'Klui Note',
      url: 'https://note.klui.fr',
      aud: 'klui-note',
    })
  })

  it('includes all three apps when all env vars are set', () => {
    const apps = getHubApps({
      KLUI_TODO_URL: 'https://todo.klui.fr',
      KLUI_BOARD_URL: 'https://board.klui.fr',
      KLUI_NOTE_URL: 'https://note.klui.fr',
    })
    expect(apps).toHaveLength(3)
    expect(apps.map((a) => a.id)).toEqual(['todo', 'board', 'note'])
  })

  it('normalizes URLs (trailing slash stripped)', () => {
    const apps = getHubApps({ KLUI_TODO_URL: 'https://todo.klui.fr/' })
    expect(apps[0].url).toBe('https://todo.klui.fr')
  })

  it('omits apps with invalid URLs', () => {
    const apps = getHubApps({
      KLUI_TODO_URL: 'not-a-valid-url',
      KLUI_BOARD_URL: 'https://board.klui.fr',
    })
    expect(apps).toHaveLength(1)
    expect(apps[0].id).toBe('board')
  })
})

describe('getHubApp', () => {
  it('returns the app when configured', () => {
    const app = getHubApp('todo', { KLUI_TODO_URL: 'https://todo.klui.fr' })
    expect(app).not.toBeNull()
    expect(app?.id).toBe('todo')
  })

  it('returns null when not configured', () => {
    expect(getHubApp('todo', {})).toBeNull()
    expect(getHubApp('board', { KLUI_TODO_URL: 'https://todo.klui.fr' })).toBeNull()
    expect(getHubApp('note', {})).toBeNull()
  })

  it('returns the note app when configured', () => {
    const app = getHubApp('note', { KLUI_NOTE_URL: 'https://note.klui.fr' })
    expect(app).not.toBeNull()
    expect(app?.id).toBe('note')
  })
})
