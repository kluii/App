import { betterAuth, APIError } from 'better-auth'
import { createAuthMiddleware } from 'better-auth/api'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { jwt } from 'better-auth/plugins'
import { oauthProvider } from '@better-auth/oauth-provider'
import { sql as drizzleSql } from 'drizzle-orm'
import postgres from 'postgres'
import { db } from '~/db'
import * as schema from '~/db/schema'
import { assertPassword } from '~/lib/password'
import { validateAvatarDataUrl } from '~/lib/avatar-upload'

/**
 * Runtime feature flags read from the environment.
 */

/** When 'false', new signups are rejected once at least one user exists. */
const ALLOW_SIGNUP = process.env.ALLOW_SIGNUP ?? 'true'

/** Base URL of the deployment, used by Better Auth for callbacks. */
const BETTER_AUTH_URL =
  process.env.BETTER_AUTH_URL ?? 'http://localhost:3004'

/** Database URL — used for the dedicated advisory-lock connection. */
const DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgres://postgres:postgres@localhost:5432/klui_auth'

/** Admin email — this user gets the 'admin' role automatically. */
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? ''

/** GitHub OAuth — enabled when both env vars are set. */
const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID ?? ''
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET ?? ''
const GITHUB_ENABLED = Boolean(GITHUB_CLIENT_ID && GITHUB_CLIENT_SECRET)

/** Discord OAuth — enabled when both env vars are set. */
const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID ?? ''
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET ?? ''
const DISCORD_ENABLED = Boolean(DISCORD_CLIENT_ID && DISCORD_CLIENT_SECRET)

/**
 * Secret used to sign session tokens.
 *
 * In production this MUST be a strong random value (32+ chars). The server
 * refuses to start with a missing, short, or placeholder secret when
 * `NODE_ENV === 'production'` — fail closed rather than sign tokens with a
 * known key. A safe dev fallback is used outside production.
 */
const DEV_SECRET = 'dev-only-secret-change-me-in-production'
const BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? DEV_SECRET

if (process.env.NODE_ENV === 'production') {
  const secret = process.env.BETTER_AUTH_SECRET
  const PLACEHOLDER_PATTERNS = [
    'change-me',
    'changeme',
    'dev-only',
    'placeholder',
    'your-secret',
    'supersecret',
  ]
  const isPlaceholder =
    !secret ||
    PLACEHOLDER_PATTERNS.some((p) => secret.toLowerCase().includes(p))
  if (!secret || secret.length < 32 || isPlaceholder) {
    throw new Error(
      'FATAL: BETTER_AUTH_SECRET must be set to a strong random value ' +
        '(at least 32 characters, not a placeholder) when NODE_ENV=production. ' +
        'Generate one with: openssl rand -base64 32',
    )
  }
}

/**
 * Count the number of rows in the `user` table.
 * Used to determine first-user-admin and signup eligibility.
 */
async function countUsers(): Promise<number> {
  const result = await db.execute<{ count: number }>(
    drizzleSql`SELECT count(*)::int AS count FROM "user"`,
  )
  const row = Array.isArray(result)
    ? result[0]
    : (result as unknown as { rows: { count: number }[] }).rows?.[0]
  return Number(row?.count ?? 0)
}

// ---------------------------------------------------------------------------
// Signup serialization via PostgreSQL advisory lock
// ---------------------------------------------------------------------------

const SIGNUP_ADVISORY_LOCK_ID = 0x4b6c7549 // "KluI"

let signupLockClient: postgres.Sql | null = null
function getSignupLockClient(): postgres.Sql {
  if (!signupLockClient) {
    signupLockClient = postgres(DATABASE_URL, { max: 1 })
  }
  return signupLockClient
}

let signupMutexTail: Promise<void> = Promise.resolve()

async function withSignupLock<T>(fn: () => Promise<T>): Promise<T> {
  let releaseMutex!: () => void
  const myTurn = new Promise<void>((r) => {
    releaseMutex = r
  })
  const prev = signupMutexTail
  signupMutexTail = signupMutexTail.then(() => myTurn)
  await prev

  const client = getSignupLockClient()
  let pgLockHeld = false
  try {
    await client`SELECT pg_advisory_lock(${SIGNUP_ADVISORY_LOCK_ID})`
    pgLockHeld = true
    return await fn()
  } finally {
    if (pgLockHeld) {
      await client`SELECT pg_advisory_unlock(${SIGNUP_ADVISORY_LOCK_ID})`.catch(
        () => {},
      )
    }
    releaseMutex()
  }
}

export function isEmailSignupPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, '').endsWith('/sign-up/email')
}

// ---------------------------------------------------------------------------
// Password policy middleware
// ---------------------------------------------------------------------------

const PASSWORD_ENDPOINTS: Record<string, string> = {
  '/sign-up/email': 'password',
  '/change-password': 'newPassword',
  '/reset-password': 'newPassword',
}

const passwordPolicyMiddleware = createAuthMiddleware(async (ctx) => {
  const field = ctx.path ? PASSWORD_ENDPOINTS[ctx.path] : undefined
  if (!field) return

  const body = ctx.body as Record<string, unknown> | undefined
  const password = body?.[field]
  if (typeof password !== 'string' || password.length === 0) return

  try {
    assertPassword(password)
  } catch (err) {
    throw new APIError('BAD_REQUEST', {
      message: err instanceof Error ? err.message : 'Weak password',
    })
  }
})

// ---------------------------------------------------------------------------
// OIDC scope definitions
// ---------------------------------------------------------------------------

const OIDC_SCOPES = ['openid', 'profile', 'email', 'offline_access'] as const

/**
 * Origins allowed to use plain-HTTP OAuth redirect URIs.
 *
 * The OAuth provider rejects `http:` redirect URIs on non-loopback hosts by
 * default, which is correct for any HTTPS deployment. A LAN/test deployment
 * served over plain HTTP lists the exact origins of its client apps here,
 * comma-separated. Empty (the default) keeps the strict policy.
 */
const INSECURE_REDIRECT_ORIGINS = (
  process.env.KLUI_OAUTH_INSECURE_REDIRECT_ORIGINS ?? ''
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

/**
 * Build the public avatar URL for a user. Used in OIDC `picture` claims.
 */
function avatarUrlForUserId(userId: string): string {
  return `${BETTER_AUTH_URL}/api/avatar/${userId}`
}

// ---------------------------------------------------------------------------
// Better Auth instance
// ---------------------------------------------------------------------------

export const auth = betterAuth({
  appName: 'Klui Auth',
  baseURL: BETTER_AUTH_URL,
  secret: BETTER_AUTH_SECRET,

  disabledPaths: ['/token'],

  advanced: {
    // Distinct cookie prefix so Auth's session cookie never collides
    // with Board/Todo cookies when hosted on the same IP/host across ports.
    cookiePrefix: 'klui-auth',
  },

  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      jwks: schema.jwks,
      oauthClient: schema.oauthClient,
      oauthConsent: schema.oauthConsent,
      oauthAccessToken: schema.oauthAccessToken,
      oauthRefreshToken: schema.oauthRefreshToken,
      oauthResource: schema.oauthResource,
      oauthClientResource: schema.oauthClientResource,
      oauthClientAssertion: schema.oauthClientAssertion,
    },
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 10,
    maxPasswordLength: 128,
  },

  socialProviders: {
    ...(GITHUB_ENABLED
      ? {
          github: {
            clientId: GITHUB_CLIENT_ID,
            clientSecret: GITHUB_CLIENT_SECRET,
          },
        }
      : {}),
    ...(DISCORD_ENABLED
      ? {
          discord: {
            clientId: DISCORD_CLIENT_ID,
            clientSecret: DISCORD_CLIENT_SECRET,
          },
        }
      : {}),
  },

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['github', 'discord'],
      allowDifferentEmails: false,
    },
  },

  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: true,
        defaultValue: 'user',
        input: false,
      },
      winkfoldStyle: {
        type: 'string',
        required: false,
        input: true,
      },
    },
  },

  hooks: {
    before: passwordPolicyMiddleware,
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const existing = await countUsers()

          if (ALLOW_SIGNUP === 'false' && existing > 0) {
            throw new APIError('FORBIDDEN', {
              message:
                'Signups are disabled on this instance. Contact an administrator.',
            })
          }

          const isFirstUser = existing === 0
          // Only promote via ADMIN_EMAIL when this is the first user OR the
          // email is verified — never promote an unverified email/password
          // signup claiming to be the admin address.
          const isAdminEmail =
            ADMIN_EMAIL.length > 0 &&
            user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
            (isFirstUser || user.emailVerified === true)

          const data = {
            ...user,
            role: isFirstUser || isAdminEmail ? 'admin' : 'user',
          }

          if (user.image) {
            const avatar = validateAvatarDataUrl(user.image)
            if (!avatar.valid) {
              data.image = null
            }
          }

          return { data }
        },
      },
      update: {
        before: async (user) => {
          if (user.image) {
            const avatar = validateAvatarDataUrl(user.image)
            if (!avatar.valid) {
              throw new APIError('BAD_REQUEST', {
                message: avatar.error ?? 'Invalid avatar image',
              })
            }
          }
          return { data: user }
        },
      },
    },
  },

  plugins: [
    jwt({
      disableSettingJwtHeader: true,
    }),
    oauthProvider({
      loginPage: '/login',
      consentPage: '/oauth/consent',
      scopes: [...OIDC_SCOPES],
      allowDynamicClientRegistration: false,
      allowUnauthenticatedClientRegistration: false,
      ...(INSECURE_REDIRECT_ORIGINS.length > 0
        ? {
            allowInsecureRedirectUri: (url: URL) =>
              INSECURE_REDIRECT_ORIGINS.includes(url.origin),
          }
        : {}),
      clientPrivileges: ({ user }) => {
        return user?.role === 'admin'
      },
      customUserInfoClaims: ({ user, scopes }) => {
        const claims: Record<string, unknown> = {}
        if (scopes.includes('profile')) {
          claims.name = user.name
          claims.picture = avatarUrlForUserId(user.id)
        }
        if (scopes.includes('email')) {
          claims.email = user.email
          claims.email_verified = user.emailVerified
        }
        return claims
      },
      customIdTokenClaims: ({ user, scopes }) => {
        const claims: Record<string, unknown> = {}
        if (scopes.includes('profile')) {
          claims.name = user.name
          claims.picture = avatarUrlForUserId(user.id)
        }
        if (scopes.includes('email')) {
          claims.email = user.email
          claims.email_verified = user.emailVerified
        }
        return claims
      },
    }),
    /** Must be the last plugin — handles cookie setting for TanStack Start. */
    tanstackStartCookies(),
  ],
})

export type Auth = typeof auth

export {
  withSignupLock,
  SIGNUP_ADVISORY_LOCK_ID,
  BETTER_AUTH_URL,
  GITHUB_ENABLED,
  DISCORD_ENABLED,
}
