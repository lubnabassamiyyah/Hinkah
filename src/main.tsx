import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { useEffect, useState } from 'react'
import App from './App'
import './index.css'
import ErrorBoundary from './components/ErrorBoundary'
import Toaster from './components/Toaster'

function AdaptiveAnnouncer() {
  const [message, setMessage] = useState('')

  useEffect(() => {
    function onAdaptiveChange(event: Event) {
      const detail = (event as CustomEvent<{ message: string }>).detail
      setMessage(detail.message)
    }
    document.addEventListener('hinkah:adaptive-ux', onAdaptiveChange)
    return () => document.removeEventListener('hinkah:adaptive-ux', onAdaptiveChange)
  }, [])

  return <div className="sr-only" role="status" aria-live="polite">{message}</div>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AdaptiveAnnouncer />
      <Toaster />
      <ErrorBoundary><App /></ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
)
