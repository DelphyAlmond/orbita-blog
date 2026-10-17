import axios from 'axios'

/**
 * Shared axios instance for the Orbita API.
 *
 * Access token is kept in memory only (never localStorage) — the refresh token
 * lives in an httpOnly cookie, so a page reload silently restores the session.
 */
const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
})

let accessToken = null
let onUnauthorized = null

export function setAccessToken(token) {
  accessToken = token || null
}

export function getAccessToken() {
  return accessToken
}

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

api.interceptors.request.use((config) => {
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

let refreshPromise = null

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = axios
      .post('/api/auth/refresh', {}, { withCredentials: true })
      .then((response) => {
        setAccessToken(response.data.access_token)
        return response.data
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error
    if (
      !response ||
      response.status !== 401 ||
      !config ||
      config._retry ||
      config.skipAuthRefresh ||
      (config.url && config.url.startsWith('/auth/'))
    ) {
      return Promise.reject(error)
    }

    config._retry = true
    try {
      await refreshAccessToken()
      return api(config)
    } catch (refreshError) {
      setAccessToken(null)
      if (onUnauthorized) onUnauthorized()
      return Promise.reject(refreshError)
    }
  }
)

export default api
