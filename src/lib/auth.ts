import { signInAnonymously, type User } from 'firebase/auth'
import { authPersistenceReady, currentFirebaseUser, firebaseAuth } from './firebase'
import { getSupabase } from './supabase'

/**
 * Returns the signed-in Firebase user, or quietly starts a guest session
 * (Firebase Anonymous Auth) so students can rate and suggest places without an account.
 * A guest who later registers keeps their contributions (see AuthPages: linkWithCredential).
 */
export async function sessionUser(): Promise<User> {
  await authPersistenceReady
  await firebaseAuth.authStateReady()
  const existing = currentFirebaseUser()
  if (existing) return existing
  try {
    const credential = await signInAnonymously(firebaseAuth)
    return credential.user
  } catch {
    throw new Error('هذه الخطوة تحتاج تسجيل الدخول. يمكنك تقييم الأماكن بدون حساب.')
  }
}

export async function ensureFirebaseProfileId(user: User | null = currentFirebaseUser()): Promise<string> {
  if (!user) throw new Error('افتح الصفحة من جديد ثم حاول مرة أخرى.')
  const { data, error } = await getSupabase().rpc('ensure_firebase_profile', {
    p_full_name: user.displayName ?? '',
  })
  if (error) throw error
  if (typeof data !== 'string') throw new Error('تعذر ربط الجلسة. حاول مرة أخرى.')
  return data
}

/** While a guest, asks for a one-time code that lets the next signed-in account take over the guest's contributions. */
export async function guestClaimCode(): Promise<string | null> {
  const user = currentFirebaseUser()
  if (!user?.isAnonymous) return null
  try {
    await ensureFirebaseProfileId(user)
    const { data } = await getSupabase().rpc('create_guest_claim')
    return typeof data === 'string' ? data : null
  } catch {
    return null
  }
}

export async function claimGuestContributions(code: string): Promise<void> {
  try {
    await getSupabase().rpc('claim_guest_contributions', { p_code: code })
  } catch {
    // Signing in must still succeed if the move fails.
  }
}

// ——— Device guest key (works without Firebase Anonymous Auth) ———
const GUEST_KEY = 'hinkah-guest-key'
const GUEST_USED = 'hinkah-guest-used'

export function guestKey(): string {
  let key = window.localStorage.getItem(GUEST_KEY)
  if (!key) {
    key = window.crypto.randomUUID()
    window.localStorage.setItem(GUEST_KEY, key)
  }
  return key
}

export function markGuestUsed() {
  window.localStorage.setItem(GUEST_USED, '1')
}

/** After sign-in or registration: moves this device's guest reviews into the account. */
export async function claimDeviceGuest(): Promise<void> {
  const key = window.localStorage.getItem(GUEST_KEY)
  if (!key || !window.localStorage.getItem(GUEST_USED)) return
  try {
    const { error } = await getSupabase().rpc('claim_guest_key', { p_guest_key: key })
    if (!error) {
      window.localStorage.removeItem(GUEST_KEY)
      window.localStorage.removeItem(GUEST_USED)
    }
  } catch {
    // Signing in must still succeed if the move fails; it is retried next sign-in.
  }
}
