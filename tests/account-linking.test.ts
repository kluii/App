import { describe, it, expect } from 'vitest'
import {
  accountLinking,
  findLinkedAccount,
  canUnlinkAccounts,
} from '~/lib/account-linking'

describe('account linking options', () => {
  it('enables account linking', () => {
    expect(accountLinking.enabled).toBe(true)
  })

  it('allows linking OAuth accounts with a different email', () => {
    expect(accountLinking.allowDifferentEmails).toBe(true)
  })

  it('only trusts GitHub and Discord for linking', () => {
    expect(accountLinking.trustedProviders).toEqual(['github', 'discord'])
  })
})

describe('findLinkedAccount', () => {
  const accounts = [
    { id: 'acc_1', providerId: 'credential', accountId: 'user@example.com' },
    { id: 'acc_2', providerId: 'github', accountId: '12345' },
  ]

  it('returns the account row for a linked provider', () => {
    expect(findLinkedAccount(accounts, 'github')?.id).toBe('acc_2')
  })

  it('returns undefined when the provider is not linked', () => {
    expect(findLinkedAccount(accounts, 'discord')).toBeUndefined()
  })

  it('returns undefined on an empty list', () => {
    expect(findLinkedAccount([], 'github')).toBeUndefined()
  })
})

describe('canUnlinkAccounts', () => {
  it('allows unlinking when several sign-in methods exist', () => {
    expect(
      canUnlinkAccounts([
        { id: 'acc_1', providerId: 'credential' },
        { id: 'acc_2', providerId: 'github' },
      ]),
    ).toBe(true)
  })

  it('blocks unlinking the only remaining sign-in method', () => {
    expect(
      canUnlinkAccounts([{ id: 'acc_1', providerId: 'credential' }]),
    ).toBe(false)
    expect(canUnlinkAccounts([])).toBe(false)
  })
})
