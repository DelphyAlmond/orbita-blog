import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import FeedCard from './FeedCard'
import { ThemeProvider } from '../context/ThemeContext'
import { samplePost } from '../test/fixtures'

function renderCard(props = {}) {
  return render(
    <ThemeProvider>
      <MemoryRouter>
        <FeedCard post={samplePost} {...props} />
      </MemoryRouter>
    </ThemeProvider>
  )
}

describe('FeedCard', () => {
  it('shows the title, summary, author and metrics', () => {
    renderCard()
    expect(screen.getByRole('heading', { name: 'Городское утро' })).toBeInTheDocument()
    expect(screen.getByText(samplePost.summary)).toBeInTheDocument()
    expect(screen.getByText('author')).toBeInTheDocument()
    expect(screen.getAllByText('120').length).toBeGreaterThan(0)
  })

  it('links to the post page', () => {
    renderCard()
    const links = screen.getAllByRole('link')
    expect(links.some((link) => link.getAttribute('href') === '/post/sample-post')).toBe(true)
  })

  it('calls onBookmark and has no clickable like in the metrics bubble', async () => {
    const onBookmark = vi.fn()
    renderCard({ onBookmark })
    expect(screen.queryByRole('button', { name: 'Нравится' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить в закладки' }))
    expect(onBookmark).toHaveBeenCalledWith(samplePost)
  })

  it('renders a compact variant with the category label', () => {
    renderCard({ compact: true })
    expect(screen.getByRole('heading', { name: 'Городское утро' })).toBeInTheDocument()
    expect(screen.getByText('Lifestyle')).toBeInTheDocument()
  })

  it('uses the fallback cover when cover_url is empty', () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <FeedCard post={{ ...samplePost, cover_url: '' }} />
        </MemoryRouter>
      </ThemeProvider>
    )
    const images = screen.getAllByRole('img')
    expect(images.some((image) => image.getAttribute('src') === '/covers/default.svg')).toBe(true)
  })
})
