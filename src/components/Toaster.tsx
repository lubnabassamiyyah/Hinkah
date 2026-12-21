import { useEffect, useState } from 'react'
import { CheckCircle2, Info, AlertCircle } from 'lucide-react'
import type { ToastTone } from '../lib/toast'

type Item = { id: number; message: string; tone: ToastTone }

export default function Toaster() {
  const [items, setItems] = useState<Item[]>([])
  useEffect(() => {
    let next = 0
    function onToast(event: Event) {
      const { message, tone } = (event as CustomEvent<{ message: string; tone: ToastTone }>).detail
      const id = ++next
      setItems(current => [...current.slice(-1), { id, message, tone }])
      window.setTimeout(() => setItems(current => current.filter(item => item.id !== id)), 3500)
    }
    document.addEventListener('hinkah:toast', onToast)
    return () => document.removeEventListener('hinkah:toast', onToast)
  }, [])
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4">
      {items.map(item => {
        const Icon = item.tone === 'success' ? CheckCircle2 : item.tone === 'error' ? AlertCircle : Info
        const color = item.tone === 'success' ? 'bg-emerald-700' : item.tone === 'error' ? 'bg-red-700' : 'bg-brand-900'
        return (
          <div key={item.id} className={`pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl ${color} px-4 py-3 text-sm font-bold text-white shadow-lg`}>
            <Icon size={20} aria-hidden="true" className="shrink-0" />
            <span>{item.message}</span>
          </div>
        )
      })}
    </div>
  )
}
