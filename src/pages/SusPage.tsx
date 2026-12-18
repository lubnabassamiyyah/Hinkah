import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button, Card, PageHeader, TextField } from '../ui'
import { submitSus, susScore } from '../lib/analytics'

// The 10 standard SUS items (Brooke, 1996), in Arabic. Odd items are positive, even items negative.
const ITEMS = [
  'أعتقد أنني سأرغب في استخدام هذا النظام بشكل متكرر.',
  'وجدت النظام معقدًا بلا داعٍ.',
  'وجدت النظام سهل الاستخدام.',
  'أعتقد أنني سأحتاج إلى مساعدة شخص تقني لاستخدام هذا النظام.',
  'وجدت أن وظائف النظام المختلفة متكاملة بشكل جيد.',
  'وجدت في النظام تناقضًا كثيرًا.',
  'أتوقع أن معظم الناس سيتعلمون استخدام هذا النظام بسرعة كبيرة.',
  'وجدت النظام مرهقًا جدًا في الاستخدام.',
  'شعرت بثقة كبيرة أثناء استخدام النظام.',
  'احتجت إلى تعلم أشياء كثيرة قبل أن أتمكن من استخدام النظام.',
]

export default function SusPage() {
  const [answers, setAnswers] = useState<(number | null)[]>(Array(10).fill(null))
  const [participant, setParticipant] = useState('')
  const [error, setError] = useState('')
  const [score, setScore] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const missing = answers.findIndex(a => a === null)
    if (missing !== -1) {
      setError(`أجب عن العبارة رقم ${missing + 1} قبل الإرسال.`)
      document.getElementById(`sus-${missing}`)?.focus()
      return
    }
    setError('')
    setBusy(true)
    const values = answers as number[]
    await submitSus(values, participant.trim())
    setScore(susScore(values))
    setBusy(false)
  }

  if (score !== null) {
    return (
      <div className="space-y-5">
        <PageHeader title="شكرًا لمشاركتك" />
        <Card className="space-y-2 text-center">
          <p className="text-sm text-muted">نتيجة مقياس سهولة الاستخدام (SUS)</p>
          <p className="text-5xl font-extrabold text-brand-900">{score.toFixed(1)}<span className="text-xl text-muted"> / 100</span></p>
          <p className="text-sm text-muted">لم نحفظ اسمك أو بريدك، فقط الرمز الذي كتبته وإجاباتك.</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader title="استبيان سهولة الاستخدام" subtitle="عشر عبارات، اختر من 1 (لا أوافق بشدة) إلى 5 (أوافق بشدة)." />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField label="رمز المشارك (اختياري، مثل P1)" name="participant" maxLength={12} value={participant} onChange={e => setParticipant(e.target.value)} />
        {ITEMS.map((item, i) => (
          <fieldset key={item} className="space-y-2 rounded-2xl border border-brand-100 bg-white p-4">
            <legend className="sr-only">العبارة {i + 1}</legend>
            <p className="font-semibold leading-relaxed"><span className="text-brand-700">{i + 1}. </span>{item}</p>
            <div role="radiogroup" aria-label={`العبارة ${i + 1}`} className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  id={n === 1 ? `sus-${i}` : undefined}
                  type="button"
                  role="radio"
                  aria-checked={answers[i] === n}
                  aria-label={`${n} من 5`}
                  onClick={() => setAnswers(a => a.map((v, j) => (j === i ? n : v)))}
                  className={`min-h-11 rounded-xl border text-sm font-bold ${answers[i] === n ? 'border-brand-900 bg-brand-900 text-white' : 'border-brand-100 bg-white text-ink hover:border-brand-400'}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <Button type="submit" full disabled={busy}>{busy ? 'جارٍ الإرسال…' : 'إرسال الإجابات'}</Button>
      </form>
    </div>
  )
}
