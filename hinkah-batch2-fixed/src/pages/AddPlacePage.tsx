import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { BRANCHES, CATEGORIES } from '../data/places'
import type { Branch, Category } from '../data/places'
import { Button, Card, Chip, LinkButton, PageHeader, TextField } from '../ui'

type Draft = {
  name: string
  category: Category | null
  description: string
  branch: Branch | null
  area: string
  building: string
  floor: string
  access: string
}

const EMPTY: Draft = {
  name: '', category: null, description: '',
  branch: null, area: '', building: '', floor: '', access: '',
}

const STEP_TITLES = ['بيانات المكان', 'تحديد الموقع', 'مراجعة الاقتراح']

type Errors = Partial<Record<'name' | 'category' | 'branch' | 'building' | 'agree', string>>

export default function AddPlacePage() {
  const [step, setStep] = useState(1)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [submitted, setSubmitted] = useState(false)
  const [placeImages, setPlaceImages] = useState<File[]>([])
  const [imageError, setImageError] = useState('')
  const imagePreviews = useMemo(() => placeImages.map(file => ({ file, url: URL.createObjectURL(file) })), [placeImages])
  useEffect(() => () => imagePreviews.forEach(p => URL.revokeObjectURL(p.url)), [placeImages])

  function patch<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(d => ({ ...d, [key]: value }))
  }

  function validate(s: number): Errors {
    const e: Errors = {}
    if (s === 1) {
      if (draft.name.trim().length < 2) e.name = 'اسم المكان حرفان على الأقل'
      if (!draft.category) e.category = 'اختر نوع المكان'
    }
    if (s === 2) {
      if (!draft.branch) e.branch = 'اختر الفرع'
      if (draft.building.trim().length < 2) e.building = 'أدخل اسم المبنى أو وصفه'
    }
    if (s === 3 && !agree) e.agree = 'وافق على إرشادات المجتمع لإرسال الاقتراح'
    return e
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const err = validate(step)
    setErrors(err)
    if (Object.keys(err).length > 0) return
    if (step < 3) {
      setStep(step + 1)
      return
    }
    // TODO(firebase): حفظ الاقتراح في مجموعة suggestions بحالة pending
    setSubmitted(true)
  }

  function goBack() {
    setErrors({})
    setStep(s => Math.max(1, s - 1))
  }

  if (submitted) {
    return (
      <div className="space-y-5">
        <PageHeader title="تم استلام اقتراحك" />
        <Card className="space-y-4 text-center">
          <p className="leading-relaxed">
            شكراً لمساهمتك في إثراء حنكة. سيراجع فريق حنكة المكان قبل نشره، ويمكنك متابعة حالته من صفحة حسابي.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <LinkButton to="/account" full>متابعة اقتراحاتي</LinkButton>
            <LinkButton to="/" variant="secondary" full>الرئيسية</LinkButton>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader title="اقترح مكاناً جديداً" subtitle={`الخطوة ${step} من 3 • ${STEP_TITLES[step - 1]}`} />

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {step === 1 && (
          <Card className="space-y-5">
            <TextField
              label="اسم المكان"
              placeholder="أدخل اسم المكان"
              value={draft.name}
              onChange={e => patch('name', e.target.value)}
              error={errors.name}
            />
            <fieldset>
              <legend className="mb-2 text-sm font-bold">نوع المكان</legend>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map(c => (
                  <Chip key={c} active={draft.category === c} onClick={() => patch('category', c)}>{c}</Chip>
                ))}
              </div>
              {errors.category && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{errors.category}</p>}
            </fieldset>
            <div className="space-y-1.5">
              <label htmlFor="add-desc" className="block text-sm font-bold">وصف مختصر (اختياري)</label>
              <textarea
                id="add-desc"
                rows={3}
                value={draft.description}
                onChange={e => patch('description', e.target.value)}
                placeholder="ما الخدمات أو المنتجات التي يقدمها المكان؟"
                className="w-full rounded-xl border border-brand-100 bg-white p-3 text-base outline-none focus:border-brand-600"
              />
            </div>
            <div className="space-y-3">
              <label htmlFor="suggest-place-images" className="block text-sm font-bold">صور المكان (اختياري، حتى 4 صور)</label>
              <input id="suggest-place-images" type="file" accept="image/jpeg,image/png,image/webp" multiple className="block w-full rounded-xl border border-brand-100 bg-white p-3 text-sm" onChange={e => {
                const selected = Array.from(e.target.files ?? [])
                const valid = selected.filter(f => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) && f.size <= 5 * 1024 * 1024)
                setPlaceImages(current => [...current, ...valid].slice(0, 4))
                setImageError(selected.length !== valid.length ? 'صور JPG أو PNG أو WEBP فقط، وبحجم 5 ميجابايت كحد أقصى.' : (placeImages.length + valid.length > 4 ? 'الحد الأعلى 4 صور.' : ''))
                e.target.value = ''
              }} />
              {imageError && <p role="alert" className="text-sm font-semibold text-red-700">{imageError}</p>}
              {imagePreviews.length > 0 && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {imagePreviews.map(({file, url}, index) => <div key={`${file.name}-${index}`} className="overflow-hidden rounded-xl border border-brand-100">
                  <img src={url} alt={`معاينة الصورة ${index + 1}`} className="h-32 w-full object-cover" />
                  <button type="button" onClick={() => setPlaceImages(current => current.filter((_, i) => i !== index))} className="w-full p-2 text-sm font-semibold text-red-700">حذف الصورة</button>
                </div>)}
              </div>}
              <p className="text-sm text-muted">الصور تُعرض كمعاينة محلية فقط؛ رفعها وتخزينها يحتاج ربط التخزين لاحقاً.</p>
            </div>
          </Card>
        )}

        {step === 2 && (
          <Card className="space-y-5">
            <fieldset>
              <legend className="mb-2 text-sm font-bold">الفرع الجامعي</legend>
              <div className="flex flex-wrap gap-2">
                {BRANCHES.map(b => (
                  <Chip key={b} active={draft.branch === b} onClick={() => patch('branch', b)}>{b}</Chip>
                ))}
              </div>
              {errors.branch && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{errors.branch}</p>}
            </fieldset>
            <TextField
              label="المنطقة / الحي (اختياري)"
              placeholder="اختر المنطقة داخل الفرع"
              value={draft.area}
              onChange={e => patch('area', e.target.value)}
            />
            <TextField
              label="اسم المبنى"
              placeholder="مثال: مبنى ط"
              value={draft.building}
              onChange={e => patch('building', e.target.value)}
              error={errors.building}
            />
            <TextField
              label="الدور (اختياري)"
              placeholder="الأرضي / الأول / ..."
              value={draft.floor}
              onChange={e => patch('floor', e.target.value)}
            />
            <TextField
              label="وصف الوصول (اختياري)"
              placeholder="قريب من المدخل أو مقابل ..."
              value={draft.access}
              onChange={e => patch('access', e.target.value)}
            />
            <p className="text-sm text-muted">تحديد الموقع على الخريطة سيتوفر في تحديث لاحق.</p>
          </Card>
        )}

        {step === 3 && (
          <>
            <Card>
              <h2 className="mb-3 font-bold">ملخص الاقتراح</h2>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-muted">اسم المكان</dt><dd className="font-semibold">{draft.name || '—'}</dd></div>
                <div><dt className="text-muted">النوع</dt><dd className="font-semibold">{draft.category ?? '—'}</dd></div>
                <div><dt className="text-muted">الفرع</dt><dd className="font-semibold">{draft.branch ?? '—'}</dd></div>
                <div><dt className="text-muted">المبنى</dt><dd className="font-semibold">{draft.building || '—'}</dd></div>
                <div><dt className="text-muted">الدور</dt><dd className="font-semibold">{draft.floor || '—'}</dd></div>
                <div><dt className="text-muted">الحي / المنطقة</dt><dd className="font-semibold">{draft.area || '—'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-muted">الوصف</dt><dd className="font-semibold">{draft.description || '—'}</dd></div>
              </dl>
            </Card>
            <Card>
              <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={e => setAgree(e.target.checked)}
                  className="mt-1 size-5 accent-brand-900"
                />
                <span>أوافق على إرشادات المجتمع، وأؤكد أن المعلومات صحيحة ولا تتضمن بيانات شخصية.</span>
              </label>
              {errors.agree && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{errors.agree}</p>}
            </Card>
            <p className="text-sm text-muted">بعد الإرسال ستظهر حالة الطلب: قيد المراجعة.</p>
          </>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" full>{step < 3 ? 'التالي' : 'إرسال الاقتراح'}</Button>
          {step > 1 && (
            <Button variant="secondary" full onClick={goBack}>رجوع</Button>
          )}
        </div>
      </form>
    </div>
  )
}
