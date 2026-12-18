import { NavLink, Link, Outlet, useLocation } from 'react-router-dom'
import { Compass, Home, Star, User, Contrast, Menu, X, ShieldCheck, Activity, ClipboardList } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { finishTask, isTaskRunning, screenName, startTask, trackAdaptive, trackScreen, type TaskId } from '../../lib/analytics'
import { getSupabase } from '../../lib/supabase'
import { firebaseAuth } from '../../lib/firebase'
import { onAuthStateChanged } from 'firebase/auth'
import { ensureFirebaseProfileId } from '../../lib/auth'

const navItems = [
  { to: '/', label: 'الرئيسية', icon: Home, end: true },
  { to: '/explore', label: 'استكشاف', icon: Compass, end: false },
  { to: '/rate', label: 'قيّم مكاناً', icon: Star, end: false },
  { to: '/account', label: 'حسابي', icon: User, end: false },
]

export default function AppShell() {
  const [highContrast, setHighContrast] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const location = useLocation()
  const previousScreen = useRef<string | null>(null)

  // Screen views and task timing for the post-launch monitoring dashboard.
  useEffect(() => {
    const path = location.pathname
    const from = previousScreen.current
    previousScreen.current = screenName(path)
    trackScreen(path)

    const stillIn: Record<TaskId, boolean> = {
      find_place: path === '/explore',
      review: path === '/rate',
      place_suggestion: path === '/add-place',
    }
    // Leaving a task screen before finishing counts as a drop-off on that screen.
    for (const task of Object.keys(stillIn) as TaskId[]) {
      if (task === 'find_place') continue
      if (!stillIn[task] && isTaskRunning(task)) finishTask(task, false, from ?? '/')
    }
    if (path.startsWith('/places/')) finishTask('find_place', true)
    else if (path === '/explore') startTask('find_place')
    else if (isTaskRunning('find_place')) finishTask('find_place', false, from ?? '/explore')

    if (path === '/rate' && new URLSearchParams(location.search).has('place')) startTask('review')
    if (path === '/add-place') startTask('place_suggestion')
  }, [location.pathname, location.search])

  useEffect(() => {
    const onLeave = () => (['find_place', 'review', 'place_suggestion'] as TaskId[]).forEach(task => finishTask(task, false))
    window.addEventListener('pagehide', onLeave)
    return () => window.removeEventListener('pagehide', onLeave)
  }, [])

  // Automatic high contrast when the adaptive layer detects friction (once per visit).
  useEffect(() => {
    const onAuto = () => {
      if (document.documentElement.classList.contains('high-contrast') || window.sessionStorage.getItem('hinkah-auto-contrast')) return
      window.sessionStorage.setItem('hinkah-auto-contrast', '1')
      document.documentElement.classList.add('high-contrast')
      setHighContrast(true)
      trackAdaptive('high_contrast', 'auto', true)
    }
    document.addEventListener('hinkah:auto-contrast', onAuto)
    return () => document.removeEventListener('hinkah:auto-contrast', onAuto)
  }, [])

  useEffect(() => {
    const saved = window.localStorage.getItem('hinkah-high-contrast') === 'true'
    setHighContrast(saved)
    document.documentElement.classList.toggle('high-contrast', saved)
  }, [])

  useEffect(() => {
    let active = true
    const unsubscribe = onAuthStateChanged(firebaseAuth, async user => {
      if (!user) {
        if (active) setIsAdmin(false)
        return
      }
      try {
        await ensureFirebaseProfileId(user)
        const { data: admin } = await getSupabase().rpc('is_admin')
        if (active) setIsAdmin(admin === true)
      } catch {
        if (active) setIsAdmin(false)
      }
    })
    return () => { active = false; unsubscribe() }
  }, [])

  function toggleContrast() {
    const next = !highContrast
    document.documentElement.classList.toggle('high-contrast', next)
    window.localStorage.setItem('hinkah-high-contrast', String(next))
    setHighContrast(next)
    trackAdaptive('high_contrast', 'manual', next)
  }

  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="sticky top-0 z-20 bg-brand-50/90 px-4 pt-3 backdrop-blur">
        <div className="relative mx-auto flex h-[60px] w-full max-w-5xl items-center justify-between rounded-[18px] border border-brand-100 bg-white px-3">
          <div className="flex items-center gap-2">
            <button type="button" aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'} aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)} className="flex size-11 items-center justify-center rounded-xl text-brand-700 hover:bg-brand-50">
              {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            </button>
            <Link to="/account#favorites" aria-label="فتح المفضلة" className="flex size-11 items-center justify-center rounded-xl border border-brand-200 bg-brand-50 text-brand-900">
              <Star size={17} fill="currentColor" aria-hidden="true" />
            </Link>
          </div>
          <Link to="/" className="text-[26px] font-extrabold leading-none text-brand-900" aria-label="حنكة - الرئيسية">حنكة</Link>
          {menuOpen && <div className="absolute left-0 top-[66px] z-30 w-64 rounded-2xl border border-brand-100 bg-white p-2 shadow-xl" role="menu" aria-label="القائمة">
            <Link role="menuitem" onClick={() => setMenuOpen(false)} to="/add-place" className="block rounded-xl px-4 py-3 font-semibold hover:bg-brand-50">اقترح مكانًا جديدًا</Link>
            <Link role="menuitem" onClick={() => setMenuOpen(false)} to="/login" className="block rounded-xl px-4 py-3 font-semibold hover:bg-brand-50">تسجيل الدخول</Link>
            <Link role="menuitem" onClick={() => setMenuOpen(false)} to="/register" className="block rounded-xl px-4 py-3 font-semibold hover:bg-brand-50">إنشاء حساب</Link>
            <Link role="menuitem" onClick={() => setMenuOpen(false)} to="/sus" className="flex items-center gap-2 rounded-xl px-4 py-3 font-semibold hover:bg-brand-50"><ClipboardList size={18} aria-hidden="true" />استبيان سهولة الاستخدام</Link>
            <Link role="menuitem" onClick={() => setMenuOpen(false)} to="/monitoring" className="flex items-center gap-2 rounded-xl px-4 py-3 font-semibold hover:bg-brand-50"><Activity size={18} aria-hidden="true" />لوحة المراقبة</Link>
            {isAdmin && <Link role="menuitem" onClick={() => setMenuOpen(false)} to="/admin" className="flex items-center gap-2 rounded-xl px-4 py-3 font-semibold hover:bg-brand-50"><ShieldCheck size={18} aria-hidden="true" />لوحة المشرفة · مراجعة الأماكن</Link>}
            <button role="menuitem" type="button" onClick={toggleContrast} aria-pressed={highContrast} className="flex w-full items-center gap-2 rounded-xl px-4 py-3 text-right font-semibold hover:bg-brand-50">
              <Contrast size={18} aria-hidden="true" /> {highContrast ? 'التباين العادي' : 'تباين أعلى'}
            </button>
          </div>}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 md:px-8">
        <Outlet />
      </main>

      <nav aria-label="التنقل الرئيسي" className="fixed inset-x-0 bottom-0 z-20 px-4 pb-3">
        <ul className="mx-auto grid h-[58px] max-w-5xl grid-cols-4 items-center rounded-[18px] border border-brand-100 bg-white px-1 py-2 shadow-sm sm:px-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="min-w-0">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-center text-[11px] leading-tight font-semibold sm:text-xs ${isActive ? 'bg-brand-100 font-bold text-brand-900' : 'text-muted hover:bg-brand-50'}`
                }
              >
                <Icon size={22} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
