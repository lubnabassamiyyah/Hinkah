import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { firestore } from './firebase'

/**
 * Privacy-minimised UX telemetry written to Cloud Firestore.
 *
 * Collections (see firestore.rules for the exact schema):
 *   uxEvents    screen views, validation errors, hesitation (dwell) and adaptive-UI triggers
 *   taskRuns    one document per finished or abandoned task: duration, errors, success
 *   feedback    in-app ease rating (1–5) and sentiment after a task
 *   susResponses  System Usability Scale answers and the computed score
 *
 * Never stored: names, e-mail addresses, user ids, typed text, passwords or review content.
 * A random per-tab session code links the events of one visit.
 */

export type TaskId = 'find_place' | 'review' | 'place_suggestion'
export type AdaptiveMode = 'high_contrast' | 'simplified_form'
export type Sentiment = 'positive' | 'neutral' | 'negative'

const SESSION_KEY = 'hinkah-ux-session'
const TASK_KEY = 'hinkah-task-start:'

export function sessionCode(): string {
  let id = window.sessionStorage.getItem(SESSION_KEY)
  if (!id) {
    id = window.crypto.randomUUID().slice(0, 12)
    window.sessionStorage.setItem(SESSION_KEY, id)
  }
  return id
}

/** Normalised route name, e.g. /places/:id, so different places count as one screen. */
export function screenName(pathname = window.location.pathname): string {
  if (pathname.startsWith('/places/')) return '/places/:id'
  if (pathname.startsWith('/edit-place/')) return '/edit-place/:id'
  return pathname.slice(0, 40) || '/'
}

async function write(name: string, data: Record<string, unknown>) {
  try {
    await addDoc(collection(firestore, name), { ...data, sessionId: sessionCode(), createdAt: serverTimestamp() })
  } catch {
    // Telemetry must never break the interface.
  }
}

export function trackScreen(pathname: string) {
  void write('uxEvents', { type: 'screen_view', screen: screenName(pathname) })
}

export function trackValidationErrors(taskId: string, fields: string[], errorCount: number) {
  void write('uxEvents', { type: 'validation_error', screen: screenName(), taskId, fieldKey: fields.slice(0, 3).join(',').slice(0, 80), errorCount })
}

export function trackFriction(taskId: string, reason: 'prolonged_dwell' | 'repeated_errors', fieldKey: string, dwellMs: number | null, errorCount: number) {
  void write('uxEvents', { type: 'friction', screen: screenName(), taskId, reason, fieldKey: fieldKey.slice(0, 80), dwellMs, errorCount })
}

export function trackAdaptive(mode: AdaptiveMode, trigger: 'auto' | 'manual', enabled: boolean) {
  void write('uxEvents', { type: 'adaptive', screen: screenName(), mode, trigger, enabled })
}

// ——— Task runs ———

type TaskStart = { at: number; errors: number }

function readStart(taskId: TaskId): TaskStart | null {
  try {
    const raw = window.sessionStorage.getItem(TASK_KEY + taskId)
    return raw ? (JSON.parse(raw) as TaskStart) : null
  } catch {
    return null
  }
}

/** Starts the clock for a task unless one is already running in this tab. */
export function startTask(taskId: TaskId) {
  if (readStart(taskId)) return
  window.sessionStorage.setItem(TASK_KEY + taskId, JSON.stringify({ at: Date.now(), errors: 0 }))
}

export function addTaskErrors(taskId: TaskId, count = 1) {
  const start = readStart(taskId)
  if (!start) return
  window.sessionStorage.setItem(TASK_KEY + taskId, JSON.stringify({ ...start, errors: start.errors + count }))
}

export function isTaskRunning(taskId: TaskId): boolean {
  return readStart(taskId) !== null
}

/** Ends a running task and stores its outcome. Returns false if no task was running. */
export function finishTask(taskId: TaskId, success: boolean, exitScreen = screenName()): boolean {
  const start = readStart(taskId)
  if (!start) return false
  window.sessionStorage.removeItem(TASK_KEY + taskId)
  const durationMs = Math.min(Date.now() - start.at, 60 * 60 * 1000)
  void write('taskRuns', { taskId, success, durationMs, errors: start.errors, exitScreen })
  return true
}

// ——— Feedback and SUS ———

export function submitFeedback(taskId: TaskId, ease: number, sentiment: Sentiment) {
  return write('feedback', { taskId, ease, sentiment })
}

/** Standard SUS scoring: odd items (r − 1), even items (5 − r), sum × 2.5. */
export function susScore(answers: number[]): number {
  return answers.reduce((sum, r, i) => sum + (i % 2 === 0 ? r - 1 : 5 - r), 0) * 2.5
}

export function submitSus(answers: number[], participant: string) {
  return write('susResponses', { answers, score: susScore(answers), participant: participant.slice(0, 12) })
}

