import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { collection, limit, onSnapshot, orderBy, query, Timestamp } from 'firebase/firestore'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { firebaseAuth, firestore } from '../lib/firebase'
import { Card, LinkButton, PageHeader } from '../ui'

/**
 * Live post-launch monitoring dashboard (Phase 4 bonus).
 * Every number below is computed in the browser from Cloud Firestore documents,
 * updated in real time with onSnapshot. Nothing here is mock data.
 */

type Doc = Record<string, unknown> & { id: string; createdAt?: Timestamp | null }
type Range = 'all' | '7d' | '24h'

const TASK_LABELS: Record<string, string> = { find_place: 'إيجاد مكان', review: 'تقييم مكان', place_suggestion: 'اقتراح مكان' }
const SCREEN_LABELS: Record<string, string> = {
  '/': 'الرئيسية', '/explore': 'الاستكشاف', '/places/:id': 'تفاصيل المكان', '/rate': 'التقييم',
  '/add-place': 'اقتراح مكان', '/login': 'تسجيل الدخول', '/register': 'إنشاء حساب', '/account': 'حسابي', '/sus': 'استبيان SUS', '/monitoring': 'لوحة المراقبة',
}
const COLLECTIONS = ['uxEvents', 'taskRuns', 'feedback', 'susResponses'] as const

function useCollection(name: string, enabled: boolean) {
  const [docs, setDocs] = useState<Doc[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (!enabled) return
    const q = query(collection(firestore, name), orderBy('createdAt', 'desc'), limit(2000))
    return onSnapshot(q, snap => { setDocs(snap.docs.map(d => ({ id: d.id, ...d.data() }) as Doc)); setError('') }, e => setError(e.code || e.message))
  }, [name, enabled])
  return { docs, error }
}

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
function duration(ms: number | null) {
  if (ms === null) return '—'
  const s = Math.round(ms / 1000)
  return s >= 60 ? `${Math.floor(s / 60)}د ${s % 60}ث` : `${s}ث`
}
function timeOf(d: Doc) {
  return d.createdAt ? d.createdAt.toDate().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'الآن'
}

function Kpi({ label, value, note, tone = 'plain' }: { label: string; value: string; note?: string; tone?: 'plain' | 'strong' }) {
  const strong = tone === 'strong'
  return (
    <div className={`rounded-2xl border p-4 ${strong ? 'border-brand-900 bg-brand-900 text-white' : 'border-brand-100 bg-white'}`}>
      <p className={`text-sm font-bold ${strong ? 'text-brand-100' : 'text-muted'}`}>{label}</p>
      <p className="mt-1 text-3xl font-extrabold">{value}</p>
      {note && <p className={`mt-1 text-xs ${strong ? 'text-brand-100' : 'text-muted'}`}>{note}</p>}
    </div>
  )
}

function Bars({ rows, empty }: { rows: { label: string; value: number; display: string }[]; empty: string }) {
  const max = Math.max(1, ...rows.map(r => r.value))
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>
  return (
    <ul className="space-y-3">
      {rows.map(r => (
        <li key={r.label}>
          <div className="flex justify-between text-sm"><span>{r.label}</span><span className="font-bold">{r.display}</span></div>
          <div className="mt-1 h-3 rounded-full bg-brand-50" aria-hidden="true"><div className="h-3 rounded-full bg-brand-700" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Card className="space-y-3">
      <div><h2 className="text-lg font-bold">{title}</h2>{hint && <p className="text-xs text-muted">{hint}</p>}</div>
      {children}
    </Card>
  )
}

export default function MonitoringPage() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [range, setRange] = useState<Range>('all')
  useEffect(() => onAuthStateChanged(firebaseAuth, setUser), [])
  const enabled = !!user
  const sources = {
    uxEvents: useCollection('uxEvents', enabled),
    taskRuns: useCollection('taskRuns', enabled),
    feedback: useCollection('feedback', enabled),
    susResponses: useCollection('susResponses', enabled),
  }
  const denied = COLLECTIONS.some(c => sources[c].error === 'permission-denied')
  const otherError = COLLECTIONS.map(c => sources[c].error).find(e => e && e !== 'permission-denied')

  const m = useMemo(() => {
    const since = range === 'all' ? 0 : Date.now() - (range === '24h' ? 864e5 : 7 * 864e5)
    const keep = (d: Doc) => !d.createdAt || d.createdAt.toMillis() >= since
    const events = sources.uxEvents.docs.filter(keep)
    const runs = sources.taskRuns.docs.filter(keep)
    const feedback = sources.feedback.docs.filter(keep)
    const sus = sources.susResponses.docs.filter(keep)

    const done = runs.filter(r => r.success === true)
    const perTask = Object.keys(TASK_LABELS).map(task => {
      const all = runs.filter(r => r.taskId === task)
      const ok = all.filter(r => r.success === true)
      return { task, total: all.length, ok: ok.length, avgMs: mean(ok.map(r => Number(r.durationMs))), errors: all.reduce((a, r) => a + Number(r.errors ?? 0), 0) }
    })

    // Drop-off: where abandoned tasks ended, plus the last screen of each visit.
    const exits = new Map<string, number>()
    runs.filter(r => r.success === false).forEach(r => exits.set(String(r.exitScreen), (exits.get(String(r.exitScreen)) ?? 0) + 1))
    const dropTotal = [...exits.values()].reduce((a, b) => a + b, 0)
    const dropOff = [...exits.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([screen, n]) => ({ label: SCREEN_LABELS[screen] ?? screen, value: n, display: `${pct(n, dropTotal)}% (${n})` }))

    const views = events.filter(e => e.type === 'screen_view')
    const sessions = new Set([...events, ...runs, ...feedback, ...sus].map(d => String(d.sessionId))).size
    const validation = events.filter(e => e.type === 'validation_error')
    const repeated = validation.filter(e => Number(e.errorCount) >= 2)
    const friction = events.filter(e => e.type === 'friction')
    const dwell = friction.filter(e => e.reason === 'prolonged_dwell')
    const adaptive = events.filter(e => e.type === 'adaptive' && e.enabled === true)
    const contrastAuto = adaptive.filter(e => e.mode === 'high_contrast' && e.trigger === 'auto').length
    const contrastManual = adaptive.filter(e => e.mode === 'high_contrast' && e.trigger === 'manual').length
    const simplified = adaptive.filter(e => e.mode === 'simplified_form').length

    const errorFields = new Map<string, number>()
    validation.forEach(e => String(e.fieldKey).split(',').filter(Boolean).forEach(f => errorFields.set(f, (errorFields.get(f) ?? 0) + 1)))

    const sentiments = ['positive', 'neutral', 'negative'].map(s => feedback.filter(f => f.sentiment === s).length)
    const susScores = sus.map(s => Number(s.score)).filter(n => !Number.isNaN(n))
    const rolling = mean(susScores.slice(0, 10))

    const feed = [...events.filter(e => e.type !== 'screen_view'), ...runs.map(r => ({ ...r, type: 'task' })), ...feedback.map(f => ({ ...f, type: 'feedback' })), ...sus.map(s => ({ ...s, type: 'sus' }))]
      .sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now())).slice(0, 10)

    return {
      sessions, views: views.length, runs: runs.length, completion: pct(done.length, runs.length), perTask, dropOff,
      avgAll: mean(done.map(r => Number(r.durationMs))), validation: validation.length, repeated: repeated.length,
      dwell: dwell.length, frictionTotal: friction.length, contrastAuto, contrastManual, simplified,
      adaptiveTotal: adaptive.length, errorFields: [...errorFields.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
      sentiments, feedbackN: feedback.length, avgEase: mean(feedback.map(f => Number(f.ease))),
      rolling, susAll: mean(susScores), susN: susScores.length, susRecent: susScores.slice(0, 12).reverse(), feed,
    }
  }, [sources.uxEvents.docs, sources.taskRuns.docs, sources.feedback.docs, sources.susResponses.docs, range])

  if (user === undefined) return <p className="text-sm text-muted">جارٍ التحقق من الحساب…</p>
  if (!user) {
    return (
      <div className="space-y-5">
        <PageHeader title="لوحة المراقبة" subtitle="هذه اللوحة للمشرفات فقط." />
        <Card className="space-y-3"><p>سجّل الدخول بحساب مشرفة لعرض بيانات الاستخدام الحية.</p><LinkButton to="/login">تسجيل الدخول</LinkButton></Card>
      </div>
    )
  }
  if (denied) {
    return (
      <div className="space-y-5">
        <PageHeader title="لوحة المراقبة" />
        <Card><p role="alert">حسابك لا يملك صلاحية قراءة بيانات المراقبة. تُمنح الصلاحية بإضافة معرّف الحساب إلى مجموعة admins في Firestore.</p><p className="mt-2 text-xs text-muted" dir="ltr">uid: {user.uid}</p></Card>
      </div>
    )
  }

  const sentimentLabels = ['إيجابي', 'محايد', 'سلبي']
  const sentimentColors = ['bg-emerald-600', 'bg-amber-500', 'bg-red-600']

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader title="لوحة مراقبة ما بعد الإطلاق" subtitle="بيانات حية من Cloud Firestore، تتحدث تلقائيًا دون إعادة تحميل." />
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-800" role="status"><span className="size-2 rounded-full bg-emerald-600" aria-hidden="true" />مباشر</span>
          <div role="radiogroup" aria-label="الفترة" className="flex gap-1">
            {([['all', 'الكل'], ['7d', '7 أيام'], ['24h', '24 ساعة']] as [Range, string][]).map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={range === v} onClick={() => setRange(v)} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${range === v ? 'bg-brand-900 text-white' : 'border border-brand-100 bg-white'}`}>{l}</button>
            ))}
          </div>
        </div>
      </div>
      {otherError && <Card><p role="alert" className="text-sm text-red-700">تعذر قراءة بعض البيانات: {otherError}</p></Card>}

      <section aria-label="مؤشرات الاستخدام الأساسية" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi tone="strong" label="نسبة إنجاز المهام" value={`${m.completion}%`} note={`${m.runs} محاولة مهمة · الهدف 90%`} />
        <Kpi label="متوسط وقت المهمة" value={duration(m.avgAll)} note="للمهام المكتملة" />
        <Kpi label="SUS المتحرك" value={m.rolling === null ? '—' : m.rolling.toFixed(1)} note={`آخر ${Math.min(m.susN, 10)} من ${m.susN} إجابة · الهدف 80`} />
        <Kpi label="الجلسات" value={String(m.sessions)} note={`${m.views} مشاهدة شاشة`} />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="المهام" hint="الإنجاز ومتوسط الوقت والأخطاء لكل مهمة">
          <table className="w-full text-sm">
            <thead><tr className="text-right text-muted"><th className="pb-2 font-semibold">المهمة</th><th className="pb-2 font-semibold">الإنجاز</th><th className="pb-2 font-semibold">الوقت</th><th className="pb-2 font-semibold">أخطاء</th></tr></thead>
            <tbody>{m.perTask.map(t => (
              <tr key={t.task} className="border-t border-brand-50"><td className="py-2 font-semibold">{TASK_LABELS[t.task]}</td><td>{t.total ? `${pct(t.ok, t.total)}% (${t.ok}/${t.total})` : '—'}</td><td>{duration(t.avgMs)}</td><td>{t.errors}</td></tr>
            ))}</tbody>
          </table>
        </Panel>
        <Panel title="شاشات الخروج" hint="أين تُترك المهام قبل إكمالها">
          <Bars rows={m.dropOff} empty="لا توجد مهام متروكة بعد." />
        </Panel>
        <Panel title="رضا المستخدمين" hint={`${m.feedbackN} رأي · متوسط السهولة ${m.avgEase === null ? '—' : m.avgEase.toFixed(1)} / 5`}>
          <div className="flex h-4 overflow-hidden rounded-full bg-brand-50" aria-hidden="true">
            {m.sentiments.map((n, i) => <div key={i} className={sentimentColors[i]} style={{ width: `${pct(n, m.feedbackN)}%` }} />)}
          </div>
          <ul className="grid grid-cols-3 gap-2 text-center text-sm">
            {m.sentiments.map((n, i) => <li key={i}><span className="block text-xl font-extrabold">{pct(n, m.feedbackN)}%</span>{sentimentLabels[i]} ({n})</li>)}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="الاحتكاك في النماذج" hint="أخطاء متكررة وتردد طويل في الحقول">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="text-2xl font-extrabold">{m.validation}</p><p className="text-xs text-muted">أخطاء تحقق</p></div>
            <div><p className="text-2xl font-extrabold">{m.repeated}</p><p className="text-xs text-muted">أخطاء متكررة</p></div>
            <div><p className="text-2xl font-extrabold">{m.dwell}</p><p className="text-xs text-muted">تنبيهات تردد +15ث</p></div>
          </div>
          {m.errorFields.length > 0 && <p className="text-xs text-muted">أكثر الحقول أخطاءً: {m.errorFields.map(([f, n]) => `${f} (${n})`).join('، ')}</p>}
        </Panel>
        <Panel title="تفعيل الواجهة التكيفية" hint="كم مرة ساعدت الأوضاع التكيفية المستخدمين">
          <Bars empty="لم يُفعَّل أي وضع بعد." rows={[
            { label: 'تبسيط النموذج (تلقائي)', value: m.simplified, display: String(m.simplified) },
            { label: 'تباين عالٍ (تلقائي)', value: m.contrastAuto, display: String(m.contrastAuto) },
            { label: 'تباين عالٍ (يدوي)', value: m.contrastManual, display: String(m.contrastManual) },
          ].filter(r => m.adaptiveTotal > 0 || r.value > 0)} />
        </Panel>
        <Panel title="درجات SUS الأخيرة" hint={`متوسط الكل ${m.susAll === null ? '—' : m.susAll.toFixed(1)} · المعيار 68`}>
          {m.susRecent.length ? (
            <div className="flex h-28 items-end gap-1" role="img" aria-label={`آخر الدرجات: ${m.susRecent.join('، ')}`}>
              {m.susRecent.map((s, i) => <div key={i} className={`flex-1 rounded-t ${s >= 68 ? 'bg-brand-700' : 'bg-amber-500'}`} style={{ height: `${s}%` }} title={String(s)} />)}
            </div>
          ) : <p className="text-sm text-muted">لا توجد إجابات SUS بعد.</p>}
        </Panel>
      </div>

      <Panel title="آخر النشاطات" hint="يظهر كل حدث جديد هنا فور حفظه في Firestore">
        {m.feed.length ? (
          <ul className="divide-y divide-brand-50 text-sm">
            {m.feed.map(d => (
              <li key={`${String(d.type)}-${d.id}`} className="flex justify-between gap-3 py-2">
                <span>{describe(d)}</span><span className="shrink-0 text-muted" dir="ltr">{timeOf(d)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">لا يوجد نشاط بعد.</p>}
      </Panel>
      <p className="text-xs text-muted">الخصوصية: لا تُحفظ أسماء أو بريد أو نصوص مكتوبة أو كلمات مرور؛ كل زيارة لها رمز عشوائي فقط.</p>
    </div>
  )
}

function describe(d: Doc): string {
  const task = TASK_LABELS[String(d.taskId)] ?? String(d.taskId ?? '')
  switch (d.type) {
    case 'task': return d.success ? `أُنجزت مهمة «${task}» في ${duration(Number(d.durationMs))}` : `تُركت مهمة «${task}» في ${SCREEN_LABELS[String(d.exitScreen)] ?? d.exitScreen}`
    case 'validation_error': return `خطأ إدخال في «${task}» (${d.fieldKey})`
    case 'friction': return d.reason === 'prolonged_dwell' ? `تردد ${Math.round(Number(d.dwellMs) / 1000)}ث في حقل ${d.fieldKey}` : `أخطاء متكررة في ${d.fieldKey}`
    case 'adaptive': return d.mode === 'high_contrast' ? `تفعيل التباين العالي (${d.trigger === 'auto' ? 'تلقائي' : 'يدوي'})` : 'تفعيل تبسيط النموذج تلقائيًا'
    case 'feedback': return `رأي جديد: سهولة ${d.ease}/5`
    case 'sus': return `إجابة SUS جديدة: ${Number(d.score).toFixed(1)}`
    default: return String(d.type)
  }
}
