/**
 * Page d’accueil — Klui Hub.
 *
 * Lanceur d’applications Klui, widgets de données en direct, et palette
 * de commandes (Cmd+K). Redirige vers /login si non authentifié.
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  Search,
  LogOut,
  Shield,
  User,
  ArrowRight,
  CheckSquare,
  Kanban,
  Command,
  AlertCircle,
  Link2,
} from 'lucide-react'
import { KluiLogo } from '~/components/KluiLogo'
import { Avatar } from '~/components/Avatar'
import { authClient } from '~/lib/auth-client'
import { getMe, getHubApps, getHubWidgets } from '~/lib/api-client'
import type { HubAppDTO, HubWidgetsDTO, HubWidgetDTO } from '~/types/auth'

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
        <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-4">
          <Search size={16} strokeWidth={1.5} className="text-[var(--color-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher…"
            className="h-12 flex-1 bg-transparent text-sm text-[var(--color-fg)] placeholder:text-[var(--color-muted)] outline-none"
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
// Widget cards
// ---------------------------------------------------------------------------

function WidgetShell({
  title,
  appUrl,
  children,
}: {
  title: string
  appUrl: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[var(--color-fg)]">{title}</h2>
        <a
          href={appUrl}
          className="flex items-center gap-1 text-xs font-medium text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] transition-colors"
        >
          Ouvrir
          <ArrowRight size={12} strokeWidth={1.5} />
        </a>
      </div>
      {children}
    </section>
  )
}

function WidgetUnlinked({ appName, appUrl }: { appName: string; appUrl: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <Link2 size={20} strokeWidth={1.5} className="text-[var(--color-muted)]" />
      <p className="text-sm text-[var(--color-fg-muted)]">
        Connectez-vous une première fois à {appName} pour activer cet aperçu
      </p>
      <a
        href={appUrl}
        className="text-xs font-medium text-[var(--color-fg)] underline underline-offset-4 hover:opacity-80"
      >
        Ouvrir {appName}
      </a>
    </div>
  )
}

function WidgetError() {
  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center">
      <AlertCircle size={20} strokeWidth={1.5} className="text-[var(--color-muted)]" />
      <p className="text-sm text-[var(--color-muted)]">
        Aperçu indisponible pour le moment
      </p>
    </div>
  )
}

function TodoWidget({ widget }: { widget: HubWidgetDTO }) {
  if (widget.status === 'unlinked') {
    return <WidgetUnlinked appName="Klui Todo" appUrl={widget.url} />
  }
  if (widget.status === 'error') {
    return <WidgetError />
  }

  const data = widget.data as {
    tasks?: { id: string; title: string; priority?: string; dueToday?: boolean }[]
    todayCount?: number
    overdueCount?: number
    completedTodayCount?: number
  } | undefined

  const tasks = data?.tasks?.slice(0, 5) ?? []

  return (
    <div className="space-y-3">
      {(data?.todayCount !== undefined ||
        data?.overdueCount !== undefined ||
        (data?.completedTodayCount !== undefined && data.completedTodayCount > 0)) && (
        <div className="flex gap-4 text-xs text-[var(--color-fg-muted)]">
          {data.todayCount !== undefined && (
            <span>{data.todayCount} aujourd’hui</span>
          )}
          {data.overdueCount !== undefined && data.overdueCount > 0 && (
            <span className="text-[var(--color-fg)]">{data.overdueCount} en retard</span>
          )}
          {data.completedTodayCount !== undefined && data.completedTodayCount > 0 && (
            <span>{data.completedTodayCount} terminée{data.completedTodayCount > 1 ? 's' : ''}</span>
          )}
        </div>
      )}
      {tasks.length === 0 ? (
        <p className="py-4 text-sm text-[var(--color-muted)]">Aucune tâche pour aujourd’hui</p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((task) => (
            <li
              key={task.id}
              className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] px-3 py-2"
            >
              <CheckSquare size={14} strokeWidth={1.5} className="shrink-0 text-[var(--color-muted)]" />
              <span className="flex-1 truncate text-sm text-[var(--color-fg)]">{task.title}</span>
              {task.priority && (
                <span className="rounded-full border border-[var(--color-border-strong)] px-2 py-0.5 text-[10px] text-[var(--color-fg-muted)]">
                  {task.priority}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function BoardWidget({ widget }: { widget: HubWidgetDTO }) {
  if (widget.status === 'unlinked') {
    return <WidgetUnlinked appName="Klui Board" appUrl={widget.url} />
  }
  if (widget.status === 'error') {
    return <WidgetError />
  }

  const data = widget.data as {
    boardCount?: number
    activeCardCount?: number
    boards?: { id: string; name: string; cardCount?: number }[]
    cards?: { id: string; title: string; boardName?: string; columnName?: string }[]
  } | undefined

  const boards = data?.boards?.slice(0, 4) ?? []
  const cards = data?.cards?.slice(0, 5) ?? []

  return (
    <div className="space-y-4">
      {(data?.boardCount !== undefined || data?.activeCardCount !== undefined) && (
        <div className="flex gap-4 text-xs text-[var(--color-fg-muted)]">
          {data.boardCount !== undefined && (
            <span>{data.boardCount} tableau{data.boardCount > 1 ? 'x' : ''}</span>
          )}
          {data.activeCardCount !== undefined && data.activeCardCount > 0 && (
            <span>{data.activeCardCount} carte{data.activeCardCount > 1 ? 's' : ''} active{data.activeCardCount > 1 ? 's' : ''}</span>
          )}
        </div>
      )}
      {boards.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-[var(--color-muted)]">Tableaux récents</p>
          <ul className="space-y-1.5">
            {boards.map((board) => (
              <li key={board.id} className="flex items-center justify-between rounded-lg border border-[var(--color-border)] px-3 py-2">
                <span className="text-sm text-[var(--color-fg)]">{board.name}</span>
                {board.cardCount !== undefined && (
                  <span className="text-xs tabular-nums text-[var(--color-muted)]">
                    {board.cardCount} cartes
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {cards.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-[var(--color-muted)]">Cartes actives</p>
          <ul className="space-y-1.5">
            {cards.map((card) => (
              <li key={card.id} className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] px-3 py-2">
                <Kanban size={14} strokeWidth={1.5} className="shrink-0 text-[var(--color-muted)]" />
                <span className="flex-1 truncate text-sm text-[var(--color-fg)]">{card.title}</span>
                {(card.boardName || card.columnName) && (
                  <span className="text-xs text-[var(--color-muted)]">
                    {[card.boardName, card.columnName].filter(Boolean).join(' · ')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {boards.length === 0 && cards.length === 0 && (
        <p className="py-4 text-sm text-[var(--color-muted)]">Aucun tableau récent</p>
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

  const { data: widgets } = useQuery({
    queryKey: ['hub-widgets'],
    queryFn: getHubWidgets,
    enabled: !!session,
    refetchInterval: 60_000,
    retry: false,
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
        <main className="mx-auto max-w-5xl px-4 py-8">
          <p className="text-sm text-[var(--color-muted)]">Chargement…</p>
        </main>
      </div>
    )
  }

  if (meError || !me) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)]">
        <main className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 py-16 text-center">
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

  const todoWidget = widgets?.todo
  const boardWidget = widgets?.board

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg)]/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="flex items-center">
            <KluiLogo height={24} showSuffix={false} />
          </Link>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-9 items-center gap-2 rounded-lg border border-[var(--color-border)] px-3 text-sm text-[var(--color-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-fg-muted)] transition-colors"
            >
              <Search size={14} strokeWidth={1.5} />
              <span className="hidden sm:inline">Rechercher</span>
              <kbd className="hidden rounded border border-[var(--color-border)] px-1.5 py-0.5 text-[10px] sm:inline">
                ⌘K
              </kbd>
            </button>

            {isAdmin && (
              <Link
                to="/admin/clients"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-fg-muted)] hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)] transition-colors"
                aria-label="Clients OIDC"
              >
                <Shield size={16} strokeWidth={1.5} />
              </Link>
            )}

            <Link
              to="/account"
              className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[var(--color-overlay)] transition-colors"
              aria-label="Mon compte"
            >
              <Avatar userId={user.id} name={user.name} size={28} />
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-fg-muted)] hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)] transition-colors"
              aria-label="Se déconnecter"
            >
              <LogOut size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 space-y-10">
        {/* App launcher */}
        {apps.length > 0 && (
          <section>
            <h1 className="mb-4 text-lg font-semibold text-[var(--color-fg)]">
              Applications
            </h1>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {apps.map((app) => (
                <a
                  key={app.id}
                  href={app.url}
                  className="group flex items-center gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-border-strong)] transition-colors"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-raised)] text-[var(--color-fg-muted)]">
                    <AppIcon icon={app.icon} size={24} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--color-fg)]">{app.name}</p>
                    <p className="truncate text-xs text-[var(--color-muted)]">{app.description}</p>
                  </div>
                  <ArrowRight
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0 text-[var(--color-muted)] opacity-0 transition-opacity group-hover:opacity-100"
                  />
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Widgets */}
        {(todoWidget || boardWidget) && (
          <section>
            <h2 className="mb-4 text-lg font-semibold text-[var(--color-fg)]">
              Aperçus
            </h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {todoWidget && (
                <WidgetShell title="Klui Todo" appUrl={todoWidget.url}>
                  <TodoWidget widget={todoWidget} />
                </WidgetShell>
              )}
              {boardWidget && (
                <WidgetShell title="Klui Board" appUrl={boardWidget.url}>
                  <BoardWidget widget={boardWidget} />
                </WidgetShell>
              )}
            </div>
          </section>
        )}

        {apps.length === 0 && (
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
