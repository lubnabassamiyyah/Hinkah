import { useEffect, useState } from 'react'
import type { Place } from '../data/places'
import { fetchPlaces } from './database'

function placesLoadError(reason: unknown) {
  const message = reason instanceof Error
    ? reason.message
    : typeof reason === 'object' && reason !== null && 'message' in reason && typeof reason.message === 'string'
      ? reason.message
      : ''

  if (/permission denied|insufficient privilege|unauthorized/i.test(message)) {
    return 'تعذر قراءة الأماكن بسبب صلاحيات Supabase. طبّقي ملف migration ثم أعيدي تحميل الصفحة.'
  }
  if (/does not exist|schema cache|could not find the table/i.test(message)) {
    return 'جداول Supabase غير مهيأة بعد. طبّقي ملف migration ثم أعيدي تحميل الصفحة.'
  }
  return 'تعذر تحميل الأماكن من قاعدة البيانات. تحقق من إعدادات Supabase ثم حاول مجددًا.'
}

export function usePlaces() {
  const [places, setPlaces] = useState<Place[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetchPlaces()
      .then(rows => { if (active) setPlaces(rows) })
      .catch(reason => {
        if (active) setError(placesLoadError(reason))
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return { places, loading, error }
}
