import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CATEGORIES } from '../data/places'
import { publicRating } from '../lib/rating'
import { Card, EmptyState, LinkButton, PageHeader, PlaceCard, SearchField } from '../ui'
import { usePlaces } from '../lib/usePlaces'

export default function HomePage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(CATEGORIES[0])
  const { places, loading, error } = usePlaces()

  const topRated = places
    .filter(p => p.category === selectedCategory)
    .filter(p => publicRating(p.avgRating, p.ratingCount) !== null)
    .sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0))
    .slice(0, 4)

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    navigate(`/explore?q=${encodeURIComponent(query.trim())}`)
  }

  return (
    <div className="space-y-6">
      <PageHeader title="حنكة" subtitle="اكتشف مطاعم ومقاهي وخدمات جامعة أم القرى، وقارن تقييمات الطلاب قبل أن تذهب." />

      <form onSubmit={onSubmit} role="search">
        <SearchField id="home-search" value={query} onChange={setQuery} placeholder="ابحث عن مقهى أو مطعم أو خدمة" />
      </form>

      <section aria-labelledby="categories-title" className="space-y-3">
        <h2 id="categories-title" className="text-base font-bold">تصفّح حسب التصنيف</h2>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map(c => (
            <button
              key={c}
              type="button"
              aria-pressed={selectedCategory === c}
              onClick={() => setSelectedCategory(c)}
              className={`min-h-11 flex-1 rounded-full border px-4 text-sm font-semibold transition ${selectedCategory === c ? 'border-brand-900 bg-brand-900 text-white' : 'border-brand-200 bg-white text-brand-900 hover:bg-brand-50'}`}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="top-title" className="space-y-3">
        <h2 id="top-title" className="text-base font-bold">الأعلى تقييماً</h2>
        {loading ? <p className="text-sm text-muted">جارٍ تحميل الأماكن…</p> : error ? <EmptyState title="تعذر تحميل الأماكن" description={error} /> : (
          topRated.length ? <div className="grid gap-3 sm:grid-cols-2">{topRated.map(p => <PlaceCard key={p.id} place={p} />)}</div> : (
            <EmptyState title={`لا توجد تقييمات كافية في «${selectedCategory}» بعد`} description="نعرض الأماكن هنا بعد أن تجمع عددًا كافيًا من التقييمات. تصفّح كل الأماكن أو كن أول من يقيّم.">
              <LinkButton to="/explore" variant="secondary">استكشف كل الأماكن</LinkButton>
            </EmptyState>
          )
        )}
      </section>

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold">جربت مكانًا جديدًا؟</h2>
          <p className="text-sm text-muted">تقييمك يساعد الآخرين على اتخاذ قرار أفضل.</p>
        </div>
        <LinkButton to="/rate">قيّم مكاناً</LinkButton>
      </Card>
    </div>
  )
}
