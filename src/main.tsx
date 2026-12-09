import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { keepFresh } from './pwa'

keepFresh()

// Hidden rebuild pages (#/lab, #/lab/mic) load on their own and never touch the app.
const isLab = () => location.hash.startsWith('#/lab')
const lab = isLab()
const Lab = lazy(() => import('./v2/Lab'))
addEventListener('hashchange', () => {
  if (isLab() !== lab) location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {lab ? (
        <Suspense fallback={null}>
          <Lab />
        </Suspense>
      ) : (
        <App />
      )}
    </ErrorBoundary>
  </StrictMode>,
)
