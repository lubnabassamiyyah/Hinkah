import { useState } from 'react'
import { submitFeedback, type Sentiment, type TaskId } from '../lib/analytics'

const SENTIMENTS: { value: Sentiment; label: string }[] = [
  { value: 'positive', label: 'مريحة' },
  { value: 'neutral', label: 'عادية' },
  { value: 'negative', label: 'مزعجة' },
]

/** One-tap feedback after a task: ease (1–5) and sentiment, stored in Firestore without any text. */
export default function QuickFeedback({ taskId }: { taskId: TaskId }) {
  const [ease, setEase] = useState<number | null>(null)
  const [sentiment, setSentiment] = useState<Sentiment | null>(null)
  const [sent, setSent] = useState(false)

  async function send() {
    if (ease === null || sentiment === null) return
    await submitFeedback(taskId, ease, sentiment)
    setSent(true)
  }

  if (sent) return <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-900">شكرًا، وصلنا رأيك.</p>

  const pill = (active: boolean) =>
    `min-h-11 rounded-xl border px-3 text-sm font-bold ${active ? 'border-brand-900 bg-brand-900 text-white' : 'border-brand-100 bg-white text-ink hover:border-brand-400'}`

  return (
    <section aria-labelledby={`fb-${taskId}`} className="space-y-3 rounded-2xl border border-brand-100 bg-white p-4 text-right">
      <h2 id={`fb-${taskId}`} className="font-bold">كيف كانت سهولة هذه الخطوة؟</h2>
      <div role="radiogroup" aria-label="السهولة من 1 إلى 5" className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} type="button" role="radio" aria-checked={ease === n} aria-label={`${n} من 5`} onClick={() => setEase(n)} className={pill(ease === n)}>{n}</button>
        ))}
      </div>
      <p className="text-xs text-muted">1 = صعبة جدًا، 5 = سهلة جدًا</p>
      <div role="radiogroup" aria-label="شعورك بالتجربة" className="grid grid-cols-3 gap-2">
        {SENTIMENTS.map(s => (
          <button key={s.value} type="button" role="radio" aria-checked={sentiment === s.value} onClick={() => setSentiment(s.value)} className={pill(sentiment === s.value)}>{s.label}</button>
        ))}
      </div>
      <button type="button" disabled={ease === null || sentiment === null} onClick={() => void send()} className="min-h-11 w-full rounded-xl bg-brand-900 font-bold text-white disabled:opacity-40">إرسال الرأي</button>
    </section>
  )
}
