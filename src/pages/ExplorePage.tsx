import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BRANCHES, CATEGORIES } from '../data/places'
import { matchesQuery } from '../lib/search'
import { publicRating } from '../lib/rating'
import { Button, Chip, EmptyState, PageHeader, PlaceCard, SearchField } from '../ui'
import { usePlaces } from '../lib/usePlaces'

const ALL = 'all'

type Option = { value: string; label: string }

const ratingOptions: Option[] = [
  { value: '0', label: 'الكل' },
  { value: '3', label: '3 فأكثر' },
  { value: '4', label: '4 فأكثر' },
  { value: '5', label: '5 فقط' },
]

const sortOptions: Option[] = [
  { value: 'rating', label: 'الأعلى تقييماً' },
  { value: 'name', label: 'الاسم' },
]

function FilterGroup({ label, options, value, onChange }: { label: string; options: Option[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-bold text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(o => (
          <Chip key={o.value} active={value === o.value} onClick={() => onChange(o.value)}>{o.label}</Chip>
        ))}
      </div>
    </fieldset>
  )
}

export default function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const { places, loading, error } = usePlaces()
  const q = params.get('q') ?? ''
  const branch = params.get('branch') ?? ALL
  const category = params.get('category') ?? ALL
  const minRating = params.get('min') ?? '0'
  const sort = params.get('sort') ?? 'rating'

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (!value || value === ALL || value === '0') next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const results = useMemo(() => {
    const min = Number(minRating)
    const ratingOf = (avg: number | null, count: number) => publicRating(avg, count) ?? -1
    return places
      .filter(p => branch === ALL || p.branch === branch)
      .filter(p => category === ALL || p.category === category)
      .filter(p => matchesQuery(`${p.name} ${p.building} ${p.category}`, q))
      .filter(p => !min || ratingOf(p.avgRating, p.ratingCount) >= min)
      .sort((a, b) =>
        sort === 'name'
          ? a.name.localeCompare(b.name, 'ar')
          : ratingOf(b.avgRating, b.ratingCount) - ratingOf(a.avgRating, a.ratingCount),
      )
  }, [places, q, branch, category, minRating, sort])

  const availableBranches = Array.from(new Set([...BRANCHES, ...places.map(place => place.branch)]))
  const branchOptions: Option[] = [{ value: ALL, label: 'الكل' }, ...availableBranches.map(branch => ({ value: branch, label: branch }))]
  const categoryOptions: Option[] = [{ value: ALL, label: 'الكل' }, ...CATEGORIES.map(c => ({ value: c, label: c }))]

  return (
    <div className="space-y-5">
      <PageHeader title="استكشف الأماكن" subtitle="مقاهٍ ومطاعم وخدمات جامعية وفعاليات وأخرى" />

      <SearchField id="explore-search" value={q} onChange={v => setParam('q', v)} placeholder="ابحث عن المكان الذي تريد تقييمه" />

      <div className="grid gap-5 md:grid-cols-[18rem_1fr]">
        <aside className="h-fit space-y-5 rounded-2xl border border-brand-100 bg-white p-4 shadow-sm">
          <FilterGroup label="الفرع" options={branchOptions} value={branch} onChange={v => setParam('branch', v)} />
          <FilterGroup label="التصنيف" options={categoryOptions} value={category} onChange={v => setParam('category', v)} />
          <FilterGroup label="الحد الأدنى للتقييم" options={ratingOptions} value={minRating} onChange={v => setParam('min', v)} />
          <FilterGroup label="ترتيب حسب" options={sortOptions} value={sort} onChange={v => setParam('sort', v)} />
          <Button variant="secondary" full onClick={() => setParams(new URLSearchParams(), { replace: true })}>
            مسح الفلاتر
          </Button>
        </aside>

        <section aria-live="polite" className="space-y-4">
          {loading ? <p className="text-sm text-muted">جارٍ تحميل الأماكن…</p> : error ? <EmptyState title="تعذر تحميل الأماكن" description={error} /> : <p className="text-sm text-muted">{results.length} نتيجة</p>}
          {!loading && !error && results.length === 0 ? (
            <EmptyState title="لم نعثر على نتائج" description="جرّب إزالة بعض عوامل التصفية أو تغيير كلمة البحث." />
          ) : !loading && !error ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {results.map(p => <PlaceCard key={p.id} place={p} />)}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}
