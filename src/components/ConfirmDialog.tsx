import { useEffect, useRef } from 'react'
import { Trash2 } from 'lucide-react'

type Props = {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Accessible confirmation for destructive actions: focus starts on "Cancel", Escape closes. */
export default function ConfirmDialog({ open, title, message, confirmLabel, busy, onConfirm, onCancel }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onCancel() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, busy, onCancel])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={() => !busy && onCancel()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" onClick={e => e.stopPropagation()} className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-xl">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-red-50 text-red-700"><Trash2 size={24} aria-hidden="true" /></span>
        <h2 id="confirm-title" className="mt-3 text-lg font-bold">{title}</h2>
        <p id="confirm-message" className="mt-2 text-sm leading-relaxed text-muted">{message}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button ref={cancelRef} type="button" disabled={busy} onClick={onCancel} className="min-h-11 rounded-xl border-2 border-brand-200 font-bold text-brand-900 disabled:opacity-50">إلغاء</button>
          <button type="button" disabled={busy} onClick={onConfirm} className="min-h-11 rounded-xl bg-red-700 font-bold text-white disabled:opacity-50">{busy ? 'جارٍ الحذف…' : confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
