import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogOut, Plus, ShieldCheck } from 'lucide-react'
import FeedCard from '../components/FeedCard'
import { fetchBookmarks } from '../api/endpoints'
import { useAuth } from '../context/AuthContext'
import { errorMessage, formatDate, getInitials } from '../lib/format'

export default function ProfilePage() {
  const { user, logout, isAuthor } = useAuth()
  const navigate = useNavigate()
  const [bookmarks, setBookmarks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetchBookmarks()
      .then((data) => {
        if (active) setBookmarks(data)
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Не удалось загрузить закладки'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleLogout = async () => {
    navigate('/', { replace: true })
    await logout()
  }

  return (
    <div>
      <section className="mb-10 grid gap-6 rounded-[30px] bg-orbita-blue p-7 text-white sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="flex flex-wrap items-center gap-5">
          <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-orbita-lime font-display text-2xl text-orbita-blue">
            {user?.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.username}
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(user?.username)
            )}
          </span>
          <div>
            <p className="font-display text-[11px] uppercase tracking-[0.2em] text-orbita-lime">
              {isAuthor ? 'автор' : 'читатель'}
            </p>
            <h1 className="mt-1 font-trebuchet text-[28px] leading-tight sm:text-[36px]">
              {user?.username}
            </h1>
            <p className="mt-1 text-sm text-white/70">{user?.email}</p>
            {user?.bio && <p className="mt-2 max-w-lg text-sm text-white/80">{user.bio}</p>}
            {user?.created_at && (
              <p className="mt-2 text-xs text-white/50">с нами с {formatDate(user.created_at)}</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 lg:justify-end">
          {isAuthor && (
            <>
              <Link
                to="/admin/new"
                className="inline-flex items-center gap-2 rounded-full bg-orbita-lime px-5 py-2.5 font-display text-[11px] text-orbita-blue"
              >
                <Plus size={14} /> новая статья
              </Link>
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 font-display text-[11px] text-white transition hover:bg-white/25"
              >
                <ShieldCheck size={14} /> панель автора
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 font-display text-[11px] text-white transition hover:bg-white/25"
          >
            <LogOut size={14} /> выйти
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-5 font-trebuchet text-[20px] text-[var(--ink)]">Сохранённые статьи</h2>
        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
        {loading && <p className="text-sm text-[var(--muted)]">Загружаем закладки…</p>}
        {!loading && bookmarks.length === 0 && (
          <div className="rounded-[24px] border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
            Закладок пока нет. Нажмите на иконку закладки на карточке статьи в ленте — и она
            появится здесь.
          </div>
        )}
        {!loading && bookmarks.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {bookmarks.map((post) => (
              <FeedCard key={post.id} post={post} compact />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
