import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LogIn, Moon, Sun } from 'lucide-react'
import logo from '../assets/figma/logo.svg'
import headerBubble from '../assets/figma/header-bubble.svg'
import searchIcon from '../assets/figma/search-icon.svg'
import updateIcon from '../assets/figma/update-feed.svg'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { getInitials } from '../lib/format'

function UserAvatar({ user }) {
  if (!user) return null
  if (user.avatar_url) {
    return <img src={user.avatar_url} alt={user.username} className="h-full w-full object-cover" />
  }
  return (
    <span className="grid h-full w-full place-items-center bg-orbita-lime font-display text-base text-orbita-blue">
      {getInitials(user.username)}
    </span>
  )
}

export default function Header({ onRefresh, refreshing = false }) {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()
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
    `font-display tracking-[-0.03em] transition ${
      isActive ? 'text-orbita-lime' : 'text-white hover:text-orbita-lime'
    }`

  return (
    <>
      {/* Wide header — exact Figma "Shelter / MainFeedPage" bubble */}
      <header className="relative mx-auto hidden h-[204px] w-full max-w-[1234px] xl:block">
        <img
          src={headerBubble}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
        <div className="relative z-10 flex h-[96px] items-center gap-9 pl-[38px] pr-[190px]">
          <Link to="/" className="shrink-0" aria-label="Orbita — на главную">
            <img src={logo} alt="orbita" className="h-[52px] w-auto" />
          </Link>
          <nav className="flex items-center gap-9 text-[26px]">
            <NavLink to="/" end className={navClass}>
              Feed
            </NavLink>
            <NavLink to="/subscriptions" className={navClass}>
              Subscriptions
            </NavLink>
          </nav>
          <form
            onSubmit={submitSearch}
            className="ml-auto flex w-[400px] items-center gap-3 rounded-full bg-white px-5 py-2.5"
            role="search"
          >
            <img src={searchIcon} alt="" className="h-7 w-7 shrink-0" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="что-то ищу..."
              aria-label="Поиск по блогу"
              className="w-full bg-transparent font-body text-[17px] text-orbita-blue outline-none placeholder:text-orbita-violet"
            />
          </form>
        </div>

        {user ? (
          <Link
            to="/profile"
            aria-label="Профиль"
            className="absolute right-[26px] top-[48px] z-10 block h-[90px] w-[90px] overflow-hidden rounded-full ring-4 ring-orbita-lime"
          >
            <UserAvatar user={user} />
          </Link>
        ) : (
          <Link
            to="/login"
            className="absolute right-[26px] top-[64px] z-10 flex h-[60px] w-[90px] items-center justify-center gap-1.5 rounded-full bg-orbita-lime font-display text-[11px] text-orbita-blue transition hover:brightness-95"
          >
            <LogIn size={13} /> войти
          </Link>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Переключить тему"
          title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          className="absolute right-[122px] top-[30px] z-10 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white transition hover:bg-orbita-lime hover:text-orbita-blue"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {onRefresh ? (
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Обновить ленту"
            title="Обновить ленту"
            className="absolute left-[158px] top-[121px] z-20 h-[64px] w-[64px] transition hover:scale-105"
          >
            <img
              src={updateIcon}
              alt=""
              className={`h-full w-full ${refreshing ? 'animate-orbit-spin' : 'animate-orbit-float'}`}
            />
          </button>
        ) : (
          <span className="pointer-events-none absolute left-[158px] top-[121px] z-20 h-[64px] w-[64px]">
            <img src={updateIcon} alt="" className="animate-orbit-float h-full w-full" />
          </span>
        )}
      </header>

      {/* Compact header for tablets and phones */}
      <header className="mx-auto w-full max-w-[1234px] px-4 pt-4 xl:hidden">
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
                className="grid h-9 w-9 place-items-center rounded-full bg-white/15 text-white transition hover:bg-orbita-lime hover:text-orbita-blue"
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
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
                  className="rounded-full bg-orbita-lime px-3 py-1.5 font-display text-[11px] text-orbita-blue"
                >
                  войти
                </Link>
              )}
            </div>
          </div>
          <form
            onSubmit={submitSearch}
            className="mt-3 flex items-center gap-2 rounded-full bg-white px-4 py-2"
            role="search"
          >
            <img src={searchIcon} alt="" className="h-5 w-5" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="что-то ищу..."
              aria-label="Поиск по блогу"
              className="w-full bg-transparent text-[15px] text-orbita-blue outline-none placeholder:text-orbita-violet"
            />
          </form>
        </div>
      </header>
    </>
  )
}
