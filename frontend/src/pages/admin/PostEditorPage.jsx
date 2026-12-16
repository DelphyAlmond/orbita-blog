import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Save, Sparkles, Upload } from 'lucide-react'
import Editor from '../../components/Editor'
import {
  createPost,
  fetchAdminPosts,
  summarizeText,
  updatePost,
  uploadImage,
} from '../../api/endpoints'
import { errorMessage, stripHtml } from '../../lib/format'

const CATEGORIES = [
  'health',
  'travel',
  'books',
  'art',
  'cinema',
  'animals',
  'extreme',
  'lifestyle',
  'edu',
  'games',
]

const EMPTY_FORM = {
  title: '',
  slug: '',
  category: 'lifestyle',
  cover_url: '',
  summary: '',
  quote: '',
  quote_author: '',
  track_title: '',
  track_artist: '',
  status: 'published',
}

const inputClass =
  'w-full rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition focus:border-orbita-violet'

export default function PostEditorPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY_FORM)
  const [contentHtml, setContentHtml] = useState('')
  const [editorKey, setEditorKey] = useState(0)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const [criteria, setCriteria] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiNote, setAiNote] = useState('')

  useEffect(() => {
    if (!isEdit) return
    let active = true
    setLoading(true)
    fetchAdminPosts()
      .then((posts) => {
        if (!active) return
        const post = posts.find((item) => item.id === Number(id))
        if (!post) {
          setError('Статья не найдена')
          return
        }
        setForm({
          title: post.title,
          slug: post.slug,
          category: post.category,
          cover_url: post.cover_url,
          summary: post.summary,
          quote: post.quote,
          quote_author: post.quote_author,
          track_title: post.track_title,
          track_artist: post.track_artist,
          status: post.status,
        })
        setContentHtml(post.content_html)
        setEditorKey(post.id)
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Не удалось загрузить статью'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, isEdit])

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }))

  const handleCover = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const data = await uploadImage(file)
      setForm((current) => ({ ...current, cover_url: data.url }))
    } catch (err) {
      setError(errorMessage(err, 'Не удалось загрузить обложку'))
    } finally {
      setUploading(false)
    }
  }

  const generateSummary = async () => {
    const text = stripHtml(contentHtml)
    if (text.length < 30) {
      setError('Сначала напишите текст статьи — хотя бы пару предложений.')
      return
    }
    setAiBusy(true)
    setAiNote('')
    setError('')
    try {
      const data = await summarizeText({
        text,
        criteria: criteria.trim() || null,
        max_chars: 442,
      })
      setForm((current) => ({ ...current, summary: data.summary }))
      setAiNote(
        `${data.provider === 'llm' ? 'LLM-модель' : 'локальный алгоритм'} · ${data.chars} симв.`
      )
    } catch (err) {
      setError(errorMessage(err, 'Не удалось сгенерировать выжимку'))
    } finally {
      setAiBusy(false)
    }
  }

  const save = async (event, statusOverride) => {
    event.preventDefault()
    setError('')
    const status = statusOverride || form.status
    if (form.title.trim().length < 3) {
      setError('Заголовок должен содержать минимум 3 символа')
      return
    }
    if (stripHtml(contentHtml).length < 10) {
      setError('Добавьте текст статьи — он не может быть пустым')
      return
    }
    setSaving(true)
    const payload = {
      title: form.title.trim(),
      category: form.category,
      cover_url: form.cover_url.trim(),
      summary: form.summary.trim() || null,
      quote: form.quote.trim(),
      quote_author: form.quote_author.trim(),
      track_title: form.track_title.trim(),
      track_artist: form.track_artist.trim(),
      status,
      content_html: contentHtml,
    }
    if (form.slug.trim()) payload.slug = form.slug.trim()
    try {
      if (isEdit) {
        await updatePost(Number(id), payload)
      } else {
        await createPost(payload)
      }
      navigate('/admin')
    } catch (err) {
      setError(errorMessage(err, 'Не удалось сохранить статью'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <p className="py-16 text-center text-sm text-[var(--muted)]">Загружаем статью…</p>
  }

  return (
    <form onSubmit={(event) => save(event)}>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/admin"
          className="inline-flex items-center gap-2 rounded-full bg-orbita-lime px-5 py-2.5 font-display text-[12px] text-orbita-blue transition hover:brightness-95"
        >
          <ArrowLeft size={14} /> к публикациям
        </Link>
        <h1 className="font-trebuchet text-[22px] text-[var(--ink)] sm:text-[28px]">
          {isEdit ? 'Редактирование статьи' : 'Новая статья'}
        </h1>
      </div>

      {error && (
        <p role="alert" className="mb-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
              Заголовок
            </span>
            <input
              value={form.title}
              onChange={update('title')}
              placeholder="Например: Утро, которое начинается с движения"
              aria-label="Заголовок"
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
              Адрес статьи (slug) — можно оставить пустым
            </span>
            <input
              value={form.slug}
              onChange={update('slug')}
              placeholder="uto-kotoroe-nachinaetsya-s-dvizheniya"
              aria-label="Slug"
              className={inputClass}
            />
          </label>

          <div>
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
              Текст статьи (визуальный редактор)
            </span>
            <Editor
              key={editorKey}
              initialContent={contentHtml}
              onChange={setContentHtml}
              onError={(err) => setError(errorMessage(err, 'Не удалось загрузить изображение'))}
            />
          </div>

          <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5">
            <p className="mb-3 flex items-center gap-2 font-display text-[11px] uppercase tracking-[0.18em] text-orbita-violet">
              <Sparkles size={14} /> AI-выжимка
            </p>
            <textarea
              value={form.summary}
              onChange={update('summary')}
              rows={4}
              maxLength={1200}
              placeholder="Краткое описание статьи (до 442 символов). Оставьте пустым — модуль AI сделает выжимку автоматически при сохранении."
              aria-label="Краткое описание"
              className={inputClass}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                value={criteria}
                onChange={(event) => setCriteria(event.target.value)}
                placeholder="Критерии: о чём сделать акцент?"
                aria-label="Критерии выжимки"
                className="min-w-[200px] flex-1 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-xs text-[var(--ink)] outline-none focus:border-orbita-violet"
              />
              <button
                type="button"
                onClick={generateSummary}
                disabled={aiBusy}
                className="inline-flex items-center gap-2 rounded-full bg-orbita-blue px-4 py-2 font-display text-[10px] text-orbita-lime transition hover:brightness-110 disabled:opacity-60"
              >
                {aiBusy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {aiBusy ? 'генерируем…' : 'сгенерировать выжимку'}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-[var(--muted)]">
              {aiNote ||
                'Выжимка формируется по критериям и кэшируется; затем её можно отредактировать вручную.'}
            </p>
          </div>
        </div>

        <aside className="space-y-5">
          <div className="space-y-4 rounded-[22px] border border-[var(--line)] bg-[var(--surface)] p-5">
            <p className="font-display text-[11px] uppercase tracking-[0.18em] text-[var(--muted)]">
              параметры публикации
            </p>
            <label className="block">
              <span className="mb-1.5 block text-xs text-[var(--muted)]">Категория</span>
              <select
                value={form.category}
                onChange={update('category')}
                aria-label="Категория"
                className={inputClass}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs text-[var(--muted)]">Статус</span>
              <select
                value={form.status}
                onChange={update('status')}
                aria-label="Статус"
                className={inputClass}
              >
                <option value="published">published — опубликовать</option>
                <option value="draft">draft — черновик</option>
              </select>
            </label>

            <div>
              <span className="mb-1.5 block text-xs text-[var(--muted)]">Обложка</span>
              {form.cover_url && (
                <img
                  src={form.cover_url}
                  alt="Обложка"
                  className="mb-3 h-36 w-full rounded-2xl object-cover"
                />
              )}
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--line)] px-4 py-3 text-xs text-[var(--muted)] transition hover:border-orbita-violet hover:text-orbita-violet">
                <Upload size={14} />
                {uploading ? 'загружаем…' : 'загрузить изображение'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  aria-label="Загрузить обложку"
                  onChange={handleCover}
                />
              </label>
              <input
                value={form.cover_url}
                onChange={update('cover_url')}
                placeholder="/covers/post-photo.jpg или /media/…"
                aria-label="URL обложки"
                className="mt-2 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-xs text-[var(--ink)] outline-none focus:border-orbita-violet"
              />
            </div>
          </div>

          <div className="space-y-4 rounded-[22px] border border-[var(--line)] bg-[var(--surface)] p-5">
            <p className="font-display text-[11px] uppercase tracking-[0.18em] text-[var(--muted)]">
              цитата и музыка
            </p>
            <label className="block">
              <span className="mb-1.5 block text-xs text-[var(--muted)]">Мини-цитата поста</span>
              <textarea
                value={form.quote}
                onChange={update('quote')}
                rows={3}
                maxLength={500}
                placeholder="Короткая фраза или девиз"
                aria-label="Цитата"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs text-[var(--muted)]">Автор цитаты</span>
              <input
                value={form.quote_author}
                onChange={update('quote_author')}
                aria-label="Автор цитаты"
                className={inputClass}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1.5 block text-xs text-[var(--muted)]">Трек</span>
                <input
                  value={form.track_title}
                  onChange={update('track_title')}
                  aria-label="Название трека"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs text-[var(--muted)]">Исполнитель</span>
                <input
                  value={form.track_artist}
                  onChange={update('track_artist')}
                  aria-label="Исполнитель"
                  className={inputClass}
                />
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-orbita-blue px-6 py-3.5 font-display text-[13px] text-orbita-lime transition hover:brightness-110 disabled:opacity-60"
            >
              <Save size={16} />
              {saving
                ? 'Сохраняем…'
                : form.status === 'published'
                  ? 'Опубликовать'
                  : 'Сохранить черновик'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={(event) => save(event, form.status === 'draft' ? 'published' : 'draft')}
              className="w-full rounded-full border border-[var(--line)] bg-[var(--surface)] px-6 py-3 font-display text-[11px] text-[var(--ink)] transition hover:border-orbita-violet disabled:opacity-60"
            >
              {form.status === 'draft' ? 'Опубликовать' : 'Сохранить как черновик'}
            </button>
          </div>
        </aside>
      </div>
    </form>
  )
}
