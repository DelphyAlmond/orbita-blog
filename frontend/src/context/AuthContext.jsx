import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { refreshAccessToken, setAccessToken, setUnauthorizedHandler } from '../api/client'
import { loginRequest, logoutRequest, registerRequest } from '../api/endpoints'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [initializing, setInitializing] = useState(true)

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null))
    let active = true
    ;(async () => {
      try {
        const data = await refreshAccessToken()
        if (active && data?.user) setUser(data.user)
      } catch {
        // No active refresh cookie — the visitor stays anonymous.
      } finally {
        if (active) setInitializing(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (username, password) => {
    const data = await loginRequest({ username, password })
    setAccessToken(data.access_token)
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (payload) => {
    const data = await registerRequest(payload)
    setAccessToken(data.access_token)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } catch {
      // The session may already be expired — local cleanup still has to happen.
    }
    setAccessToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      initializing,
      isAuthenticated: Boolean(user),
      isAuthor: user?.role === 'author',
      login,
      register,
      logout,
      setUser,
    }),
    [user, initializing, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
