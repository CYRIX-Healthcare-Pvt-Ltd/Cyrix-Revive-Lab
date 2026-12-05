// cyrix-nav-kit v3 — keep identical across apps.
import type { ComponentType, ReactNode } from 'react'
import clsx from 'clsx'
import { CloudOff, Inbox, RotateCw } from 'lucide-react'

/**
 * The three in-between screens every page has, drawn one way in every module
 * (Adrian, 4 Dec 2026, standard 3 of 7):
 *
 *   <Loading />                       grey placeholder rows where content will be
 *   <Empty title="No tasks yet" />    nothing to show, and what to do about it
 *   <Failed error={e} onRetry={…} />  it did not load, in plain words, with Try again
 */
export function Loading({ rows = 4, label = 'Loading', className }: { rows?: number; label?: string; className?: string }) {
  return (
    <div role="status" aria-label={label} className={clsx('space-y-3', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex animate-pulse items-center gap-3 rounded-xl border border-ink-100 bg-surface p-4">
          <span className="h-9 w-9 shrink-0 rounded-lg bg-ink-100" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 rounded bg-ink-100" style={{ width: `${70 - ((i * 13) % 30)}%` }} />
            <span className="block h-2.5 w-1/3 rounded bg-ink-100" />
          </span>
        </div>
      ))}
      <span className="sr-only">{label}…</span>
    </div>
  )
}

/** A small spinner for a button or a corner while something refreshes. */
export function Spinner({ className }: { className?: string }) {
  return <span className={clsx('inline-block h-4 w-4 animate-spin rounded-full border-2 border-ink-200 border-t-ink-700', className)} aria-hidden="true" />
}

export function Empty({
  title, hint, icon: Icon = Inbox, action, className,
}: {
  title: string
  hint?: ReactNode
  icon?: ComponentType<{ className?: string }>
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={clsx('flex flex-col items-center rounded-2xl border border-dashed border-ink-200 px-6 py-12 text-center', className)}>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-100 text-ink-400">
        <Icon className="h-6 w-6" />
      </span>
      <p className="mt-3 text-sm font-semibold text-ink-900">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-ink-500">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Turns whatever was thrown into one sentence a person can read. */
export function plainError(error: unknown): string {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : (error as { message?: string } | null)?.message ?? ''
  if (!navigator.onLine) return 'You seem to be offline. Check the connection and try again.'
  if (/failed to fetch|network|load failed/i.test(raw)) return 'Could not reach the server. Check the connection and try again.'
  if (/jwt|token|401|not authenticated/i.test(raw)) return 'Your sign-in has expired. Reload the page to sign in again.'
  if (/permission|403|row-level security|not allowed/i.test(raw)) return 'Your account is not allowed to see this. Ask an admin if you need it.'
  if (/timeout|timed out|57014/i.test(raw)) return 'The server took too long to answer. Try again in a minute.'
  // Already a sentence for people (most apps' friendlyError writes these): show it as it is.
  if (/^[A-Z].*[.!?]$/.test(raw.trim())) return raw.trim()
  return raw ? `Something went wrong: ${raw}` : 'Something went wrong.'
}

export function Failed({
  error, onRetry, title = 'This did not load', className,
}: {
  error?: unknown
  onRetry?: () => void
  title?: string
  className?: string
}) {
  return (
    <div role="alert" className={clsx('flex flex-col items-center rounded-2xl border border-cyrixRed-200 bg-cyrixRed-50 px-6 py-10 text-center', className)}>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyrixRed-100 text-cyrixRed-700">
        <CloudOff className="h-6 w-6" />
      </span>
      <p className="mt-3 text-sm font-semibold text-ink-900">{title}</p>
      <p className="mt-1 max-w-md text-sm text-ink-600">{plainError(error)}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-ink-900 px-3.5 py-2 text-sm font-semibold text-onInk hover:opacity-90">
          <RotateCw className="h-4 w-4" /> Try again
        </button>
      )}
    </div>
  )
}
