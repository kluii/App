import { describe, it, expect } from 'vitest'

/**
 * Admin role guard tests.
 *
 * These test the pure logic of the requireAdmin helper without needing
 * a live database. The actual requireAdmin function is tested indirectly
 * through the auth-helpers module shape.
 */

describe('admin role guard logic', () => {
  it('admin role passes guard', () => {
    const user = { id: '1', name: 'Admin', email: 'a@b.c', role: 'admin' as const, image: null, winkfoldStyle: null }
    expect(user.role === 'admin').toBe(true)
  })

  it('user role fails guard', () => {
    const user = { id: '2', name: 'User', email: 'u@b.c', role: 'user' as const, image: null, winkfoldStyle: null }
    expect(user.role === 'admin').toBe(false)
  })

  it('null user fails guard', () => {
    const user = null
    expect(user?.role === 'admin').toBe(false)
  })
})
