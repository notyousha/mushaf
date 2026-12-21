import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { keepFresh } from './pwa'
import { IS_PREVIEW, lsKey } from './storage/ns'

keepFresh()

// The preview is the new app: its link and its Home Screen icon open the rebuild, not the shipped app.
if (IS_PREVIEW && (location.hash === '' || location.hash === '#' || location.hash === '#/')) history.replaceState(null, '', '#/2')
// The rebuild (#/2) and its hidden test pages (#/lab) load on their own and never touch the app.
const surface = () => (location.hash.startsWith('#/lab') ? 'lab' : location.hash.startsWith('#/2') ? 'v2' : 'app')
const start = surface()
// index.html paints the 2.0 opening's ground from the first frame (#boot); the old app has its own splash.
const boot = document.getElementById('boot')
if (start !== 'v2') boot?.remove()
else {
  try {
    const pref = localStorage.getItem(lsKey('v2-theme'))
    if (pref === 'light' || pref === 'dark') boot?.classList.add(pref)
  } catch {
    /* site data blocked: the phone's own light or dark stands */
  }
}
// Each surface loads only its own code: opening #/2 no longer parses the whole of the old app first.
const App = lazy(() => import('./App'))
const Lab = lazy(() => import('./v2/Lab'))
const Shell = lazy(() => import('./v2/Shell'))
addEventListener('hashchange', () => {
  if (surface() !== start) location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <Suspense fallback={null}>{start === 'app' ? <App /> : start === 'lab' ? <Lab /> : <Shell />}</Suspense>
    </ErrorBoundary>
  </StrictMode>,
)
