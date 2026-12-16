import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  Check,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react'
import {
  deleteComment,
  fetchComments,
  fetchPost,
  fetchSubscriptions,
  postComment,
  summarizePost,
  toggleBookmark,
  toggleLike,
  toggleSubscribe,
} from '../api/endpoints'
import { useAuth } from '../context/AuthContext'
import {
  categoryLabel,
  errorMessage,
  formatDateTime,
  formatNumber,
  getInitials,
  pluralize,
} from '../lib/format'

function Avatar({ name, url, size = 'h-10 w-10 text-xs' }) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-orbita-blue font-display text-orbita-lime ${size}`}
    >
      {url ? (
        <img src={url} alt={name} className="h-full w-full object-cover" />
      ) : (
        getInitials(name)
      )}
    </span>
  )
}

export default function PostPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [post, setPost] = useState(null)
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [commentText, setCommentText] = useState('')
  const [commentBusy, setCommentBusy] = useState(false)
  const [commentError, setCommentError] = useState('')

  const [criteria, setCriteria] = useState('')
  const [maxChars, setMaxChars] = useState(442)
  const [aiResult, setAiResult] = useState(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')

  const [subscribed, setSubscribed] = useState(false)
  const [subscribeBusy, setSubscribeBusy] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setAiResult(null)
    setCriteria('')
    Promise.all([fetchPost(slug), fetchComments(slug)])
      .then(([postData, commentsData]) => {
        if (!active) return
        setPost(postData)
        setComments(commentsData)
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Статья не найдена'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [slug])

  useEffect(() => {
    if (!user || !post || user.id === post.author.id) {
      setSubscribed(false)
      return
    }
    let active = true
    fetchSubscriptions()
      .then((data) => {
        if (active) setSubscribed(data.authors.some((author) => author.id === post.author.id))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [user, post])

  const requireLogin = useCallback(() => {
    navigate('/login', { state: { from: location.pathname } })
  }, [navigate, location.pathname])

  const handleLike = async () => {
    if (!user) return requireLogin()
    try {
      const data = await toggleLike(post.slug)
      setPost((current) => ({ ...current, is_liked: data.liked, likes_count: data.likes_count }))
    } catch {
      // leave the state unchanged
    }
  }

  const handleBookmark = async () => {
    if (!user) return requireLogin()
    try {
      const data = await toggleBookmark(post.slug)
      setPost((current) => ({ ...current, is_bookmarked: data.bookmarked }))
    } catch {
      // leave the state unchanged
    }
  }

  const handleSubscribe = async () => {
    if (!user) return requireLogin()
    setSubscribeBusy(true)
    try {
      const data = await toggleSubscribe(post.author.username)
      setSubscribed(data.subscribed)
    } catch (err) {
      setAiError('')
      setCommentError(errorMessage(err))
    } finally {
      setSubscribeBusy(false)
    }
  }

  const handleSummarize = async (event) => {
    event.preventDefault()
    if (!user) return requireLogin()
    setAiLoading(true)
    setAiError('')
    try {
      const data = await summarizePost(post.slug, {
        criteria: criteria.trim() || null,
        max_chars: Number(maxChars),
      })
      setAiResult(data)
    } catch (err) {
      setAiError(errorMessage(err, 'Не удалось получить выжимку'))
    } finally {
      setAiLoading(false)
    }
  }

  const handleComment = async (event) => {
    event.preventDefault()
    if (!user) return requireLogin()
    const text = commentText.trim()
    if (!text) return
    setCommentBusy(true)
    setCommentError('')
    try {
      const created = await postComment(post.slug, text)
      setComments((current) => [...current, created])
      setCommentText('')
      setPost((current) => ({ ...current, comments_count: current.comments_count + 1 }))
    } catch (err) {
      setCommentError(errorMessage(err, 'Не удалось отправить комментарий'))
    } finally {
      setCommentBusy(false)
    }
  }

  const handleDeleteComment = async (commentId) => {
    try {
      await deleteComment(commentId)
      setComments((current) => current.filter((comment) => comment.id !== commentId))
      setPost((current) => ({
        ...current,
        comments_count: Math.max(0, current.comments_count - 1),
      }))
    } catch (err) {
      setCommentError(errorMessage(err, 'Не удалось удалить комментарий'))
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-sm text-[var(--muted)]">
        Загружаем статью…
      </div>
    )
  }

  if (error || !post) {
    return (
      <div className="mx-auto max-w-md rounded-[28px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
        <h1 className="mb-3 font-display text-[24px] text-[var(--ink)]">Статья не найдена</h1>
        <p className="mb-6 text-sm text-[var(--muted)]">
          Возможно, публикация удалена или ещё не вышла из черновика.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full bg-orbita-blue px-6 py-3 font-display text-[13px] text-orbita-lime"
        >
          <ArrowLeft size={16} /> К ленте
        </Link>
      </div>
    )
  }

  const canDeleteComment = (comment) =>
    user && (user.id === comment.user.id || user.id === post.author.id)
  const summaryText = aiResult?.summary || post.summary

  return (
    <article>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full bg-orbita-lime px-5 py-2.5 font-display text-[12px] text-orbita-blue transition hover:brightness-95"
        >
          <ArrowLeft size={14} /> к ленте
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLike}
            aria-label={post.is_liked ? 'Убрать лайк' : 'Нравится'}
            className={`flex items-center gap-2 rounded-full px-5 py-2.5 font-display text-[12px] transition ${
              post.is_liked
                ? 'bg-orbita-blue text-orbita-lime'
                : 'border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-orbita-violet'
            }`}
          >
            <Heart size={15} fill={post.is_liked ? 'currentColor' : 'none'} />
            {formatNumber(post.likes_count)}
          </button>
          <button
            type="button"
            onClick={handleBookmark}
            aria-label={post.is_bookmarked ? 'Убрать из закладок' : 'Сохранить в закладки'}
            className={`flex items-center gap-2 rounded-full px-5 py-2.5 font-display text-[12px] transition ${
              post.is_bookmarked
                ? 'bg-orbita-blue text-orbita-lime'
                : 'border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-orbita-violet'
            }`}
          >
            <Bookmark size={15} fill={post.is_bookmarked ? 'currentColor' : 'none'} />
            {post.is_bookmarked ? 'в закладках' : 'сохранить'}
          </button>
        </div>
      </div>

      <header className="mb-6">
        <span className="inline-block rounded-full bg-orbita-lime px-4 py-1.5 font-display text-[11px] uppercase tracking-wider text-orbita-blue">
          {categoryLabel(post.category)}
        </span>
        <h1 className="mt-4 max-w-4xl font-display text-[30px] leading-tight tracking-[-0.02em] text-[var(--ink)] sm:text-[42px]">
          {post.title}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--muted)]">
          <span className="font-medium text-[var(--ink)]">{post.author.username}</span>
          <span>{formatDateTime(post.published_at || post.created_at)}</span>
          <span>·</span>
          <span>
            {post.reading_minutes} {pluralize(post.reading_minutes, ['минута', 'минуты', 'минут'])}{' '}
            чтения
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Eye size={14} /> {formatNumber(post.views)}
          </span>
        </div>
      </header>

      {post.cover_url && (
        <img
          src={post.cover_url}
          alt={post.title}
          className="mb-10 max-h-[460px] w-full rounded-[28px] object-cover"
        />
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_310px]">
        <div className="min-w-0">
          <div
            className="article-content"
            dangerouslySetInnerHTML={{ __html: post.content_html }}
          />

          {post.quote && (
            <blockquote className="mt-8 rounded-[22px] bg-orbita-violet p-5 text-[15px] leading-snug text-white">
              {post.quote}
              {post.quote_author && (
                <footer className="mt-2 font-display text-[11px] uppercase tracking-wider text-orbita-lime">
                  — {post.quote_author}
                </footer>
              )}
            </blockquote>
          )}

          {/* Comments */}
          <section className="mt-12" aria-label="Комментарии">
            <h2 className="mb-5 flex items-center gap-2 font-display text-[20px] text-[var(--ink)]">
              <MessageCircle size={18} /> Комментарии
              <span className="text-sm text-[var(--muted)]">({comments.length})</span>
            </h2>

            <div className="space-y-4">
              {comments.length === 0 && (
                <p className="rounded-2xl border border-dashed border-[var(--line)] p-5 text-sm text-[var(--muted)]">
                  Пока никто не оставил комментарий. Будьте первым!
                </p>
              )}
              {comments.map((comment) => (
                <div
                  key={comment.id}
                  className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4"
                >
                  <div className="mb-2 flex items-center gap-3">
                    <Avatar
                      name={comment.user.username}
                      url={comment.user.avatar_url}
                      size="h-9 w-9 text-[11px]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--ink)]">
                        {comment.user.username}
                      </p>
                      <p className="text-xs text-[var(--muted)]">
                        {formatDateTime(comment.created_at)}
                      </p>
                    </div>
                    {canDeleteComment(comment) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(comment.id)}
                        aria-label="Удалить комментарий"
                        className="ml-auto grid h-8 w-8 place-items-center rounded-full text-[var(--muted)] transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink)]">
                    {comment.text}
                  </p>
                </div>
              ))}
            </div>

            {user ? (
              <form onSubmit={handleComment} className="mt-5">
                <textarea
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="Ваш комментарий…"
                  aria-label="Текст комментария"
                  className="w-full resize-y rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition focus:border-orbita-violet"
                />
                {commentError && <p className="mt-2 text-sm text-red-600">{commentError}</p>}
                <button
                  type="submit"
                  disabled={commentBusy || !commentText.trim()}
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-orbita-blue px-5 py-2.5 font-display text-[12px] text-orbita-lime transition hover:brightness-110 disabled:opacity-50"
                >
                  <Send size={14} /> {commentBusy ? 'Отправляем…' : 'Отправить'}
                </button>
              </form>
            ) : (
              <p className="mt-5 rounded-2xl bg-orbita-lime px-4 py-3 text-sm text-orbita-blue">
                <Link
                  to="/login"
                  state={{ from: location.pathname }}
                  className="font-semibold underline"
                >
                  Войдите
                </Link>
                , чтобы оставить комментарий.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          {/* AI summary module */}
          <div className="rounded-[24px] bg-orbita-lime p-5 text-orbita-blue">
            <p className="mb-3 flex items-center gap-2 font-display text-[11px] uppercase tracking-[0.18em]">
              <Sparkles size={14} /> AI-выжимка
            </p>
            <p className="text-[15px] leading-snug">{summaryText}</p>
            {aiResult && (
              <p className="mt-3 text-[11px] text-orbita-blue/70">
                {aiResult.provider === 'llm' ? 'LLM-модель' : 'локальный алгоритм'} ·{' '}
                {aiResult.chars} симв. · {aiResult.cached ? 'из кэша' : 'новый расчёт'}
              </p>
            )}

            {user ? (
              <form onSubmit={handleSummarize} className="mt-4 space-y-2">
                <input
                  value={criteria}
                  onChange={(event) => setCriteria(event.target.value)}
                  placeholder="Критерии: о чём сделать акцент?"
                  aria-label="Критерии выжимки"
                  className="w-full rounded-xl bg-white/70 px-3 py-2 text-xs text-orbita-blue outline-none placeholder:text-orbita-blue/50 focus:bg-white"
                />
                <div className="flex gap-2">
                  <select
                    value={maxChars}
                    onChange={(event) => setMaxChars(event.target.value)}
                    aria-label="Длина выжимки"
                    className="rounded-xl bg-white/70 px-2 py-2 text-xs text-orbita-blue outline-none"
                  >
                    <option value={240}>до 240 симв.</option>
                    <option value={442}>до 442 симв.</option>
                    <option value={800}>до 800 симв.</option>
                  </select>
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-orbita-blue px-3 py-2 font-display text-[10px] text-orbita-lime transition hover:brightness-110 disabled:opacity-60"
                  >
                    {aiLoading ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Sparkles size={13} />
                    )}
                    {aiLoading ? 'думаем…' : 'сжать по критериям'}
                  </button>
                </div>
                {aiError && <p className="text-[11px] text-red-700">{aiError}</p>}
              </form>
            ) : (
              <p className="mt-4 text-[12px] text-orbita-blue/75">
                <Link
                  to="/login"
                  state={{ from: location.pathname }}
                  className="font-semibold underline"
                >
                  Войдите
                </Link>
                , чтобы задать критерии и получить новую выжимку.
              </p>
            )}
          </div>

          {/* Author */}
          <div className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-5">
            <p className="mb-3 font-display text-[11px] uppercase tracking-[0.18em] text-[var(--muted)]">
              автор
            </p>
            <div className="flex items-center gap-3">
              <Avatar name={post.author.username} url={post.author.avatar_url} size="h-12 w-12" />
              <div>
                <p className="font-semibold text-[var(--ink)]">{post.author.username}</p>
                {post.author.bio && (
                  <p className="text-xs leading-snug text-[var(--muted)]">{post.author.bio}</p>
                )}
              </div>
            </div>
            {user && user.id !== post.author.id && (
              <button
                type="button"
                onClick={handleSubscribe}
                disabled={subscribeBusy}
                className={`mt-4 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 font-display text-[11px] transition disabled:opacity-60 ${
                  subscribed
                    ? 'bg-orbita-blue text-orbita-lime'
                    : 'bg-orbita-lime text-orbita-blue hover:brightness-95'
                }`}
              >
                {subscribed ? <Check size={14} /> : <UserPlus size={14} />}
                {subscribed ? 'вы подписаны' : 'подписаться на автора'}
              </button>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2 rounded-[24px] bg-orbita-blue p-4 text-center text-white">
            <div>
              <Eye size={18} className="mx-auto mb-1" />
              <p className="font-display text-[13px]">{formatNumber(post.views)}</p>
              <p className="text-[10px] text-white/60">просмотров</p>
            </div>
            <div>
              <Heart size={18} className="mx-auto mb-1" />
              <p className="font-display text-[13px]">{formatNumber(post.likes_count)}</p>
              <p className="text-[10px] text-white/60">лайков</p>
            </div>
            <div>
              <MessageCircle size={18} className="mx-auto mb-1" />
              <p className="font-display text-[13px]">{formatNumber(post.comments_count)}</p>
              <p className="text-[10px] text-white/60">коммент.</p>
            </div>
          </div>

          {post.track_title && (
            <div className="rounded-[24px] bg-orbita-blue p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-orbita-lime">
                {post.track_artist || 'orbita.fm'}
              </p>
              <p className="font-display text-[13px] text-white">{post.track_title}</p>
              <div className="mt-2 h-9 overflow-hidden rounded-[3px] bg-orbita-violet">
                <div className="h-full w-2/3 animate-pulse bg-white/25" />
              </div>
            </div>
          )}
        </aside>
      </div>
    </article>
  )
}
