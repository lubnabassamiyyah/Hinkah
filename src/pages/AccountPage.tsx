import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, User } from 'lucide-react'
import { Button, Card, EmptyState, LinkButton, PageHeader } from '../ui'
import { getSupabase } from '../lib/supabase'
import { firebaseAuth, authPersistenceReady } from '../lib/firebase'
import { signOut as firebaseSignOut } from 'firebase/auth'
import { ensureFirebaseProfileId } from '../lib/auth'
import { deleteOwnPlace, deleteOwnReview } from '../lib/database'
import ConfirmDialog from '../components/ConfirmDialog'
import { toast } from '../lib/toast'

type Activity = { id: string; place_id: string; rating: number; content: string; is_hidden: boolean; created_at: string; places: { name: string }[] | null }
type Suggestion = { id: string; name: string; building: string; status: string; location_details: string | null }
type Favorite = { place_id: string; places: { name: string; building: string; location_details: string; place_categories: { name: string }[] | null }[] | null }

const statusLabels: Record<string, string> = { pending: 'قيد المراجعة', approved: 'منشور', rejected: 'مرفوض' }

export default function AccountPage() {
  const [user, setUser] = useState<{ id: string; email?: string; name: string } | null>(null)
  const [reviews, setReviews] = useState<Activity[]>([])
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [favorites, setFavorites] = useState<Favorite[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyDeleteId, setBusyDeleteId] = useState('')

  useEffect(() => {
    let active = true
    async function loadAccount() {
      try {
        await authPersistenceReady
        await firebaseAuth.authStateReady()
        const currentUser = firebaseAuth.currentUser
        if (!currentUser) {
          if (active) setLoading(false)
          return
        }
        const profileId = await ensureFirebaseProfileId(currentUser)
        const client = getSupabase()
        const [reviewResult, suggestionResult, favoriteResult] = await Promise.all([
          client.from('reviews').select('id,place_id,rating,content,is_hidden,created_at,places(name)').eq('user_id', profileId).order('created_at', { ascending: false }),
          client.from('places').select('id,name,building,status,location_details').eq('submitted_by', profileId).order('created_at', { ascending: false }),
          client.from('saved_places').select('place_id,places(name,building,location_details,place_categories(name))').eq('user_id', profileId),
        ])
        if (reviewResult.error) throw reviewResult.error
        if (suggestionResult.error) throw suggestionResult.error
        if (favoriteResult.error) throw favoriteResult.error
        if (active) {
          setUser({ id: profileId, email: currentUser.email ?? undefined, name: currentUser.isAnonymous ? 'زائر' : currentUser.displayName || currentUser.email || 'عضو حنكة' })
          setReviews((reviewResult.data ?? []) as Activity[])
          setSuggestions((suggestionResult.data ?? []) as Suggestion[])
          setFavorites((favoriteResult.data ?? []) as Favorite[])
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحميل بيانات الحساب.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadAccount()
    return () => { active = false }
  }, [])

  async function signOut() {
    try {
      await firebaseSignOut(firebaseAuth)
      setUser(null)
      setReviews([])
      setSuggestions([])
      setFavorites([])
    } catch {
      setError('تعذر تسجيل الخروج. حاول مرة أخرى.')
    }
  }

  const [pendingDelete, setPendingDelete] = useState<{ kind: 'review' | 'place'; id: string } | null>(null)

  async function removeReview(reviewId: string) {
    setBusyDeleteId(reviewId)
    setError('')
    try {
      await deleteOwnReview(reviewId)
      setReviews(current => current.filter(review => review.id !== reviewId))
      setPendingDelete(null)
      toast('تم حذف تقييمك')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تعذر حذف التقييم.')
    } finally {
      setBusyDeleteId('')
    }
  }

  async function removePlace(placeId: string) {
    setBusyDeleteId(placeId)
    setError('')
    try {
      await deleteOwnPlace(placeId)
      setSuggestions(current => current.filter(place => place.id !== placeId))
      setPendingDelete(null)
      toast('تم حذف اقتراح المكان')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تعذر حذف اقتراح المكان.')
    } finally {
      setBusyDeleteId('')
    }
  }

  return (
    <div className="space-y-5">
      <ConfirmDialog
        open={pendingDelete !== null}
        title={pendingDelete?.kind === 'place' ? 'حذف اقتراح المكان؟' : 'متأكد إنك تبي تحذف هذا التقييم؟'}
        message={pendingDelete?.kind === 'place' ? 'سيُحذف الاقتراح من حسابك. الأماكن المنشورة تُؤرشف للحفاظ على تقييماتها.' : 'سيختفي تقييمك من صفحة المكان نهائيًا، ولا يمكن التراجع عن ذلك.'}
        confirmLabel="نعم، احذف"
        busy={busyDeleteId !== ''}
        onConfirm={() => { if (pendingDelete) void (pendingDelete.kind === 'review' ? removeReview(pendingDelete.id) : removePlace(pendingDelete.id)) }}
        onCancel={() => setPendingDelete(null)}
      />
      <PageHeader title="حسابي" />
      {loading ? <p className="text-sm text-muted">جارٍ تحميل الحساب…</p> : error ? <Card><p role="alert" className="text-sm text-red-700">{error}</p></Card> : !user ? (
        <Card className="space-y-4 text-center">
          <p className="text-muted">سجّل الدخول لمتابعة تقييماتك واقتراحاتك والأماكن المفضلة.</p>
          <div className="flex justify-center gap-2"><LinkButton to="/login">تسجيل الدخول</LinkButton><LinkButton to="/register" variant="secondary">إنشاء حساب</LinkButton></div>
        </Card>
      ) : <>
        <Card className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-start">
          <span className="flex size-16 items-center justify-center rounded-full bg-brand-100 text-brand-900"><User size={30} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1"><h2 className="text-xl font-extrabold">{user.name}</h2><p className="text-sm text-muted" dir="ltr">{user.email}</p></div>
          {user.email ? <Button variant="secondary" onClick={signOut}>تسجيل الخروج</Button> : <LinkButton to="/register">احفظ مساهماتك بحساب</LinkButton>}
        </Card>
        {!user.email && <Card><p className="text-sm text-muted">أنت تستخدم حنكة كزائر على هذا الجهاز. أنشئ حسابًا لتحتفظ بتقييماتك واقتراحاتك إذا غيّرت الجهاز.</p></Card>}
        <section className="grid grid-cols-3 gap-2 sm:gap-4" aria-label="إحصائيات الحساب">
          {[{ label: 'تقييماتي', value: reviews.length }, { label: 'اقتراحاتي', value: suggestions.length }, { label: 'المفضلة', value: favorites.length }].map(item => (
            <div key={item.label} className="rounded-2xl border border-brand-100 bg-white p-3 text-center shadow-sm"><p className="text-2xl font-extrabold text-brand-900">{item.value}</p><p className="mt-1 text-xs text-muted sm:text-sm">{item.label}</p></div>
          ))}
        </section>
        <Card>
          <h2 className="mb-3 text-lg font-bold">تقييماتي</h2>
          {reviews.length === 0 ? <EmptyState title="لا توجد تقييمات بعد" /> : <div className="space-y-3">{reviews.map(review => (
            <article key={review.id} className="rounded-xl border border-brand-100 p-4">
              <div className="flex items-center justify-between gap-3"><Link to={`/places/${review.place_id}`} className="font-bold text-ink">{review.places?.[0]?.name ?? 'مكان'}</Link><span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-900">{review.rating}/5</span></div>
              <p className="mt-2 text-sm leading-relaxed">{review.content || 'بدون تعليق نصي'}</p>
              <p className="mt-2 text-xs text-muted">{review.is_hidden ? statusLabels.pending : statusLabels.approved} · {new Intl.DateTimeFormat('ar-SA', { dateStyle: 'medium' }).format(new Date(review.created_at))}</p>
              <button type="button" disabled={busyDeleteId === review.id} onClick={() => setPendingDelete({ kind: 'review', id: review.id })} className="mt-3 rounded-xl border border-red-700 px-4 py-2 text-sm font-bold text-red-700 disabled:opacity-50">{busyDeleteId === review.id ? 'جارٍ الحذف…' : 'حذف التقييم'}</button>
            </article>
          ))}</div>}
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-bold">اقتراحاتي</h2>
          {suggestions.length === 0 ? <p className="text-sm text-muted">لا توجد اقتراحات بعد.</p> : <div className="space-y-3">{suggestions.map(suggestion => (
            <div key={suggestion.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 p-4"><div><p className="font-bold">{suggestion.name}</p><p className="text-sm text-muted">{suggestion.location_details} · {suggestion.building}</p><span className="mt-2 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">{statusLabels[suggestion.status] ?? suggestion.status}</span></div><div className="flex gap-2"><Link to={`/edit-place/${suggestion.id}`} className="inline-flex min-h-10 items-center justify-center rounded-xl border-2 border-brand-700 px-3 text-sm font-bold text-brand-900">تعديل الاقتراح</Link><button type="button" disabled={busyDeleteId === suggestion.id} onClick={() => setPendingDelete({ kind: 'place', id: suggestion.id })} className="shrink-0 rounded-xl border border-red-700 px-3 py-2 text-sm font-bold text-red-700 disabled:opacity-50">{busyDeleteId === suggestion.id ? 'جارٍ الحذف…' : 'حذف المكان'}</button></div></div>
          ))}</div>}
          <LinkButton to="/add-place" variant="secondary" full>اقترح مكاناً جديداً</LinkButton>
        </Card>
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Heart size={20} aria-hidden="true" className="text-brand-700" /> أماكني المفضلة</h2>
          {favorites.length === 0 ? <p className="text-sm text-muted">لا توجد أماكن مفضلة بعد.</p> : <div className="space-y-2">{favorites.map(favorite => <Link key={favorite.place_id} to={`/places/${favorite.place_id}`} className="block rounded-xl border border-brand-100 p-4 hover:border-brand-400"><p className="font-bold">{favorite.places?.[0]?.name ?? 'مكان'}</p><p className="text-sm text-muted">{favorite.places?.[0]?.place_categories?.[0]?.name} · {favorite.places?.[0]?.building}</p></Link>)}</div>}
        </Card>
      </>}
    </div>
  )
}
