/**
 * Page d’administration des clients OIDC.
 *
 * Tableau des clients avec modale de création/édition, bascule
 * d’activation, suppression, et bannière de secret copiable à usage unique.
 */

import { useState, useEffect } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Copy, Check, X, Power } from 'lucide-react'
import { Navbar } from '~/components/Navbar'
import { Modal, ConfirmDialog } from '~/components/Modal'
import { useToast } from '~/components/Toast'
import { authClient } from '~/lib/auth-client'
import {
  getMe,
  listClients,
  createClient,
  updateClient,
  deleteClient,
} from '~/lib/api-client'
import type { OidcClientDTO, OidcClientCreatedDTO } from '~/types/auth'

export const Route = createFileRoute('/admin/clients')({
  component: AdminClientsPage,
})

interface ClientFormState {
  name: string
  redirectUris: string
  postLogoutRedirectUris: string
  skipConsent: boolean
  enableEndSession: boolean
}

const EMPTY_FORM: ClientFormState = {
  name: '',
  redirectUris: '',
  postLogoutRedirectUris: '',
  skipConsent: false,
  enableEndSession: false,
}

function AdminClientsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const { data: session, isPending: sessionPending } =
    authClient.useSession()

  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
    enabled: !!session,
    retry: false,
  })

  const { data: clientsData } = useQuery({
    queryKey: ['admin-clients'],
    queryFn: listClients,
    enabled: !!session && me?.user.role === 'admin',
    retry: false,
  })

  const [modalOpen, setModalOpen] = useState(false)
  const [editingClient, setEditingClient] = useState<OidcClientDTO | null>(null)
  const [form, setForm] = useState<ClientFormState>(EMPTY_FORM)
  const [deleteTarget, setDeleteTarget] = useState<OidcClientDTO | null>(null)
  const [createdSecret, setCreatedSecret] =
    useState<OidcClientCreatedDTO | null>(null)
  const [copied, setCopied] = useState(false)

  const isAdmin = me?.user.role === 'admin'

  // Redirect non-admins — inside useEffect, not render body.
  useEffect(() => {
    if (sessionPending) return
    if (!session) {
      navigate({ to: '/login' })
      return
    }
    if (me && !isAdmin) {
      navigate({ to: '/' })
    }
  }, [sessionPending, session, me, isAdmin, navigate])

  if (sessionPending || !session || !me || !isAdmin) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)]">
        <Navbar user={null} />
        <main className="mx-auto max-w-5xl px-4 py-8">
          <p className="text-sm text-[var(--color-muted)]">Chargement…</p>
        </main>
      </div>
    )
  }

  const createMutation = useMutation({
    mutationFn: createClient,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] })
      setCreatedSecret(data.client)
      setModalOpen(false)
      setForm(EMPTY_FORM)
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      clientId,
      input,
    }: {
      clientId: string
      input: Parameters<typeof updateClient>[1]
    }) => updateClient(clientId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] })
      toast('Client mis à jour', 'success')
      setModalOpen(false)
      setEditingClient(null)
      setForm(EMPTY_FORM)
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteClient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] })
      toast('Client supprimé', 'success')
      setDeleteTarget(null)
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({
      clientId,
      disabled,
    }: {
      clientId: string
      disabled: boolean
    }) => updateClient(clientId, { disabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] })
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Erreur', 'error')
    },
  })

  const openCreate = () => {
    setEditingClient(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  const openEdit = (client: OidcClientDTO) => {
    setEditingClient(client)
    setForm({
      name: client.name ?? '',
      redirectUris: client.redirectUris.join('\n'),
      postLogoutRedirectUris: (client.postLogoutRedirectUris ?? []).join('\n'),
      skipConsent: client.skipConsent,
      enableEndSession: client.enableEndSession,
    })
    setModalOpen(true)
  }

  const handleSubmit = () => {
    const redirectUris = form.redirectUris
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
    const postLogoutRedirectUris = form.postLogoutRedirectUris
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)

    if (editingClient) {
      updateMutation.mutate({
        clientId: editingClient.clientId,
        input: {
          name: form.name,
          redirectUris,
          postLogoutRedirectUris,
          skipConsent: form.skipConsent,
          enableEndSession: form.enableEndSession,
        },
      })
    } else {
      createMutation.mutate({
        name: form.name,
        redirectUris,
        postLogoutRedirectUris,
        skipConsent: form.skipConsent,
        enableEndSession: form.enableEndSession,
      })
    }
  }

  const copySecret = async () => {
    if (!createdSecret) return
    await navigator.clipboard.writeText(createdSecret.clientSecret)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const inputClass =
    'w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-fg)] placeholder:text-[var(--color-muted)] outline-none focus:border-[var(--color-fg-muted)] transition-colors'

  const clients = clientsData?.clients ?? []

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <Navbar user={me.user} />
      <main className="mx-auto max-w-5xl px-4 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold text-[var(--color-fg)]">
            Clients OIDC
          </h1>
          <button
            type="button"
            onClick={openCreate}
            className="flex h-9 items-center gap-2 rounded-lg bg-[var(--color-fg)] px-4 text-sm font-medium text-[var(--color-bg)] hover:opacity-90 transition-opacity"
          >
            <Plus size={16} strokeWidth={1.5} />
            Nouveau client
          </button>
        </div>

        {/* One-time secret banner */}
        {createdSecret && (
          <div className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[var(--color-fg)]">
                  Client créé — copiez le secret maintenant
                </h2>
                <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
                  Le secret ne sera plus jamais affiché. Conservez-le dans un
                  endroit sûr.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatedSecret(null)}
                className="text-[var(--color-muted)] hover:text-[var(--color-fg)] transition-colors"
                aria-label="Fermer"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>
            <div className="space-y-2">
              <div>
                <p className="mb-1 text-xs font-medium text-[var(--color-fg-muted)]">
                  ID client
                </p>
                <code className="block rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 font-mono text-xs text-[var(--color-fg)] break-all">
                  {createdSecret.clientId}
                </code>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-[var(--color-fg-muted)]">
                  Secret client
                </p>
                <div className="flex gap-2">
                  <code className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 font-mono text-xs text-[var(--color-fg)] break-all">
                    {createdSecret.clientSecret}
                  </code>
                  <button
                    type="button"
                    onClick={copySecret}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-fg)] transition-colors"
                    aria-label="Copier le secret"
                  >
                    {copied ? (
                      <Check size={16} strokeWidth={1.5} />
                    ) : (
                      <Copy size={16} strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Clients table */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          {clients.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[var(--color-muted)]">
                Aucun client OIDC enregistré.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)]">
                    <th className="px-4 py-3 text-left text-xs font-medium text-[var(--color-fg-muted)]">
                      Nom
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[var(--color-fg-muted)]">
                      ID client
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[var(--color-fg-muted)]">
                      Consentement
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[var(--color-fg-muted)]">
                      État
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-[var(--color-fg-muted)]">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((client) => (
                    <tr
                      key={client.clientId}
                      className="border-b border-[var(--color-border)] last:border-0"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--color-fg)]">
                        {client.name ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <code className="font-mono text-xs text-[var(--color-fg-muted)]">
                          {client.clientId.slice(0, 8)}…
                        </code>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-fg-muted)]">
                        {client.skipConsent ? 'Ignoré' : 'Requis'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            client.disabled
                              ? 'border-[var(--color-border-strong)] text-[var(--color-muted)]'
                              : 'border-[var(--color-border-strong)] text-[var(--color-fg)]'
                          }`}
                        >
                          {client.disabled ? 'Désactivé' : 'Actif'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              toggleMutation.mutate({
                                clientId: client.clientId,
                                disabled: !client.disabled,
                              })
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-fg-muted)] hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)] transition-colors"
                            aria-label={
                              client.disabled ? 'Activer' : 'Désactiver'
                            }
                          >
                            <Power size={16} strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(client)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-fg-muted)] hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)] transition-colors"
                            aria-label="Modifier"
                          >
                            <Pencil size={16} strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(client)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-fg-muted)] hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                            aria-label="Supprimer"
                          >
                            <Trash2 size={16} strokeWidth={1.5} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Create / edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setEditingClient(null)
          setForm(EMPTY_FORM)
        }}
        title={editingClient ? 'Modifier le client' : 'Nouveau client OIDC'}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setModalOpen(false)
                setEditingClient(null)
                setForm(EMPTY_FORM)
              }}
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-[var(--color-fg-muted)] hover:bg-[var(--color-overlay)] hover:text-[var(--color-fg)] transition-colors"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={
                createMutation.isPending ||
                updateMutation.isPending ||
                !form.name.trim() ||
                !form.redirectUris.trim()
              }
              className="rounded-lg bg-[var(--color-fg)] px-4 py-2.5 text-sm font-medium text-[var(--color-bg)] hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {editingClient ? 'Enregistrer' : 'Créer le client'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="client-name"
              className="mb-1.5 block text-sm font-medium text-[var(--color-fg)]"
            >
              Nom de l’application
            </label>
            <input
              id="client-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClass}
              placeholder="Klui Board"
            />
          </div>

          <div>
            <label
              htmlFor="redirect-uris"
              className="mb-1.5 block text-sm font-medium text-[var(--color-fg)]"
            >
              URI de redirection (une par ligne)
            </label>
            <textarea
              id="redirect-uris"
              value={form.redirectUris}
              onChange={(e) =>
                setForm({ ...form, redirectUris: e.target.value })
              }
              className={`${inputClass} min-h-20 font-mono text-xs`}
              placeholder="https://board.klui.fr/api/auth/callback"
            />
          </div>

          <div>
            <label
              htmlFor="post-logout-uris"
              className="mb-1.5 block text-sm font-medium text-[var(--color-fg)]"
            >
              URI de redirection post-déconnexion (une par ligne, optionnel)
            </label>
            <textarea
              id="post-logout-uris"
              value={form.postLogoutRedirectUris}
              onChange={(e) =>
                setForm({
                  ...form,
                  postLogoutRedirectUris: e.target.value,
                })
              }
              className={`${inputClass} min-h-16 font-mono text-xs`}
              placeholder="https://board.klui.fr/"
            />
          </div>

          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={form.skipConsent}
              onChange={(e) =>
                setForm({ ...form, skipConsent: e.target.checked })
              }
              className="h-4 w-4 rounded border-[var(--color-border-strong)]"
            />
            <span className="text-sm text-[var(--color-fg)]">
              Ignorer l’écran de consentement
            </span>
          </label>

          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={form.enableEndSession}
              onChange={(e) =>
                setForm({ ...form, enableEndSession: e.target.checked })
              }
              className="h-4 w-4 rounded border-[var(--color-border-strong)]"
            />
            <span className="text-sm text-[var(--color-fg)]">
              Autoriser la déconnexion via le fournisseur
            </span>
          </label>
        </div>
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.clientId)
        }}
        title="Supprimer le client"
        message={`Voulez-vous vraiment supprimer « ${deleteTarget?.name ?? deleteTarget?.clientId} » ? Toutes les sessions et tous les jetons associés seront révoqués.`}
        confirmLabel="Supprimer"
      />
    </div>
  )
}
