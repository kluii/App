/**
 * Page d’inscription — nom, e-mail, mot de passe avec checklist de
 * robustesse en direct. Le premier compte devient administrateur.
 */

import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { authClient } from '~/lib/auth-client'
import { getConfig } from '~/lib/api-client'
import { validatePassword } from '~/lib/password'
import { safeRedirectPath } from '~/lib/oidc'
import { KluiLogo } from '~/components/KluiLogo'

export const Route = createFileRoute('/signup')({
  component: SignupPage,
  validateSearch: (search: Record<string, unknown>) => search,
})

function SignupPage() {
  const navigate = useNavigate()
  const search = Route.useSearch()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const { data: config } = useQuery({
    queryKey: ['config'],
    queryFn: getConfig,
    staleTime: 10_000,
  })

  const passwordResult = validatePassword(password)
  const isFirstUser = config ? !config.hasUsers : false
  const signupAllowed = config ? config.allowSignup || !config.hasUsers : true

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!passwordResult.valid) {
      setError('Le mot de passe ne remplit pas toutes les conditions')
      return
    }

    setLoading(true)
    try {
      const result = await authClient.signUp.email({
        name,
        email,
        password,
      })
      if (result.error) {
        setError(result.error.message ?? 'Échec de l’inscription')
      } else {
        const redirect = safeRedirectPath(
          typeof search.redirect === 'string' ? search.redirect : null,
        )
        navigate({ to: redirect })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de l’inscription')
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-fg)] placeholder:text-[var(--color-muted)] outline-none focus:border-[var(--color-fg-muted)] transition-colors'

  if (!signupAllowed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
        <div className="w-full max-w-sm text-center">
          <div className="mb-4 flex justify-center">
            <KluiLogo height={40} showSuffix={false} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-fg)]">
            Inscriptions désactivées
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Cette instance n’accepte pas de nouveaux comptes. Contactez
            l’administrateur du serveur.
          </p>
          <p className="mt-6 text-sm">
            <Link
              to="/login"
              search={search}
              className="font-medium text-[var(--color-fg)] underline underline-offset-4 hover:opacity-80"
            >
              Retour à la connexion
            </Link>
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mb-4 flex justify-center">
            <KluiLogo height={40} showSuffix={false} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-fg)]">
            Créer un compte
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Rejoignez l’écosystème Klui
          </p>
          {isFirstUser && (
            <div className="mt-3 inline-flex items-center rounded-full border border-[var(--color-border-strong)] px-3 py-1 text-xs font-medium text-[var(--color-fg-muted)]">
              Le premier compte deviendra administrateur
            </div>
          )}
        </div>

        <form
          method="post"
          onSubmit={handleSubmit}
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4"
        >
          {error && (
            <div className="rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-raised)] px-4 py-3 text-sm text-[var(--color-fg)]">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="name"
              className="mb-1.5 block text-sm font-medium text-[var(--color-fg)]"
            >
              Nom d’affichage
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="Ada Lovelace"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-[var(--color-fg)]"
            >
              E-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              placeholder="vous@exemple.fr"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-[var(--color-fg)]"
            >
              Mot de passe
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              placeholder="••••••••"
            />

            {password.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {passwordResult.rules.map((rule) => (
                  <li key={rule.id} className="flex items-center gap-2 text-xs">
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border transition-colors ${
                        rule.passed
                          ? 'border-[var(--color-fg)] bg-[var(--color-fg)] text-[var(--color-bg)]'
                          : 'border-[var(--color-border-strong)] text-transparent'
                      }`}
                    >
                      <Check size={10} strokeWidth={3} />
                    </span>
                    <span
                      className={
                        rule.passed
                          ? 'text-[var(--color-fg)]'
                          : 'text-[var(--color-muted)]'
                      }
                    >
                      {rule.label}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !passwordResult.valid}
            className="w-full rounded-lg bg-[var(--color-fg)] px-4 py-2.5 text-sm font-medium text-[var(--color-bg)] hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {loading ? 'Création…' : 'Créer le compte'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm">
          <p className="text-[var(--color-fg-muted)]">
            Déjà un compte ?{' '}
            <Link
              to="/login"
              search={search}
              className="font-medium text-[var(--color-fg)] underline underline-offset-4 hover:opacity-80"
            >
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
