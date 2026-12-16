import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/format'

export default function RegisterPage() {
  const { register, user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (form.username.trim().length < 2) {
      setError('Имя пользователя должно быть не короче 2 символов')
      return
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) {
      setError('Укажите корректный email')
      return
    }
    if (form.password.length < 6) {
      setError('Пароль должен быть не короче 6 символов')
      return
    }
    setLoading(true)
    try {
      await register({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      })
      navigate('/', { replace: true })
    } catch (err) {
      setError(errorMessage(err, 'Не удалось зарегистрироваться'))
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
    <form
      onSubmit={submit}
      noValidate
      className="mx-auto max-w-lg rounded-[30px] border border-[var(--line)] bg-[var(--surface)] p-8 sm:p-10"
    >
      <p className="mb-2 font-trebuchet text-[11px] uppercase tracking-[0.25em] text-orbita-violet">
        orbita · регистрация
      </p>
      <h1 className="mb-6 font-trebuchet text-[28px] text-[var(--ink)]">
        Создать аккаунт читателя
      </h1>

      <label className="mb-4 block">
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
          Имя пользователя
        </span>
        <input
          value={form.username}
          onChange={update('username')}
          autoComplete="username"
          placeholder="cool_reader"
          className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition focus:border-orbita-violet"
        />
      </label>

      <label className="mb-4 block">
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
          Email
        </span>
        <input
          type="email"
          value={form.email}
          onChange={update('email')}
          autoComplete="email"
          placeholder="reader@example.com"
          className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition focus:border-orbita-violet"
        />
      </label>

      <label className="mb-5 block">
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
          Пароль
        </span>
        <input
          type="password"
          value={form.password}
          onChange={update('password')}
          autoComplete="new-password"
          placeholder="не менее 6 символов"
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
        <UserPlus size={16} /> {loading ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
      </button>

      <p className="mt-5 text-center text-sm text-[var(--muted)]">
        Уже есть аккаунт?{' '}
        <Link to="/login" className="font-medium text-orbita-violet hover:underline">
          Войти
        </Link>
      </p>
    </form>
  )
}
