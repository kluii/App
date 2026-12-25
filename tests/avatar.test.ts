import { describe, it, expect } from 'vitest'
import {
  buildAvatarUrl,
  parseWinkfoldStyle,
  avatarUrlForUser,
  WINKFOLD_STYLES,
  DEFAULT_WINKFOLD_STYLE,
} from '~/lib/avatar'

describe('winkfold avatar', () => {
  it('parses valid style', () => {
    expect(parseWinkfoldStyle('stamps')).toBe('stamps')
    expect(parseWinkfoldStyle('doodles')).toBe('doodles')
  })

  it('falls back to default for invalid style', () => {
    expect(parseWinkfoldStyle('nonexistent')).toBe(DEFAULT_WINKFOLD_STYLE)
    expect(parseWinkfoldStyle('')).toBe(DEFAULT_WINKFOLD_STYLE)
    expect(parseWinkfoldStyle(null)).toBe(DEFAULT_WINKFOLD_STYLE)
    expect(parseWinkfoldStyle(undefined)).toBe(DEFAULT_WINKFOLD_STYLE)
  })

  it('normalizes case and whitespace', () => {
    expect(parseWinkfoldStyle('  STAMPS  ')).toBe('stamps')
    expect(parseWinkfoldStyle('Blocks')).toBe('blocks')
  })

  it('builds a valid avatar URL', () => {
    const url = buildAvatarUrl('user-123', 'stamps')
    expect(url).toContain('https://winkfold.akoder.xyz/api/avatar')
    expect(url).toContain('name=user-123')
    expect(url).toContain('pack=stamps')
  })

  it('URL-encodes the seed', () => {
    const url = buildAvatarUrl('user@example.com', 'stamps')
    expect(url).toContain('name=user%40example.com')
  })

  it('builds avatar URL for user object', () => {
    const url = avatarUrlForUser(
      { id: 'abc', email: 'a@b.c' },
      'pixels',
    )
    expect(url).toContain('name=abc')
    expect(url).toContain('pack=pixels')
  })

  it('exports all valid styles', () => {
    expect(WINKFOLD_STYLES).toContain('stamps')
    expect(WINKFOLD_STYLES).toContain('doodles')
    expect(WINKFOLD_STYLES.length).toBe(8)
  })
})
