import { Star } from 'lucide-react'
import { LEVEL_LABELS, type LevelId } from '../lib/levels'

const styles: Record<LevelId, string> = {
  contributor: 'bg-brand-100 text-brand-900',
  experienced: 'bg-brand-200 text-brand-900',
  elite: 'bg-brand-900 text-white',
}

export default function LevelBadge({ level, className = '' }: { level: LevelId; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${styles[level]} ${className}`}>
      {level !== 'contributor' && <Star size={14} aria-hidden="true" fill="currentColor" />}
      {LEVEL_LABELS[level]}
    </span>
  )
}
