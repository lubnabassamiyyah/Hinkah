import { useState } from 'react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Eye, EyeOff, Star } from 'lucide-react'
import type { Place } from './data/places'
import { formatRating, publicRating, ratingTone, toneClasses } from './lib/rating'

function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}

type Variant = 'primary' | 'secondary' | 'ghost'

export function buttonClass(variant: Variant = 'primary', full = false) {
  return cx(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-base font-bold transition disabled:cursor-not-allowed disabled:opacity-50',
    variant === 'primary' && 'bg-brand-900 text-white hover:bg-brand-700',
    variant === 'secondary' && 'border-2 border-brand-700 bg-white text-brand-900 hover:bg-brand-50',
    variant === 'ghost' && 'text-brand-700 hover:bg-brand-50',
    full && 'w-full',
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; full?: boolean }

export function Button({ variant, full, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cx(buttonClass(variant, full), className)} {...props} />
}

export function LinkButton({ to, variant, full, children }: { to: string; variant?: Variant; full?: boolean; children: ReactNode }) {
  return <Link to={to} className={buttonClass(variant, full)}>{children}</Link>
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-2xl border border-brand-100 bg-white p-4 shadow-sm', className)}>{children}</section>
}

export function Chip({ active, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cx(
        'min-h-11 rounded-full border px-4 text-sm font-semibold transition',
        active ? 'border-brand-900 bg-brand-900 text-white' : 'border-brand-200 bg-white text-brand-900 hover:bg-brand-50',
        className,
      )}
      {...props}
    />
  )
}

export function RatingBadge({ value, count }: { value: number | null; count: number }) {
  if (count === 0) {
    return <span className="rounded-full bg-neutral-100 px-3 py-1 text-sm font-semibold text-muted">لا تقييمات بعد</span>
  }
  const shown = publicRating(value, count)
  if (shown === null) {
    return <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">بانتظار تقييمات كافية</span>
  }
  return (
    <span className={cx('rounded-full px-3 py-1 text-sm font-bold', toneClasses[ratingTone(shown)])} aria-label={`التقييم ${formatRating(shown)} من 5`}>
      {formatRating(shown)}/5
    </span>
  )
}

export function PlaceCard({ place }: { place: Place }) {
  return (
    <Link
      to={`/places/${place.id}`}
      className="block rounded-2xl border border-brand-100 bg-white p-4 shadow-sm transition hover:border-brand-400 hover:shadow-md"
    >
      {place.imageUrl && <img src={place.imageUrl} alt="" loading="lazy" className="mb-3 h-40 w-full rounded-xl object-cover" />}
      <div className="flex items-start gap-3">
        <div className="flex shrink-0 flex-col items-start gap-2">
          <RatingBadge value={place.avgRating} count={place.ratingCount} />
          <div className="flex size-[60px] items-center justify-center rounded-xl bg-brand-200 text-brand-600"><Star size={25} fill="currentColor" aria-hidden="true" /></div>
        </div>
        <div className="min-w-0 flex-1 text-end">
          <h3 className="text-lg font-bold text-ink">{place.name}</h3>
          <p className="mt-2 text-sm text-muted">{place.ratingCount ? `${place.ratingCount} تقييم` : 'بانتظار تقييمات المجتمع'}</p>
          <p className="mt-2 text-sm text-muted">{place.category} • {place.branch} • {place.building}</p>
        </div>
      </div>
    </Link>
  )
}

export function PageHeader({ title, subtitle, backTo }: { title: string; subtitle?: string; backTo?: string }) {
  return (
    <header className="flex items-start gap-3">
      {backTo && (
        <Link to={backTo} aria-label="رجوع" className="mt-1 flex size-11 shrink-0 items-center justify-center rounded-xl border border-brand-100 bg-white text-brand-700">
          <ChevronRight size={22} aria-hidden="true" />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
    </header>
  )
}

export function EmptyState({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-brand-200 bg-white px-6 py-10 text-center">
      <h2 className="text-lg font-bold">{title}</h2>
      {description && <p className="text-muted">{description}</p>}
      {children}
    </div>
  )
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }

export function TextField({ label, error, hint, id, ...props }: TextFieldProps) {
  const fieldId = id ?? props.name ?? label
  const errorId = `${fieldId}-error`
  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-sm font-bold text-ink">{label}</label>
      <input
        id={fieldId}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        className={cx(
          'min-h-11 w-full rounded-xl border bg-white px-4 text-base text-ink outline-none placeholder:text-muted/70 focus:border-brand-600',
          error ? 'border-red-600' : 'border-brand-100',
        )}
        {...props}
      />
      {hint && !error && <p className="text-sm text-muted">{hint}</p>}
      {error && <p id={errorId} role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
    </div>
  )
}

/** Password input with a labelled show/hide control (Phase 4 fix: error prevention). */
export function PasswordField({ label, hint, id, ...props }: Omit<TextFieldProps, 'type'>) {
  const [visible, setVisible] = useState(false)
  const fieldId = id ?? props.name ?? label
  const hintId = `${fieldId}-hint`
  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-sm font-bold text-ink">{label}</label>
      <div className="relative">
        <input
          id={fieldId}
          type={visible ? 'text' : 'password'}
          aria-describedby={hint ? hintId : undefined}
          className="min-h-11 w-full rounded-xl border border-brand-100 bg-white py-2 pl-24 pr-4 text-base text-ink outline-none placeholder:text-muted/70 focus:border-brand-600"
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible(v => !v)}
          aria-pressed={visible}
          aria-controls={fieldId}
          className="absolute inset-y-0 left-1 my-auto flex h-9 items-center gap-1 rounded-lg px-3 text-sm font-bold text-brand-700 hover:bg-brand-50"
        >
          {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          {visible ? 'إخفاء' : 'إظهار'}
        </button>
      </div>
      {hint && <p id={hintId} className="text-sm text-muted">{hint}</p>}
    </div>
  )
}

export function SearchField({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label htmlFor={id} className="sr-only">بحث</label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-12 w-full rounded-2xl border border-brand-100 bg-white px-4 text-base outline-none focus:border-brand-600"
      />
    </div>
  )
}
