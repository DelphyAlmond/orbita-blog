import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../context/ThemeContext'
import { samplePost } from '../test/fixtures'

const api = vi.hoisted(() => ({
  fetchPosts: vi.fn(),
  fetchCategories: vi.fn(),
  toggleLike: vi.fn(),
  toggleBookmark: vi.fn(),
}))

vi.mock('../api/endpoints', () => api)
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null, initializing: false }),
}))

import FeedPage from './FeedPage'

function renderFeed() {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <Routes>
          <Route path="/" element={<FeedPage />} />
          <Route path="/login" element={<div>login-page</div>} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>
  )
}

describe('FeedPage', () => {
  beforeEach(() => {
    api.fetchPosts.mockReset()
    api.fetchCategories.mockReset()
    api.toggleLike.mockReset()
    api.toggleBookmark.mockReset()
    api.fetchCategories.mockResolvedValue([
      { name: 'lifestyle', count: 2 },
      { name: 'travel', count: 1 },
    ])
    api.fetchPosts.mockResolvedValue({
      items: [samplePost],
      total: 1,
      page: 1,
      size: 4,
      pages: 1,
    })
  })

  it('loads the feed and renders post cards', async () => {
    renderFeed()
    expect(await screen.findByText('Городское утро')).toBeInTheDocument()
    expect(api.fetchPosts).toHaveBeenCalledWith({
      category: undefined,
      search: undefined,
      page: 1,
      size: 16,
    })
  })

  it('requests a filtered feed when a category is selected', async () => {
    renderFeed()
    await screen.findByText('Городское утро')
    await userEvent.click(screen.getAllByRole('button', { name: 'travel' })[0])
    await waitFor(() =>
      expect(api.fetchPosts).toHaveBeenLastCalledWith(
        expect.objectContaining({ category: 'travel', page: 1 })
      )
    )
  })

  it('shows an empty state when nothing is found', async () => {
    api.fetchPosts.mockResolvedValue({ items: [], total: 0, page: 1, size: 4, pages: 1 })
    renderFeed()
    expect(await screen.findByText('Здесь пока тихо')).toBeInTheDocument()
  })

  it('shows an error state when the API is unavailable', async () => {
    api.fetchPosts.mockRejectedValue(new Error('network'))
    renderFeed()
    expect(await screen.findByText(/Не удалось загрузить ленту/)).toBeInTheDocument()
  })

  it('redirects guests to login when they try to bookmark', async () => {
    renderFeed()
    await screen.findByText('Городское утро')
    await userEvent.click(screen.getAllByRole('button', { name: 'Сохранить в закладки' })[0])
    expect(api.toggleBookmark).not.toHaveBeenCalled()
    expect(await screen.findByText('login-page')).toBeInTheDocument()
  })
})
