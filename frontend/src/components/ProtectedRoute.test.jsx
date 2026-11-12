import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProtectedRoute from './ProtectedRoute'

const refreshMock = vi.fn()

vi.mock('../api/client', () => ({
  refreshAccessToken: (...args) => refreshMock(...args),
  setAccessToken: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
  default: {},
}))

import { AuthProvider } from '../context/AuthContext'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<div>home-page</div>} />
          <Route path="/login" element={<div>login-page</div>} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute role="author">
                <div>admin-page</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    refreshMock.mockReset()
  })

  it('redirects anonymous users to login', async () => {
    refreshMock.mockRejectedValue(new Error('no session'))
    renderAt('/admin')
    expect(await screen.findByText('login-page')).toBeInTheDocument()
  })

  it('lets an author in', async () => {
    refreshMock.mockResolvedValue({
      access_token: 't',
      user: { id: 1, username: 'a', role: 'author' },
    })
    renderAt('/admin')
    expect(await screen.findByText('admin-page')).toBeInTheDocument()
  })

  it('redirects a reader away from the author panel', async () => {
    refreshMock.mockResolvedValue({
      access_token: 't',
      user: { id: 2, username: 'r', role: 'reader' },
    })
    renderAt('/admin')
    await waitFor(() => expect(screen.getByText('home-page')).toBeInTheDocument())
  })
})
