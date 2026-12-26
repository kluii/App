import { describe, it, expect } from 'vitest'
import { assertWinkfoldStyleAllowed } from '~/services/user.service'
import { ServiceError } from '~/services/errors'

describe('assertWinkfoldStyleAllowed', () => {
  it('allows admins to set winkfoldStyle', () => {
    expect(() =>
      assertWinkfoldStyleAllowed({ role: 'admin' }, { winkfoldStyle: 'stamps' }),
    ).not.toThrow()
  })

  it('allows admins to clear winkfoldStyle', () => {
    expect(() =>
      assertWinkfoldStyleAllowed({ role: 'admin' }, { winkfoldStyle: null }),
    ).not.toThrow()
  })

  it('rejects non-admin sending winkfoldStyle with a 403 ServiceError', () => {
    try {
      assertWinkfoldStyleAllowed({ role: 'user' }, { winkfoldStyle: 'stamps' })
      expect.unreachable('should have thrown')
    } catch (err) {
      expect(err).toBeInstanceOf(ServiceError)
      expect((err as ServiceError).status).toBe(403)
    }
  })

  it('rejects non-admin clearing winkfoldStyle (null) with 403', () => {
    expect(() =>
      assertWinkfoldStyleAllowed({ role: 'user' }, { winkfoldStyle: null }),
    ).toThrowError(ServiceError)
  })

  it('allows non-admin updates that omit winkfoldStyle', () => {
    expect(() => assertWinkfoldStyleAllowed({ role: 'user' }, {})).not.toThrow()
    expect(() =>
      assertWinkfoldStyleAllowed({ role: 'user' }, { name: 'Wyliam' }),
    ).not.toThrow()
  })
})
