import { useCallback, useEffect, useRef, useState } from 'react'
import type { FocusEvent } from 'react'
import { logFrictionEvent } from './database'
import { addTaskErrors, trackAdaptive, trackFriction, trackValidationErrors, type TaskId } from './analytics'

const DWELL_THRESHOLD_MS = 15_000
const FAILED_SUBMISSION_THRESHOLD = 2
function announceAdaptiveChange(message: string) {
  document.dispatchEvent(new CustomEvent('hinkah:adaptive-ux', { detail: { message } }))
}

function fieldKey(target: EventTarget | null): string | null {
  if (!(target instanceof HTMLElement)) return null
  const inputType = target instanceof HTMLInputElement ? target.type : ''
  if (['password', 'hidden', 'submit', 'button', 'file'].includes(inputType)) return null

  const candidate = target.dataset.frictionField || target.getAttribute('name') || target.id
  return candidate && /^[A-Za-z0-9_.:-]{1,80}$/.test(candidate) ? candidate : null
}

export function useAdaptiveUx(taskId: string) {
  const [adaptiveMode, setAdaptiveMode] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const errorCounts = useRef(new Map<string, number>())
  const failedSubmissions = useRef(0)
  const focusedFields = useRef(new Map<string, number>())
  const loggedDwellFields = useRef(new Set<string>())
  const loggedRepeatedErrors = useRef(false)

  const activate = useCallback((event: {
    fieldKey: string
    reason: 'prolonged_dwell' | 'repeated_errors'
    dwellMs?: number
    errorCount: number
  }) => {
    if (!adaptiveMode) {
      setAdaptiveMode(true)
      announceAdaptiveChange('فعّلنا تبسيط النموذج تلقائيًا لتسهيل إكمال المهمة.')
      trackAdaptive('simplified_form', 'auto', true)
      // Friction also raises contrast once per visit; the user can switch it off from the menu.
      document.dispatchEvent(new CustomEvent('hinkah:auto-contrast'))
    }
    trackFriction(taskId, event.reason, event.fieldKey, event.dwellMs ?? null, event.errorCount)
    void logFrictionEvent({ taskId, ...event }).catch(() => undefined)
  }, [adaptiveMode, taskId])

  const onFocusCapture = useCallback((event: FocusEvent<HTMLFormElement>) => {
    const key = fieldKey(event.target)
    if (key) focusedFields.current.set(key, performance.now())
  }, [])

  const onBlurCapture = useCallback((event: FocusEvent<HTMLFormElement>) => {
    const key = fieldKey(event.target)
    const focusedAt = key ? focusedFields.current.get(key) : undefined
    if (!key || focusedAt === undefined) return

    focusedFields.current.delete(key)
    const dwellMs = Math.round(performance.now() - focusedAt)
    if (dwellMs < DWELL_THRESHOLD_MS || loggedDwellFields.current.has(key)) return

    loggedDwellFields.current.add(key)
    activate({ fieldKey: key, reason: 'prolonged_dwell', dwellMs, errorCount: errorCounts.current.get(key) ?? 0 })
  }, [activate])

  const recordValidationErrors = useCallback((fields: string[]) => {
    if (fields.length === 0) return

    failedSubmissions.current += 1
    addTaskErrors(taskId as TaskId, fields.length)
    trackValidationErrors(taskId, fields, failedSubmissions.current)
    let repeatedField: string | undefined
    for (const field of fields) {
      const count = (errorCounts.current.get(field) ?? 0) + 1
      errorCounts.current.set(field, count)
      if (count >= 2) repeatedField = field
    }

    if ((repeatedField || failedSubmissions.current >= FAILED_SUBMISSION_THRESHOLD) && !loggedRepeatedErrors.current) {
      loggedRepeatedErrors.current = true
      const field = repeatedField ?? fields[0]
      activate({ fieldKey: field, reason: 'repeated_errors', errorCount: errorCounts.current.get(field) ?? failedSubmissions.current })
    }
  }, [activate])

  const resetAdaptiveMode = useCallback(() => {
    setAdaptiveMode(false)
  }, [])

  useEffect(() => {
    const resetFocusTracking = () => {
      if (document.visibilityState === 'hidden') focusedFields.current.clear()
    }
    document.addEventListener('visibilitychange', resetFocusTracking)
    return () => {
      document.removeEventListener('visibilitychange', resetFocusTracking)
    }
  }, [])

  return { adaptiveMode, formRef, onFocusCapture, onBlurCapture, recordValidationErrors, resetAdaptiveMode }
}
