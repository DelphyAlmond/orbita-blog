// Figma «Shelter / MainFeedPage»: categories-static-but-clickable.
// Левая половина выровнена по правому краю (x 0..199), правая — по левому
// (x 207..406); между половинами ровно 8 px.
// В макете 10 категорий; фильтр «all» добавлен в левую колонку как в приложении.
const COLUMNS = [
  ['all', 'health', 'books', 'cinema', 'extreme', 'edu'],
  ['travel', 'art', 'animals', 'lifestyle', 'games'],
]

const ORDER = [
  'all',
  'health',
  'travel',
  'books',
  'art',
  'cinema',
  'animals',
  'extreme',
  'lifestyle',
  'edu',
  'games',
]

export default function CategoryBar({ categories = [], active = 'all', onSelect }) {
  const countFor = (name) =>
    name === 'all'
      ? categories.reduce((sum, item) => sum + item.count, 0)
      : (categories.find((item) => item.name === name)?.count ?? 0)

  const pill = (name, compact = false) => {
    const isActive = active === name
    return (
      <button
        key={name}
        type="button"
        onClick={() => onSelect?.(name)}
        aria-pressed={isActive}
        title={`${countFor(name)} публикаций`}
        className={
          compact
            ? `whitespace-nowrap rounded-[34px] px-[20px] py-[13px] font-display text-[16px] leading-[0.94] tracking-[-0.03em] transition lg:px-[22px] lg:py-[15px] lg:text-[18px] ${
                isActive
                  ? 'bg-orbita-blue text-orbita-lime dark:bg-orbita-lime dark:text-orbita-blue'
                  : 'bg-orbita-lime text-orbita-blue hover:-translate-y-0.5 hover:brightness-95 dark:bg-orbita-violet dark:text-orbita-lime'
              }`
            : `whitespace-nowrap rounded-[34px] px-[26px] py-[18px] font-display text-[22px] leading-[0.94] tracking-[-0.77px] transition ${
                isActive
                  ? 'bg-orbita-blue text-orbita-lime dark:bg-orbita-lime dark:text-orbita-blue'
                  : 'bg-orbita-lime text-orbita-blue hover:brightness-95 dark:bg-orbita-violet dark:text-orbita-lime'
              }`
        }
      >
        {name}
      </button>
    )
  }

  return (
    <aside aria-label="Категории" className="w-full">
      {/* Телефоны и планшеты (<1024): горизонтальная прокрутка */}
      <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2 lg:hidden">
        {ORDER.map((name) => pill(name, true))}
      </div>

      {/* Десктоп (макет 1440, при меньшей ширине масштабируется целиком): две половины через 8 px */}
      <div className="hidden h-[438px] w-full items-stretch gap-2 lg:flex">
        {COLUMNS.map((column, index) => (
          <div
            key={index}
            className={`flex h-full w-[calc((100%-8px)/2)] flex-col justify-center ${
              index === 0 ? 'items-end gap-[24px]' : 'items-start gap-[32px]'
            }`}
          >
            {column.map((name) => pill(name))}
          </div>
        ))}
      </div>
    </aside>
  )
}
