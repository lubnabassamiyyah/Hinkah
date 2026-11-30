import { useState } from 'react'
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

type Errors = Partial<Record<'name' | 'category' | 'branch' | 'area' | 'building' | 'access' | 'agree', string>>

export default function AddPlacePage() {
  const [step, setStep] = useState(1)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [submitted, setSubmitted] = useState(false)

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
      if (!draft.branch) e.branch = 'اختر الفرع الجامعي'
      if (draft.area.trim().length < 2) e.area = 'حدد المنطقة أو موقع المكان داخل الفرع'
      if (draft.building.trim().length < 2) e.building = 'أدخل اسم المبنى'
      if (draft.access.trim().length < 5) e.access = 'اكتب وصفاً يساعد على الوصول إلى المكان'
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
            <p className="text-sm text-muted">إضافة صورة للمكان ستتوفر بعد تفعيل التخزين السحابي.</p>
          </Card>
        )}

        {step === 2 && (
          <Card className="space-y-5">
            <fieldset>
              <legend className="mb-2 text-sm font-bold">1. الفرع الجامعي <span className="text-red-600">*</span></legend>
              <div className="flex flex-wrap gap-2">
                {BRANCHES.map(b => (
                  <Chip key={b} active={draft.branch === b} onClick={() => patch('branch', b)}>{b}</Chip>
                ))}
              </div>
              {errors.branch && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{errors.branch}</p>}
            </fieldset>
            <TextField
              label="2. الموقع داخل الفرع *"
              placeholder="مثال: الساحة، المنطقة المركزية، قرب بوابة..."
              value={draft.area}
              onChange={e => patch('area', e.target.value)}
              error={errors.area}
            />
            <TextField
              label="3. المبنى *"
              placeholder="مثال: مبنى ط، مبنى الكلية، مبنى الخدمات"
              value={draft.building}
              onChange={e => patch('building', e.target.value)}
              error={errors.building}
            />
            <TextField
              label="4. الدور (اختياري)"
              placeholder="الأرضي / الأول / ..."
              value={draft.floor}
              onChange={e => patch('floor', e.target.value)}
            />
            <TextField
              label="5. وصف الوصول *"
              placeholder="اشرح الطريق: المدخل، المعلم القريب، أو كيف نصل للمكان"
              value={draft.access}
              onChange={e => patch('access', e.target.value)}
              error={errors.access}
            />
            <p className="text-sm text-muted">حدد الفرع والموقع داخله والمبنى، ثم اكتب وصفاً واضحاً للوصول. هذه التفاصيل تساعد الطلاب على العثور على المكان.</p>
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
                <div><dt className="text-muted">الموقع داخل الفرع</dt><dd className="font-semibold">{draft.area || '—'}</dd></div>
                <div><dt className="text-muted">المبنى</dt><dd className="font-semibold">{draft.building || '—'}</dd></div>
                <div><dt className="text-muted">الدور</dt><dd className="font-semibold">{draft.floor || '—'}</dd></div>
                <div><dt className="text-muted">وصف الوصول</dt><dd className="font-semibold">{draft.access || '—'}</dd></div>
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
