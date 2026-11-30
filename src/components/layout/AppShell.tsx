import { NavLink, Link, Outlet } from 'react-router-dom'
import { Compass, Home, Plus, Star, User, Contrast } from 'lucide-react'
import { useEffect, useState } from 'react'

const navItems = [
  { to: '/', label: 'الرئيسية', icon: Home, end: true },
  { to: '/explore', label: 'استكشاف', icon: Compass, end: false },
  { to: '/rate', label: 'قيّم مكاناً', icon: Star, end: false },
  { to: '/add-place', label: 'إضافة مكان', icon: Plus, end: false },
  { to: '/account', label: 'حسابي', icon: User, end: false },
]

export default function AppShell() {
  const [highContrast, setHighContrast] = useState(false)

  useEffect(() => {
    const saved = window.localStorage.getItem('hinkah-high-contrast') === 'true'
    setHighContrast(saved)
    document.documentElement.classList.toggle('high-contrast', saved)
  }, [])

  function toggleContrast() {
    setHighContrast(current => {
      const next = !current
      document.documentElement.classList.toggle('high-contrast', next)
      window.localStorage.setItem('hinkah-high-contrast', String(next))
      return next
    })
  }

  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="sticky top-0 z-20 border-b border-brand-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
          <Link to="/" className="text-2xl font-extrabold text-brand-900" aria-label="حنكة - الرئيسية">حنكة</Link>
          <div className="flex items-center gap-2"><button type="button" onClick={toggleContrast} aria-pressed={highContrast} className="flex min-h-11 items-center gap-2 rounded-xl border border-brand-100 px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50" title="تبديل التباين العالي"><Contrast size={18} aria-hidden="true" /><span className="hidden sm:inline">{highContrast ? 'التباين العادي' : 'تباين أعلى'}</span></button><Link to="/login" className="text-sm font-semibold text-brand-600">تسجيل الدخول</Link></div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 md:px-8">
        <Outlet />
      </main>

      <nav aria-label="التنقل الرئيسي" className="fixed inset-x-0 bottom-0 z-20 border-t border-brand-100 bg-white">
        <ul className="mx-auto grid max-w-5xl grid-cols-5 px-1 py-2 sm:px-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="min-w-0">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-center text-[11px] leading-tight font-semibold sm:text-xs ${isActive ? 'text-brand-700' : 'text-muted'}`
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
