import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { hasError: boolean }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Hinkah UI error:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main dir="rtl" className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="text-2xl font-extrabold">واجهنا مشكلة غير متوقعة</h1>
          <p role="alert" className="text-base">لم يتم تحميل هذه الصفحة بشكل صحيح. جرّبي إعادة تحميلها، وإذا استمرت المشكلة ارجعي للرئيسية.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button className="min-h-11 rounded-xl border-2 border-black px-5 font-bold" onClick={() => this.setState({ hasError: false })}>إعادة المحاولة</button>
            <button className="min-h-11 rounded-xl bg-black px-5 font-bold text-white" onClick={() => window.location.href = '/'}>العودة للرئيسية</button>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}
