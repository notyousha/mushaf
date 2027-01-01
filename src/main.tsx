import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { keepFresh } from './pwa'
import { isNativeShell } from './native/shell'
import { inOwnCopy, keepTelling, putBack } from './storage/ownCopy'
import { IS_PREVIEW } from './storage/ns'

keepFresh()

// The app's own address, which its icon and the Play app open, is the rebuild.
if (location.hash === '' || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', '#/2')
// The rebuild (#/2) and its hidden test pages (#/lab) load on their own and never touch the app.
const surface = () => (location.hash.startsWith('#/lab') ? 'lab' : location.hash.startsWith('#/2') ? 'v2' : 'app')
const start = surface()
// index.html paints the 2.0 opening's ground from the first frame (#boot); the old app has its own splash.
if (start !== 'v2') document.getElementById('boot')?.remove()
// Each surface loads only its own code: opening #/2 no longer parses the whole of the old app first.
const App = lazy(() => import('./App'))
const Lab = lazy(() => import('./v2/Lab'))
const Shell = lazy(() => import('./v2/Shell'))
// A finger held on a link, a button or a picture opens no browser menu, which would show the site's address.
const held = 'a, button, img, svg, canvas, video, [role=button]'
for (const what of ['contextmenu', 'dragstart'])
  addEventListener(what, (e) => {
    if ((what === 'dragstart' || (e as PointerEvent).pointerType === 'touch') && (e.target as Element | null)?.closest?.(held)) e.preventDefault()
  })
addEventListener('hashchange', () => {
  if (surface() !== start) location.reload()
})

/** An iPhone that used the preview brings its reader's things along once, then reads the page again with them. */
const moved =
  isNativeShell() && !IS_PREVIEW && localStorage.getItem('mushaf:from-preview') === null
    ? Promise.all([import('./storage/fromPreview'), import('./db')])
        .then(async ([m, d]) => m.carry(await d.getDB()))
        .then((came) => (came ? (location.reload(), new Promise<void>(() => {})) : undefined))
        .catch(() => undefined)
    : null

/** What was done in the app's own copy, without internet, is put back; and while in that copy, the app is told of it. */
const back =
  isNativeShell() && (window.MauizaKept || inOwnCopy())
    ? Promise.resolve(moved)
        .then(() => import('./db'))
        .then(async ({ getDB }) => {
          const db = await getDB()
          await putBack(db)
          if (inOwnCopy()) keepTelling(db)
        })
        .catch(() => undefined)
    : moved

const open = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <Suspense fallback={null}>{start === 'app' ? <App /> : start === 'lab' ? <Lab /> : <Shell />}</Suspense>
      </ErrorBoundary>
    </StrictMode>,
  )
if (back) void back.then(open)
else open()
