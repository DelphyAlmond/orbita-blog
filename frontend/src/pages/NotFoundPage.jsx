import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="rounded-[30px] bg-orbita-blue px-10 py-12 text-center text-white">
        <p className="font-display text-[64px] leading-none text-orbita-lime">404</p>
        <p className="mt-3 font-display text-[18px]">Страница улетела с орбиты</p>
        <p className="mt-2 text-sm text-white/70">
          Проверьте адрес или вернитесь к ленте публикаций.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-full bg-orbita-lime px-6 py-3 font-display text-[12px] text-orbita-blue"
        >
          На главную
        </Link>
      </div>
    </div>
  )
}
