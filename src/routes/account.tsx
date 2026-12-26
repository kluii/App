/**
 * Page compte — modifier le nom d’affichage, prévisualiser et personnaliser
 * l’avatar Winkfold ou téléverser une photo, voir les comptes OAuth liés,
 * les sessions actives, et se déconnecter.
 */

import { useState, useRef, useEffect } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Upload, Camera, Shield, Link2 } from 'lucide-react'
import { Navbar } from '~/components/Navbar'
import { Avatar, useWinkfoldStyle } from '~/components/Avatar'
import { useToast } from '~/components/Toast'
import { authClient } from '~/lib/auth-client'
import {
  getMe,
  updateMe,
  uploadAvatar,
  removeAvatar,
  getConfig,
} from '~/lib/api-client'
import {
  WINKFOLD_STYLES,
  parseWinkfoldStyle,
  type WinkfoldStyle,
} from '~/lib/avatar'

export const Route = createFileRoute('/account')({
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

const STYLE_LABELS_FR: Record<WinkfoldStyle, string> = {
  all: 'Tous',
  doodles: 'Gribouillis',
  blocks: 'Blocs',
  profiles: 'Profils',
  bloom: 'Floraison',
  stamps: 'Tampons',
  pixels: 'Pixels',
  blots: 'Taches',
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

  const [name, setName] = useState('')
  const [nameLoaded, setNameLoaded] = useState(false)
  const [winkfoldStyle, setWinkfoldStyle] = useState<WinkfoldStyle | ''>('')
  const [styleLoaded, setStyleLoaded] = useState(false)

  // Initialize form state from loaded data.
  if (me && !nameLoaded) {
    setName(me.user.name)
    setNameLoaded(true)
  }
  if (me && !styleLoaded) {
    setWinkfoldStyle(
      (me.user.winkfoldStyle as WinkfoldStyle | null) ?? '',
    )
    setStyleLoaded(true)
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

  const handleSaveStyle = (style: WinkfoldStyle | '') => {
    setWinkfoldStyle(style)
    updateMutation.mutate({
      winkfoldStyle: style === '' ? null : style,
    })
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

          {/* Winkfold style picker — admin only */}
          {user.role === 'admin' && (
          <div>
            <p className="mb-2 text-sm font-medium text-[var(--color-fg)]">
              Style d’avatar Winkfold
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSaveStyle('')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  winkfoldStyle === ''
                    ? 'border-[var(--color-fg)] bg-[var(--color-fg)] text-[var(--color-bg)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg-muted)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                Par défaut ({STYLE_LABELS_FR[parseWinkfoldStyle(config?.winkfoldStyle)]})
              </button>
              {WINKFOLD_STYLES.filter((s) => s !== 'all').map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => handleSaveStyle(style)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    winkfoldStyle === style
                      ? 'border-[var(--color-fg)] bg-[var(--color-fg)] text-[var(--color-bg)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg-muted)] hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  {STYLE_LABELS_FR[style]}
                </button>
              ))}
            </div>
          </div>
          )}
        </section>

        {/* Linked accounts */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h2 className="mb-4 text-sm font-semibold text-[var(--color-fg)]">
            Comptes liés
          </h2>
          <div className="space-y-2">
            {config?.githubEnabled && (
              <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] px-4 py-3">
                <div className="flex items-center gap-3">
                  <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" className="text-[var(--color-fg-muted)]" aria-hidden="true">
                    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                  </svg>
                  <span className="text-sm text-[var(--color-fg)]">GitHub</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    authClient.linkSocial({ provider: 'github' })
                  }
                  className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] transition-colors"
                >
                  <Link2 size={14} strokeWidth={1.5} />
                  Lier
                </button>
              </div>
            )}
            {config?.discordEnabled && (
              <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] px-4 py-3">
                <div className="flex items-center gap-3">
                  <Link2 size={18} strokeWidth={1.5} className="text-[var(--color-fg-muted)]" />
                  <span className="text-sm text-[var(--color-fg)]">Discord</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    authClient.linkSocial({ provider: 'discord' })
                  }
                  className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] transition-colors"
                >
                  <Link2 size={14} strokeWidth={1.5} />
                  Lier
                </button>
              </div>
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
