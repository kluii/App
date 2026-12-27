/**
 * Account linking — Better Auth server options and pure helpers shared
 * by the auth config (src/lib/auth.ts) and the « Comptes liés » section
 * of /account (src/routes/account.tsx).
 */

/**
 * Options for `account.accountLinking` in the Better Auth config.
 *
 * `allowDifferentEmails: true` lets a logged-in user link a GitHub or
 * Discord account whose OAuth email differs from their Klui account
 * email. Linking still requires an authenticated session and is limited
 * to trusted providers, so it cannot attach a stranger's identity to an
 * account.
 */
export const accountLinking = {
  enabled: true,
  trustedProviders: ['github', 'discord'],
  allowDifferentEmails: true,
}

/** Find the linked account row for a provider, when present. */
export function findLinkedAccount<T extends { providerId: string }>(
  accounts: readonly T[],
  providerId: string,
): T | undefined {
  return accounts.find((account) => account.providerId === providerId)
}

/**
 * Whether any account can be unlinked without locking the user out.
 * The last remaining sign-in method must stay linked.
 */
export function canUnlinkAccounts(accounts: readonly unknown[]): boolean {
  return accounts.length > 1
}
