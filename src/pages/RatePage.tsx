import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { TAG_OPTIONS } from '../data/places'
import { Button, Card, Chip, LinkButton, PageHeader } from '../ui'
import { usePlaces } from '../lib/usePlaces'
import { submitReview } from '../lib/database'
import { useAdaptiveUx } from '../lib/useAdaptiveUx'
import { finishTask } from '../lib/analytics'
import QuickFeedback from '../components/QuickFeedback'
import { toast } from '../lib/toast'
import { CheckCircle2 } from 'lucide-react'

const STEPS = ['التقييم العام', 'وصف التجربة', 'المراجعة والإرسال'] as const

function StepProgress({ step }: { step: number }) {
  return (
    <nav aria-label="خطوات التقييم" className="rounded-2xl border border-brand-100 bg-white p-4 shadow-sm">
      <p className="text-sm font-bold text-brand-900">الخطوة {step} من {STEPS.length} · {STEPS[step - 1]}</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-brand-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(((step - 1) / (STEPS.length - 1)) * 100)} aria-label="نسبة الإنجاز">
        <div className="h-full rounded-full bg-brand-700 transition-all" style={{ width: `${((step - 1) / (STEPS.length - 1)) * 100}%` }} />
      </div>
      <ol className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        {STEPS.map((label, index) => {
          const n = index + 1
          const state = n < step ? 'done' : n === step ? 'current' : 'todo'
          return (
            <li key={label} aria-current={state === 'current' ? 'step' : undefined} className="flex flex-col items-center gap-1">
              <span className={`flex size-7 items-center justify-center rounded-full text-xs font-bold ${state === 'done' ? 'bg-emerald-700 text-white' : state === 'current' ? 'bg-brand-900 text-white' : 'border border-brand-200 bg-white text-muted'}`}>{state === 'done' ? '✓' : n}</span>
              <span className={state === 'todo' ? 'text-muted' : 'font-semibold text-ink'}>{label}</span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

const MAX_TEXT = 500
const MAX_IMAGES = 4
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export default function RatePage() {
  const [params] = useSearchParams()
  const { places, loading, error: placesError } = usePlaces()
  const place = places.find(item => item.id === (params.get('place') ?? ''))
  const adaptive = useAdaptiveUx('review')

  const [overall, setOverall] = useState<number | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [text, setText] = useState('')
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)
  const [images, setImages] = useState<File[]>([])
  const [imageError, setImageError] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState(1)
  const [serverError, setServerError] = useState('')
  const previews = useMemo(() => images.map(file => ({ file, url: URL.createObjectURL(file) })), [images])
  useEffect(() => () => previews.forEach(p => URL.revokeObjectURL(p.url)), [images])

  if (!place) {
    if (loading) return <p className="text-sm text-muted">جارٍ تحميل الأماكن…</p>
    if (placesError) return <Card><p role="alert" className="text-sm text-red-700">تعذر تحميل الأماكن: {placesError}</p></Card>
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
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><CheckCircle2 size={36} aria-hidden="true" /></span>
          <h2 className="text-lg font-extrabold">تم إرسال تقييمك ✓</h2>
          <p className="leading-relaxed">تم نشر تقييمك لـ{place.name} ({overall} من 5). شكرًا لمشاركة تجربتك مع مجتمع حنكة.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <LinkButton to={`/places/${place.id}`} full>العودة إلى المكان</LinkButton>
            <LinkButton to="/" variant="secondary" full>الرئيسية</LinkButton>
          </div>
        </Card>
        <QuickFeedback taskId="review" />
      </div>
    )
  }

  function goNext() {
    if (step === 1 && overall === null) {
      setErrors({ overall: 'اختر تقييماً عاماً من 1 إلى 5' })
      adaptive.recordValidationErrors(['overall'])
      return
    }
    if (step === 2 && (text.length > MAX_TEXT || imageError)) {
      setErrors({ ...(text.length > MAX_TEXT ? { text: `الحد الأقصى ${MAX_TEXT} حرف` } : {}), ...(imageError ? { images: imageError } : {}) })
      adaptive.recordValidationErrors([...(text.length > MAX_TEXT ? ['text'] : []), ...(imageError ? ['images'] : [])])
      return
    }
    setErrors({})
    setStep(current => Math.min(current + 1, STEPS.length))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (step < STEPS.length) { goNext(); return }
    const next: Record<string, string> = {}
    if (overall === null) next.overall = 'اختر تقييماً عاماً من 1 إلى 5'
    if (text.length > MAX_TEXT) next.text = `الحد الأقصى ${MAX_TEXT} حرف`
    if (images.some(file => file.size > MAX_IMAGE_BYTES)) next.images = 'حجم كل صورة يجب ألا يتجاوز 5 ميجابايت'
    if (imageError) next.images = imageError
    if (!agree) next.agree = 'يجب الموافقة على إرشادات المجتمع قبل الإرسال'
    setErrors(next)
    if (Object.keys(next).length > 0) {
      adaptive.recordValidationErrors(Object.keys(next))
      return
    }
    setBusy(true)
    setServerError('')
    try {
      await submitReview({ placeId: place!.id, overall: overall!, tags, body: text })
      finishTask('review', true)
      adaptive.resetAdaptiveMode()
      setSubmitted(true)
      toast('تم إرسال تقييمك، شكرًا لك!')
      window.scrollTo({ top: 0 })
    } catch (reason) {
      adaptive.recordValidationErrors(['review-submit'])
      const message = reason instanceof Error ? reason.message : 'تعذر حفظ التقييم.'
      setServerError(message.includes('duplicate key') ? 'سبق أن أرسلت تقييماً لهذا المكان.' : message)
    } finally {
      setBusy(false)
    }
  }

  function toggleTag(tag: string) {
    setTags(tags.includes(tag) ? tags.filter(t => t !== tag) : [...tags, tag])
  }

  return (
    <div className="space-y-5">
      <PageHeader title="قيّم المكان" subtitle={`${place.name} • ${place.branch}`} backTo={`/places/${place.id}`} />

      <form ref={adaptive.formRef} onFocusCapture={adaptive.onFocusCapture} onBlurCapture={adaptive.onBlurCapture} onSubmit={onSubmit} noValidate className="space-y-5" data-adaptive={adaptive.adaptiveMode || undefined}>
        {adaptive.adaptiveMode && <p aria-hidden="true" className="rounded-xl border border-brand-400 bg-brand-50 p-3 text-sm font-semibold text-brand-900">بسّطنا النموذج وأخفينا خيارات إضافية لتسهيل إكمال التقييم. يمكنك إظهارها أدناه.</p>}
        <StepProgress step={step} />
        {step === 1 && <Card>
          <fieldset>
            <legend className="font-bold">التقييم العام (إلزامي)</legend>
            <p className="mt-1 text-sm text-muted">اختر درجة من 1 إلى 5</p>
            <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10">
              {Array.from({ length: 5 }, (_, i) => i + 1).map(n => (
                <Chip key={n} active={overall === n} onClick={() => setOverall(n)} className="justify-center px-0" aria-label={`${n} من 5`} data-friction-field="overall-rating">
                  {n}
                </Chip>
              ))}
            </div>
            {errors.overall && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{errors.overall}</p>}
          </fieldset>
        </Card>}

        {step === 2 && <>

        <details open={!adaptive.adaptiveMode} className="space-y-3 rounded-2xl">
          <summary className="cursor-pointer rounded-xl border border-brand-100 bg-white p-4 font-bold focus-visible:outline">{adaptive.adaptiveMode ? 'إظهار الخيارات الاختيارية' : 'خيارات إضافية (اختيارية)'}</summary>
          <div className="space-y-5">
        <Card>
          <fieldset>
            <legend className="font-bold">ما الذي يصف تجربتك؟ (اختياري)</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {TAG_OPTIONS.map(t => (
                <Chip key={t} active={tags.includes(t)} onClick={() => toggleTag(t)} data-friction-field="review-tags">{t}</Chip>
              ))}
            </div>
          </fieldset>
        </Card>

        <Card>
          <label htmlFor="review-text" className="block font-bold">تفاصيل تجربتك (اختياري)</label>
          <textarea
            id="review-text"
            data-friction-field="review-text"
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


        <Card className="space-y-3">
          <label htmlFor="review-images" className="block font-bold">صور تجربتك (اختياري)</label>
          <p className="text-sm text-muted">يمكن إضافة 4 صور كحد أقصى، بصيغة JPG أو PNG أو WEBP، وبحجم لا يتجاوز 5 ميجابايت للصورة.</p>
          <input
            id="review-images"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={e => {
              const selected = Array.from(e.target.files ?? [])
              const valid = selected.filter(f => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) && f.size <= MAX_IMAGE_BYTES)
              const combined = [...images, ...valid].slice(0, MAX_IMAGES)
              setImages(combined)
              setImageError(selected.length !== valid.length ? 'تُقبل صور JPG أو PNG أو WEBP فقط، وبحجم 5 ميجابايت كحد أقصى.' : (images.length + valid.length > MAX_IMAGES ? 'الحد الأعلى 4 صور.' : ''))
              e.target.value = ''
            }}
            className="block w-full rounded-xl border border-brand-100 bg-white p-3 text-sm"
          />
          {imageError && <p role="alert" className="text-sm font-semibold text-red-700">{imageError}</p>}
          {previews.length > 0 && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {previews.map(({file, url}, index) => <div key={`${file.name}-${index}`} className="relative overflow-hidden rounded-xl border border-brand-100">
              <img src={url} alt={`معاينة الصورة ${index + 1}`} className="h-32 w-full object-cover" />
              <button type="button" onClick={() => setImages(current => current.filter((_, i) => i !== index))} className="w-full p-2 text-sm font-semibold text-red-700">حذف الصورة</button>
            </div>)}
          </div>}
        </Card>
          </div>
        </details>
        {errors.text && <p role="alert" className="text-sm font-semibold text-red-700">{errors.text}</p>}
        </>}

        {step === 3 && <>
        <Card className="space-y-2">
          <h2 className="font-bold">راجعي تقييمك قبل الإرسال</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">المكان</dt><dd className="font-semibold">{place.name}</dd>
            <dt className="text-muted">التقييم</dt><dd className="font-semibold">{overall} من 5</dd>
            <dt className="text-muted">الوصف</dt><dd>{tags.length ? tags.join('، ') : '—'}</dd>
            <dt className="text-muted">التعليق</dt><dd className="line-clamp-2">{text.trim() || '—'}</dd>
            <dt className="text-muted">الصور</dt><dd>{images.length}</dd>
          </dl>
          <button type="button" onClick={() => setStep(1)} className="text-sm font-semibold text-brand-700 underline">تعديل</button>
        </Card>

        <Card>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              data-friction-field="community-guidelines"
              checked={agree}
              onChange={e => setAgree(e.target.checked)}
              className="mt-1 size-5 accent-brand-900"
            />
            <span>أوافق على إرشادات المجتمع، وأتعهد بأن تكون تجربتي حقيقية وبعيدة عن الإساءة، ولا أشارك بيانات شخصية.</span>
          </label>
          {errors.agree && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{errors.agree}</p>}
        </Card>

        {errors.images && <p role="alert" className="text-sm font-semibold text-red-700">{errors.images}</p>}
        <p className="text-sm text-muted">تظهر التقييمات للأماكن المعتمدة فور الإرسال. الصور معاينة محلية ولن تُرفع إلى الخادم.</p>
        {serverError && <p role="alert" className="text-sm font-semibold text-red-700">{serverError}</p>}
        </>}
        <div className="flex gap-2">
          {step > 1 && <Button variant="secondary" onClick={() => { setErrors({}); setStep(current => current - 1) }} disabled={busy}>السابق</Button>}
          {step < STEPS.length
            ? <Button full onClick={goNext}>{step === 2 && !tags.length && !text.trim() && !images.length ? 'تخطي ومتابعة' : 'التالي'}</Button>
            : <Button type="submit" full disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'إرسال التقييم'}</Button>}
        </div>
      </form>
    </div>
  )
}
