import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, LinkButton, TextField } from '../ui'
import { supabase } from '../lib/supabase'

type RegisterErrors = Partial<Record<'name' | 'email' | 'password' | 'confirm' | 'agree', string>>

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="min-h-screen bg-brand-50">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8">
        <Link to="/" className="text-center text-3xl font-extrabold text-brand-900">حنكة</Link>
        <div className="rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="mb-6 mt-1 text-muted">{subtitle}</p>
          {children}
        </div>
        {footer && <div className="text-center text-sm">{footer}</div>}
      </div>
    </div>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})

  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState('')

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setServerError('')
    const next: { email?: string; password?: string } = {}
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = 'أدخل بريداً إلكترونياً صحيحاً'
    if (!password) next.password = 'أدخل كلمة المرور'
    setErrors(next)
    if (Object.keys(next).length === 0) {
      setBusy(true)
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      setBusy(false)
      if (error) setServerError(error.message === 'Invalid login credentials' ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' : error.message)
      else navigate('/account')
    }
  }

  return (
    <AuthLayout
      title="مرحباً بعودتك"
      subtitle="سجّل الدخول لمتابعة تجارب حنكة"
      footer={<>ليس لديك حساب؟ <Link to="/register" className="font-bold text-brand-700">أنشئ حساباً</Link></>}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          label="البريد الإلكتروني"
          type="email"
          dir="ltr"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={e => setEmail(e.target.value)}
          error={errors.email}
        />
        <TextField
          label="كلمة المرور"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          error={errors.password}
        />
        {serverError && <p role="alert" className="text-sm font-semibold text-red-700">{serverError}</p>}
        <Button type="submit" full disabled={busy}>{busy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}</Button>
      </form>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState<RegisterErrors>({})
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState('')

  function update(key: keyof typeof form, value: string) {
    setForm(f => ({ ...f, [key]: value }))
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setServerError('')
    const next: RegisterErrors = {}
    if (form.name.trim().length < 2) next.name = 'الاسم يجب أن يكون حرفين على الأقل'
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'أدخل بريداً إلكترونياً صحيحاً'
    if (form.password.length < 8) next.password = 'كلمة المرور 8 أحرف على الأقل'
    if (form.confirm !== form.password) next.confirm = 'كلمتا المرور غير متطابقتين'
    if (!agree) next.agree = 'وافق على الشروط وسياسة الخصوصية للمتابعة'
    setErrors(next)
    if (Object.keys(next).length === 0) {
      setBusy(true)
      const { data, error } = await supabase.auth.signUp({ email: form.email.trim(), password: form.password, options: { data: { full_name: form.name.trim() } } })
      setBusy(false)
      if (error) setServerError(error.message)
      else if (data.user) setSent(true)
    }
  }

  if (sent) {
    return (
      <AuthLayout title="تحقق من بريدك" subtitle={`إذا كان تأكيد البريد مفعّلًا، ستصلك رسالة تأكيد إلى ${form.email}. بعد التأكيد سجّل الدخول.`}>
        <LinkButton to="/login" full>الذهاب لتسجيل الدخول</LinkButton>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="إنشاء حساب"
      subtitle="انضم إلى مجتمع حنكة"
      footer={<>لديك حساب؟ <Link to="/login" className="font-bold text-brand-700">سجّل الدخول</Link></>}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          label="الاسم كما سيظهر للآخرين"
          autoComplete="nickname"
          value={form.name}
          onChange={e => update('name', e.target.value)}
          error={errors.name}
        />
        <TextField
          label="البريد الإلكتروني"
          type="email"
          dir="ltr"
          autoComplete="email"
          placeholder="name@example.com"
          value={form.email}
          onChange={e => update('email', e.target.value)}
          error={errors.email}
        />
        <TextField
          label="كلمة المرور"
          type="password"
          autoComplete="new-password"
          hint="8 أحرف على الأقل"
          value={form.password}
          onChange={e => update('password', e.target.value)}
          error={errors.password}
        />
        <TextField
          label="تأكيد كلمة المرور"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={e => update('confirm', e.target.value)}
          error={errors.confirm}
        />
        <div>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed">
            <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-1 size-5 accent-brand-900" />
            <span>أوافق على الشروط والأحكام وسياسة الخصوصية</span>
          </label>
          {errors.agree && <p role="alert" className="mt-1 text-sm font-semibold text-red-700">{errors.agree}</p>}
        </div>
        {serverError && <p role="alert" className="text-sm font-semibold text-red-700">{serverError}</p>}
        <Button type="submit" full disabled={busy}>{busy ? 'جارٍ إنشاء الحساب…' : 'إنشاء الحساب'}</Button>
      </form>
    </AuthLayout>
  )
}
