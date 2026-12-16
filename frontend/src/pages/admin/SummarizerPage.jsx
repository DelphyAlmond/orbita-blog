import { useState } from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { summarizeText } from '../../api/endpoints'
import { errorMessage } from '../../lib/format'

const inputClass =
  'w-full rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition focus:border-orbita-violet'

export default function SummarizerPage() {
  const [text, setText] = useState('')
  const [criteria, setCriteria] = useState('')
  const [maxChars, setMaxChars] = useState(442)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setResult(null)
    if (text.trim().length < 30) {
      setError('Вставьте текст длиной хотя бы 30 символов.')
      return
    }
    setLoading(true)
    try {
      const data = await summarizeText({
        text: text.trim(),
        criteria: criteria.trim() || null,
        max_chars: Number(maxChars),
      })
      setResult(data)
    } catch (err) {
      setError(errorMessage(err, 'Не удалось получить выжимку'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="mb-8">
        <p className="font-display text-[11px] uppercase tracking-[0.2em] text-orbita-violet">
          модуль суммаризации
        </p>
        <h1 className="mt-1 font-trebuchet text-[30px] leading-tight text-[var(--ink)] sm:text-[40px]">
          AI-выжимка текста
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
          Вставьте текст статьи, задайте критерии акцента и желаемую длину — модуль сохранит смысл и
          предложит краткую живую выжимку. Работает локальный экстрактивный алгоритм, а при
          настроенном LLM API подключается языковая модель; результаты кэшируются в базе.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form
          onSubmit={submit}
          className="space-y-4 rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-6"
        >
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
              Исходный текст
            </span>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={12}
              placeholder="Вставьте сюда текст статьи…"
              aria-label="Исходный текст"
              className={inputClass}
            />
            <span className="mt-1 block text-right text-[11px] text-[var(--muted)]">
              {text.length} символов
            </span>
          </label>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                Критерии выжимки (необязательно)
              </span>
              <input
                value={criteria}
                onChange={(event) => setCriteria(event.target.value)}
                placeholder="например: только о привычках и сне"
                aria-label="Критерии"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                Длина
              </span>
              <select
                value={maxChars}
                onChange={(event) => setMaxChars(event.target.value)}
                aria-label="Максимальная длина"
                className={inputClass}
              >
                <option value={240}>240 симв.</option>
                <option value={442}>442 симв.</option>
                <option value={800}>800 симв.</option>
              </select>
            </label>
          </div>

          {error && (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full bg-orbita-blue px-6 py-3.5 font-display text-[13px] text-orbita-lime transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {loading ? 'сжимаем…' : 'получить выжимку'}
          </button>
        </form>

        <aside className="space-y-4">
          <div className="rounded-[24px] bg-orbita-lime p-6 text-orbita-blue">
            <p className="mb-3 flex items-center gap-2 font-display text-[11px] uppercase tracking-[0.18em]">
              <Sparkles size={14} /> результат
            </p>
            {result ? (
              <>
                <p className="text-[15px] leading-snug">{result.summary}</p>
                <p className="mt-4 text-[11px] text-orbita-blue/70">
                  {result.provider === 'llm' ? 'LLM-модель' : 'локальный алгоритм'} · {result.chars}{' '}
                  симв. · {result.cached ? 'из кэша' : 'новый расчёт'}
                  {result.criteria ? ` · акцент: «${result.criteria}»` : ''}
                </p>
              </>
            ) : (
              <p className="text-sm text-orbita-blue/70">
                Здесь появится краткая выжимка. Попробуйте задать критерий — например, «о сне и
                восстановлении» — и сравните результат.
              </p>
            )}
          </div>

          <div className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-5 text-xs leading-relaxed text-[var(--muted)]">
            <p className="mb-2 font-display text-[11px] uppercase tracking-[0.16em] text-[var(--ink)]">
              как это работает
            </p>
            <p>
              Без внешнего ключа используется экстрактивный алгоритм: предложения ранжируются по
              частоте значимых слов, позиции и совпадению с критериями, затем лучшие возвращаются в
              исходном порядке. Результат ограничен выбранной длиной, включая пробелы.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
