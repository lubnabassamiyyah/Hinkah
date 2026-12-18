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
    throw new Error('تعذر بدء جلسة الزائر. حاول مرة أخرى أو سجّل الدخول.')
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
