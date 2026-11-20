import axios from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import api, { setAccessToken, setUnauthorizedHandler } from './client'

function adapterReturning(data, status = 200) {
  return async (config) => ({
    data,
    status,
    statusText: 'OK',
    headers: {},
    config,
  })
}

describe('api client', () => {
  afterEach(() => {
    setAccessToken(null)
    setUnauthorizedHandler(null)
    vi.restoreAllMocks()
  })

  it('adds the Bearer access token to requests', async () => {
    setAccessToken('token-123')
    let capturedConfig = null
    await api.get('/posts', {
      adapter: async (config) => {
        capturedConfig = config
        return adapterReturning({ items: [] })(config)
      },
    })
    expect(capturedConfig.headers.Authorization).toBe('Bearer token-123')
  })

  it('refreshes the token and retries once after a 401', async () => {
    setAccessToken('expired-token')
    const refreshSpy = vi
      .spyOn(axios, 'post')
      .mockResolvedValue({ data: { access_token: 'fresh-token', user: { id: 1 } } })

    let calls = 0
    const response = await api.get('/posts', {
      adapter: async (config) => {
        calls += 1
        if (calls === 1) {
          const error = new Error('Unauthorized')
          error.response = { status: 401, data: { detail: 'Token expired' } }
          error.config = config
          throw error
        }
        return adapterReturning({ items: ['ok'] })(config)
      },
    })

    expect(response.data.items).toEqual(['ok'])
    expect(calls).toBe(2)
    expect(refreshSpy).toHaveBeenCalledWith('/api/auth/refresh', {}, { withCredentials: true })
  })

  it('calls the unauthorized handler when refresh fails', async () => {
    setAccessToken('expired-token')
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    vi.spyOn(axios, 'post').mockRejectedValue(new Error('refresh failed'))

    await expect(
      api.get('/posts', {
        adapter: async (config) => {
          const error = new Error('Unauthorized')
          error.response = { status: 401 }
          error.config = config
          throw error
        },
      })
    ).rejects.toThrow()

    expect(onUnauthorized).toHaveBeenCalled()
  })

  it('does not retry authentication endpoints', async () => {
    const refreshSpy = vi.spyOn(axios, 'post')
    await expect(
      api.post(
        '/auth/login',
        {},
        {
          skipAuthRefresh: true,
          adapter: async (config) => {
            const error = new Error('Unauthorized')
            error.response = { status: 401 }
            error.config = config
            throw error
          },
        }
      )
    ).rejects.toThrow()
    expect(refreshSpy).not.toHaveBeenCalled()
  })
})
