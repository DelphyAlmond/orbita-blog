import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LogIn, Moon, Sun } from 'lucide-react'
import logo from '../assets/figma/logo.svg'
import headerBubble from '../assets/figma/header-bubble.svg'
import headerBubbleDark from '../assets/figma/header-bubble-dark.svg'
import searchIcon from '../assets/figma/search-icon.svg'
import searchIconActive from '../assets/figma/search-icon-active.svg'
import updateIcon from '../assets/figma/update-feed.svg'
import updateIconDark from '../assets/figma/update-feed-dark.svg'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { getInitials } from '../lib/format'

function UserAvatar({ user }) {
  if (!user) return null
  if (user.avatar_url) {
    return <img src={user.avatar_url} alt={user.username} className="h-full w-full object-cover" />
  }
  return (
    <span className="grid h-full w-full place-items-center bg-orbita-lime font-display text-[28px] text-orbita-blue">
      {getInitials(user.username)}
    </span>
  )
}

export default function Header({ onRefresh, refreshing = false, overlay = false }) {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const dark = theme === 'dark'
  const headerBubbleSrc = dark ? headerBubbleDark : headerBubble
  const updateIconSrc = dark ? updateIconDark : updateIcon
  const location = useLocation()
  const navigate = useNavigate()
  const urlQuery = new URLSearchParams(location.search).get('search') || ''
  const [query, setQuery] = useState(urlQuery)

  useEffect(() => {
    setQuery(urlQuery)
  }, [urlQuery])

  const submitSearch = (event) => {
    event.preventDefault()
    const q = query.trim()
    navigate(q ? `/?search=${encodeURIComponent(q)}` : '/')
  }

  const navClass = ({ isActive }) =>
    `font-display transition ${
      isActive
        ? 'text-orbita-lime dark:text-white'
        : 'text-white hover:text-orbita-lime dark:text-orbita-violet dark:hover:text-white'
    }`

  const wideHeader = (
    <>
      <img
        src={headerBubbleSrc}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* orb_logo + Feed + Subscriptions (Figma: header-bubble-content) */}
      <div className="absolute left-0 top-0 flex h-[82px] items-center gap-[46px] pl-[20px]">
        <Link to="/" className="shrink-0" aria-label="Orbita — на главную">
          <img src={logo} alt="orbita" className="h-[55px] w-[118px]" />
        </Link>
        <nav className="flex items-center gap-[46px] text-[28px] leading-[0.94] tracking-[-0.98px]">
          <NavLink to="/" end className={navClass}>
            Feed
          </NavLink>
          <NavLink to="/subscriptions" className={navClass}>
            Subscriptions
          </NavLink>
        </nav>
      </div>

      {/* search-field-bubble: отдельный пузырь 520×85, выступает под шапкой */}
      <form
        onSubmit={submitSearch}
        role="search"
        className="absolute left-[42.79%] top-[calc(12.25%+3px)] z-10 flex h-[85px] w-[42.14%] items-center gap-[16px] rounded-[54px] border-[12px] border-orbita-blue bg-white px-[26px] py-[12px] dark:border-black dark:bg-orbita-lime"
      >
        <img
          src={query.trim() ? searchIconActive : searchIcon}
          alt=""
          className="h-[37px] w-[37px] shrink-0"
        />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="find new galaxy.."
          aria-label="Поиск по блогу"
          className="w-full bg-transparent font-trebuchet text-[18px] leading-[0.94] tracking-[-0.72px] text-[#131AD3] caret-[#131AD3] outline-none placeholder:text-[#5B68FF]"
        />
      </form>

      {user ? (
        <Link
          to="/profile"
          aria-label="Профиль"
          className="absolute right-[26px] top-[49px] z-10 block h-[90px] w-[90px] overflow-hidden rounded-full"
        >
          <UserAvatar user={user} />
        </Link>
      ) : (
        <Link
          to="/login"
          aria-label="войти"
          title="Войти"
          className="absolute right-[40px] top-[63px] z-10 grid h-[62px] w-[62px] place-items-center rounded-full bg-orbita-lime text-orbita-blue transition hover:brightness-95 dark:bg-orbita-violet"
        >
          <LogIn size={27} strokeWidth={2.4} />
        </Link>
      )}

      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Переключить тему"
        title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
        className="absolute right-[134px] top-[26px] z-10 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white transition hover:bg-orbita-lime hover:text-orbita-blue"
      >
        {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
      </button>

      {/* update-feed-button: 62×62 */}
      <div className="absolute left-[160.3px] top-[123.5px] z-20 h-[62px] w-[62px]">
        {onRefresh ? (
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Обновить ленту"
            title="Обновить ленту"
            className="absolute inset-0 z-10 block h-[62px] w-[62px] rounded-full transition hover:scale-105"
          >
            <img
              src={updateIconSrc}
              alt=""
              className={`h-full w-full ${refreshing ? 'animate-orbit-spin' : 'animate-orbit-float-up'}`}
            />
          </button>
        ) : (
          <span className="pointer-events-none absolute inset-0 z-10 block h-[62px] w-[62px]">
            <img src={updateIconSrc} alt="" className="animate-orbit-float-up h-full w-full" />
          </span>
        )}
      </div>
    </>
  )

  return (
    <>
      {overlay ? (
        <div className="pointer-events-none absolute inset-x-0 top-[52px] z-30 hidden lg:block">
          <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[repeat(14,minmax(0,1fr))] gap-x-2">
            <div className="pointer-events-auto relative col-span-12 col-start-2 h-[204px]">
              {wideHeader}
            </div>
          </div>
        </div>
      ) : (
        <header className="relative mx-auto hidden h-[204px] w-full max-w-[1440px] lg:block">
          <div className="mx-auto grid h-full w-full grid-cols-[repeat(14,minmax(0,1fr))] gap-x-2">
            <div className="relative col-span-12 col-start-2 h-[204px]">{wideHeader}</div>
          </div>
        </header>
      )}

      {/* Compact header for tablets and phones */}
      <header className="mx-auto w-full max-w-[1234px] px-4 pt-4 lg:hidden">
        <div className="rounded-[26px] bg-orbita-blue px-4 py-3">
          <div className="flex items-center gap-4">
            <Link to="/" className="shrink-0" aria-label="Orbita — на главную">
              <img src={logo} alt="orbita" className="h-9 w-auto" />
            </Link>
            <nav className="flex items-center gap-4 text-[14px]">
              <NavLink to="/" end className={navClass}>
                Feed
              </NavLink>
              <NavLink to="/subscriptions" className={navClass}>
                Subscriptions
              </NavLink>
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Переключить тему"
                className="grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white transition hover:bg-orbita-lime hover:text-orbita-blue"
              >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              {user ? (
                <Link
                  to="/profile"
                  aria-label="Профиль"
                  className="block h-9 w-9 overflow-hidden rounded-full ring-2 ring-orbita-lime"
                >
                  <UserAvatar user={user} />
                </Link>
              ) : (
                <Link
                  to="/login"
                  aria-label="войти"
                  className="grid h-9 w-9 place-items-center rounded-full bg-orbita-lime text-orbita-blue dark:bg-orbita-violet"
                >
                  <LogIn size={16} />
                </Link>
              )}
            </div>
          </div>
          <form
            onSubmit={submitSearch}
            className="mt-3 flex items-center gap-2 rounded-full border-[5px] border-orbita-blue bg-white px-4 py-2 dark:border-black dark:bg-orbita-lime"
            role="search"
          >
            <img src={query.trim() ? searchIconActive : searchIcon} alt="" className="h-5 w-5" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="find new galaxy.."
              aria-label="Поиск по блогу"
              className="w-full bg-transparent font-trebuchet text-[15px] text-[#131AD3] caret-[#131AD3] outline-none placeholder:text-[#5B68FF]"
            />
          </form>
        </div>
      </header>
    </>
  )
}
