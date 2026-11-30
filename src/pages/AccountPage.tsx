import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, Heart, User } from 'lucide-react'
import LevelBadge from '../components/LevelBadge'
import { favorites, myRatings, myReplies, mySuggestions, profile } from '../data/profile'
import type { SuggestionStatus } from '../data/profile'
import { getLevel, getNextLevel, LEVEL_LABELS, LEVEL_RULES } from '../lib/levels'
import { Button, Card, EmptyState, LinkButton, PageHeader } from '../ui'

type Tab = 'ratings' | 'replies'

const suggestionStyles: Record<SuggestionStatus, { label: string; className: string }> = {
  pending: { label: 'قيد المراجعة', className: 'bg-amber-50 text-amber-800' },
  approved: { label: 'تمت الموافقة', className: 'bg-emerald-50 text-emerald-800' },
  needs_edit: { label: 'يحتاج إلى تعديل', className: 'bg-brand-100 text-brand-900' },
}

const settingsRows = ['الملف الشخصي', 'الإشعارات', 'الخصوصية والأمان', 'المساعدة والدعم', 'الشروط والأحكام', 'عن حنكة']

export default function AccountPage() {
  const [tab, setTab] = useState<Tab>('ratings')
  const [showLevels, setShowLevels] = useState(false)
  const level = getLevel(profile.likes)
  const next = getNextLevel(profile.likes)

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'ratings', label: 'تقييماتي', count: myRatings.length },
    { id: 'replies', label: 'ردودي', count: myReplies.length },
  ]

  return (
    <div className="space-y-5">
      <PageHeader title="حسابي" />

      <Card className="flex flex-col gap-3 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>بيانات تجريبية لعرض التصميم، وتسجيل الدخول سيُربط في المرحلة التالية.</p>
        <div className="flex gap-2">
          <LinkButton to="/login" variant="secondary">تسجيل الدخول</LinkButton>
          <LinkButton to="/register" variant="ghost">إنشاء حساب</LinkButton>
        </div>
      </Card>

      <Card className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-center sm:text-start">
        <span className="flex size-20 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-900">
          <User size={34} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-xl font-extrabold">{profile.displayName}</h2>
          <p className="text-muted">{profile.role}</p>
          <button type="button" onClick={() => setShowLevels(true)} aria-label="عرض شرح مستويات حنكة" className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-700">
            <LevelBadge level={level} />
          </button>
          <p className="text-xs text-brand-700">اضغطي على رتبتك لمعرفة مستويات حنكة</p>
          <p className="text-sm text-muted">
            {next
              ? `تحتاج ${next.remaining} XP إضافية للوصول إلى ${LEVEL_LABELS[next.level]}`
              : 'وصلت إلى أعلى مستوى'}
          </p>
        </div>
      </Card>

      {showLevels && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onClick={() => setShowLevels(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="levels-dialog-title" className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <h2 id="levels-dialog-title" className="text-xl font-extrabold">مستويات حنكة</h2>
              <button type="button" onClick={() => setShowLevels(false)} className="rounded-lg px-3 py-1 font-bold hover:bg-brand-50" aria-label="إغلاق">✕</button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">المستويات تعكس مساهمة المستخدم وتفاعل المجتمع مع محتواه.</p>
            <div className="mt-4 space-y-3">
              <article className="rounded-xl border border-brand-100 p-4">
                <LevelBadge level="contributor" />
                <p className="mt-2 font-bold">بداية المشاركة</p>
                <p className="mt-1 text-sm leading-relaxed">المستوى الأساسي لكل عضو. شارك تقييمات وملاحظات تساعد الطلاب على اكتشاف الأماكن والخدمات.</p>
              </article>
              <article className="rounded-xl border border-brand-100 p-4">
                <LevelBadge level="experienced" />
                <p className="mt-2 font-bold">مساهم نشط</p>
                <p className="mt-1 text-sm leading-relaxed">للمساهمين الذين تلقّت مشاركاتهم تفاعلاً وإعجابات من المجتمع، ويُظهرون استمراراً في إثراء محتوى حنكة.</p>
                <p className="mt-2 text-xs text-muted">الحد التجريبي الحالي: {LEVEL_RULES.experienced.minXP} XP.</p>
              </article>
              <article className="rounded-xl border border-brand-100 p-4">
                <LevelBadge level="elite" />
                <p className="mt-2 font-bold">أعلى مستويات المساهمة</p>
                <p className="mt-1 text-sm leading-relaxed">للمساهمين ذوي التفاعل الأعلى، تقديراً للمساهمات التي تفيد مجتمع الجامعة.</p>
                <p className="mt-2 text-xs text-muted">الحد التجريبي الحالي: {LEVEL_RULES.elite.minXP} XP.</p>
              </article>
            </div>
            <Button full className="mt-4" onClick={() => setShowLevels(false)}>فهمت</Button>
          </section>
        </div>
      )}

      <section aria-label="إحصائيات" className="grid grid-cols-3 gap-2 sm:gap-4">
        {[
          { label: 'مكاناً قيّمته', value: profile.placesRated },
          { label: 'تقييماً', value: profile.ratingsCount },
          { label: 'XP', value: profile.likes },
        ].map(s => (
          <div key={s.label} className="rounded-2xl border border-brand-100 bg-white p-3 text-center shadow-sm">
            <p className="text-2xl font-extrabold text-brand-900 sm:text-3xl">{s.value}</p>
            <p className="mt-1 text-xs text-muted sm:text-sm">{s.label}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="activity-title" className="space-y-3">
        <h2 id="activity-title" className="text-xl font-bold">نشاطي</h2>
        <div role="tablist" aria-label="نشاطي" className="grid grid-cols-2 gap-2 rounded-2xl border border-brand-100 bg-white p-1">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="activity-panel"
              onClick={() => setTab(t.id)}
              className={`min-h-11 rounded-xl px-2 text-sm font-bold transition ${tab === t.id ? 'bg-brand-900 text-white' : 'text-brand-900 hover:bg-brand-50'}`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div role="tabpanel" id="activity-panel" aria-labelledby={`tab-${tab}`} className="space-y-3">
          {tab === 'ratings' && (
            myRatings.length === 0
              ? <EmptyState title="لا توجد تقييمات بعد" />
              : myRatings.map(r => (
                <Card key={r.id}>
                  <div className="flex items-center justify-between gap-3">
                    <Link to={`/places/${r.placeId}`} className="font-bold text-ink hover:text-brand-700">{r.placeName}</Link>
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-900">{r.score.toFixed(1)}/10</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{r.date}</p>
                  <p className="mt-2 leading-relaxed">{r.text}</p>
                </Card>
              ))
          )}

          {tab === 'replies' && (
            myReplies.length === 0
              ? <EmptyState title="لا توجد ردود بعد" />
              : myReplies.map(r => (
                <Card key={r.id}>
                  <div className="flex items-center justify-between gap-3">
                    <Link to={`/places/${r.placeId}`} className="font-bold text-ink hover:text-brand-700">{r.placeName}</Link>
                    <span className="text-xs text-muted">{r.date}</span>
                  </div>
                  <p className="mt-2 leading-relaxed">{r.text}</p>
                </Card>
              ))
          )}
        </div>
      </section>

      <section aria-labelledby="favorites-title" className="space-y-3">
        <h2 id="favorites-title" className="flex items-center gap-2 text-xl font-bold">
          <Heart size={20} aria-hidden="true" className="text-brand-700" /> أماكني المفضلة
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {favorites.map(f => (
            <Link key={f.placeId} to={`/places/${f.placeId}`} className="flex items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-white p-4 shadow-sm hover:border-brand-400">
              <div className="min-w-0">
                <p className="font-bold">{f.name}</p>
                <p className="text-sm text-muted">{f.meta}</p>
              </div>
              <span className="shrink-0 text-sm font-bold text-brand-900">{f.rating}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="suggestions-title" className="space-y-3">
        <h2 id="suggestions-title" className="text-xl font-bold">اقتراحاتي</h2>
        <div className="space-y-3">
          {mySuggestions.map(s => (
            <Card key={s.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">{s.name}</p>
                <p className="text-sm text-muted">{s.meta}</p>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${suggestionStyles[s.status].className}`}>
                {suggestionStyles[s.status].label}
              </span>
            </Card>
          ))}
        </div>
        <LinkButton to="/add-place" variant="secondary" full>اقترح مكاناً جديداً</LinkButton>
      </section>

      <section aria-labelledby="settings-title" className="space-y-3">
        <h2 id="settings-title" className="text-xl font-bold">الإعدادات</h2>
        <ul className="divide-y divide-brand-100 overflow-hidden rounded-2xl border border-brand-100 bg-white">
          {settingsRows.map(row => (
            <li key={row}>
              <Button variant="ghost" full disabled className="justify-between rounded-none px-4 py-4 text-start">
                <span>{row}</span>
                <span className="flex items-center gap-2 text-xs font-semibold text-muted">
                  قريباً <ChevronLeft size={18} aria-hidden="true" />
                </span>
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
