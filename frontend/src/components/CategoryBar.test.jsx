import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import CategoryBar from './CategoryBar'

const categories = [
  { name: 'lifestyle', count: 3 },
  { name: 'travel', count: 1 },
]

describe('CategoryBar', () => {
  it('renders all categories and marks the active one', () => {
    render(<CategoryBar categories={categories} active="lifestyle" onSelect={() => {}} />)
    const active = screen
      .getAllByRole('button', { name: 'lifestyle' })
      .find((button) => button.getAttribute('aria-pressed') === 'true')
    expect(active).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'travel' })[0]).toHaveAttribute(
      'aria-pressed',
      'false'
    )
  })

  it('calls onSelect when a category is clicked', async () => {
    const onSelect = vi.fn()
    render(<CategoryBar categories={categories} active="all" onSelect={onSelect} />)
    await userEvent.click(screen.getAllByRole('button', { name: 'travel' })[0])
    expect(onSelect).toHaveBeenCalledWith('travel')
  })

  it('shows the number of publications in the tooltip', () => {
    render(<CategoryBar categories={categories} active="all" onSelect={() => {}} />)
    expect(screen.getAllByRole('button', { name: 'lifestyle' })[0]).toHaveAttribute(
      'title',
      '3 публикаций'
    )
    expect(screen.getAllByRole('button', { name: 'all' })[0]).toHaveAttribute(
      'title',
      '4 публикаций'
    )
  })
})
