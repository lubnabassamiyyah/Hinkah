import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { TAG_OPTIONS, getPlace, places } from '../data/places'
import { Button, Card, Chip, LinkButton, PageHeader } from '../ui'

const MAX_TEXT = 500

export default function RatePage() {
  const [params] = useSearchParams()
  const place = getPlace(params.get('place') ?? '')

  const [overall, setOverall] = useState<number | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [text, setText] = useState('')
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)

  if (!place) {
    return (
      <div className="space-y-5">
        <PageHeader title="قيّم مكاناً" subtitle="اختر المكان الذي تريد تقييمه" />
        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-bold">لم تجد المكان الذي تريد تقييمه؟</p>
          <LinkButton to="/add-place" variant="secondary">اقترح مكاناً جديداً</LinkButton>
        </Card>
        <div className="grid gap-3 sm:grid-cols-2">
          {places.map(p => (
            <Link
              key={p.id}
              to={`/rate?place=${p.id}`}
              className="rounded-2xl border border-brand-100 bg-white p-4 font-bold text-ink shadow-sm hover:border-brand-400"
            >
              {p.name}
              <span className="block text-sm font-normal text-muted">{p.category} • {p.branch}</span>
            </Link>
          ))}
        </div>
      </div>
    )
  }

  if (submitted) {
    return (
      <div className="space-y-5">
        <PageHeader title="شكراً لمشاركتك" />
        <Card className="space-y-4 text-center">
          <p className="leading-relaxed">تم استلام تقييمك لـ{place.name}، وسيظهر بعد مراجعته وفق إرشادات حنكة.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <LinkButton to={`/places/${place.id}`} full>العودة إلى المكان</LinkButton>
            <LinkButton to="/" variant="secondary" full>الرئيسية</LinkButton>
          </div>
        </Card>
      </div>
    )
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (overall === null) next.overall = 'اختر تقييماً عاماً من 1 إلى 10'
    if (text.length > MAX_TEXT) next.text = `الحد الأقصى ${MAX_TEXT} حرف`
    if (!agree) next.agree = 'يجب الموافقة على إرشادات المجتمع قبل الإرسال'
    setErrors(next)
    // TODO(firebase): حفظ التقييم في Firestore بعد ربط المصادقة
    if (Object.keys(next).length === 0) setSubmitted(true)
  }

  function toggleTag(tag: string) {
    setTags(tags.includes(tag) ? tags.filter(t => t !== tag) : [...tags, tag])
  }

  return (
    <div className="space-y-5">
      <PageHeader title="قيّم المكان" subtitle={`${place.name} • ${place.branch}`} backTo={`/places/${place.id}`} />

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Card>
          <fieldset>
            <legend className="font-bold">التقييم العام (إلزامي)</legend>
            <p className="mt-1 text-sm text-muted">اختر درجة من 1 إلى 10</p>
            <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10">
              {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
                <Chip key={n} active={overall === n} onClick={() => setOverall(n)} className="justify-center px-0" aria-label={`${n} من 10`}>
                  {n}
                </Chip>
              ))}
            </div>
            {errors.overall && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{errors.overall}</p>}
          </fieldset>
        </Card>

        <Card>
          <fieldset>
            <legend className="font-bold">ما الذي يصف تجربتك؟ (اختياري)</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {TAG_OPTIONS.map(t => (
                <Chip key={t} active={tags.includes(t)} onClick={() => toggleTag(t)}>{t}</Chip>
              ))}
            </div>
          </fieldset>
        </Card>

        <Card>
          <label htmlFor="review-text" className="block font-bold">تفاصيل تجربتك (اختياري)</label>
          <textarea
            id="review-text"
            rows={5}
            value={text}
            onChange={e => setText(e.target.value)}
            aria-invalid={!!errors.text}
            aria-describedby="review-count"
            placeholder="ما الذي أعجبك؟ وما الذي يمكن تحسينه؟"
            className="mt-3 w-full rounded-xl border border-brand-100 bg-white p-3 text-base outline-none focus:border-brand-600"
          />
          <div className="mt-1 flex items-center justify-between text-sm">
            {errors.text ? <span role="alert" className="font-semibold text-red-700">{errors.text}</span> : <span />}
            <span id="review-count" className={text.length > MAX_TEXT ? 'font-bold text-red-700' : 'text-muted'}>
              {text.length}/{MAX_TEXT}
            </span>
          </div>
        </Card>

        <Card>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={agree}
              onChange={e => setAgree(e.target.checked)}
              className="mt-1 size-5 accent-brand-900"
            />
            <span>أوافق على إرشادات المجتمع، وأتعهد بأن تكون تجربتي حقيقية وبعيدة عن الإساءة، ولا أشارك بيانات شخصية.</span>
          </label>
          {errors.agree && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{errors.agree}</p>}
        </Card>

        <p className="text-sm text-muted">لن يظهر تقييمك إلا بعد مراجعته.</p>
        <Button type="submit" full>إرسال التقييم</Button>
      </form>
    </div>
  )
}
