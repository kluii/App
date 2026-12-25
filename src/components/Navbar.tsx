/**
 * Navbar — top navigation bar with Klui logo, theme toggle, and sign-out.
 */

import { Link, useNavigate } from '@tanstack/react-router'
import { Moon, Sun, LogOut, Shield } from 'lucide-react'
import { KluiLogo } from '~/components/KluiLogo'
import { useTheme } from '~/hooks/use-theme'
import { authClient } from '~/lib/auth-client'
import type { UserDTO } from '~/types/auth'

interface NavbarProps {
  user: UserDTO | null
}

export function Navbar({ user }: NavbarProps) {
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await authClient.signOut()
    navigate({ to: '/login' })
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg)]/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link to="/" className="flex items-center">
          <KluiLogo height={24} showSuffix={true} suffix="Auth" />
        </Link>

        <div className="flex items-center gap-1">
          {user?.role === 'admin' && (
            <Link
              to="/admin/clients"
              className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[var(--color-fg-muted)] hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)] transition-colors"
            >
              <Shield size={16} strokeWidth={1.5} />
              Clients
            </Link>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-fg-muted)] hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)] transition-colors"
            aria-label={
              theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'
            }
          >
            {theme === 'dark' ? (
              <Sun size={18} strokeWidth={1.5} />
            ) : (
              <Moon size={18} strokeWidth={1.5} />
            )}
          </button>
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[var(--color-fg-muted)] hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)] transition-colors"
            >
              <LogOut size={16} strokeWidth={1.5} />
              Déconnexion
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
