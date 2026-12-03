import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { currentFirebaseUser } from './firebase'

let supabase: SupabaseClient<any> | undefined

export function getSupabase() {
  if (supabase) return supabase

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('تعذر الاتصال بالخدمة. تحقق من إعدادات Supabase ثم أعد تشغيل التطبيق.')
  }

  supabase = createClient<any>(supabaseUrl, supabaseKey, {
    accessToken: async () => currentFirebaseUser()?.getIdToken() ?? null,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  return supabase
}
