export default function Footer() {
  return (
    <footer className="mx-auto mt-16 w-full max-w-[1234px] px-4 pb-10 text-center text-xs text-[var(--muted)]">
      Orbita · блог-платформа · {new Date().getFullYear()}
    </footer>
  )
}
