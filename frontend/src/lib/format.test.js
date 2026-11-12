import { describe, expect, it } from 'vitest'
import {
  categoryLabel,
  errorMessage,
  formatDate,
  formatDateTime,
  formatNumber,
  getInitials,
  pluralize,
  stripHtml,
} from './format'

describe('format helpers', () => {
  it('formats dates in Russian', () => {
    expect(formatDate('2026-12-15T10:00:00')).toContain('15 декабря 2026')
    expect(formatDate('')).toBe('')
    expect(formatDate('not-a-date')).toBe('')
  })

  it('formats date and time', () => {
    const value = formatDateTime('2026-12-15T10:05:00')
    expect(value).toContain('15 декабря 2026')
    expect(value).toContain('10:05')
  })

  it('pluralizes Russian nouns', () => {
    const forms = ['просмотр', 'просмотра', 'просмотров']
    expect(pluralize(1, forms)).toBe('просмотр')
    expect(pluralize(2, forms)).toBe('просмотра')
    expect(pluralize(5, forms)).toBe('просмотров')
    expect(pluralize(11, forms)).toBe('просмотров')
    expect(pluralize(21, forms)).toBe('просмотр')
    expect(pluralize(0, forms)).toBe('просмотров')
  })

  it('formats numbers with thousand separators', () => {
    expect(formatNumber(7689)).toMatch(/7\D?689/)
    expect(formatNumber(null)).toBe('0')
  })

  it('strips html tags', () => {
    expect(stripHtml('<p>Привет <b>мир</b></p>')).toBe('Привет мир')
    expect(stripHtml('')).toBe('')
  })

  it('builds labels and initials', () => {
    expect(categoryLabel('travel')).toBe('Travel')
    expect(categoryLabel('')).toBe('')
    expect(getInitials('valin3story')).toBe('VA')
    expect(getInitials('')).toBe('?')
  })

  it('extracts readable messages from API errors', () => {
    expect(errorMessage({ response: { data: { detail: 'Ошибка входа' } } })).toBe('Ошибка входа')
    expect(errorMessage({ response: { data: { detail: [{ msg: 'Поле обязательно' }] } } })).toBe(
      'Поле обязательно'
    )
    expect(errorMessage({ message: 'Network Error' })).toBe('Network Error')
    expect(errorMessage({})).toBe('Что-то пошло не так. Попробуйте ещё раз.')
  })
})
