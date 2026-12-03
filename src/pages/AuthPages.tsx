import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, TextField } from '../ui'
import { authPersistenceReady, firebaseAuth } from '../lib/firebase'
import { createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth'
import { ensureFirebaseProfileId } from '../lib/auth'

type AuthMode = 'login' | 'register'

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

function EmailPasswordForm({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [verificationPending, setVerificationPending] = useState(false)
  const isRegister = mode === 'register'

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setVerificationPending(false)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('أدخل بريدًا إلكترونيًا صحيحًا.')
      return
    }
    if (password.length < 8) {
      setError('كلمة المرور يجب أن تكون 8 أحرف على الأقل.')
      return
    }
    if (isRegister && name.trim().length < 2) {
      setError('أدخل اسمًا من حرفين على الأقل.')
      return
    }
    if (isRegister && !acceptedTerms) {
      setError('وافق على الشروط وسياسة الخصوصية للمتابعة.')
      return
    }

    setBusy(true)
    try {
      await authPersistenceReady
      if (isRegister) {
        const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password)
        await updateProfile(credential.user, { displayName: name.trim() })
        await sendEmailVerification(credential.user)
        await signOut(firebaseAuth)
        setMessage('أرسلنا رابط تفعيل إلى بريدك الإلكتروني. افتحه ثم ارجع وسجّل الدخول.')
        setVerificationPending(true)
      } else {
        const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password)
        await credential.user.reload()
        if (!credential.user.emailVerified) {
          await sendEmailVerification(credential.user)
          await signOut(firebaseAuth)
          setMessage('لم يتم تفعيل البريد بعد. أرسلنا رابط تفعيل جديدًا؛ افتحه ثم سجّل الدخول.')
          setVerificationPending(true)
          return
        }
        await ensureFirebaseProfileId(credential.user)
        navigate('/account', { replace: true })
      }
    } catch (reason) {
      const detail = reason instanceof Error ? reason.message : ''
      if (/invalid-credential|wrong-password|user-not-found/i.test(detail)) setError('البريد الإلكتروني أو كلمة المرور غير صحيحة.')
      else if (/email-already-in-use/i.test(detail)) setError('هذا البريد مسجل من قبل. سجّل الدخول بدل إنشاء حساب جديد.')
      else if (/weak-password/i.test(detail)) setError('كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل.')
      else if (/too-many-requests/i.test(detail)) setError('محاولات كثيرة خلال وقت قصير. انتظر قليلًا ثم حاول مرة أخرى.')
      else setError('تعذر إكمال العملية. تحقق من البيانات وحاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  async function resendVerification() {
    if (!email.trim() || !password) {
      setError('أدخل بريدك وكلمة المرور أولاً لإعادة إرسال رابط التفعيل.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await authPersistenceReady
      const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password)
      await credential.user.reload()
      if (credential.user.emailVerified) {
        await signOut(firebaseAuth)
        setVerificationPending(false)
        setMessage('تم تفعيل بريدك بالفعل. سجّل الدخول الآن.')
        return
      }
      await sendEmailVerification(credential.user)
      await signOut(firebaseAuth)
      setMessage('أعدنا إرسال رابط التفعيل إلى بريدك.')
    } catch {
      setError('تعذر إرسال رابط التفعيل. تحقق من البريد وكلمة المرور وحاول مجددًا.')
    } finally {
      setBusy(false)
    }
  }

  async function resetPassword() {
    if (!email.trim()) {
      setError('أدخل بريدك الإلكتروني أولاً لإرسال رابط تغيير كلمة المرور.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await sendPasswordResetEmail(firebaseAuth, email.trim())
      setMessage('إذا كان البريد مسجلًا، فستصلك رسالة لتغيير كلمة المرور.')
    } catch {
      setError('تعذر إرسال رسالة تغيير كلمة المرور. حاول مجددًا بعد قليل.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title={isRegister ? 'إنشاء حساب' : 'تسجيل الدخول'}
      subtitle={isRegister ? 'أنشئ حسابًا بالبريد وكلمة المرور' : 'سجّل الدخول بالبريد وكلمة المرور'}
      footer={isRegister
        ? <>لديك حساب؟ <Link to="/login" className="font-bold text-brand-700">سجّل الدخول</Link></>
        : <>ليس لديك حساب؟ <Link to="/register" className="font-bold text-brand-700">أنشئ حسابًا</Link></>}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {isRegister && <TextField label="الاسم" autoComplete="name" name="full-name" value={name} onChange={event => setName(event.target.value)} />}
        <TextField
          label="البريد الإلكتروني"
          type="email"
          name="email"
          dir="ltr"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={event => setEmail(event.target.value)}
        />
        <TextField
          label="كلمة المرور"
          name="password"
          type="password"
          dir="ltr"
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          hint={isRegister ? '8 أحرف على الأقل' : undefined}
          value={password}
          onChange={event => setPassword(event.target.value)}
        />
        {isRegister && <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed">
          <input type="checkbox" checked={acceptedTerms} onChange={event => setAcceptedTerms(event.target.checked)} className="mt-1 size-5 accent-brand-900" />
          <span>أوافق على الشروط والأحكام وسياسة الخصوصية</span>
        </label>}
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        {message && <p role="status" className="text-sm font-semibold text-emerald-800">{message}</p>}
        {verificationPending && <Button type="button" variant="secondary" full disabled={busy} onClick={() => void resendVerification()}>إعادة إرسال رابط التفعيل</Button>}
        {!isRegister && <button type="button" disabled={busy} onClick={() => void resetPassword()} className="w-full text-sm font-bold text-brand-700 underline disabled:opacity-50">نسيت كلمة المرور؟</button>}
        <Button type="submit" full disabled={busy}>{busy ? (isRegister ? 'جارٍ إنشاء الحساب…' : 'جارٍ تسجيل الدخول…') : (isRegister ? 'إنشاء الحساب' : 'تسجيل الدخول')}</Button>
      </form>
    </AuthLayout>
  )
}

export function LoginPage() {
  return <EmailPasswordForm mode="login" />
}

export function RegisterPage() {
  return <EmailPasswordForm mode="register" />
}
