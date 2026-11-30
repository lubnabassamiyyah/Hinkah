export type LevelId = 'contributor' | 'experienced' | 'elite'

/**
 * حدود المستويات قابلة للضبط.
 * قيم مؤقتة (placeholder) لحين ربط بيانات الإعجابات الحقيقية بعد Firebase.
 */
export const LEVEL_RULES = {
  experienced: { minLikes: 100 },
  elite: { minLikes: 500 },
} as const

export const LEVEL_LABELS: Record<LevelId, string> = {
  contributor: 'مشارك',
  experienced: 'محنّك',
  elite: 'محنّك النخبة',
}

export function getLevel(likes: number): LevelId {
  if (likes >= LEVEL_RULES.elite.minLikes) return 'elite'
  if (likes >= LEVEL_RULES.experienced.minLikes) return 'experienced'
  return 'contributor'
}

export function getNextLevel(likes: number): { level: LevelId; remaining: number } | null {
  const current = getLevel(likes)
  if (current === 'elite') return null
  if (current === 'contributor') {
    return { level: 'experienced', remaining: LEVEL_RULES.experienced.minLikes - likes }
  }
  return { level: 'elite', remaining: LEVEL_RULES.elite.minLikes - likes }
}
