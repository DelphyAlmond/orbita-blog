import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import CategoryBar from '../components/CategoryBar'
import FeedCard from '../components/FeedCard'
import Footer from '../components/Footer'
import Header from '../components/Header'
import PostButton from '../components/PostButton'
import { fetchCategories, fetchPosts, toggleBookmark } from '../api/endpoints'
import { useAuth } from '../context/AuthContext'
import { useIsDesktop } from '../lib/useMediaQuery'

const PAGE_SIZE = 16 // Figma: scrollable-post-feed-max-16-in-vertical-row

function SkeletonCard() {
  return (
    <div className="w-full animate-pulse overflow-hidden rounded-[20px] bg-orbita-lime">
      <div className="h-[230px] bg-orbita-blue/15 sm:h-[300px] lg:h-[393px]" />
      <div className="space-y-3 p-6">
        <div className="h-6 w-4/5 rounded-full bg-orbita-blue/15" />
        <div className="h-4 w-full rounded-full bg-orbita-blue/10" />
        <div className="h-4 w-11/12 rounded-full bg-orbita-blue/10" />
        <div className="h-4 w-9/12 rounded-full bg-orbita-blue/10" />
      </div>
    </div>
  )
}

function SearchBadge({ search, onReset }) {
  if (!search) return null
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <p className="font-display text-[16px] text-[var(--ink)]">Поиск: «{search}»</p>
      <button
        type="button"
        onClick={onReset}
        className="flex items-center gap-1 rounded-full bg-orbita-lime px-4 py-1.5 font-display text-[11px] text-orbita-blue transition hover:brightness-95"
      >
        <X size={12} /> сбросить
      </button>
    </div>
  )
}

function EmptyState({ search, onReset }) {
  return (
    <div className="rounded-[24px] border border-dashed border-[var(--line)] bg-[var(--surface)] p-10 text-center">
      <p className="mb-2 font-display text-[20px] text-[var(--ink)]">Здесь пока тихо</p>
      <p className="mb-5 text-sm text-[var(--muted)]">
        {search
          ? 'По этому запросу публикаций не нашлось. Попробуйте другие слова.'
          : 'В этой категории ещё нет опубликованных статей.'}
      </p>
      <button
        type="button"
        onClick={onReset}
        className="rounded-full bg-orbita-lime px-6 py-3 font-display text-[13px] text-orbita-blue"
      >
        Показать все статьи
      </button>
    </div>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
      <p className="mb-4 text-[var(--muted)]">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-full bg-orbita-blue px-6 py-3 font-display text-[13px] text-orbita-lime"
      >
        Обновить ленту
      </button>
    </div>
  )
}

function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null
  return (
    <nav className="mt-10 flex items-center justify-center gap-4" aria-label="Пагинация">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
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
        onClick={() => onChange(page + 1)}
        disabled={page >= pages}
        aria-label="Следующая страница"
        className="grid h-11 w-11 place-items-center rounded-full bg-orbita-lime text-orbita-blue transition hover:brightness-95 disabled:opacity-40"
      >
        <ChevronRight size={18} />
      </button>
    </nav>
  )
}

export default function FeedPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const stripRef = useRef(null)
  const thumbRef = useRef(null)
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
  // Макет рассчитан на 1440 px; на экранах 1024–1439 он масштабируется целиком,
  // чтобы сетка 14 колонок и координаты Figma оставались одинаковыми.
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === 'undefined' ? 1440 : window.innerWidth
  )

  useEffect(() => {
    if (!isDesktop) return undefined
    const onResize = () => setViewportWidth(window.innerWidth)
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [isDesktop])

  const designScale = isDesktop ? Math.min(1, viewportWidth / 1440) : 1
  const designLeft = isDesktop ? Math.max(0, (viewportWidth - 1440 * designScale) / 2) : 0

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
      size: PAGE_SIZE,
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

  useEffect(() => {
    // При смене фильтра/поиска возвращаем полосу ленты наверх.
    stripRef.current?.scrollTo({ top: 0 })
  }, [category, search, page])

  // Ползунок скролла только у полосы ленты: высота и позиция по scrollHeight.
  const syncScrollbar = useCallback(() => {
    const el = stripRef.current
    const thumb = thumbRef.current
    if (!el || !thumb) return
    const track = thumb.parentElement
    const trackH = track?.clientHeight || el.clientHeight
    const ratio = el.clientHeight / Math.max(el.scrollHeight, 1)
    const thumbH = Math.max(48, Math.round(trackH * Math.min(ratio, 1)))
    const maxScroll = el.scrollHeight - el.clientHeight
    const top = maxScroll > 0 ? (el.scrollTop / maxScroll) * (trackH - thumbH) : 0
    thumb.style.height = `${thumbH}px`
    thumb.style.transform = `translateY(${top}px)`
  }, [])

  useEffect(() => {
    syncScrollbar()
    const el = stripRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(syncScrollbar)
    observer.observe(el)
    return () => observer.disconnect()
  }, [posts, loading, error, pages, syncScrollbar])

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
      if (isDesktop) stripRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
      else window.scrollTo({ top: 0, behavior: 'smooth' })
    })

  const resetFilters = () => setSearchParams({})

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

  const refresh = () => setReloadKey((key) => key + 1)

  const feedBody = (
    <>
      <SearchBadge search={search} onReset={resetFilters} />

      {loading && (
        <div className="space-y-10" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {!loading && error && <ErrorState message={error} onRetry={refresh} />}

      {!loading && !error && posts.length === 0 && (
        <EmptyState search={search} onReset={resetFilters} />
      )}

      {!loading && !error && posts.length > 0 && (
        <div className="flex flex-col gap-[39px]">
          {posts.map((post) => (
            <FeedCard key={post.id} post={post} onBookmark={handleBookmark} />
          ))}
        </div>
      )}

      {!loading && !error && <Pagination page={page} pages={pages} onChange={goToPage} />}
    </>
  )

  if (isDesktop) {
    return (
      // Страница статична: скроллится только полоса ленты (scrollable-post-feed).
      <div className="relative h-screen overflow-hidden bg-[var(--page)] text-[var(--ink)] transition-colors">
        <div
          className="absolute top-0"
          style={{
            left: `${designLeft}px`,
            width: '1440px',
            height: `${100 / designScale}vh`,
            transform: `scale(${designScale})`,
            transformOrigin: 'top left',
          }}
        >
          <Header onRefresh={refresh} refreshing={loading} overlay />

          <main className="relative h-full w-[1440px]">
            <div className="absolute inset-0 grid grid-cols-[repeat(14,minmax(0,1fr))] grid-rows-1 gap-x-2">
              {/* categories-static-but-clickable: колонки 1–4 */}
              <aside className="relative col-span-4 col-start-1 row-start-1">
                <div className="absolute left-0 top-[281px] w-full">
                  <CategoryBar
                    categories={categories}
                    active={category}
                    onSelect={selectCategory}
                  />
                </div>
              </aside>

              {/* scrollable-post-feed-max-16-in-vertical-row: колонки 5–13 */}
              <div className="relative col-span-9 col-start-5 row-start-1 h-full">
                <section
                  ref={stripRef}
                  onScroll={syncScrollbar}
                  aria-label="Лента публикаций"
                  className="feed-strip absolute inset-x-0 bottom-0 top-[52px] z-0 overflow-x-hidden overflow-y-auto pb-[80px]"
                >
                  {/* Пустой плейсхолдер: полоса скролла начинается на уровне header-bubble (52px),
                      но первая карточка при отображении стоит на прежнем уровне 186.89px. */}
                  <div aria-hidden="true" className="h-[134.89px] shrink-0" />
                  <div className="grid grid-cols-9 gap-x-2">
                    <div className="col-span-7">{feedBody}</div>
                  </div>
                </section>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-[60px] right-[-14px] top-[52px] w-[6px] rounded-full bg-orbita-blue/10 dark:bg-white/15"
                >
                  <div
                    ref={thumbRef}
                    className="w-full rounded-full bg-orbita-blue dark:bg-orbita-lime"
                  />
                </div>
              </div>

              {/* post-button: по центру 13-й колонки */}
              <div className="relative col-span-1 col-start-13 row-start-1">
                <div className="absolute left-0 top-[240px] flex w-full flex-col items-center">
                  <PostButton />
                  <span className="mt-[8px] flex flex-col items-center font-body text-[11px] leading-[1.25] text-[var(--muted)]">
                    <span>запустить</span>
                    <span>на орбиту</span>
                    <span>свой пост</span>
                  </span>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--page)] text-[var(--ink)] transition-colors">
      <Header onRefresh={refresh} refreshing={loading} />

      <main className="mx-auto w-full max-w-[1376px] px-4 pb-10 xl:grid xl:grid-cols-[270px_716px_minmax(0,1fr)] xl:gap-x-[56px]">
        <div className="xl:pt-[74px]">
          <CategoryBar categories={categories} active={category} onSelect={selectCategory} />
        </div>

        <section className="mt-6 min-w-0 xl:mt-0" aria-label="Лента публикаций">
          {feedBody}
        </section>

        <aside className="hidden flex-col items-center gap-5 pt-10 xl:flex">
          <PostButton />
          <span className="flex flex-col items-center text-center font-body text-[11px] leading-[1.25] text-[var(--muted)]">
            <span>запустить</span>
            <span>на орбиту</span>
            <span>свой пост</span>
          </span>
        </aside>
      </main>

      <Footer />
    </div>
  )
}
