import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import FeedCard from './FeedCard'
import { samplePost } from '../test/fixtures'

function renderCard(props = {}) {
  return render(
    <MemoryRouter>
      <FeedCard post={samplePost} {...props} />
    </MemoryRouter>
  )
}

describe('FeedCard', () => {
  it('shows the title, summary, author and metrics', () => {
    renderCard()
    expect(screen.getByRole('heading', { name: 'Городское утро' })).toBeInTheDocument()
    expect(screen.getByText(samplePost.summary)).toBeInTheDocument()
    expect(screen.getByText('author')).toBeInTheDocument()
    expect(screen.getByText('Lifestyle')).toBeInTheDocument()
    expect(screen.getAllByText('120').length).toBeGreaterThan(0)
  })

  it('links to the post page', () => {
    renderCard()
    const links = screen.getAllByRole('link')
    expect(links.some((link) => link.getAttribute('href') === '/post/sample-post')).toBe(true)
  })

  it('calls onLike and onBookmark', async () => {
    const onLike = vi.fn()
    const onBookmark = vi.fn()
    renderCard({ onLike, onBookmark })
    await userEvent.click(screen.getAllByRole('button', { name: 'Нравится' })[0])
    expect(onLike).toHaveBeenCalledWith(samplePost)
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить в закладки' }))
    expect(onBookmark).toHaveBeenCalledWith(samplePost)
  })

  it('renders a compact variant without widgets', () => {
    renderCard({ compact: true })
    expect(screen.getByRole('heading', { name: 'Городское утро' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Нравится' })).not.toBeInTheDocument()
  })

  it('uses the fallback cover when cover_url is empty', () => {
    render(
      <MemoryRouter>
        <FeedCard post={{ ...samplePost, cover_url: '' }} />
      </MemoryRouter>
    )
    const images = screen.getAllByRole('img')
    expect(images.some((image) => image.getAttribute('src') === '/covers/default.svg')).toBe(true)
  })
})
