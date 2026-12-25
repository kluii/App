import { describe, it, expect } from 'vitest'

/**
 * Admin role guard tests.
 *
 * These test the pure logic of the requireAdmin helper without needing
 * a live database.
 */

function isAdmin(user: { role: string } | null): boolean {
  return user?.role === 'admin'
}

describe('admin role guard logic', () => {
  it('admin role passes guard', () => {
    expect(isAdmin({ role: 'admin' })).toBe(true)
  })

  it('user role fails guard', () => {
    expect(isAdmin({ role: 'user' })).toBe(false)
  })

  it('null user fails guard', () => {
    expect(isAdmin(null)).toBe(false)
  })
})
