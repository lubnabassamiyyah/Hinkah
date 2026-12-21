export type ToastTone = 'success' | 'info' | 'error'

/** Shows a short visible confirmation (and announces it to screen readers). */
export function toast(message: string, tone: ToastTone = 'success') {
  document.dispatchEvent(new CustomEvent('hinkah:toast', { detail: { message, tone } }))
}
