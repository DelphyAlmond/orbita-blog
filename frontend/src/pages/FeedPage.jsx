import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import CategoryBar from '../components/CategoryBar'
import FeedCard from '../components/FeedCard'
import Footer from '../components/Footer'
import Header from '../components/Header'
import PostButton from '../components/PostButton'
import { fetchCategories, fetchPosts, toggleBookmark, toggleLike } from '../api/endpoints'
import { useAuth } from '../context/AuthContext'

function SkeletonCard() {
  return (
    <div className="w-full max-w-[716px] animate-pulse overflow-hidden rounded-[20px] bg-orbita-lime">
      <div className="h-[260px] bg-orbita-blue/15 sm:h-[330px] xl:h-[393px]" />
      <div className="space-y-3 p-8">
        <div className="h-5 w-48 rounded-full bg-orbita-blue/15" />
        <div className="h-4 w-full rounded-full bg-orbita-blue/10" />
        <div className="h-4 w-11/12 rounded-full bg-orbita-blue/10" />
        <div className="h-4 w-9/12 rounded-full bg-orbita-blue/10" />
      </div>
    </div>
  )
}

export default function FeedPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const category = searchParams.get('cat') || 'all'
  const search = searchParams.get('search') || ''
  const page = Math.max(1, Number(searchParams.get('page') || 1))

  const [posts, setPosts] = useState([])
  const [categories, setCategories] = useState([])
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => {})
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    fetchPosts({
      category: category === 'all' ? undefined : category,
      search: search || undefined,
      page,
      size: 4,
    })
      .then((data) => {
        if (!active) return
        setPosts(data.items)
        setPages(data.pages)
      })
      .catch(() => {
        if (!active) return
        setPosts([])
        setError('Не удалось загрузить ленту. Убедитесь, что API запущен, и попробуйте ещё раз.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [category, search, page, reloadKey])

  const updateParams = (mutate) => {
    const next = new URLSearchParams(searchParams)
    mutate(next)
    setSearchParams(next)
  }

  const selectCategory = (name) =>
    updateParams((next) => {
      next.delete('page')
      if (name === 'all') next.delete('cat')
      else next.set('cat', name)
    })

  const goToPage = (nextPage) =>
    updateParams((next) => {
      if (nextPage <= 1) next.delete('page')
      else next.set('page', String(nextPage))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    })

  const resetFilters = () => setSearchParams({})

  const handleLike = useCallback(
    async (post) => {
      if (!user) {
        navigate('/login')
        return
      }
      try {
        const data = await toggleLike(post.slug)
        setPosts((current) =>
          current.map((item) =>
            item.id === post.id
              ? { ...item, is_liked: data.liked, likes_count: data.likes_count }
              : item
          )
        )
      } catch {
        // keep the previous state if the request failed
      }
    },
    [user, navigate]
  )

  const handleBookmark = useCallback(
    async (post) => {
      if (!user) {
        navigate('/login')
        return
      }
      try {
        const data = await toggleBookmark(post.slug)
        setPosts((current) =>
          current.map((item) =>
            item.id === post.id ? { ...item, is_bookmarked: data.bookmarked } : item
          )
        )
      } catch {
        // keep the previous state if the request failed
      }
    },
    [user, navigate]
  )

  return (
    <div className="min-h-screen bg-[var(--page)] text-[var(--ink)] transition-colors">
      <Header onRefresh={() => setReloadKey((key) => key + 1)} refreshing={loading} />

      <main className="mx-auto w-full max-w-[1376px] px-4 pb-10 xl:grid xl:grid-cols-[270px_716px_minmax(0,1fr)] xl:gap-x-[56px]">
        <div className="xl:pt-[74px]">
          <CategoryBar categories={categories} active={category} onSelect={selectCategory} />
        </div>

        <section className="mt-6 min-w-0 xl:mt-0" aria-label="Лента публикаций">
          {search && (
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <p className="font-display text-[16px] text-[var(--ink)]">Поиск: «{search}»</p>
              <button
                type="button"
                onClick={resetFilters}
                className="flex items-center gap-1 rounded-full bg-orbita-lime px-4 py-1.5 font-display text-[11px] text-orbita-blue transition hover:brightness-95"
              >
                <X size={12} /> сбросить
              </button>
            </div>
          )}

          {loading && (
            <div className="space-y-14" aria-busy="true">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          )}

          {!loading && error && (
            <div className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
              <p className="mb-4 text-[var(--muted)]">{error}</p>
              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                className="rounded-full bg-orbita-blue px-6 py-3 font-display text-[13px] text-orbita-lime"
              >
                Обновить ленту
              </button>
            </div>
          )}

          {!loading && !error && posts.length === 0 && (
            <div className="rounded-[24px] border border-dashed border-[var(--line)] bg-[var(--surface)] p-10 text-center">
              <p className="mb-2 font-display text-[20px] text-[var(--ink)]">Здесь пока тихо</p>
              <p className="mb-5 text-sm text-[var(--muted)]">
                {search
                  ? 'По этому запросу публикаций не нашлось. Попробуйте другие слова.'
                  : 'В этой категории ещё нет опубликованных статей.'}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-full bg-orbita-lime px-6 py-3 font-display text-[13px] text-orbita-blue"
              >
                Показать все статьи
              </button>
            </div>
          )}

          {!loading && !error && posts.length > 0 && (
            <div className="space-y-16 xl:space-y-20">
              {posts.map((post) => (
                <FeedCard
                  key={post.id}
                  post={post}
                  onLike={handleLike}
                  onBookmark={handleBookmark}
                />
              ))}
            </div>
          )}

          {!loading && !error && pages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-4" aria-label="Пагинация">
              <button
                type="button"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
                aria-label="Предыдущая страница"
                className="grid h-11 w-11 place-items-center rounded-full bg-orbita-lime text-orbita-blue transition hover:brightness-95 disabled:opacity-40"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="font-display text-[13px] text-[var(--muted)]">
                {page} / {pages}
              </span>
              <button
                type="button"
                onClick={() => goToPage(page + 1)}
                disabled={page >= pages}
                aria-label="Следующая страница"
                className="grid h-11 w-11 place-items-center rounded-full bg-orbita-lime text-orbita-blue transition hover:brightness-95 disabled:opacity-40"
              >
                <ChevronRight size={18} />
              </button>
            </nav>
          )}
        </section>

        <aside className="hidden flex-col items-center gap-5 pt-10 xl:flex">
          <PostButton />
          <span className="max-w-[170px] text-center font-body text-[12px] leading-snug text-[var(--muted)]">
            создать свою публикацию в Orbita
          </span>
        </aside>
      </main>

      <Footer />
    </div>
  )
}
