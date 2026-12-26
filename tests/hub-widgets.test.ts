import { describe, it, expect, vi } from 'vitest'
import { fetchAppWidget, fetchAllWidgets } from '~/lib/hub-widgets'
import type { HubApp } from '~/lib/hub-apps'

const TODO_APP: HubApp = {
  id: 'todo',
  name: 'Klui Todo',
  description: 'Vos tâches',
  url: 'https://todo.klui.fr',
  icon: 'check-square',
  aud: 'klui-todo',
}

const BOARD_APP: HubApp = {
  id: 'board',
  name: 'Klui Board',
  description: 'Vos tableaux',
  url: 'https://board.klui.fr',
  icon: 'kanban',
  aud: 'klui-board',
}

const USER = { id: 'user-1', email: 'u@klui.fr' }

function mockSignToken() {
  return vi.fn().mockResolvedValue('fake-jwt-token')
}

describe('fetchAppWidget', () => {
  it('returns ok with data on 200', async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ tasks: [], todayCount: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('ok')
    expect(result.url).toBe('https://todo.klui.fr')
    expect(result.data).toEqual({ tasks: [], todayCount: 0 })
  })

  it('sends Authorization header with signed token', async () => {
    const signToken = mockSignToken()
    const fetchFn = vi.fn().mockResolvedValue(
      new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    )
    await fetchAppWidget(TODO_APP, USER, {
      signToken,
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(signToken).toHaveBeenCalledWith('klui-todo')
    const call = fetchFn.mock.calls[0]
    expect(call[0]).toBe('https://todo.klui.fr/api/v1/widget')
    expect(call[1].headers.Authorization).toBe('Bearer fake-jwt-token')
  })

  it('returns unlinked on 401', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('', { status: 401 }))
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('unlinked')
    expect(result.data).toBeUndefined()
  })

  it('returns unlinked on 403', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('', { status: 403 }))
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('unlinked')
  })

  it('returns error on 500', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('', { status: 500 }))
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('error')
  })

  it('returns error on network failure', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'))
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('error')
  })

  it('returns error on timeout', async () => {
    const fetchFn = vi.fn().mockImplementation(
      () =>
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error('TimeoutError')), 10)
        }),
    )
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
      timeoutMs: 5,
    })
    expect(result.status).toBe('error')
  })

  it('returns error when signing fails', async () => {
    const signToken = vi.fn().mockRejectedValue(new Error('signing failed'))
    const fetchFn = vi.fn()
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken,
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('error')
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('returns error on invalid JSON response', async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response('not json', {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      }),
    )
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('error')
  })

  it('returns unlinked when HTTP 200 body has linked: false', async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ linked: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('unlinked')
    expect(result.data).toBeUndefined()
  })

  it('returns ok when HTTP 200 body has linked: true', async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ linked: true, tasks: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('ok')
    expect(result.data).toEqual({ linked: true, tasks: [] })
  })

  it('returns ok when HTTP 200 body has no linked field', async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ tasks: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const result = await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(result.status).toBe('ok')
  })

  it('passes redirect: "error" to fetch', async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response('{}', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    await fetchAppWidget(TODO_APP, USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    const call = fetchFn.mock.calls[0]
    expect(call[1].redirect).toBe('error')
  })
})

describe('fetchAllWidgets', () => {
  it('returns empty object when no apps configured', async () => {
    const result = await fetchAllWidgets([], USER, { signToken: mockSignToken() })
    expect(result).toEqual({})
  })

  it('aggregates results from multiple apps', async () => {
    const fetchFn = vi.fn().mockImplementation((url: string) => {
      if (url.includes('todo')) {
        return Promise.resolve(
          new Response(JSON.stringify({ tasks: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        )
      }
      return Promise.resolve(new Response('', { status: 401 }))
    })

    const result = await fetchAllWidgets([TODO_APP, BOARD_APP], USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result.todo.status).toBe('ok')
    expect(result.board.status).toBe('unlinked')
  })

  it('one app failure does not affect others', async () => {
    const fetchFn = vi.fn().mockImplementation((url: string) => {
      if (url.includes('todo')) {
        return Promise.reject(new Error('network down'))
      }
      return Promise.resolve(
        new Response(JSON.stringify({ boards: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    })

    const result = await fetchAllWidgets([TODO_APP, BOARD_APP], USER, {
      signToken: mockSignToken(),
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result.todo.status).toBe('error')
    expect(result.board.status).toBe('ok')
  })

  it('omits keys for unconfigured apps', async () => {
    const result = await fetchAllWidgets([TODO_APP], USER, {
      signToken: mockSignToken(),
      fetchFn: vi.fn().mockResolvedValue(
        new Response('{}', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ) as unknown as typeof fetch,
    })
    expect(result.todo).toBeDefined()
    expect(result.board).toBeUndefined()
  })
})
