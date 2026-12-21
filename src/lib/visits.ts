// Context-aware: remembers which places this student opens on this device (localStorage only, never sent).
const KEY = 'hinkah:visits'
type Visit = { count: number; last: number }

function read(): Record<string, Visit> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Visit> } catch { return {} }
}

export function recordVisit(placeId: string) {
  if (!placeId) return
  const all = read()
  const prev = all[placeId] ?? { count: 0, last: 0 }
  all[placeId] = { count: prev.count + 1, last: Date.now() }
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* storage full or blocked */ }
}

/** Places opened at least twice, most visited first (ties: most recent). */
export function frequentPlaceIds(limit = 3): string[] {
  return Object.entries(read())
    .filter(([, v]) => v.count >= 2)
    .sort((a, b) => b[1].count - a[1].count || b[1].last - a[1].last)
    .slice(0, limit)
    .map(([id]) => id)
}

export function visitCount(placeId: string): number {
  return read()[placeId]?.count ?? 0
}

export function clearVisits() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
}
