import { describe, it, expect } from 'vitest'
import { generateAvatarSvg } from '~/lib/avatar'

describe('generateAvatarSvg (minidenticons)', () => {
  it('returns an SVG document', () => {
    const svg = generateAvatarSvg('user-123')
    expect(svg).toContain('<svg')
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(svg).toContain('</svg>')
  })

  it('is deterministic for the same seed', () => {
    expect(generateAvatarSvg('user-123')).toBe(generateAvatarSvg('user-123'))
  })

  it('produces different avatars for different seeds', () => {
    expect(generateAvatarSvg('user-123')).not.toBe(generateAvatarSvg('user-456'))
    expect(generateAvatarSvg('a@b.c')).not.toBe(generateAvatarSvg('x@y.z'))
  })

  it('uses the configured saturation and lightness', () => {
    const svg = generateAvatarSvg('user-123')
    expect(svg).toContain('65%')
    expect(svg).toContain('50%')
  })

  it('renders rect cells inside a viewBox', () => {
    const svg = generateAvatarSvg('user-123')
    expect(svg).toContain('viewBox')
    expect(svg).toContain('<rect')
  })

  it('handles empty and unicode seeds without throwing', () => {
    expect(() => generateAvatarSvg('')).not.toThrow()
    expect(() => generateAvatarSvg('utilisateur-éè')).not.toThrow()
  })
})
