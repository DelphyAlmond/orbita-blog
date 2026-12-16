import { Link } from 'react-router-dom'
import coverMask from '../assets/figma/cover-mask.svg'
import quoteBubble from '../assets/figma/quote-bubble.svg'
import quotePart from '../assets/figma/cover-cutout.svg'
import quotePartDark from '../assets/figma/cover-cutout-dark.svg'
import metricsBubble from '../assets/figma/metrics-bubble.svg'
import metricsBubbleDark from '../assets/figma/metrics-bubble-dark.svg'
import musicBubble from '../assets/figma/music-bubble.svg'
import musicBack from '../assets/figma/bubble-music-back.svg'
import iconSeen from '../assets/figma/icon-seen.svg'
import iconSeenDark from '../assets/figma/icon-seen-dark.svg'
import iconHeart from '../assets/figma/icon-heart.svg'
import iconHeartDark from '../assets/figma/icon-heart-dark.svg'
import iconComment from '../assets/figma/icon-comment.svg'
import iconCommentDark from '../assets/figma/icon-comment-dark.svg'
import savePost from '../assets/figma/save-post.svg'
import savePostDark from '../assets/figma/save-post-dark.svg'
import { categoryLabel, formatDate, formatNumber, getInitials, pluralize } from '../lib/format'
import { useTheme } from '../context/ThemeContext'
import { useIsDesktop } from '../lib/useMediaQuery'

const defaultCover = '/covers/default.svg'

const coverMaskStyle = {
  maskImage: `url("${coverMask}")`,
  WebkitMaskImage: `url("${coverMask}")`,
  maskSize: '100% 100%',
  WebkitMaskSize: '100% 100%',
  maskRepeat: 'no-repeat',
  WebkitMaskRepeat: 'no-repeat',
}

function Avatar({ author, className = 'h-[36px] w-[36px]' }) {
  return (
    <span
      className={`block shrink-0 overflow-hidden rounded-full bg-orbita-blue font-display text-[12px] text-orbita-lime ${className}`}
    >
      {author.avatar_url ? (
        <img src={author.avatar_url} alt={author.username} className="h-full w-full object-cover" />
      ) : (
        <span className="grid h-full w-full place-items-center">
          {getInitials(author.username)}
        </span>
      )}
    </span>
  )
}

// Figma: author-thumbnail — белая плашка у левого края карточки, вне её паддинга,
// ширина по нику; save-post-button — внутри плашки, заметно крупнее прежнего.
function AuthorChip({ post, onBookmark, className = '' }) {
  const { theme } = useTheme()
  const dark = theme === 'dark'
  return (
    <div
      className={`inline-flex h-[56px] max-w-full items-center gap-[14px] rounded-r-[34px] bg-white pl-[16px] pr-[14px] text-orbita-blue shadow-sm dark:bg-orbita-night dark:text-orbita-lime ${className}`}
    >
      <Avatar author={post.author} />
      <Link
        to={`/post/${post.slug}`}
        className="max-w-[220px] truncate font-trebuchet text-[20px] leading-[0.94] tracking-[-0.8px] text-orbita-blue dark:text-orbita-lime"
      >
        {post.author.username}
      </Link>
      <button
        type="button"
        onClick={() => onBookmark?.(post)}
        aria-label={post.is_bookmarked ? 'Убрать из закладок' : 'Сохранить в закладки'}
        title={post.is_bookmarked ? 'Убрать из закладок' : 'Сохранить в закладки'}
        className="block h-[42px] w-[42px] shrink-0 transition hover:scale-105"
      >
        <img
          src={dark ? savePostDark : savePost}
          alt=""
          className={`h-full w-full ${post.is_bookmarked ? 'drop-shadow-[0_0_5px_#deff5b]' : ''}`}
        />
      </button>
    </div>
  )
}

// info-metrics-bubble: только отображает метрики, не кликабельная (лайк — на странице поста).
function MetricsBubble({ post }) {
  const { theme } = useTheme()
  const dark = theme === 'dark'
  return (
    <div
      role="group"
      aria-label={`Просмотры: ${post.views}, лайки: ${post.likes_count}, комментарии: ${post.comments_count}`}
      className="animate-orbit-float-down pointer-events-none absolute left-0 top-0 h-[130px] w-[340px]"
    >
      <img
        src={dark ? metricsBubbleDark : metricsBubble}
        alt=""
        className="absolute inset-0 h-full w-full"
      />
      <div className="absolute inset-0 flex items-center justify-end gap-[10px] px-[34px]">
        <div className="flex w-[50px] flex-col items-center">
          <span className="flex h-[50px] w-[50px] items-center justify-center">
            <img src={dark ? iconSeenDark : iconSeen} alt="" className="h-[50px] w-[50px]" />
          </span>
          <span className="mt-[8px] font-albo text-[14px] leading-[0.94] tracking-[-0.49px] text-white dark:text-orbita-violet">
            {post.views}
          </span>
        </div>
        <div className="flex w-[50px] flex-col items-center">
          <span className="flex h-[50px] w-[50px] items-center justify-center">
            <img src={dark ? iconHeartDark : iconHeart} alt="" className="h-[50px] w-[50px]" />
          </span>
          <span className="mt-[8px] font-albo text-[14px] leading-[0.94] tracking-[-0.49px] text-white dark:text-orbita-violet">
            {post.likes_count}
          </span>
        </div>
        <div className="flex w-[50px] flex-col items-center">
          {/* В макете comment-icon занимает 50×50 с отступом 15% — сам глиф 35×35 */}
          <span className="flex h-[50px] w-[50px] items-center justify-center">
            <img src={dark ? iconCommentDark : iconComment} alt="" className="h-[35px] w-[35px]" />
          </span>
          <span className="mt-[8px] font-albo text-[14px] leading-[0.94] tracking-[-0.49px] text-white dark:text-orbita-violet">
            {post.comments_count}
          </span>
        </div>
      </div>
    </div>
  )
}

// Блоки привязаны к info-metrics-bubble (всегда есть) в точных координатах мака:
// abstract-bubble + part-of-quote статичны в паре (-207, +43 от metrics),
// music-bubble + part-of-music статичны в паре (+37, +175 от metrics).
function DesktopWidgets({ post }) {
  return (
    <div className="pointer-events-none absolute right-[-207px] top-[263.11px] z-20 h-[130px] w-[340px]">
      <MetricsBubble post={post} />

      {post.quote && (
        <div className="absolute left-[-207px] top-[43px] h-[181px] w-[267px] animate-orbit-float-up">
          <img
            src={quoteBubble}
            alt=""
            className="absolute left-0 top-[6.04px] h-[174.95px] w-[267px]"
          />
          <div className="absolute left-[211px] top-[37px] flex gap-2">
            <span className="block h-[10px] w-[10px] rounded-[10px] bg-orbita-lime" />
            <span className="block h-[10px] w-[10px] rounded-[10px] bg-orbita-blue" />
          </div>
          <div className="absolute left-0 top-[62px] flex h-[119px] w-[267px] items-center justify-center overflow-hidden px-[12px] py-[16px]">
            <p
              className="font-quote text-[16px] leading-[0.94] tracking-[-0.64px] text-white"
              style={{
                display: '-webkit-box',
                WebkitLineClamp: 5,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                width: '239px',
              }}
            >
              {post.quote}
            </p>
          </div>
        </div>
      )}

      {post.track_title && (
        <div className="absolute left-[37px] top-[175px] h-[134px] w-[184px]">
          <img
            src={musicBubble}
            alt=""
            className="absolute left-0 top-0 h-[133.5px] w-[184px] -scale-x-100"
          />
          <div className="absolute inset-0 flex h-[134px] w-[184px] flex-col gap-[9px] overflow-hidden p-[14px]">
            <p className="h-[22px] w-full overflow-hidden text-ellipsis whitespace-nowrap font-display text-[10px] leading-[22px] tracking-[-0.4px] text-orbita-lime">
              {post.track_artist || 'orbita.fm'}
            </p>
            <div className="flex h-[26px] w-full items-center gap-[8px]">
              <p className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-display text-[14px] leading-[26px] tracking-[-0.56px] text-white">
                {post.track_title}
              </p>
              <span className="flex shrink-0 gap-2">
                <span className="block h-[10px] w-[10px] rounded-[10px] bg-orbita-lime" />
                <span className="block h-[10px] w-[10px] rounded-[10px] bg-white" />
              </span>
            </div>
            <div className="h-[40px] w-[154px] max-w-full shrink-0 overflow-hidden rounded-[3px] bg-orbita-violet">
              <div className="h-full w-2/3 animate-pulse rounded-[3px] bg-white/25" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function DesktopCard({ post, onBookmark }) {
  const { theme } = useTheme()
  const dark = theme === 'dark'
  return (
    <article className="group relative w-full" data-testid="feed-card">
      {/* part-of-music-bubble: всегда сзади main-background-of-the-card (виден справа от карточки) */}
      {post.track_title && (
        <img
          src={musicBack}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute left-[622px] top-[395.11px] h-[123.5px] w-[176.5px] rotate-180"
        />
      )}
      <div className="relative min-h-[661.11px] w-full rounded-[20px] bg-orbita-lime shadow-[var(--shadow)] dark:bg-black">
        {/* part-of-quote-bubble: всегда за masked-picture-to-show-in-post */}
        {post.quote && (
          <img
            src={dark ? quotePartDark : quotePart}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-[306px] top-[379px] h-[105px] w-[141px] animate-orbit-float-up"
          />
        )}
        <Link
          to={`/post/${post.slug}`}
          aria-label={post.title}
          className="absolute left-0 top-0 z-10 block h-[393px] w-full overflow-hidden"
        >
          <img
            src={post.cover_url || defaultCover}
            alt={post.title}
            style={coverMaskStyle}
            className="h-full w-full object-cover"
          />
        </Link>

        <DesktopWidgets post={post} />

        <AuthorChip
          post={post}
          onBookmark={onBookmark}
          className="absolute left-0 top-[420.5px] z-30"
        />

        <div className="relative px-[31px] pb-[18px] pt-[492px]">
          <Link to={`/post/${post.slug}`} className="mb-[10px] block max-w-[566px]">
            <h2 className="line-clamp-2 font-albo text-[24px] leading-[1.12] tracking-[-0.03em] text-orbita-blue dark:text-orbita-violet">
              {post.title}
            </h2>
          </Link>
          <p
            className="max-w-[566px] font-body text-[18px] leading-[1.0] tracking-[-0.04em] text-orbita-blue dark:text-orbita-violet"
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 8,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {post.summary}
          </p>
          <p className="mt-[12px] font-body text-[13px] leading-none text-orbita-blue/75 dark:text-orbita-violet/75">
            {formatDate(post.published_at)} · {post.reading_minutes}{' '}
            {pluralize(post.reading_minutes, ['минута', 'минуты', 'минут'])} чтения
          </p>
        </div>
      </div>
    </article>
  )
}

function MobileMetrics({ post }) {
  const { theme } = useTheme()
  const dark = theme === 'dark'
  return (
    <div
      role="group"
      aria-label={`Просмотры: ${post.views}, лайки: ${post.likes_count}, комментарии: ${post.comments_count}`}
      className="flex flex-wrap items-center gap-[18px] rounded-[22px] bg-orbita-blue px-5 py-3 text-white dark:bg-orbita-lime dark:text-orbita-violet"
    >
      <span className="flex items-center gap-1.5">
        <img src={dark ? iconSeenDark : iconSeen} alt="" className="h-[26px] w-[26px]" />
        <span className="font-albo text-[14px]">{formatNumber(post.views)}</span>
      </span>
      <span className="flex items-center gap-1.5">
        <img src={dark ? iconHeartDark : iconHeart} alt="" className="h-[26px] w-[26px]" />
        <span className="font-albo text-[14px]">{formatNumber(post.likes_count)}</span>
      </span>
      <span className="flex items-center gap-1.5">
        <span className="flex h-[26px] w-[26px] items-center justify-center">
          <img src={dark ? iconCommentDark : iconComment} alt="" className="h-[18px] w-[18px]" />
        </span>
        <span className="font-albo text-[14px]">{formatNumber(post.comments_count)}</span>
      </span>
    </div>
  )
}

function MobileCard({ post, onBookmark }) {
  return (
    <article className="relative w-full max-w-[716px]" data-testid="feed-card">
      <div className="rounded-[20px] bg-orbita-lime shadow-[var(--shadow)] dark:bg-black">
        <Link
          to={`/post/${post.slug}`}
          aria-label={post.title}
          className="group block h-[230px] overflow-hidden rounded-t-[20px] sm:h-[300px]"
        >
          <img
            src={post.cover_url || defaultCover}
            alt={post.title}
            className="h-full w-full object-cover"
          />
        </Link>

        <div className="pb-5">
          <AuthorChip post={post} onBookmark={onBookmark} className="mt-[14px]" />
          <div className="mt-4 px-5 sm:px-8">
            <Link to={`/post/${post.slug}`} className="block">
              <h2 className="font-albo text-[21px] leading-[1.05] tracking-[-0.03em] text-orbita-blue dark:text-orbita-violet">
                {post.title}
              </h2>
            </Link>
            <p className="mt-2 max-w-[566px] font-body text-[16px] leading-[1.25] tracking-[-0.02em] text-orbita-blue dark:text-orbita-violet">
              {post.summary}
            </p>
            <p className="mt-3 font-body text-[13px] leading-none text-orbita-blue/75 dark:text-orbita-violet/75">
              {formatDate(post.published_at)} · {post.reading_minutes}{' '}
              {pluralize(post.reading_minutes, ['минута', 'минуты', 'минут'])} чтения
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-3">
        <MobileMetrics post={post} />
        {post.quote && (
          <p className="max-w-[420px] rounded-[18px] bg-orbita-violet px-4 py-3 font-quote text-[16px] leading-[1.05] text-white">
            {post.quote}
          </p>
        )}
        {post.track_title && (
          <div className="flex w-[184px] flex-col gap-1 overflow-hidden rounded-[16px] bg-orbita-blue p-3.5 text-white">
            <p className="truncate font-display text-[10px] tracking-[-0.04em] text-orbita-lime">
              {post.track_artist || 'orbita.fm'}
            </p>
            <p className="truncate font-display text-[14px] leading-tight tracking-[-0.04em]">
              {post.track_title}
            </p>
            <div className="mt-1 h-[40px] w-full overflow-hidden rounded-[3px] bg-orbita-violet">
              <div className="h-full w-2/3 animate-pulse rounded-[3px] bg-white/25" />
            </div>
          </div>
        )}
      </div>
    </article>
  )
}

export default function FeedCard({ post, onBookmark, compact = false }) {
  const isDesktop = useIsDesktop()
  if (compact) {
    return (
      <article className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow)] transition hover:-translate-y-1">
        <Link to={`/post/${post.slug}`} className="relative block h-44 overflow-hidden">
          <img
            src={post.cover_url || defaultCover}
            alt={post.title}
            className="h-full w-full object-cover"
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

  // Десктопная (1440, макет Figma) и мобильная версии карточки.
  // onLike намеренно не принимается: пузырь метрик не кликабельный.
  return isDesktop ? (
    <DesktopCard post={post} onBookmark={onBookmark} />
  ) : (
    <MobileCard post={post} onBookmark={onBookmark} />
  )
}
