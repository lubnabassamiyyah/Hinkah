import { getSupabase } from './supabase'
import { currentFirebaseUser } from './firebase'
import { ensureFirebaseProfileId, guestKey, markGuestUsed, sessionUser } from './auth'
import type { Category, Place, Review } from '../data/places'

type Relation<T> = T | T[] | null

type PlaceRow = {
  id: string
  name: string
  description: string | null
  building: string | null
  floor: string | null
  location_details: string | null
  directions: string | null
  image_path: string | null
  category: Relation<{ name: string }>
  campus: Relation<{ name: string }>
}

type ReviewRow = {
  id: string
  place_id: string
  rating: number
  content: string
  tags: string[] | null
  created_at: string
  profiles: Relation<{ full_name: string | null }>
}

type ReplyRow = {
  id: string
  review_id: string
  content: string
  created_at: string
  profiles: Relation<{ full_name: string | null }>
}

type VoteSummaryRow = {
  target_type: 'review' | 'reply'
  target_id: string
  likes: number
  dislikes: number
  my_vote: -1 | 1 | null
}

function relationValue<T>(value: Relation<T>): T | null {
  return Array.isArray(value) ? value[0] ?? null : value
}

function categoryLabel(name: string | undefined): Category {
  const normalized = (name ?? '').toLowerCase()
  if (normalized.includes('cafe')) return 'مقهى'
  if (normalized.includes('restaurant')) return 'مطعم'
  return 'خدمات جامعية'
}

function locationParts(row: PlaceRow) {
  const [rawBranch, ...area] = (row.location_details ?? '').split(' · ')
  // Older rows used a misspelled branch name; show the correct campus name.
  const branch = (rawBranch || relationValue(row.campus)?.name || 'الجامعة').replace('العبادية', 'العابدية')
  return {
    branch,
    access: row.directions || area.join(' · ') || row.location_details || '',
  }
}

function displayDate(value: string) {
  return new Intl.DateTimeFormat('ar-SA', { dateStyle: 'medium' }).format(new Date(value))
}

export async function fetchPlaces(): Promise<Place[]> {
  const client = getSupabase()
  const user = currentFirebaseUser()
  const profileId = user ? await ensureFirebaseProfileId(user) : null
  const [{ data: placeRows, error: placeError }, { data: reviewRows, error: reviewError }, { data: replyRows, error: replyError }, { data: voteRows, error: voteError }] = await Promise.all([
    client.from('places')
      .select('id,name,description,building,floor,location_details,directions,image_path,category:place_categories(name),campus:campuses(name)')
      .eq('status', 'approved').eq('is_hidden', false).order('name'),
    client.from('reviews')
      .select('id,place_id,rating,content,tags,created_at,profiles(full_name)')
      .eq('is_hidden', false).order('created_at', { ascending: false }),
    client.from('review_replies')
      .select('id,review_id,content,created_at,profiles!review_replies_user_id_fkey(full_name)')
      .eq('is_hidden', false).order('created_at'),
    client.rpc('get_public_vote_summary'),
  ])
  if (placeError) throw placeError
  if (reviewError) throw reviewError
  if (replyError) throw replyError
  if (voteError) throw voteError

  const votesByTarget = new Map<string, VoteSummaryRow>()
  for (const vote of (voteRows ?? []) as VoteSummaryRow[]) {
    votesByTarget.set(`${vote.target_type}:${vote.target_id}`, vote)
  }

  const ownReviewIds = new Set<string>()
  if (profileId) {
    const { data: ownReviews, error: ownReviewsError } = await client.from('reviews').select('id').eq('user_id', profileId)
    if (ownReviewsError) throw ownReviewsError
    for (const review of ownReviews ?? []) ownReviewIds.add(review.id)
  }

  const repliesByReview = new Map<string, ReplyRow[]>()
  for (const row of (replyRows ?? []) as ReplyRow[]) {
    repliesByReview.set(row.review_id, [...(repliesByReview.get(row.review_id) ?? []), row])
  }

  const reviewsByPlace = new Map<string, ReviewRow[]>()
  for (const row of (reviewRows ?? []) as ReviewRow[]) {
    reviewsByPlace.set(row.place_id, [...(reviewsByPlace.get(row.place_id) ?? []), row])
  }

  return Promise.all(((placeRows ?? []) as PlaceRow[]).map(async row => {
    let imageUrl: string | undefined
    if (row.image_path) {
      const { data } = await client.storage.from('place-images').createSignedUrl(row.image_path, 60 * 60 * 24)
      imageUrl = data?.signedUrl
    }
    const reviews: Review[] = (reviewsByPlace.get(row.id) ?? []).map(review => ({
      id: review.id,
      own: ownReviewIds.has(review.id),
      author: relationValue(review.profiles)?.full_name || 'عضو حنكة',
      overall: review.rating,
      tags: review.tags ?? [],
      text: review.content,
      date: displayDate(review.created_at),
      helpful: votesByTarget.get(`review:${review.id}`)?.likes ?? 0,
      unhelpful: votesByTarget.get(`review:${review.id}`)?.dislikes ?? 0,
      myVote: voteLabel(votesByTarget.get(`review:${review.id}`)?.my_vote),
      replies: (repliesByReview.get(review.id) ?? []).map(reply => ({
        id: reply.id,
        author: relationValue(reply.profiles)?.full_name || 'عضو حنكة',
        date: displayDate(reply.created_at),
        text: reply.content,
        likes: votesByTarget.get(`reply:${reply.id}`)?.likes ?? 0,
        dislikes: votesByTarget.get(`reply:${reply.id}`)?.dislikes ?? 0,
        myVote: voteLabel(votesByTarget.get(`reply:${reply.id}`)?.my_vote),
      })),
    }))
    const location = locationParts(row)
    return {
      id: row.id,
      name: row.name,
      category: categoryLabel(relationValue(row.category)?.name),
      branch: location.branch as Place['branch'],
      imageUrl,
      building: [row.building, row.floor].filter(Boolean).join('، '),
      access: location.access,
      priceLevel: 1,
      description: row.description ?? '',
      ratingCount: reviews.length,
      avgRating: reviews.length ? reviews.reduce((sum, review) => sum + review.overall, 0) / reviews.length : null,
      reviews,
    }
  }))
}

function voteLabel(vote: number | null | undefined): 'like' | 'dislike' | null {
  return vote === 1 ? 'like' : vote === -1 ? 'dislike' : null
}

export function subscribeToRealtimeTables(tables: string[], onChange: () => void) {
  const client = getSupabase()
  const channel = client.channel(`hinkah-live-${crypto.randomUUID()}`)
  for (const table of tables) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, onChange)
  }
  channel.subscribe()
  return () => { void client.removeChannel(channel) }
}

export async function setReviewVote(target: 'review' | 'reply', id: string, vote: -1 | 0 | 1) {
  await ensureFirebaseProfileId(await sessionUser())
  const { error } = await getSupabase().rpc(target === 'review' ? 'cast_review_vote' : 'cast_reply_vote',
    target === 'review' ? { p_review_id: id, p_vote: vote } : { p_reply_id: id, p_vote: vote })
  if (error) throw error
}

export async function submitReview(input: { placeId: string; overall: number; tags: string[]; body: string }) {
  const client = getSupabase()
  const user = currentFirebaseUser()
  if (!user) {
    // Guest review: stored under this device's private guest key, moved to the account on sign-in.
    const { error } = await client.rpc('submit_guest_review', {
      p_guest_key: guestKey(), p_place_id: input.placeId, p_rating: input.overall, p_content: input.body.trim(), p_tags: input.tags,
    })
    if (error) throw error
    markGuestUsed()
    return
  }
  const profileId = await ensureFirebaseProfileId(user)

  const { error } = await client.from('reviews').insert({
    place_id: input.placeId,
    user_id: profileId,
    rating: input.overall,
    content: input.body.trim(),
    tags: input.tags,
    is_hidden: false,
  })
  if (error) throw error
}

export async function deleteOwnReview(reviewId: string) {
  const client = getSupabase()
  const user = currentFirebaseUser()
  if (!user) throw new Error('سجّل الدخول لحذف تقييمك.')
  const profileId = await ensureFirebaseProfileId(user)
  const { data, error } = await client.from('reviews').delete().eq('id', reviewId).eq('user_id', profileId).select('id').maybeSingle()
  if (error) throw error
  if (!data) throw new Error('لم يُحذف التقييم. تأكد أنه تابع لحسابك ثم حاول مجددًا.')
}

export async function deleteOwnPlace(placeId: string) {
  const client = getSupabase()
  const user = currentFirebaseUser()
  if (!user) throw new Error('سجّل الدخول لإدارة اقتراحاتك.')
  const profileId = await ensureFirebaseProfileId(user)
  const { data: place, error: readError } = await client.from('places').select('id,status,image_path').eq('id', placeId).eq('submitted_by', profileId).maybeSingle()
  if (readError) throw readError
  if (!place) throw new Error('لم يُعثر على المكان ضمن اقتراحات حسابك.')

  const result = place.status === 'approved'
    ? await client.from('places').update({ status: 'archived', is_hidden: true }).eq('id', placeId).eq('submitted_by', profileId).select('id').maybeSingle()
    : await client.from('places').delete().eq('id', placeId).eq('submitted_by', profileId).in('status', ['pending', 'rejected']).select('id').maybeSingle()
  if (result.error) throw result.error
  if (!result.data) throw new Error('تعذر حذف المكان. حدّث الصفحة وحاول مجددًا.')
  if (place.status !== 'approved' && place.image_path) {
    await client.storage.from('place-images').remove([place.image_path])
  }
}

export async function updateOwnSuggestion(input: {
  id: string
  name: string
  category: Category
  branch: Place['branch']
  area: string
  building: string
  floor: string
  access: string
  description: string
}) {
  const client = getSupabase()
  const user = currentFirebaseUser()
  if (!user) throw new Error('سجّل الدخول لتعديل اقتراح المكان.')
  const profileId = await ensureFirebaseProfileId(user)
  const categoryName = input.category === 'مقهى' ? 'Cafes' : input.category === 'مطعم' ? 'Restaurants' : 'Facilities'
  const [{ data: category, error: categoryError }, { data: campus, error: campusError }] = await Promise.all([
    client.from('place_categories').select('id').eq('name', categoryName).eq('is_active', true).maybeSingle(),
    client.from('campuses').select('id').eq('is_active', true).order('name').limit(1).maybeSingle(),
  ])
  if (categoryError) throw categoryError
  if (campusError) throw campusError
  if (!category) throw new Error('التصنيف المحدد غير متاح حاليًا.')
  if (!campus) throw new Error('الفرع المحدد غير متاح حاليًا.')
  const { data, error } = await client.from('places').update({
    name: input.name.trim(),
    description: input.description.trim(),
    category_id: category.id,
    campus_id: campus.id,
    building: input.building.trim(),
    floor: input.floor.trim() || null,
    location_details: `${input.branch} · ${input.area.trim()}`,
    directions: input.access.trim(),
    status: 'pending',
    is_hidden: false,
  }).eq('id', input.id).eq('submitted_by', profileId).select('id').maybeSingle()
  if (error) throw error
  if (!data) throw new Error('تعذر حفظ التعديل. تحقق أن المكان تابع لحسابك ثم حاول مجددًا.')
}

export async function submitSuggestion(input: {
  name: string
  category: Category
  branch: Place['branch']
  area: string
  building: string
  floor: string
  access: string
  description: string
  image?: File | null
}) {
  const client = getSupabase()
  const user = await sessionUser()
  const profileId = await ensureFirebaseProfileId(user)

  const categoryName = input.category === 'مقهى' ? 'Cafes' : input.category === 'مطعم' ? 'Restaurants' : 'Facilities'
  const [{ data: category, error: categoryError }, { data: campus, error: campusError }] = await Promise.all([
    client.from('place_categories').select('id').eq('name', categoryName).eq('is_active', true).maybeSingle(),
    client.from('campuses').select('id').eq('is_active', true).order('name').limit(1).maybeSingle(),
  ])
  if (categoryError) throw categoryError
  if (campusError) throw campusError
  if (!category) throw new Error('التصنيف المحدد غير متاح حاليًا.')
  if (!campus) throw new Error('لا يوجد فرع جامعي نشط في قاعدة البيانات.')

  let uploadedImagePath: string | null = null
  let imageUrl: string | null = null
  if (input.image) {
    const extensionByType: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
    const extension = extensionByType[input.image.type]
    if (!extension || input.image.size > 5 * 1024 * 1024) throw new Error('اختر صورة JPG أو PNG أو WebP لا يتجاوز حجمها 5 ميجابايت.')
    const path = `${user.uid}/${crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await client.storage.from('place-images').upload(path, input.image, {
      contentType: input.image.type,
      upsert: false,
    })
    if (uploadError) throw uploadError
    uploadedImagePath = path
    imageUrl = path
  }

  const { error } = await client.from('places').insert({
    name: input.name,
    description: input.description,
    category_id: category.id,
    campus_id: campus.id,
    building: input.building,
    floor: input.floor || null,
    location_details: `${input.branch} · ${input.area}`,
    directions: input.access,
    image_path: imageUrl,
    submitted_by: profileId,
    status: 'pending',
  })
  if (error) {
    if (uploadedImagePath) await client.storage.from('place-images').remove([uploadedImagePath]).catch(() => undefined)
    throw error
  }
}

export async function logFrictionEvent(input: {
  taskId: string
  fieldKey: string
  reason: 'prolonged_dwell' | 'repeated_errors'
  dwellMs?: number
  errorCount: number
}) {
  const client = getSupabase()
  const sessionIdKey = 'hinkah-friction-session'
  let sessionId = window.sessionStorage.getItem(sessionIdKey)
  if (!sessionId) {
    sessionId = window.crypto.randomUUID()
    window.sessionStorage.setItem(sessionIdKey, sessionId)
  }

  const { error } = await client.from('ux_friction_logs').insert({
    session_id: sessionId,
    task_id: input.taskId,
    field_key: input.fieldKey,
    reason: input.reason,
    dwell_ms: input.dwellMs ?? null,
    error_count: input.errorCount,
  })
  if (error) throw error
}

export async function submitReply(reviewId: string, body: string) {
  const client = getSupabase()
  const user = await sessionUser()
  const profileId = await ensureFirebaseProfileId(user)
  const { error } = await client.from('review_replies').insert({ review_id: reviewId, user_id: profileId, content: body.trim(), is_hidden: false })
  if (error) throw error
}

async function submitReport(targetType: 'review' | 'reply', targetId: string, reason: string) {
  const client = getSupabase()
  const user = await sessionUser()
  const profileId = await ensureFirebaseProfileId(user)
  const { error } = await client.from('reports').insert({
    reporter_id: profileId,
    target_type: targetType,
    [targetType === 'review' ? 'review_id' : 'reply_id']: targetId,
    reason: 'other',
    details: reason,
  })
  if (error) throw error
}

export function reportReview(reviewId: string, reason = 'محتوى يحتاج إلى مراجعة') {
  return submitReport('review', reviewId, reason)
}

export function reportReply(replyId: string, reason = 'محتوى يحتاج إلى مراجعة') {
  return submitReport('reply', replyId, reason)
}

export async function getFavoriteState(placeId: string) {
  const client = getSupabase()
  const user = currentFirebaseUser()
  if (!user) return false
  const profileId = await ensureFirebaseProfileId(user)
  const { data, error } = await client.from('saved_places').select('place_id').eq('user_id', profileId).eq('place_id', placeId).maybeSingle()
  if (error) throw error
  return Boolean(data)
}

export async function setFavorite(placeId: string, favorite: boolean) {
  const client = getSupabase()
  const user = await sessionUser()
  const profileId = await ensureFirebaseProfileId(user)
  const result = favorite
    ? await client.from('saved_places').insert({ user_id: profileId, place_id: placeId })
    : await client.from('saved_places').delete().eq('user_id', profileId).eq('place_id', placeId)
  if (result.error && !(favorite && result.error.code === '23505')) throw result.error
}
