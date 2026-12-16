import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, LogIn, Plus } from 'lucide-react'
import FeedCard from '../components/FeedCard'
import { fetchAuthors, fetchSubscriptions, toggleSubscribe } from '../api/endpoints'
import { useAuth } from '../context/AuthContext'
import { errorMessage, getInitials } from '../lib/format'

export default function SubscriptionsPage() {
  const { user, initializing } = useAuth()
  const [data, setData] = useState({ authors: [], posts: [] })
  const [allAuthors, setAllAuthors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [subscriptions, authors] = await Promise.all([fetchSubscriptions(), fetchAuthors()])
      setData(subscriptions)
      setAllAuthors(authors)
    } catch (err) {
      setError(errorMessage(err, 'Не удалось загрузить подписки'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) load()
  }, [user])

  const handleToggle = async (username) => {
    setBusy(username)
    try {
      await toggleSubscribe(username)
      const subscriptions = await fetchSubscriptions()
      setData(subscriptions)
      setAllAuthors(await fetchAuthors())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy('')
    }
  }

  if (initializing) {
    return <div className="grid min-h-[40vh] place-items-center text-[var(--muted)]">Загрузка…</div>
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-[28px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
        <h1 className="mb-3 font-trebuchet text-[24px] text-[var(--ink)]">Подписки</h1>
        <p className="mb-6 text-sm leading-relaxed text-[var(--muted)]">
          Чтобы следить за авторами и собирать персональную ленту, войдите в аккаунт Orbita.
        </p>
        <Link
          to="/login"
          className="inline-flex items-center gap-2 rounded-full bg-orbita-blue px-6 py-3 font-display text-[13px] text-orbita-lime"
        >
          <LogIn size={16} /> Войти
        </Link>
      </div>
    )
  }

  const followedIds = new Set(data.authors.map((author) => author.id))

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-[11px] uppercase tracking-[0.2em] text-orbita-violet">
            персональная лента
          </p>
          <h1 className="mt-1 font-trebuchet text-[30px] leading-tight text-[var(--ink)] sm:text-[40px]">
            Subscriptions
          </h1>
        </div>
        <p className="max-w-sm text-sm text-[var(--muted)]">
          Вы подписаны на {data.authors.length} авторов. Новые статьи появляются здесь сразу после
          публикации.
        </p>
      </div>

      {error && (
        <p className="mb-6 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="mb-12">
        <h2 className="mb-4 font-trebuchet text-[15px] uppercase tracking-wider text-[var(--muted)]">
          Авторы
        </h2>
        <div className="flex flex-wrap gap-3">
          {allAuthors.map((author) => {
            const isFollowed = followedIds.has(author.id)
            const isSelf = author.id === user.id
            return (
              <div
                key={author.id}
                className="flex items-center gap-3 rounded-full border border-[var(--line)] bg-[var(--surface)] py-1.5 pl-1.5 pr-2"
              >
                <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-orbita-blue font-display text-xs text-orbita-lime">
                  {author.avatar_url ? (
                    <img
                      src={author.avatar_url}
                      alt={author.username}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(author.username)
                  )}
                </span>
                <span className="text-sm font-medium text-[var(--ink)]">{author.username}</span>
                <span className="text-xs text-[var(--muted)]">
                  {author.subscribers_count} подписч.
                </span>
                {!isSelf && (
                  <button
                    type="button"
                    disabled={busy === author.username}
                    onClick={() => handleToggle(author.username)}
                    className={`flex items-center gap-1 rounded-full px-3 py-1.5 font-display text-[10px] transition disabled:opacity-50 ${
                      isFollowed
                        ? 'bg-orbita-blue text-orbita-lime'
                        : 'bg-orbita-lime text-orbita-blue hover:brightness-95'
                    }`}
                  >
                    {isFollowed ? <Check size={12} /> : <Plus size={12} />}
                    {isFollowed ? 'вы подписаны' : 'подписаться'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-5 font-trebuchet text-[15px] uppercase tracking-wider text-[var(--muted)]">
          Статьи авторов, на которых вы подписаны
        </h2>

        {loading && <p className="text-sm text-[var(--muted)]">Загружаем ленту…</p>}

        {!loading && data.posts.length === 0 && (
          <div className="rounded-[24px] border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
            Пока пусто. Подпишитесь на автора выше — и его статьи появятся в этой ленте.
          </div>
        )}

        {!loading && data.posts.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.posts.map((post) => (
              <FeedCard key={post.id} post={post} compact />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
