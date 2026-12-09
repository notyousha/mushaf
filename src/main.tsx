import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { keepFresh } from './pwa'

keepFresh()

// The rebuild (#/2) and its hidden test pages (#/lab) load on their own and never touch the app.
const surface = () => (location.hash.startsWith('#/lab') ? 'lab' : location.hash.startsWith('#/2') ? 'v2' : 'app')
const start = surface()
const Lab = lazy(() => import('./v2/Lab'))
const Shell = lazy(() => import('./v2/Shell'))
addEventListener('hashchange', () => {
  if (surface() !== start) location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {start === 'app' ? (
        <App />
      ) : (
        <Suspense fallback={null}>{start === 'lab' ? <Lab /> : <Shell />}</Suspense>
      )}
    </ErrorBoundary>
  </StrictMode>,
)
