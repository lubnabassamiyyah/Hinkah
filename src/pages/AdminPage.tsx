import { useEffect, useState } from 'react'
import { Card, LinkButton, PageHeader } from '../ui'
import { getSupabase } from '../lib/supabase'
import { subscribeToRealtimeTables } from '../lib/database'
import { firebaseAuth } from '../lib/firebase'
import { ensureFirebaseProfileId } from '../lib/auth'

type Relation<T> = T | T[] | null
type Suggestion = {
  id: string
  name: string
  description: string | null
  building: string | null
  floor: string | null
  location_details: string | null
  directions: string | null
  category: Relation<{ name: string }>
}
type Review = { id: string; place_id: string; rating: number; content: string; places: Relation<{ name: string }> }
type Report = { id: string; reason: string; details: string | null; review_id: string | null; reply_id: string | null; created_at: string }

function relationName(value: Relation<{ name: string }>) {
  return (Array.isArray(value) ? value[0] : value)?.name ?? 'غير مصنف'
}

export default function AdminPage() {
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  async function load() {
    const client = getSupabase()
    await firebaseAuth.authStateReady()
    const currentUser = firebaseAuth.currentUser
    if (!currentUser?.emailVerified) return
    await ensureFirebaseProfileId(currentUser)
    const { data: isAdminUser, error: adminError } = await client.rpc('is_admin')
    if (adminError) throw adminError
    if (!isAdminUser) return
    setIsAdmin(true)
    const [placeResult, reviewResult, reportResult] = await Promise.all([
      client.from('places').select('id,name,description,building,floor,location_details,directions,category:place_categories(name)').eq('status', 'pending').eq('is_hidden', false).order('created_at'),
      client.from('reviews').select('id,place_id,rating,content,places(name)').eq('is_hidden', false).order('created_at', { ascending: false }).limit(50),
      client.from('reports').select('id,reason,details,review_id,reply_id,created_at').eq('status', 'pending').order('created_at', { ascending: false }),
    ])
    if (placeResult.error) throw placeResult.error
    if (reviewResult.error) throw reviewResult.error
    if (reportResult.error) throw reportResult.error
    setSuggestions((placeResult.data ?? []) as Suggestion[])
    setReviews((reviewResult.data ?? []) as Review[])
    setReports((reportResult.data ?? []) as Report[])
  }

  useEffect(() => {
    let active = true
    load().catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحميل لوحة الإدارة.') }).finally(() => { if (active) setLoading(false) })
    const unsubscribe = subscribeToRealtimeTables(['places', 'reviews', 'reports'], () => {
      load().catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحديث لوحة الإدارة.') })
    })
    return () => { active = false; unsubscribe() }
  }, [])

  async function moderatePlace(place: Suggestion, approve: boolean) {
    setBusyId(place.id)
    setError('')
    try {
      const client = getSupabase()
      const { error: updateError } = await client.from('places').update({
        status: approve ? 'approved' : 'rejected',
        approved_by: approve ? await ensureFirebaseProfileId(firebaseAuth.currentUser) : null,
        approved_at: approve ? new Date().toISOString() : null,
      }).eq('id', place.id)
      if (updateError) throw updateError
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تعذر تحديث المكان.')
    } finally {
      setBusyId('')
    }
  }

  async function hideReview(review: Review) {
    setBusyId(review.id)
    setError('')
    try {
      const { error: updateError } = await getSupabase().from('reviews').update({
        is_hidden: true,
        hidden_reason: 'إخفاء بواسطة المشرف',
      }).eq('id', review.id)
      if (updateError) throw updateError
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تعذر تحديث التقييم.')
    } finally {
      setBusyId('')
    }
  }

  return <div className="space-y-5">
    <PageHeader title="لوحة الإدارة" subtitle="مراجعة اقتراحات الأماكن والتقييمات والبلاغات" />
    {loading ? <p className="text-sm text-muted">جارٍ تحميل لوحة الإدارة…</p> : error ? <Card><p role="alert" className="text-sm text-red-700">{error}</p></Card> : !isAdmin ? <Card className="space-y-3"><p className="font-bold">هذه الصفحة مخصصة للأونر والمشرفين.</p><p className="text-sm text-muted">سجّل الدخول بحساب مشرف يحمل صلاحية admin في جدول profiles. بعد ذلك افتح القائمة واختر لوحة الإدارة لمراجعة الاقتراحات.</p><LinkButton to="/login">تسجيل الدخول</LinkButton></Card> : <>
      {error && <Card><p role="alert" className="text-sm text-red-700">{error}</p></Card>}
      <Card><h2 className="text-lg font-bold">اقتراحات الأماكن ({suggestions.length})</h2>{suggestions.length === 0 ? <p className="mt-3 text-sm text-muted">لا توجد اقتراحات معلّقة.</p> : <div className="mt-3 space-y-3">{suggestions.map(item => <article key={item.id} className="rounded-xl border border-brand-100 p-4"><h3 className="font-bold">{item.name}</h3><p className="mt-1 text-sm text-muted">{relationName(item.category)} · {item.location_details} · {[item.building, item.floor].filter(Boolean).join('، ')}</p><p className="mt-2 text-sm">{item.description}</p><p className="mt-2 text-sm">{item.directions}</p><div className="mt-3 flex gap-2"><button disabled={busyId === item.id} onClick={() => moderatePlace(item, true)} className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">اعتماد ونشر</button><button disabled={busyId === item.id} onClick={() => moderatePlace(item, false)} className="rounded-xl border px-4 py-2 text-sm font-bold disabled:opacity-50">رفض</button></div></article>)}</div>}</Card>
      <Card><h2 className="text-lg font-bold">أحدث التقييمات ({reviews.length})</h2>{reviews.length === 0 ? <p className="mt-3 text-sm text-muted">لا توجد تقييمات حتى الآن.</p> : <div className="mt-3 space-y-3">{reviews.map(item => { const place = Array.isArray(item.places) ? item.places[0] : item.places; return <article key={item.id} className="rounded-xl border border-brand-100 p-4"><h3 className="font-bold">{place?.name ?? 'مكان'} · {item.rating}/5</h3><p className="mt-2 text-sm">{item.content}</p><div className="mt-3 flex gap-2"><button disabled={busyId === item.id} onClick={() => hideReview(item)} className="rounded-xl border px-4 py-2 text-sm font-bold disabled:opacity-50">إخفاء التقييم</button></div></article> })}</div>}</Card>
      <Card><h2 className="text-lg font-bold">البلاغات ({reports.length})</h2>{reports.length === 0 ? <p className="mt-3 text-sm text-muted">لا توجد بلاغات.</p> : <div className="mt-3 space-y-2">{reports.map(report => <div key={report.id} className="rounded-xl border border-brand-100 p-4"><p className="font-semibold">{report.details || report.reason}</p><p className="mt-1 text-xs text-muted">{report.review_id ? 'تقييم' : report.reply_id ? 'رد' : 'مكان'} · {new Intl.DateTimeFormat('ar-SA', { dateStyle: 'medium' }).format(new Date(report.created_at))}</p></div>)}</div>}</Card>
    </>}
  </div>
}
