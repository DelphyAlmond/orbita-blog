import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { deletePost, fetchAdminPosts, fetchAdminStats } from '../../api/endpoints'
import { categoryLabel, errorMessage, formatDate, formatNumber } from '../../lib/format'

function StatCard({ label, value, accent = false }) {
  return (
    <div
      className={`rounded-[22px] p-5 ${
        accent ? 'bg-orbita-blue text-white' : 'border border-[var(--line)] bg-[var(--surface)]'
      }`}
    >
      <p
        className={`font-display text-[26px] leading-none ${
          accent ? 'text-orbita-lime' : 'text-[var(--ink)]'
        }`}
      >
        {formatNumber(value)}
      </p>
      <p className={`mt-2 text-xs ${accent ? 'text-white/70' : 'text-[var(--muted)]'}`}>{label}</p>
    </div>
  )
}

export default function AdminPostsPage() {
  const [posts, setPosts] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [postsData, statsData] = await Promise.all([fetchAdminPosts(), fetchAdminStats()])
      setPosts(postsData)
      setStats(statsData)
    } catch (err) {
      setError(errorMessage(err, 'Не удалось загрузить панель автора'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleDelete = async (post) => {
    if (!window.confirm(`Удалить статью «${post.title}»? Это действие необратимо.`)) return
    setDeleting(post.id)
    try {
      await deletePost(post.id)
      await load()
    } catch (err) {
      setError(errorMessage(err, 'Не удалось удалить статью'))
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-[11px] uppercase tracking-[0.2em] text-orbita-violet">
            панель управления контентом
          </p>
          <h1 className="mt-1 font-display text-[30px] leading-tight text-[var(--ink)] sm:text-[40px]">
            Мои публикации
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/summarizer"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-5 py-3 font-display text-[12px] text-[var(--ink)] transition hover:border-orbita-violet"
          >
            <Sparkles size={15} /> AI-выжимка
          </Link>
          <Link
            to="/admin/new"
            className="inline-flex items-center gap-2 rounded-full bg-orbita-blue px-5 py-3 font-display text-[12px] text-orbita-lime transition hover:brightness-110"
          >
            <Plus size={15} /> Новая статья
          </Link>
        </div>
      </div>

      {stats && (
        <section className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard label="всего статей" value={stats.posts_total} accent />
          <StatCard label="опубликовано" value={stats.posts_published} />
          <StatCard label="черновиков" value={stats.posts_draft} />
          <StatCard label="пользователей" value={stats.users_total} />
          <StatCard label="комментариев" value={stats.comments_total} />
          <StatCard label="лайков" value={stats.likes_total} />
        </section>
      )}

      {error && (
        <p role="alert" className="mb-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading && <p className="text-sm text-[var(--muted)]">Загружаем статьи…</p>}

      {!loading && posts.length === 0 && (
        <div className="rounded-[24px] border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
          Статей пока нет. Создайте первую публикацию.
        </div>
      )}

      {!loading && posts.length > 0 && (
        <div className="overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--surface)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-soft)] text-xs uppercase tracking-wide text-[var(--muted)]">
              <tr>
                <th className="px-5 py-3 font-medium">Статья</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Категория</th>
                <th className="px-4 py-3 font-medium">Статус</th>
                <th className="hidden px-4 py-3 font-medium lg:table-cell">Метрики</th>
                <th className="hidden px-4 py-3 font-medium lg:table-cell">Обновлена</th>
                <th className="px-5 py-3 text-right font-medium">Действия</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((post) => (
                <tr key={post.id} className="border-t border-[var(--line)]">
                  <td className="max-w-[320px] px-5 py-4">
                    <p className="truncate font-medium text-[var(--ink)]">{post.title}</p>
                    <p className="truncate text-xs text-[var(--muted)]">/{post.slug}</p>
                  </td>
                  <td className="hidden px-4 py-4 md:table-cell">
                    <span className="rounded-full bg-orbita-lime px-3 py-1 font-display text-[10px] uppercase text-orbita-blue">
                      {categoryLabel(post.category)}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`rounded-full px-3 py-1 font-display text-[10px] uppercase ${
                        post.status === 'published'
                          ? 'bg-orbita-blue text-orbita-lime'
                          : 'bg-[var(--surface-soft)] text-[var(--muted)]'
                      }`}
                    >
                      {post.status === 'published' ? 'опубликована' : 'черновик'}
                    </span>
                  </td>
                  <td className="hidden px-4 py-4 text-xs text-[var(--muted)] lg:table-cell">
                    {formatNumber(post.views)} просм. · {formatNumber(post.likes_count)} ♥ ·{' '}
                    {formatNumber(post.comments_count)} комм.
                  </td>
                  <td className="hidden px-4 py-4 text-xs text-[var(--muted)] lg:table-cell">
                    {formatDate(post.updated_at)}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      {post.status === 'published' && (
                        <Link
                          to={`/post/${post.slug}`}
                          aria-label="Открыть на сайте"
                          title="Открыть на сайте"
                          className="grid h-9 w-9 place-items-center rounded-full bg-[var(--surface-soft)] text-[var(--ink)] transition hover:bg-orbita-lime hover:text-orbita-blue"
                        >
                          <ExternalLink size={15} />
                        </Link>
                      )}
                      <Link
                        to={`/admin/edit/${post.id}`}
                        aria-label="Редактировать"
                        title="Редактировать"
                        className="grid h-9 w-9 place-items-center rounded-full bg-[var(--surface-soft)] text-[var(--ink)] transition hover:bg-orbita-lime hover:text-orbita-blue"
                      >
                        <Pencil size={15} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(post)}
                        disabled={deleting === post.id}
                        aria-label="Удалить"
                        title="Удалить"
                        className="grid h-9 w-9 place-items-center rounded-full bg-[var(--surface-soft)] text-[var(--ink)] transition hover:bg-red-100 hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
