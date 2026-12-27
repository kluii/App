/**
 * Page compte — modifier le nom d’affichage, téléverser une photo de
 * profil, voir les comptes OAuth liés, et se déconnecter.
 */

import { useState, useRef, useEffect } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Upload, Camera, Shield, Link2, Unlink } from 'lucide-react'
import { Navbar } from '~/components/Navbar'
import { Avatar } from '~/components/Avatar'
import { GitHubIcon, DiscordIcon } from '~/components/oauth-icons'
import { useToast } from '~/components/Toast'
import { authClient } from '~/lib/auth-client'
import { findLinkedAccount, canUnlinkAccounts } from '~/lib/account-linking'
import {
  getMe,
  updateMe,
  uploadAvatar,
  removeAvatar,
  getConfig,
} from '~/lib/api-client'

export const Route = createFileRoute('/account')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { error?: string; errorDescription?: string } => ({
    error: typeof search.error === 'string' ? search.error : undefined,
    errorDescription:
      typeof search.error_description === 'string'
        ? search.error_description
        : undefined,
  }),
  component: ProfilePage,
})

/** Resize an image file to a 256x256 square cover crop via canvas. */
function resizeImageToDataUrl(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas non supporté'))
        return
      }
      const scale = Math.max(size / img.width, size / img.height)
      const w = img.width * scale
      const h = img.height * scale
      const x = (size - w) / 2
      const y = (size - h) / 2
      ctx.drawImage(img, x, y, w, h)
      let dataUrl = canvas.toDataURL('image/webp', 0.85)
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/png')
      }
      resolve(dataUrl)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Échec du chargement de l’image'))
    }
    img.src = url
  })
}

/** One OAuth provider row in the « Comptes liés » section. */
function LinkedProviderRow({
  name,
  icon,
  account,
  canUnlink,
  pending,
  onLink,
  onUnlink,
}: {
  name: string
  icon: React.ReactNode
  account: { id: string } | undefined
  canUnlink: boolean
  pending: boolean
  onLink: () => void
  onUnlink: (accountId: string) => void
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="text-[var(--color-fg-muted)]">{icon}</span>
        <span className="text-sm text-[var(--color-fg)]">{name}</span>
        {account && (
          <span className="inline-flex items-center rounded-full border border-[var(--color-border-strong)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-fg-muted)]">
            Lié
          </span>
        )}
      </div>
      {account ? (
        <button
          type="button"
          onClick={() => onUnlink(account.id)}
          disabled={!canUnlink || pending}
          title={
            canUnlink
              ? undefined
              : 'Impossible de délier le seul moyen de connexion'
          }
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
        >
          <Unlink size={14} strokeWidth={1.5} />
          Délier
        </button>
      ) : (
        <button
          type="button"
          onClick={onLink}
          disabled={pending}
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] disabled:opacity-50 transition-colors"
        >
          <Link2 size={14} strokeWidth={1.5} />
          Lier
        </button>
      )}
    </div>
  )
}

function ProfilePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: session, isPending: sessionPending } =
    authClient.useSession()

  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
    enabled: !!session,
    retry: false,
  })

  const { data: config } = useQuery({
    queryKey: ['config'],
    queryFn: getConfig,
    staleTime: 10_000,
  })

  const search = Route.useSearch()

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: async () => {
      const { data, error } = await authClient.listAccounts()
      if (error) {
        throw new Error(
          error.message || 'Impossible de charger les comptes liés',
        )
      }
      return data ?? []
    },
    enabled: !!session,
  })

  const linkMutation = useMutation({
    mutationFn: async (provider: 'github' | 'discord') => {
      // On success the client redirects to the provider automatically.
      const { error } = await authClient.linkSocial({
        provider,
        callbackURL: '/account',
        errorCallbackURL: '/account',
      })
      if (error) {
        throw new Error(error.message || 'Échec de la liaison')
      }
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    },
  })

  const unlinkMutation = useMutation({
    mutationFn: async (accountId: string) => {
      const { error } = await authClient.unlinkAccount({ accountId })
      if (error) {
        throw new Error(error.message || 'Échec de la dissociation')
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      toast('Compte dissocié', 'success')
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    },
  })

  const [name, setName] = useState('')
  const [nameLoaded, setNameLoaded] = useState(false)

  // Initialize form state from loaded data.
  if (me && !nameLoaded) {
    setName(me.user.name)
    setNameLoaded(true)
  }

  const updateMutation = useMutation({
    mutationFn: updateMe,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      toast('Profil mis à jour', 'success')
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    },
  })

  const avatarMutation = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      toast('Photo de profil mise à jour', 'success')
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    },
  })

  const removeAvatarMutation = useMutation({
    mutationFn: removeAvatar,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      toast('Photo de profil réinitialisée', 'success')
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    },
  })

  // Redirect to login when unauthenticated — inside useEffect, not render.
  useEffect(() => {
    if (!sessionPending && !session) {
      navigate({ to: '/login' })
    }
  }, [sessionPending, session, navigate])

  // Surface an OAuth link callback error, then clean the query param so
  // refreshing the page does not re-trigger the toast.
  useEffect(() => {
    if (!search.error) return
    toast(
      `Échec de la liaison du compte : ${search.errorDescription ?? search.error}`,
      'error',
    )
    navigate({
      to: '/account',
      search: { error: undefined, errorDescription: undefined },
      replace: true,
    })
  }, [search.error, search.errorDescription, toast, navigate])

  if (sessionPending || !session || !me) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)]">
        <Navbar user={null} />
        <main className="mx-auto max-w-5xl px-4 py-8">
          <p className="text-sm text-[var(--color-muted)]">Chargement…</p>
        </main>
      </div>
    )
  }

  const user = me.user

  const handleSaveName = () => {
    updateMutation.mutate({ name })
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await resizeImageToDataUrl(file)
      avatarMutation.mutate(dataUrl)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    }
    e.target.value = ''
  }

  const inputClass =
    'w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-fg)] placeholder:text-[var(--color-muted)] outline-none focus:border-[var(--color-fg-muted)] transition-colors'

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <Navbar user={user} />
      <main className="mx-auto max-w-5xl px-4 py-8 space-y-6">
        <h1 className="text-lg font-semibold text-[var(--color-fg)]">
          Profil et compte
        </h1>

        {/* Profile card */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-6">
          <div className="flex items-start gap-6">
            <div className="flex flex-col items-center gap-3">
              <Avatar userId={user.id} name={user.name} size={80} />
              <div className="flex w-44 flex-col gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-fg)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-raised)] transition-colors"
                >
                  <Upload size={14} strokeWidth={1.5} />
                  Téléverser
                </button>
                {user.image && (
                  <button
                    type="button"
                    onClick={() => removeAvatarMutation.mutate()}
                    className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-fg-muted)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-fg)] transition-colors"
                  >
                    <Camera size={14} strokeWidth={1.5} />
                    Réinitialiser
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            <div className="flex-1 space-y-4">
              <div>
                <label
                  htmlFor="display-name"
                  className="mb-1.5 block text-sm font-medium text-[var(--color-fg)]"
                >
                  Nom d’affichage
                </label>
                <div className="flex gap-2">
                  <input
                    id="display-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={handleSaveName}
                    disabled={
                      updateMutation.isPending || name === user.name
                    }
                    className="shrink-0 rounded-lg bg-[var(--color-fg)] px-4 py-2.5 text-sm font-medium text-[var(--color-bg)] hover:opacity-90 disabled:opacity-50 transition-opacity"
                  >
                    Enregistrer
                  </button>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-sm font-medium text-[var(--color-fg)]">
                  E-mail
                </p>
                <p className="text-sm text-[var(--color-fg-muted)]">
                  {user.email}
                </p>
              </div>

              <div>
                <p className="mb-1.5 text-sm font-medium text-[var(--color-fg)]">
                  Rôle
                </p>
                <span className="inline-flex items-center rounded-full border border-[var(--color-border-strong)] px-3 py-1 text-xs font-medium text-[var(--color-fg-muted)]">
                  {user.role === 'admin' ? 'Administrateur' : 'Utilisateur'}
                </span>
              </div>
            </div>
          </div>

        </section>

        {/* Linked accounts */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h2 className="mb-4 text-sm font-semibold text-[var(--color-fg)]">
            Comptes liés
          </h2>
          <div className="space-y-2">
            {config?.githubEnabled && (
              <LinkedProviderRow
                name="GitHub"
                icon={<GitHubIcon size={18} />}
                account={findLinkedAccount(accounts, 'github')}
                canUnlink={canUnlinkAccounts(accounts)}
                pending={linkMutation.isPending || unlinkMutation.isPending}
                onLink={() => linkMutation.mutate('github')}
                onUnlink={(accountId) => unlinkMutation.mutate(accountId)}
              />
            )}
            {config?.discordEnabled && (
              <LinkedProviderRow
                name="Discord"
                icon={<DiscordIcon size={18} />}
                account={findLinkedAccount(accounts, 'discord')}
                canUnlink={canUnlinkAccounts(accounts)}
                pending={linkMutation.isPending || unlinkMutation.isPending}
                onLink={() => linkMutation.mutate('discord')}
                onUnlink={(accountId) => unlinkMutation.mutate(accountId)}
              />
            )}
            {!config?.githubEnabled && !config?.discordEnabled && (
              <p className="text-sm text-[var(--color-muted)]">
                Aucun fournisseur OAuth configuré sur cette instance.
              </p>
            )}
          </div>
        </section>

        {/* Admin link */}
        {user.role === 'admin' && (
          <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <h2 className="mb-2 text-sm font-semibold text-[var(--color-fg)]">
              Administration
            </h2>
            <p className="mb-4 text-sm text-[var(--color-fg-muted)]">
              Gérez les applications autorisées à utiliser Klui comme
              fournisseur d’identité.
            </p>
            <Link
              to="/admin/clients"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-fg)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-raised)] transition-colors"
            >
              <Shield size={16} strokeWidth={1.5} />
              Gérer les clients OIDC
            </Link>
          </section>
        )}
      </main>
    </div>
  )
}
