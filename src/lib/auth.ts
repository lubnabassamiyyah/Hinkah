import { currentFirebaseUser } from './firebase'
import { getSupabase } from './supabase'

export async function ensureFirebaseProfileId(user = currentFirebaseUser()): Promise<string> {
  if (!user) throw new Error('سجّل الدخول أولاً للمتابعة.')
  await user.reload()
  if (!user.emailVerified) throw new Error('أكد بريدك الإلكتروني من رسالة التفعيل ثم سجّل الدخول مجددًا.')
  const { data, error } = await getSupabase().rpc('ensure_firebase_profile', {
    p_full_name: user.displayName ?? '',
  })
  if (error) throw error
  if (typeof data !== 'string') throw new Error('تعذر ربط ملف الحساب. حاول تسجيل الدخول مجددًا.')
  return data
}

