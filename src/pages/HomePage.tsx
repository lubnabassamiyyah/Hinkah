import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CATEGORIES, places } from '../data/places'
import { publicRating } from '../lib/rating'
import { Card, LinkButton, PageHeader, PlaceCard, SearchField } from '../ui'

export default function HomePage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const topRated = places
    .filter(p => publicRating(p.avgRating, p.ratingCount) !== null)
    .sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0))
    .slice(0, 4)

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    navigate(`/explore?q=${encodeURIComponent(query.trim())}`)
  }

  return (
    <div className="space-y-8">
      <PageHeader title="اكتشف، قيّم، واختر بحنكة." subtitle="تقييمات مجتمع جامعة أم القرى للأماكن والخدمات داخل الجامعة" />

      <form onSubmit={onSubmit} role="search">
        <SearchField id="home-search" value={query} onChange={setQuery} placeholder="ابحث عن مقهى أو مطعم أو خدمة" />
      </form>

      <section aria-labelledby="categories-title" className="space-y-3">
        <h2 id="categories-title" className="text-xl font-bold">تصفّح حسب التصنيف</h2>
        <div className="grid grid-cols-3 gap-3">
          {CATEGORIES.map(c => (
            <Link
              key={c}
              to={`/explore?category=${encodeURIComponent(c)}`}
              className="flex min-h-16 items-center justify-center rounded-2xl border border-brand-100 bg-white px-2 text-center font-bold text-brand-900 hover:bg-brand-50"
            >
              {c}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="top-title" className="space-y-3">
        <h2 id="top-title" className="text-xl font-bold">الأعلى تقييماً</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {topRated.map(p => <PlaceCard key={p.id} place={p} />)}
        </div>
      </section>

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold">جربت مكاناً ولم تقيّمه بعد؟</h2>
          <p className="text-sm text-muted">تقييمك يساعد الآخرين على اتخاذ قرار أفضل.</p>
        </div>
        <LinkButton to="/rate">قيّم مكاناً</LinkButton>
      </Card>
    </div>
  )
}
