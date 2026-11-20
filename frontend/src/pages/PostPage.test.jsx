import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleComment, samplePostFull } from '../test/fixtures'

const api = vi.hoisted(() => ({
  fetchPost: vi.fn(),
  fetchComments: vi.fn(),
  summarizePost: vi.fn(),
  toggleLike: vi.fn(),
  toggleBookmark: vi.fn(),
  fetchSubscriptions: vi.fn(),
  postComment: vi.fn(),
  deleteComment: vi.fn(),
  toggleSubscribe: vi.fn(),
}))

vi.mock('../api/endpoints', () => api)
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 2, username: 'reader', role: 'reader' }, initializing: false }),
}))

import PostPage from './PostPage'

function renderPost() {
  return render(
    <MemoryRouter initialEntries={['/post/sample-post']}>
      <Routes>
        <Route path="/post/:slug" element={<PostPage />} />
        <Route path="/login" element={<div>login-page</div>} />
        <Route path="/" element={<div>feed-page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('PostPage', () => {
  beforeEach(() => {
    Object.values(api).forEach((mock) => mock.mockReset())
    api.fetchPost.mockResolvedValue({ ...samplePostFull, reading_minutes: 2 })
    api.fetchComments.mockResolvedValue([sampleComment])
    api.fetchSubscriptions.mockResolvedValue({ authors: [], posts: [] })
    api.summarizePost.mockResolvedValue({
      summary: 'Новая выжимка по критериям.',
      provider: 'extractive',
      chars: 25,
      criteria: 'о привычках',
      cached: false,
    })
    api.toggleLike.mockResolvedValue({ liked: true, likes_count: 3 })
    api.toggleBookmark.mockResolvedValue({ bookmarked: true })
    api.postComment.mockResolvedValue({
      id: 11,
      text: 'Новый комментарий',
      created_at: '2026-12-15T12:00:00',
      user: { id: 2, username: 'reader', avatar_url: '', bio: '' },
    })
  })

  it('renders the article, summary and existing comments', async () => {
    renderPost()
    expect(await screen.findByRole('heading', { name: 'Городское утро' })).toBeInTheDocument()
    expect(screen.getByText('Полный текст статьи для проверки.')).toBeInTheDocument()
    expect(screen.getByText('Отличная статья!')).toBeInTheDocument()
    expect(screen.getByText(samplePostFull.summary)).toBeInTheDocument()
  })

  it('requests a custom AI summary with criteria', async () => {
    renderPost()
    await screen.findByRole('heading', { name: 'Городское утро' })
    await userEvent.type(screen.getByLabelText('Критерии выжимки'), 'о привычках')
    await userEvent.click(screen.getByRole('button', { name: /сжать по критериям/ }))
    await waitFor(() =>
      expect(api.summarizePost).toHaveBeenCalledWith('sample-post', {
        criteria: 'о привычках',
        max_chars: 480,
      })
    )
    expect(await screen.findByText('Новая выжимка по критериям.')).toBeInTheDocument()
  })

  it('toggles like and bookmark', async () => {
    renderPost()
    await screen.findByRole('heading', { name: 'Городское утро' })
    await userEvent.click(screen.getByRole('button', { name: 'Нравится' }))
    expect(api.toggleLike).toHaveBeenCalledWith('sample-post')
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Убрать лайк' })).toBeInTheDocument()
    )
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить в закладки' }))
    expect(api.toggleBookmark).toHaveBeenCalledWith('sample-post')
  })

  it('posts a new comment and renders it', async () => {
    renderPost()
    await screen.findByRole('heading', { name: 'Городское утро' })
    await userEvent.type(screen.getByLabelText('Текст комментария'), '  Новый комментарий ')
    await userEvent.click(screen.getByRole('button', { name: /Отправить/ }))
    expect(api.postComment).toHaveBeenCalledWith('sample-post', 'Новый комментарий')
    expect(await screen.findByText('Новый комментарий')).toBeInTheDocument()
  })

  it('shows the not-found state', async () => {
    api.fetchPost.mockRejectedValue({ response: { data: { detail: 'Post not found' } } })
    api.fetchComments.mockResolvedValue([])
    renderPost()
    expect(await screen.findByText('Статья не найдена')).toBeInTheDocument()
  })
})
