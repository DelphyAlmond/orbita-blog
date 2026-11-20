import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  user: null,
  login: vi.fn(),
}))

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: auth.user, login: auth.login }),
}))

import LoginPage from './LoginPage'

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>home-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('LoginPage', () => {
  beforeEach(() => {
    auth.user = null
    auth.login.mockReset()
  })

  it('logs in and navigates to the feed', async () => {
    auth.login.mockResolvedValue({ id: 1, username: 'valin3story', role: 'author' })
    renderLogin()
    await userEvent.type(screen.getByPlaceholderText('valin3story'), ' valin3story ')
    await userEvent.type(screen.getByPlaceholderText('••••••••'), 'orbita2026')
    await userEvent.click(screen.getByRole('button', { name: /Войти/ }))
    expect(auth.login).toHaveBeenCalledWith('valin3story', 'orbita2026')
    expect(await screen.findByText('home-page')).toBeInTheDocument()
  })

  it('validates empty fields', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: /Войти/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Введите имя пользователя и пароль')
    expect(auth.login).not.toHaveBeenCalled()
  })

  it('shows the API error message', async () => {
    auth.login.mockRejectedValue({
      response: { data: { detail: 'Invalid username or password' } },
    })
    renderLogin()
    await userEvent.type(screen.getByPlaceholderText('valin3story'), 'ghost')
    await userEvent.type(screen.getByPlaceholderText('••••••••'), 'wrongpass')
    await userEvent.click(screen.getByRole('button', { name: /Войти/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid username or password')
  })
})
