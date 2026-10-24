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

  const pill = (name) => {
    const isActive = active === name
    return (
      <button
        key={name}
        type="button"
        onClick={() => onSelect?.(name)}
        aria-pressed={isActive}
        title={`${countFor(name)} публикаций`}
        className={`whitespace-nowrap rounded-full px-[20px] py-[13px] font-display text-[15px] tracking-[-0.03em] transition xl:px-[22px] xl:py-[15px] xl:text-[16px] ${
          isActive
            ? 'bg-orbita-blue text-orbita-lime'
            : 'bg-orbita-lime text-orbita-blue hover:-translate-y-0.5 hover:brightness-95'
        }`}
      >
        {name}
      </button>
    )
  }

  return (
    <aside aria-label="Категории">
      <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2 lg:hidden">
        {ORDER.map(pill)}
      </div>

      <div className="hidden flex-col gap-5 lg:flex">
        <div className="flex flex-wrap gap-3 xl:hidden">{ORDER.map(pill)}</div>
        <div className="hidden gap-8 xl:flex">
          {COLUMNS.map((column, index) => (
            <div
              key={index}
              className={`flex flex-col gap-8 ${index === 0 ? 'items-start' : 'items-end'}`}
            >
              {column.map(pill)}
            </div>
          ))}
        </div>
      </div>
    </aside>
  )
}
