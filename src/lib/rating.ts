export const MIN_RATINGS_TO_SHOW = 3

/** يُعرض المتوسط للعامة فقط بعد حد أدنى من التقييمات */
export function publicRating(avg: number | null, count: number): number | null {
  return avg !== null && count >= MIN_RATINGS_TO_SHOW ? avg : null
}

export function formatRating(value: number | null): string {
  return value === null ? '—' : value.toFixed(1)
}

export type RatingTone = 'excellent' | 'good' | 'average' | 'poor'

export function ratingTone(value: number): RatingTone {
  if (value >= 4) return 'excellent'
  if (value >= 3.25) return 'good'
  if (value >= 2.5) return 'average'
  return 'poor'
}

export const toneClasses: Record<RatingTone, string> = {
  excellent: 'bg-emerald-100 text-emerald-800',
  good: 'bg-lime-100 text-lime-800',
  average: 'bg-amber-100 text-amber-800',
  poor: 'bg-red-100 text-red-800',
}
