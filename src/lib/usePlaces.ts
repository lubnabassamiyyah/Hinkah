import { useEffect, useState } from 'react'
import type { Place } from '../data/places'
import { fetchPlaces, subscribeToRealtimeTables } from './database'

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
    let latestRequest = 0
    const refresh = () => {
      const request = ++latestRequest
      void fetchPlaces()
        .then(rows => {
          if (active && request === latestRequest) {
            setPlaces(rows)
            setError('')
          }
        })
        .catch(reason => {
          if (active && request === latestRequest) setError(placesLoadError(reason))
        })
        .finally(() => { if (active && request === latestRequest) setLoading(false) })
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    refresh()
    const unsubscribe = subscribeToRealtimeTables(['places', 'reviews', 'review_replies'], refresh)
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      active = false
      unsubscribe()
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [])

  return { places, loading, error }
}
