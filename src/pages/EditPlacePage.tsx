import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BRANCHES, CATEGORIES } from '../data/places'
import type { Branch, Category } from '../data/places'
import { getSupabase } from '../lib/supabase'
import { firebaseAuth, authPersistenceReady } from '../lib/firebase'
import { ensureFirebaseProfileId } from '../lib/auth'
import { updateOwnSuggestion } from '../lib/database'
import { Button, Card, Chip, EmptyState, PageHeader, TextField } from '../ui'

type Draft = { name: string; category: Category | null; branch: Branch | null; area: string; building: string; floor: string; access: string; description: string }
const emptyDraft: Draft = { name: '', category: null, branch: null, area: '', building: '', floor: '', access: '', description: '' }

function toCategory(value: string | null): Category | null {
  const name = (value ?? '').toLowerCase()
  if (name.includes('cafe')) return 'مقهى'
  if (name.includes('restaurant')) return 'مطعم'
  if (name.includes('facilit')) return 'خدمات جامعية'
  return CATEGORIES.find(category => category === value) ?? null
}

export default function EditPlacePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [customBranchMode, setCustomBranchMode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const client = getSupabase()
        await authPersistenceReady
        await firebaseAuth.authStateReady()
        const user = firebaseAuth.currentUser
        if (!user?.emailVerified) throw new Error('سجّل الدخول لتعديل اقتراح المكان.')
        const profileId = await ensureFirebaseProfileId(user)
        const { data: place, error: placeError } = await client.from('places')
          .select('id,name,description,building,floor,location_details,directions,submitted_by,category:place_categories(name),campus:campuses(name)')
          .eq('id', id).eq('submitted_by', profileId).maybeSingle()
        if (placeError) throw placeError
        if (!place) throw new Error('لم يُعثر على المكان ضمن اقتراحات حسابك.')
        const locationParts = (place.location_details ?? '').split(' · ')
        const campus = Array.isArray(place.campus) ? place.campus[0] : place.campus
        const category = Array.isArray(place.category) ? place.category[0] : place.category
        const branchCandidate = locationParts[0] || campus?.name
        const branch = branchCandidate || null
        if (active) setCustomBranchMode(!!branch && !BRANCHES.includes(branch as Branch))
        const floor = place.floor ?? ''
        const storedBuilding = place.building ?? ''
        const suffix = floor ? `، ${floor}` : ''
        const building = suffix && storedBuilding.endsWith(suffix) ? storedBuilding.slice(0, -suffix.length) : storedBuilding
        if (active) setDraft({
          name: place.name,
          category: toCategory(category?.name ?? null),
          branch,
          area: locationParts.slice(1).join(' · '),
          building,
          floor,
          access: place.directions ?? '',
          description: place.description ?? '',
        })
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحميل المكان.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [id])

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(current => ({ ...current, [key]: value }))
  }

  async function save() {
    if (!draft.name.trim() || !draft.category || !draft.branch || !draft.area.trim() || !draft.building.trim() || !draft.access.trim()) {
      setError('أكمل اسم المكان والتصنيف والفرع والموقع والمبنى ووصف الوصول.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await updateOwnSuggestion({
        id,
        name: draft.name,
        category: draft.category,
        branch: draft.branch,
        area: draft.area,
        building: draft.floor.trim() ? `${draft.building.trim()}، ${draft.floor.trim()}` : draft.building,
        floor: draft.floor,
        access: draft.access,
        description: draft.description,
      })
      navigate('/account', { replace: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تعذر حفظ التعديلات.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p className="text-sm text-muted">جارٍ تحميل اقتراح المكان…</p>
  if (error && !draft.name) {
    const returnToLogin = error.includes('سجّل الدخول')
    return <EmptyState title="تعذر فتح الاقتراح" description={error}><Link to={returnToLogin ? '/login' : '/account'} className="font-bold text-brand-700 underline">{returnToLogin ? 'تسجيل الدخول' : 'العودة إلى حسابي'}</Link></EmptyState>
  }

  return <div className="space-y-5">
    <PageHeader title="تعديل اقتراح المكان" subtitle="سيعود الاقتراح إلى المراجعة بعد حفظ التعديلات." backTo="/account" />
    <Card className="space-y-5">
      <TextField label="اسم المكان" value={draft.name} onChange={event => update('name', event.target.value)} />
      <fieldset><legend className="mb-2 font-bold">التصنيف</legend><div className="flex flex-wrap gap-2">{CATEGORIES.map(item => <Chip key={item} active={draft.category === item} onClick={() => update('category', item)}>{item}</Chip>)}</div></fieldset>
      <fieldset><legend className="mb-2 font-bold">الفرع</legend><div className="flex flex-wrap gap-2">{BRANCHES.map(item => <Chip key={item} active={!customBranchMode && draft.branch === item} onClick={() => { setCustomBranchMode(false); update('branch', item) }}>{item}</Chip>)}<Chip active={customBranchMode} onClick={() => { setCustomBranchMode(true); update('branch', '') }}>فرع جديد</Chip></div>{customBranchMode && <div className="mt-3"><TextField label="اسم الفرع الجديد" value={draft.branch ?? ''} onChange={event => update('branch', event.target.value)} /></div>}</fieldset>
      <TextField label="المنطقة داخل الفرع" value={draft.area} onChange={event => update('area', event.target.value)} />
      <TextField label="المبنى" value={draft.building} onChange={event => update('building', event.target.value)} />
      <TextField label="الدور (اختياري)" value={draft.floor} onChange={event => update('floor', event.target.value)} />
      <div className="space-y-1.5"><label htmlFor="edit-place-access" className="block text-sm font-bold">وصف الوصول</label><textarea id="edit-place-access" rows={3} value={draft.access} onChange={event => update('access', event.target.value)} className="w-full rounded-xl border border-brand-100 bg-white p-3 text-base" /></div>
      <div className="space-y-1.5"><label htmlFor="edit-place-description" className="block text-sm font-bold">وصف إضافي (اختياري)</label><textarea id="edit-place-description" rows={3} value={draft.description} onChange={event => update('description', event.target.value)} className="w-full rounded-xl border border-brand-100 bg-white p-3 text-base" /></div>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      <div className="flex gap-3"><Button full disabled={busy} onClick={() => void save()}>{busy ? 'جارٍ الحفظ…' : 'حفظ وإرسال للمراجعة'}</Button><Link to="/account" className="inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-brand-700 px-5 font-bold text-brand-900">إلغاء</Link></div>
    </Card>
  </div>
}
