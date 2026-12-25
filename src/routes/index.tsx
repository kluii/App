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
  ChevronRight,
  CalendarDays,
  AlarmClock,
  CircleCheck,
  Layers,
} from 'lucide-react'
import { KluiLogo } from '~/components/KluiLogo'
import { Avatar } from '~/components/Avatar'
import { authClient } from '~/lib/auth-client'
import { getMe, getHubApps, getHubWidgets } from '~/lib/api-client'
import { getRandomGreeting, GREETING_COUNT } from '~/lib/greetings'
import type { HubAppDTO, HubWidgetDTO } from '~/types/auth'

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
// Widget data shapes (payloads served by each Klui app's /api/v1/widget)
// ---------------------------------------------------------------------------

interface TodoTask {
  id: string
  title: string
  priority?: string
  dueToday?: boolean
  overdue?: boolean
}

interface TodoWidgetData {
  tasks?: TodoTask[]
  todayCount?: number
  overdueCount?: number
  completedTodayCount?: number
}

interface BoardSummary {
  id: string
  name: string
  cardCount?: number
}

interface BoardCard {
  id: string
  title: string
  boardName?: string
  columnName?: string
}

interface BoardWidgetData {
  boardCount?: number
  activeCardCount?: number
  boards?: BoardSummary[]
  cards?: BoardCard[]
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
// App launcher cards
// ---------------------------------------------------------------------------

function TodoMeta({ data }: { data: unknown }) {
  const d = data as TodoWidgetData | undefined
  if (!d) return null
  return (
    <>
      {d.todayCount !== undefined && (
        <span className="flex items-center gap-1">
          <CalendarDays size={12} strokeWidth={1.5} />
          {d.todayCount} aujourd’hui
        </span>
      )}
      {d.overdueCount !== undefined && d.overdueCount > 0 && (
        <span className="flex items-center gap-1 text-[var(--color-fg-muted)]">
          <AlarmClock size={12} strokeWidth={1.5} />
          {d.overdueCount} en retard
        </span>
      )}
      {d.completedTodayCount !== undefined && d.completedTodayCount > 0 && (
        <span className="flex items-center gap-1">
          <CircleCheck size={12} strokeWidth={1.5} />
          {d.completedTodayCount} terminée{d.completedTodayCount > 1 ? 's' : ''}
        </span>
      )}
    </>
  )
}

function BoardMeta({ data }: { data: unknown }) {
  const d = data as BoardWidgetData | undefined
  if (!d) return null
  return (
    <>
      {d.boardCount !== undefined && (
        <span className="flex items-center gap-1">
          <Kanban size={12} strokeWidth={1.5} />
          {d.boardCount} tableau{d.boardCount > 1 ? 'x' : ''}
        </span>
      )}
      {d.activeCardCount !== undefined && d.activeCardCount > 0 && (
        <span className="flex items-center gap-1">
          <Layers size={12} strokeWidth={1.5} />
          {d.activeCardCount} carte{d.activeCardCount > 1 ? 's' : ''} active{d.activeCardCount > 1 ? 's' : ''}
        </span>
      )}
    </>
  )
}

function AppMeta({ app, widget, pending }: { app: HubAppDTO; widget: HubWidgetDTO | undefined; pending: boolean }) {
  if (!widget) {
    if (pending) {
      return (
        <span
          className="h-3 w-28 animate-pulse rounded-full bg-[var(--color-surface-raised)]"
          aria-hidden
        />
      )
    }
    return <span>Aperçu indisponible</span>
  }
  if (widget.status === 'unlinked') {
    return (
      <span className="flex items-center gap-1.5">
        <Link2 size={12} strokeWidth={1.5} />
        Connexion SSO requise
      </span>
    )
  }
  if (widget.status === 'error') {
    return <span>Aperçu indisponible</span>
  }
  return app.id === 'todo' ? <TodoMeta data={widget.data} /> : <BoardMeta data={widget.data} />
}

function AppCard({
  app,
  widget,
  widgetsPending,
}: {
  app: HubAppDTO
  widget: HubWidgetDTO | undefined
  widgetsPending: boolean
}) {
  return (
    <a
      href={app.url}
      className="group flex flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-colors hover:border-[var(--color-border-strong)]"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-fg-muted)]">
            <AppIcon icon={app.icon} size={20} />
          </div>
          <span className="truncate text-base font-semibold text-[var(--color-fg)]">
            {app.name}
          </span>
        </div>
        <span className="shrink-0 rounded-lg border border-[var(--color-border)] px-3 py-1 text-xs font-medium text-[var(--color-fg-muted)] transition-colors group-hover:bg-[var(--color-overlay)] group-hover:text-[var(--color-fg)]">
          Ouvrir
        </span>
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-[var(--color-fg-muted)]">
        {app.description}
      </p>
      <div className="mt-4 flex min-h-4 items-center gap-3 border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-muted)]">
        <AppMeta app={app} widget={widget} pending={widgetsPending} />
      </div>
    </a>
  )
}

// ---------------------------------------------------------------------------
// Live activity cards
// ---------------------------------------------------------------------------

const ROW_CLASS =
  'flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-[var(--color-overlay)]'

function ActivityCard({
  title,
  appUrl,
  children,
}: {
  title: string
  appUrl: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <h2 className="text-sm font-semibold text-[var(--color-fg)]">{title}</h2>
        <a
          href={appUrl}
          className="flex items-center gap-1 text-xs font-medium text-[var(--color-fg-muted)] transition-colors hover:text-[var(--color-fg)]"
        >
          Tout voir
          <ArrowRight size={12} strokeWidth={1.5} />
        </a>
      </div>
      <div className="flex-1 space-y-0.5 px-3 pb-3">{children}</div>
    </section>
  )
}

function SkeletonRows() {
  return (
    <div className="space-y-2 px-3 py-2" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-9 animate-pulse rounded-lg bg-[var(--color-surface-raised)]" />
      ))}
    </div>
  )
}

function ActivityUnlinked({ appName, appUrl }: { appName: string; appUrl: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
      <Link2 size={16} strokeWidth={1.5} className="text-[var(--color-muted)]" />
      <p className="text-xs text-[var(--color-fg-muted)]">Connexion SSO requise</p>
      <a
        href={appUrl}
        className="text-xs font-medium text-[var(--color-fg)] underline underline-offset-4 hover:opacity-80"
      >
        Ouvrir {appName}
      </a>
    </div>
  )
}

function ActivityError() {
  return (
    <p className="px-3 py-6 text-center text-sm text-[var(--color-muted)]">
      Aperçu indisponible pour le moment
    </p>
  )
}

function ActivityEmpty({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-3 py-6 text-center text-sm text-[var(--color-muted)]">{children}</p>
  )
}

function TaskBadge({ task }: { task: TodoTask }) {
  if (task.overdue) {
    return (
      <span className="shrink-0 rounded-full border border-[var(--color-border-strong)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-fg)]">
        En retard
      </span>
    )
  }
  if (task.dueToday) {
    return (
      <span className="shrink-0 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[10px] text-[var(--color-fg-muted)]">
        Aujourd’hui
      </span>
    )
  }
  if (task.priority) {
    return (
      <span className="shrink-0 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[10px] text-[var(--color-muted)]">
        {task.priority}
      </span>
    )
  }
  return null
}

interface ActivityProps {
  app: HubAppDTO
  widget: HubWidgetDTO | undefined
  pending: boolean
}

function TodoActivity({ app, widget, pending }: ActivityProps) {
  const state = widget ? widget.status : pending ? 'loading' : 'error'

  let body: React.ReactNode
  if (state === 'loading') {
    body = <SkeletonRows />
  } else if (state === 'unlinked') {
    body = <ActivityUnlinked appName={app.name} appUrl={app.url} />
  } else if (state === 'error') {
    body = <ActivityError />
  } else {
    const data = widget?.data as TodoWidgetData | undefined
    const tasks = data?.tasks?.slice(0, 5) ?? []
    body =
      tasks.length === 0 ? (
        <ActivityEmpty>Aucune tâche en attente aujourd’hui.</ActivityEmpty>
      ) : (
        tasks.map((task) => (
          <a key={task.id} href={app.url} className={ROW_CLASS}>
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm text-[var(--color-fg)]">{task.title}</span>
              <TaskBadge task={task} />
            </span>
            <ChevronRight size={14} strokeWidth={1.5} className="shrink-0 text-[var(--color-muted)]" />
          </a>
        ))
      )
  }

  return (
    <ActivityCard title="Tâches du jour" appUrl={app.url}>
      {body}
    </ActivityCard>
  )
}

function BoardActivity({ app, widget, pending }: ActivityProps) {
  const state = widget ? widget.status : pending ? 'loading' : 'error'

  let body: React.ReactNode
  if (state === 'loading') {
    body = <SkeletonRows />
  } else if (state === 'unlinked') {
    body = <ActivityUnlinked appName={app.name} appUrl={app.url} />
  } else if (state === 'error') {
    body = <ActivityError />
  } else {
    const data = widget?.data as BoardWidgetData | undefined
    const boards = data?.boards?.slice(0, 3) ?? []
    const cards = data?.cards?.slice(0, 4) ?? []
    body =
      boards.length === 0 && cards.length === 0 ? (
        <ActivityEmpty>Aucun tableau pour l’instant.</ActivityEmpty>
      ) : (
        <>
          {boards.map((board) => (
            <a key={board.id} href={`${app.url}/boards/${board.id}`} className={ROW_CLASS}>
              <span className="truncate text-sm text-[var(--color-fg)]">{board.name}</span>
              <span className="flex shrink-0 items-center gap-2">
                {board.cardCount !== undefined && (
                  <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[10px] tabular-nums text-[var(--color-fg-muted)]">
                    {board.cardCount} carte{board.cardCount > 1 ? 's' : ''}
                  </span>
                )}
                <ChevronRight size={14} strokeWidth={1.5} className="text-[var(--color-muted)]" />
              </span>
            </a>
          ))}
          {cards.map((card) => (
            <a key={card.id} href={app.url} className={ROW_CLASS}>
              <span className="min-w-0">
                <span className="block truncate text-sm text-[var(--color-fg)]">{card.title}</span>
                {(card.boardName || card.columnName) && (
                  <span className="block truncate text-xs text-[var(--color-muted)]">
                    {[card.boardName, card.columnName].filter(Boolean).join(' · ')}
                  </span>
                )}
              </span>
              <ChevronRight size={14} strokeWidth={1.5} className="shrink-0 text-[var(--color-muted)]" />
            </a>
          ))}
        </>
      )
  }

  return (
    <ActivityCard title="Activité Board" appUrl={app.url}>
      {body}
    </ActivityCard>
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

  const { data: widgets, isPending: widgetsPending } = useQuery({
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
  const todoApp = apps.find((a) => a.id === 'todo')
  const boardApp = apps.find((a) => a.id === 'board')

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Top navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg)]/80 backdrop-blur-sm">
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between px-6">
          <Link to="/" className="flex items-center" aria-label="Klui Hub">
            <KluiLogo height={22} showSuffix={false} />
          </Link>

          <nav className="flex items-center gap-1">
            <Link
              to="/account"
              className="rounded-lg px-2.5 py-1.5 text-sm text-[var(--color-fg-muted)] transition-colors hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)]"
            >
              Mon compte
            </Link>
            {isAdmin && (
              <Link
                to="/admin/clients"
                className="rounded-lg px-2.5 py-1.5 text-sm text-[var(--color-fg-muted)] transition-colors hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)]"
              >
                Admin
              </Link>
            )}
            <Link
              to="/account"
              aria-label="Mon compte"
              className="ml-1 flex items-center rounded-full"
            >
              <Avatar userId={user.id} name={user.name} size={28} />
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Se déconnecter"
              className="ml-1 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-fg-muted)] transition-colors hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)]"
            >
              <LogOut size={15} strokeWidth={1.5} />
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-16">
        {/* Hero */}
        <section className="flex flex-col gap-4 pb-8 pt-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-fg)] sm:text-3xl">
              {getRandomGreeting(user.name, greetingIdx)}
            </h1>
            <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
              Accédez à vos applications Klui et à votre activité en un coup d’œil.
            </p>
          </div>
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

        {/* App launcher */}
        {apps.length > 0 && (
          <section className="mb-8">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-[var(--color-muted)]">
              Applications
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {apps.map((app) => (
                <AppCard
                  key={app.id}
                  app={app}
                  widget={widgets?.[app.id]}
                  widgetsPending={widgetsPending}
                />
              ))}
            </div>
          </section>
        )}

        {/* Live activity */}
        {(todoApp || boardApp) && (
          <section>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {todoApp && (
                <TodoActivity
                  app={todoApp}
                  widget={widgets?.todo}
                  pending={widgetsPending}
                />
              )}
              {boardApp && (
                <BoardActivity
                  app={boardApp}
                  widget={widgets?.board}
                  pending={widgetsPending}
                />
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
