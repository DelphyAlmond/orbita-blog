import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ summarizeText: vi.fn() }))
vi.mock('../../api/endpoints', () => api)

import SummarizerPage from './SummarizerPage'

const LONG_TEXT =
  'Утро в большом городе начинается с шума трамваев и запаха свежего кофе. Люди спешат на работу, но самые внимательные замечают первые лучи солнца в окнах домов.'

describe('SummarizerPage', () => {
  beforeEach(() => {
    api.summarizeText.mockReset()
  })

  it('sends text and criteria to the summarizer and shows the result', async () => {
    api.summarizeText.mockResolvedValue({
      summary: 'Краткая живая выжимка.',
      provider: 'extractive',
      chars: 22,
      criteria: 'о кофе',
      cached: false,
    })
    render(<SummarizerPage />)
    await userEvent.type(screen.getByLabelText('Исходный текст'), LONG_TEXT)
    await userEvent.type(screen.getByLabelText('Критерии'), 'о кофе')
    await userEvent.click(screen.getByRole('button', { name: /получить выжимку/ }))

    expect(api.summarizeText).toHaveBeenCalledWith({
      text: LONG_TEXT,
      criteria: 'о кофе',
      max_chars: 460,
    })
    expect(await screen.findByText('Краткая живая выжимка.')).toBeInTheDocument()
    expect(screen.getByText(/локальный алгоритм/)).toBeInTheDocument()
    expect(screen.getByText(/22 симв/)).toBeInTheDocument()
  })

  it('rejects too short text', async () => {
    render(<SummarizerPage />)
    await userEvent.type(screen.getByLabelText('Исходный текст'), 'слишком коротко')
    await userEvent.click(screen.getByRole('button', { name: /получить выжимку/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('хотя бы 30 символов')
    expect(api.summarizeText).not.toHaveBeenCalled()
  })

  it('shows API errors', async () => {
    api.summarizeText.mockRejectedValue({ response: { data: { detail: 'Сервис недоступен' } } })
    render(<SummarizerPage />)
    await userEvent.type(screen.getByLabelText('Исходный текст'), LONG_TEXT)
    await userEvent.click(screen.getByRole('button', { name: /получить выжимку/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Сервис недоступен')
  })
})
