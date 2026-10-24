import { Link } from 'react-router-dom'
import { Bookmark, Eye, Heart, MessageCircle } from 'lucide-react'
import coverCutout from '../assets/figma/cover-cutout.svg'
import quoteBubble from '../assets/figma/quote-bubble.svg'
import metricsBubble from '../assets/figma/metrics-bubble.svg'
import musicBubble from '../assets/figma/music-bubble.svg'
import iconSeen from '../assets/figma/icon-seen.svg'
import iconHeart from '../assets/figma/icon-heart.svg'
import iconComment from '../assets/figma/icon-comment.svg'
const defaultCover = '/covers/default.svg'
import { categoryLabel, formatDate, formatNumber, getInitials, pluralize } from '../lib/format'

function AuthorChip({ post }) {
  return (
    <Link
      to={`/post/${post.slug}`}
      className="flex items-center gap-3 rounded-r-[34px] bg-white py-2 pl-3 pr-5 text-orbita-blue shadow-sm"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-orbita-blue font-display text-[12px] text-orbita-lime">
        {post.author.avatar_url ? (
          <img
            src={post.author.avatar_url}
            alt={post.author.username}
            className="h-full w-full object-cover"
          />
        ) : (
          getInitials(post.author.username)
        )}
      </span>
      <span className="font-body text-[19px] leading-none">{post.author.username}</span>
    </Link>
  )
}

function MetricsInline({ post, onLike }) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-[22px] bg-orbita-blue px-5 py-3 text-white">
      <span className="flex items-center gap-2 text-sm">
        <Eye size={17} /> {formatNumber(post.views)}
      </span>
      <button
        type="button"
        onClick={() => onLike?.(post)}
        aria-label={post.is_liked ? 'Убрать лайк' : 'Нравится'}
        className={`flex items-center gap-2 text-sm transition hover:text-orbita-lime ${
          post.is_liked ? 'text-orbita-lime' : ''
        }`}
      >
        <Heart size={17} fill={post.is_liked ? 'currentColor' : 'none'} />
        {formatNumber(post.likes_count)}
      </button>
      <span className="flex items-center gap-2 text-sm">
        <MessageCircle size={17} /> {formatNumber(post.comments_count)}
      </span>
    </div>
  )
}

function Widgets({ post, onLike }) {
  return (
    <div className="pointer-events-none absolute inset-0 hidden min-[1400px]:block">
      {/* Metrics bubble — blue shape on the right (Figma: info-metrics-bubble) */}
      <div
        className="pointer-events-auto absolute right-[-207px] top-[262px] h-[130px] w-[340px]"
        style={{ backgroundImage: `url("${metricsBubble}")`, backgroundSize: '100% 100%' }}
      >
        <div className="flex h-full items-end justify-end gap-3 pb-[22px] pr-[30px]">
          <div className="flex flex-col items-center gap-1">
            <img src={iconSeen} alt="" className="h-9 w-9" />
            <span className="font-display text-[11px] text-white">{formatNumber(post.views)}</span>
          </div>
          <button
            type="button"
            onClick={() => onLike?.(post)}
            aria-label={post.is_liked ? 'Убрать лайк' : 'Нравится'}
            className="flex flex-col items-center gap-1 transition hover:-translate-y-0.5"
          >
            <img
              src={iconHeart}
              alt=""
              className={`h-9 w-9 ${post.is_liked ? 'drop-shadow-[0_0_6px_#deff5b]' : ''}`}
            />
            <span
              className={`font-display text-[11px] ${
                post.is_liked ? 'text-orbita-lime' : 'text-white'
              }`}
            >
              {formatNumber(post.likes_count)}
            </span>
          </button>
          <div className="flex flex-col items-center gap-1">
            <img src={iconComment} alt="" className="h-9 w-9" />
            <span className="font-display text-[11px] text-white">
              {formatNumber(post.comments_count)}
            </span>
          </div>
        </div>
      </div>

      {/* Quote bubble — violet card overlapping the card's right corner */}
      {post.quote && (
        <div
          className="pointer-events-auto absolute left-[376px] top-[228px] flex h-[181px] w-[267px] items-center overflow-hidden px-4 pb-3 pt-8"
          style={{ backgroundImage: `url("${quoteBubble}")`, backgroundSize: '100% 100%' }}
        >
          <div className="absolute right-6 top-3 flex gap-1.5">
            <span className="h-2 w-2 rounded-full bg-orbita-lime" />
            <span className="h-2 w-2 rounded-full bg-orbita-blue" />
          </div>
          <p className="line-clamp-5 font-body text-[13px] leading-[1.15] tracking-[-0.02em] text-white">
            {post.quote}
          </p>
        </div>
      )}

      {/* Music bubble — bottom right corner */}
      {post.track_title && (
        <div
          className="pointer-events-auto absolute right-[-88px] top-[438px] flex h-[134px] w-[184px] flex-col gap-1 overflow-hidden p-3.5"
          style={{ backgroundImage: `url("${musicBubble}")`, backgroundSize: '100% 100%' }}
        >
          <div className="absolute right-4 top-3 flex gap-1.5">
            <span className="h-2 w-2 rounded-full bg-orbita-lime" />
            <span className="h-2 w-2 rounded-full bg-white" />
          </div>
          <p className="font-display text-[9px] uppercase leading-none tracking-[0.08em] text-orbita-lime">
            {post.track_artist || 'orbita.fm'}
          </p>
          <p className="truncate font-display text-[12px] leading-tight text-white">
            {post.track_title}
          </p>
          <div className="mt-1 h-[40px] w-full overflow-hidden rounded-[3px] bg-orbita-violet">
            <div className="h-full w-2/3 animate-pulse rounded-[3px] bg-white/25" />
          </div>
        </div>
      )}
    </div>
  )
}

export default function FeedCard({ post, onLike, onBookmark, compact = false }) {
  if (compact) {
    return (
      <article className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow)] transition hover:-translate-y-1">
        <Link to={`/post/${post.slug}`} className="relative block h-44 overflow-hidden">
          <img
            src={post.cover_url || defaultCover}
            alt={post.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <span className="absolute left-4 top-4 rounded-full bg-orbita-lime px-3 py-1 font-display text-[10px] uppercase tracking-wide text-orbita-blue">
            {categoryLabel(post.category)}
          </span>
        </Link>
        <div className="flex flex-1 flex-col gap-3 p-5">
          <Link to={`/post/${post.slug}`} className="block">
            <h2 className="font-display text-[18px] leading-snug text-[var(--ink)] hover:text-orbita-violet">
              {post.title}
            </h2>
          </Link>
          <p className="line-clamp-4 text-sm leading-relaxed text-[var(--muted)]">{post.summary}</p>
          <div className="mt-auto flex items-center justify-between pt-2 text-xs text-[var(--muted)]">
            <span>{post.author.username}</span>
            <span>{formatDate(post.published_at)}</span>
          </div>
        </div>
      </article>
    )
  }

  return (
    <article className="relative w-full max-w-[716px]" data-testid="feed-card">
      <div className="overflow-hidden rounded-[20px] bg-orbita-lime shadow-[var(--shadow)]">
        <Link
          to={`/post/${post.slug}`}
          className="group relative block h-[260px] overflow-hidden sm:h-[330px] xl:h-[393px]"
        >
          <img
            src={post.cover_url || defaultCover}
            alt={post.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
          <span className="absolute left-5 top-5 rounded-full bg-orbita-lime px-4 py-1.5 font-display text-[11px] uppercase tracking-wide text-orbita-blue">
            {categoryLabel(post.category)}
          </span>
          <img
            src={coverCutout}
            alt=""
            className="pointer-events-none absolute bottom-0 right-0 h-[84px] w-[113px]"
          />
        </Link>

        <div className="relative px-5 pb-7 sm:px-8">
          <div className="-mt-5 mb-4 flex flex-wrap items-center gap-3">
            <AuthorChip post={post} />
            <button
              type="button"
              onClick={() => onBookmark?.(post)}
              aria-label={post.is_bookmarked ? 'Убрать из закладок' : 'Сохранить в закладки'}
              className="grid h-9 w-9 place-items-center rounded-full bg-orbita-blue text-orbita-lime transition hover:scale-105"
            >
              <Bookmark size={16} fill={post.is_bookmarked ? 'currentColor' : 'none'} />
            </button>
          </div>

          <Link to={`/post/${post.slug}`} className="block">
            <h2 className="mb-2 font-display text-[18px] leading-snug text-orbita-blue sm:text-[21px]">
              {post.title}
            </h2>
            <p className="max-w-[566px] text-[15px] leading-[1.35] tracking-[-0.01em] text-orbita-blue sm:text-[17px]">
              {post.summary}
            </p>
          </Link>

          <div className="mt-4 flex flex-wrap items-center gap-3 font-body text-[13px] text-orbita-blue/75">
            <span>{formatDate(post.published_at)}</span>
            <span>·</span>
            <span>
              {post.reading_minutes}{' '}
              {pluralize(post.reading_minutes, ['минута', 'минуты', 'минут'])} чтения
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-3 min-[1400px]:hidden">
        <MetricsInline post={post} onLike={onLike} />
        {post.quote && (
          <p className="max-w-[420px] rounded-[18px] bg-orbita-violet px-4 py-3 text-sm leading-snug text-white">
            {post.quote}
          </p>
        )}
      </div>

      <Widgets post={post} onLike={onLike} />
    </article>
  )
}
