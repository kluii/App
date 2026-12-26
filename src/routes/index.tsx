/**
 * Page d’accueil — Klui Hub.
 *
 * Lanceur d’applications Klui et palette de commandes (Cmd+K).
 * Redirige vers /login si non authentifié.
 */

import { Fragment, useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  Search,
  LogOut,
  Shield,
  User,
  CheckSquare,
  Kanban,
  Command,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { KluiLogo } from '~/components/KluiLogo'
import { Avatar } from '~/components/Avatar'
import { authClient } from '~/lib/auth-client'
import { getMe, getHubApps } from '~/lib/api-client'
import { getRandomGreeting, GREETING_COUNT } from '~/lib/greetings'
import { ASCII_PRESETS, generateAsciiArt, type AsciiPresetId } from '~/lib/ascii-art'
import type { HubAppDTO, UserDTO } from '~/types/auth'

export const Route = createFileRoute('/')({
  component: HubPage,
})

// ---------------------------------------------------------------------------
// Icons for app launcher
// ---------------------------------------------------------------------------

const APP_ICONS: Record<string, React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>> = {
  'check-square': CheckSquare,
  kanban: Kanban,
}

function getAppIcon(icon: string): React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }> {
  return APP_ICONS[icon] ?? CheckSquare
}

function AppIcon({ icon, size = 24 }: { icon: string; size?: number }) {
  const Icon = getAppIcon(icon)
  return <Icon size={size} strokeWidth={1.5} />
}

// ---------------------------------------------------------------------------
// Command palette
// ---------------------------------------------------------------------------

interface PaletteItem {
  id: string
  label: string
  hint?: string
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>
  action: () => void
}

function CommandPalette({
  open,
  onClose,
  apps,
  isAdmin,
  onSignOut,
}: {
  open: boolean
  onClose: () => void
  apps: HubAppDTO[]
  isAdmin: boolean
  onSignOut: () => void
}) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const items: PaletteItem[] = [
    ...apps.map((app) => ({
      id: `app-${app.id}`,
      label: app.name,
      hint: app.description,
      icon: getAppIcon(app.icon),
      action: () => {
        window.location.href = app.url
        onClose()
      },
    })),
    {
      id: 'account',
      label: 'Mon compte',
      icon: User,
      action: () => {
        navigate({ to: '/account' })
        onClose()
      },
    },
    ...(isAdmin
      ? [
          {
            id: 'admin',
            label: 'Clients OIDC',
            icon: Shield,
            action: () => {
              navigate({ to: '/admin/clients' })
              onClose()
            },
          } satisfies PaletteItem,
        ]
      : []),
    {
      id: 'signout',
      label: 'Se déconnecter',
      icon: LogOut,
      action: () => {
        onSignOut()
        onClose()
      },
    },
  ]

  const filtered = query
    ? items.filter(
        (item) =>
          item.label.toLowerCase().includes(query.toLowerCase()) ||
          item.hint?.toLowerCase().includes(query.toLowerCase()),
      )
    : items

  useEffect(() => {
    if (open) {
      setQuery('')
      setSelected(0)
      inputRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    setSelected(0)
  }, [query])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelected((s) => Math.min(s + 1, filtered.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelected((s) => Math.max(s - 1, 0))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        filtered[selected]?.action()
      }
    },
    [filtered, selected, onClose],
  )

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative w-full max-w-md overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-4 transition-colors focus-within:border-[var(--color-border-strong)]">
          <Search size={16} strokeWidth={1.5} className="text-[var(--color-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher…"
            className="cmd-palette-input h-12 flex-1 border-0 bg-transparent text-sm text-[var(--color-fg)] shadow-none ring-0 outline-none placeholder:text-[var(--color-muted)] focus:outline-none focus-visible:outline-none"
          />
          <kbd className="rounded border border-[var(--color-border)] px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">
            esc
          </kbd>
        </div>
        <div className="max-h-64 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-[var(--color-muted)]">
              Aucun résultat
            </p>
          ) : (
            filtered.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => item.action()}
                onMouseEnter={() => setSelected(i)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                  i === selected
                    ? 'bg-[var(--color-surface-raised)] text-[var(--color-fg)]'
                    : 'text-[var(--color-fg-muted)]'
                }`}
              >
                <item.icon size={16} strokeWidth={1.5} className="shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.hint && (
                  <span className="text-xs text-[var(--color-muted)]">{item.hint}</span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Featured app banner
// ---------------------------------------------------------------------------

/** Stable art seed per app, so each featured app gets its own sky. */
const BANNER_SEEDS: Record<string, number> = { todo: 11, board: 29 }

function FeaturedBanner({ apps }: { apps: HubAppDTO[] }) {
  const [index, setIndex] = useState(0)
  const [preset, setPreset] = useState<AsciiPresetId>('aurora')
  const app = apps[Math.min(index, apps.length - 1)]
  const presetMeta = ASCII_PRESETS.find((p) => p.id === preset) ?? ASCII_PRESETS[0]
  const art = useMemo(
    () => generateAsciiArt(preset, 220, 24, BANNER_SEEDS[app.id] ?? 7),
    [preset, app.id],
  )

  return (
    <div className="relative h-[240px] overflow-hidden rounded-2xl">
      {/* Sky gradient for the active preset. */}
      <div className="absolute inset-0" style={{ background: presetMeta.sky }} />
      {/* Colored ASCII aurora. */}
      <pre
        aria-hidden
        className="absolute inset-0 m-0 select-none overflow-hidden font-mono text-[10px] leading-[10px]"
      >
        {art.map((runs, y) => (
          <Fragment key={y}>
            {y > 0 ? '\n' : ''}
            {runs.map((run, i) => (
              <span
                key={i}
                style={run.color === 'transparent' ? undefined : { color: run.color }}
              >
                {run.text}
              </span>
            ))}
          </Fragment>
        ))}
      </pre>
      {/* Bottom-left scrim so the foreground pops. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(to top, rgb(0 0 0 / 0.55) 0%, rgb(0 0 0 / 0.2) 45%, transparent 75%), linear-gradient(to right, rgb(0 0 0 / 0.35) 0%, transparent 55%)',
        }}
      />
      {/* Foreground. */}
      <div className="absolute inset-0 flex items-end p-5">
        <div className="flex w-full items-end justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white backdrop-blur-sm">
              <AppIcon icon={app.icon} size={22} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-white">{app.name}</p>
              <p className="truncate text-xs text-white/85">{app.description}</p>
            </div>
          </div>
          <a
            href={app.url}
            className="shrink-0 rounded-full bg-white px-4 py-1.5 text-sm font-medium text-neutral-900 transition-transform hover:-translate-y-0.5"
          >
            Ouvrir
          </a>
        </div>
      </div>
      {/* Preset switcher. */}
      <div className="absolute right-3 top-3 flex items-center gap-0.5 rounded-full border border-white/15 bg-black/30 p-0.5 backdrop-blur-sm">
        {ASCII_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPreset(p.id)}
            aria-pressed={preset === p.id}
            className={`rounded-full px-2.5 py-1 text-[10px] font-medium transition-colors ${
              preset === p.id ? 'bg-white text-neutral-900' : 'text-white/70 hover:text-white'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      {/* Previous / next app arrows — vertically centered, clear of the
         bottom-left title and bottom-right Ouvrir button. */}
      {apps.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIndex((i) => (i - 1 + apps.length) % apps.length)}
            aria-label="Application précédente"
            className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/50"
          >
            <ChevronLeft size={16} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % apps.length)}
            aria-label="Application suivante"
            className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/50"
          >
            <ChevronRight size={16} strokeWidth={1.5} />
          </button>
        </>
      )}
      {/* Pagination dots. */}
      {apps.length > 1 && (
        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
          {apps.map((a, i) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Afficher ${a.name}`}
              aria-current={i === index}
              className={`h-1.5 rounded-full transition-[width,background-color] ${
                i === index ? 'w-4 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Compact app list
// ---------------------------------------------------------------------------

function AppRow({ app }: { app: HubAppDTO }) {
  return (
    <a
      href={app.url}
      className="flex items-center gap-3.5 rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--color-overlay)]"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)]">
        <AppIcon icon={app.icon} size={20} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-[var(--color-fg)]">{app.name}</p>
        <p className="truncate text-xs text-[var(--color-muted)]">{app.description}</p>
      </div>
      <ChevronRight size={16} strokeWidth={1.5} className="shrink-0 text-[var(--color-muted)]" />
    </a>
  )
}

// ---------------------------------------------------------------------------
// User menu (avatar dropdown)
// ---------------------------------------------------------------------------

function UserMenu({
  user,
  isAdmin,
  onSignOut,
}: {
  user: UserDTO
  isAdmin: boolean
  onSignOut: () => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const itemClass =
    'flex items-center gap-2.5 px-4 py-2 text-sm text-[var(--color-fg-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-fg)]'

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Mon compte"
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center rounded-full transition-opacity hover:opacity-80"
      >
        <Avatar userId={user.id} name={user.name} size={28} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] py-1.5 shadow-xl"
        >
          <div className="mb-1 border-b border-[var(--color-border)] px-4 py-2.5">
            <p className="truncate text-sm font-medium text-[var(--color-fg)]">{user.name}</p>
            <p className="truncate text-xs text-[var(--color-muted)]">{user.email}</p>
          </div>
          <Link to="/account" role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
            <User size={15} strokeWidth={1.5} />
            Mon compte
          </Link>
          {isAdmin && (
            <Link
              to="/admin/clients"
              role="menuitem"
              onClick={() => setOpen(false)}
              className={itemClass}
            >
              <Shield size={15} strokeWidth={1.5} />
              Administration
            </Link>
          )}
          <div className="my-1 border-t border-[var(--color-border)]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onSignOut()
            }}
            className={`w-full ${itemClass}`}
          >
            <LogOut size={15} strokeWidth={1.5} />
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hub page
// ---------------------------------------------------------------------------

function HubPage() {
  const navigate = useNavigate()
  const [paletteOpen, setPaletteOpen] = useState(false)
  // Picked once on mount so the greeting never flickers on re-renders.
  const [greetingIdx] = useState(() => Math.floor(Math.random() * GREETING_COUNT))

  const { data: session, isPending: sessionPending } = authClient.useSession()

  const { data: me, error: meError } = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
    enabled: !!session,
    retry: false,
  })

  const { data: appsData } = useQuery({
    queryKey: ['hub-apps'],
    queryFn: getHubApps,
    staleTime: 30_000,
  })

  // Redirect to login when unauthenticated.
  useEffect(() => {
    if (!sessionPending && !session) {
      navigate({ to: '/login' })
    }
  }, [sessionPending, session, navigate])

  // Global Cmd+K / Ctrl+K handler.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const handleSignOut = async () => {
    await authClient.signOut()
    navigate({ to: '/login' })
  }

  if (sessionPending || !session) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)]">
        <main className="mx-auto max-w-5xl px-6 py-8">
          <p className="text-sm text-[var(--color-muted)]">Chargement…</p>
        </main>
      </div>
    )
  }

  if (meError || !me) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)]">
        <main className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-6 py-16 text-center">
          <AlertCircle size={24} strokeWidth={1.5} className="text-[var(--color-muted)]" />
          <p className="text-sm text-[var(--color-fg-muted)]">
            Impossible de charger votre profil
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="text-xs font-medium text-[var(--color-fg)] underline underline-offset-4 hover:opacity-80"
          >
            Se déconnecter
          </button>
        </main>
      </div>
    )
  }

  const user = me.user
  const apps = appsData?.apps ?? []
  const isAdmin = user.role === 'admin'

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Top navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg)]/80 backdrop-blur-sm">
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between px-6">
          <Link to="/" className="flex items-center" aria-label="Klui Hub">
            <KluiLogo height={22} showSuffix={false} />
          </Link>

          <UserMenu user={user} isAdmin={isAdmin} onSignOut={handleSignOut} />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-16">
        {/* Hero */}
        <section className="mb-20 flex flex-col gap-4 pt-10 sm:mb-24 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-fg)] sm:text-3xl">
            {getRandomGreeting(user.name, greetingIdx)}
          </h1>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex h-9 shrink-0 items-center gap-2 self-start rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] pl-3.5 pr-2 text-sm text-[var(--color-muted)] transition-colors hover:border-[var(--color-border-strong)] hover:text-[var(--color-fg-muted)] sm:self-auto"
          >
            <Search size={14} strokeWidth={1.5} />
            <span>Rechercher…</span>
            <kbd className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-fg-muted)]">
              ⌘ K
            </kbd>
          </button>
        </section>

        {apps.length > 0 ? (
          <>
            <FeaturedBanner apps={apps} />
            <div className="mt-7 grid grid-cols-1 gap-x-8 gap-y-2 md:grid-cols-2">
              {apps.map((app) => (
                <AppRow key={app.id} app={app} />
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <Command size={24} strokeWidth={1.5} className="text-[var(--color-muted)]" />
            <p className="text-sm text-[var(--color-fg-muted)]">
              Aucune application Klui configurée
            </p>
            <p className="text-xs text-[var(--color-muted)]">
              Définissez KLUI_TODO_URL ou KLUI_BOARD_URL pour les voir apparaître ici
            </p>
          </div>
        )}
      </main>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        apps={apps}
        isAdmin={isAdmin}
        onSignOut={handleSignOut}
      />
    </div>
  )
}
