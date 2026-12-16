import { Suspense, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { Grid2x2, LogIn, Wrench } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, ecodeToEmail, friendlyError } from '@/lib/supabase'
import { Alert, PageLoader, Spinner, useError } from '@/components/ui'
import Shell from '@/components/Shell'
import { Logo } from '@/components/Logo'
import { lazyRoute } from '@/lib/lazyRoute'
import { drainMail } from '@/lib/queries'
import { canRaise } from '@/lib/tickets'

const Dashboard    = lazyRoute(() => import('@/pages/Dashboard'))
const Tickets      = lazyRoute(() => import('@/pages/Tickets'))
const NewTicket    = lazyRoute(() => import('@/pages/NewTicket'))
const TicketDetail = lazyRoute(() => import('@/pages/TicketDetail'))
const Access       = lazyRoute(() => import('@/pages/Access'))
const Components   = lazyRoute(() => import('@/pages/Components'))
const Team         = lazyRoute(() => import('@/pages/Team'))

/*
  A page opened starts at its top (the user, 12 Nov: "why opening ticket goes to history?"). The router kept the
  scroll of the page before, so a ticket opened from far down the Tickets list showed its History. Back and
  forward (POP) are left alone, so going back returns to where you were.
*/
function TopOnOpen() {
  const { pathname } = useLocation()
  const how = useNavigationType()
  useEffect(() => { if (how !== 'POP') window.scrollTo(0, 0) }, [pathname, how])
  return null
}

export default function App() {
  const { session, loading, hasAccess, me } = useAuth()

  // Anything a status change queued while nobody had the app open — from
  // another screen, a script, a colleague — goes out when somebody does.
  useEffect(() => { if (session && hasAccess) drainMail() }, [session, hasAccess])

  if (loading) return <PageLoader />
  if (!session) return <SignInElsewhere />
  if (!hasAccess) return <NotGiven />

  return (
    <Suspense fallback={<PageLoader />}>
      <TopOnOpen />
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="tickets" element={<Tickets />} />
          {/* Anybody may open it; somebody nobody reports to is told so (rl_0029). */}
          <Route path="team" element={<Team />} />
          <Route path="tickets/:code" element={<TicketDetail />} />
          <Route path="new" element={canRaise(me) ? <NewTicket /> : <Navigate to="/" replace />} />
          <Route path="access" element={me?.is_admin ? <Access /> : <Navigate to="/" replace />} />
          {/* Coordinators, managers and admins; Purchase for its requests; a Revive Lab engineer for their component requests (rl_0044). */}
          <Route path="components" element={me && (me.is_coordinator || me.is_manager || me.is_admin || me.is_purchase || me.is_engineer || me.is_observer) ? <Components /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-4">
      <Logo className="h-12" />
      <div className="card w-full max-w-md space-y-3 p-6 text-center">{children}</div>
    </div>
  )
}

/** The one host where the portal and this module share an origin, and so a session. */
const PORTAL_HOST = 'app.cyrix.in'

/**
 * Not signed in.
 *
 * On app.cyrix.in the portal owns signing in for every module, and its
 * session is already in this page's storage the moment somebody signs in
 * there — so this goes straight to it, with no form or card of its own.
 *
 * Anywhere else — a developer's localhost, the Vercel domain opened
 * directly — there is no portal on the same origin to borrow a session
 * from, so the same sign-in happens here, against the same project with
 * the same employee codes.
 */
function SignInElsewhere() {
  const portal = window.location.hostname === PORTAL_HOST
  // Straight to the portal's sign-in rather than a card that only pointed there (the user, 24 Oct: "why
  // this is showing? after sign out"): signed out here, in another tab, or for being idle.
  useEffect(() => { if (portal) window.location.replace('/') }, [portal])
  if (portal) return null
  return <SignInHere />
}

function SignInHere() {
  const [ecode, setEcode] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError, nth] = useError()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    const { error: err } = await supabase.auth.signInWithPassword({
      email: ecodeToEmail(ecode), password,
    })
    setBusy(false)
    if (err) setError(friendlyError(err))
    // On success the auth listener picks the session up and the app renders.
  }

  return (
    <Frame>
      <Wrench className="mx-auto h-8 w-8 text-ink-300" />
      <h1 className="text-lg font-semibold text-ink-900">Revive Lab</h1>
      <p className="text-sm text-ink-500">Sign in with your employee code.</p>
      <form onSubmit={submit} className="space-y-3 text-left">
        <label className="block">
          <span className="label">Employee code</span>
          <input className="input mt-1" value={ecode} onChange={e => setEcode(e.target.value)} autoComplete="username" required />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input className="input mt-1" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && <Alert key={nth} kind="error">{error}</Alert>}
        <button type="submit" className="btn-primary w-full justify-center" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : <LogIn className="h-4 w-4" />} Sign in
        </button>
      </form>
    </Frame>
  )
}

function NotGiven() {
  return (
    <Frame>
      <Wrench className="mx-auto h-8 w-8 text-ink-300" />
      <h1 className="text-lg font-semibold text-ink-900">Revive Lab is not on your account yet</h1>
      <p className="text-sm text-ink-500">
        The software administrator gives it to field engineers and Revive Lab staff. Ask them to add it, then come back.
      </p>
      <a href="/" className="btn-secondary inline-flex">
        <Grid2x2 className="h-4 w-4" /> Back to my modules
      </a>
    </Frame>
  )
}
