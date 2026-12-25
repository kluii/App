import { describe, it, expect } from 'vitest'
import {
  validateAvatarDataUrl,
  MAX_AVATAR_BYTES,
} from '~/lib/avatar-upload'

/** Build a minimal valid PNG data URL (1x1 transparent pixel). */
function makePngDataUrl(): string {
  // 1x1 transparent PNG
  const base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  return `data:image/png;base64,${base64}`
}

/** Build a minimal valid JPEG data URL. */
function makeJpegDataUrl(): string {
  // Minimal JFIF header
  const base64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//2wBDAP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//AP//wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwA//9k='
  return `data:image/jpeg;base64,${base64}`
}

describe('avatar upload validation', () => {
  it('rejects empty string', () => {
    const result = validateAvatarDataUrl('')
    expect(result.valid).toBe(false)
  })

  it('rejects non-data-URL string', () => {
    const result = validateAvatarDataUrl('https://example.com/avatar.png')
    expect(result.valid).toBe(false)
    expect(result.error).toContain('format')
  })

  it('rejects SVG data URL', () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>').toString('base64')
    const result = validateAvatarDataUrl(`data:image/svg+xml;base64,${svg}`)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('Unsupported image type')
  })

  it('rejects HTML data URL', () => {
    const html = Buffer.from('<script>alert(1)</script>').toString('base64')
    const result = validateAvatarDataUrl(`data:text/html;base64,${html}`)
    expect(result.valid).toBe(false)
  })

  it('accepts a valid PNG data URL', () => {
    const result = validateAvatarDataUrl(makePngDataUrl())
    expect(result.valid).toBe(true)
    expect(result.mimeType).toBe('image/png')
  })

  it('accepts a valid JPEG data URL', () => {
    const result = validateAvatarDataUrl(makeJpegDataUrl())
    expect(result.valid).toBe(true)
    expect(result.mimeType).toBe('image/jpeg')
  })

  it('rejects PNG with wrong magic bytes', () => {
    // Valid base64 but not a real PNG
    const fake = Buffer.from('not a real png at all').toString('base64')
    const result = validateAvatarDataUrl(`data:image/png;base64,${fake}`)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('magic')
  })

  it('rejects oversized payload', () => {
    // Create a payload larger than MAX_AVATAR_BYTES
    const bigBuffer = Buffer.alloc(MAX_AVATAR_BYTES + 1, 0x89)
    const base64 = bigBuffer.toString('base64')
    const result = validateAvatarDataUrl(`data:image/png;base64,${base64}`)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('too large')
  })

  it('rejects invalid base64', () => {
    const result = validateAvatarDataUrl('data:image/png;base64,!!!invalid!!!')
    expect(result.valid).toBe(false)
  })

  it('exposes MAX_AVATAR_BYTES as 512KB', () => {
    expect(MAX_AVATAR_BYTES).toBe(512 * 1024)
  })
})
