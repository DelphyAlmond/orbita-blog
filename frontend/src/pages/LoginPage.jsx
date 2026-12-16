import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/format'

export default function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const from = location.state?.from || '/'

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!username.trim() || !password) {
      setError('Введите имя пользователя и пароль')
      return
    }
    setLoading(true)
    try {
      await login(username.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorMessage(err, 'Не удалось войти. Проверьте логин и пароль.'))
    } finally {
      setLoading(false)
    }
  }

  if (user) {
    return (
      <div className="mx-auto max-w-md rounded-[28px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
        <p className="mb-4 text-sm text-[var(--muted)]">
          Вы уже вошли как <span className="font-semibold text-[var(--ink)]">{user.username}</span>
        </p>
        <Link
          to="/"
          className="inline-flex rounded-full bg-orbita-blue px-6 py-3 font-display text-[13px] text-orbita-lime"
        >
          На главную
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-[1.05fr_0.95fr]">
      <div className="rounded-[30px] bg-orbita-blue p-8 text-white sm:p-10">
        <p className="mb-3 font-trebuchet text-[11px] uppercase tracking-[0.25em] text-orbita-lime">
          orbita · вход
        </p>
        <h1 className="mb-4 font-trebuchet text-[34px] leading-tight sm:text-[42px]">
          С возвращением
        </h1>
        <p className="max-w-sm text-sm leading-relaxed text-white/80">
          Автор управляет публикациями в панели управления, читатель собирает закладки, оставляет
          комментарии и просит AI-выжимку с нужными критериями.
        </p>
        <div className="mt-8 rounded-2xl bg-white/10 p-4 text-xs leading-relaxed text-white/80">
          <p className="mb-1 font-display text-[11px] uppercase tracking-wider text-orbita-lime">
            демо-доступ
          </p>
          <p>автор: valin3story / orbita2026</p>
          <p>читатель: reader / orbita2026</p>
        </div>
      </div>

      <form
        onSubmit={submit}
        className="rounded-[30px] border border-[var(--line)] bg-[var(--surface)] p-8 sm:p-10"
        noValidate
      >
        <h2 className="mb-6 font-trebuchet text-[22px] text-[var(--ink)]">Вход в аккаунт</h2>

        <label className="mb-4 block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Имя пользователя или email
          </span>
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            placeholder="valin3story"
            className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition focus:border-orbita-violet"
          />
        </label>

        <label className="mb-5 block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Пароль
          </span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            placeholder="••••••••"
            className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition focus:border-orbita-violet"
          />
        </label>

        {error && (
          <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-orbita-blue px-6 py-3.5 font-display text-[13px] text-orbita-lime transition hover:brightness-110 disabled:opacity-60"
        >
          <LogIn size={16} /> {loading ? 'Входим…' : 'Войти'}
        </button>

        <p className="mt-5 text-center text-sm text-[var(--muted)]">
          Нет аккаунта?{' '}
          <Link to="/register" className="font-medium text-orbita-violet hover:underline">
            Зарегистрироваться
          </Link>
        </p>
      </form>
    </div>
  )
}
