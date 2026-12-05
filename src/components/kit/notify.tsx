// cyrix-nav-kit v3 — keep identical across apps.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'

/**
 * Toasts and "are you sure?" boxes, the same in every module (Adrian, 4 Dec
 * 2026, standard 4 of 7). Neither needs a provider: call notify() or
 * confirmBox() from anywhere; <Notifier /> (mounted once by AppFrame) draws
 * them.
 *
 *   notify('Saved')                                  a quiet line, goes in 3 s
 *   notify.ok('Reminder sent to Amal')               green tick
 *   notify.error('Could not save', 'Check the date') red, stays 6 s, has a cross
 *   if (await confirmBox({ title: 'Delete this task?', danger: true })) …
 *
 * Toasts sit above the phone's bottom bar and at the bottom-right on a
 * computer; at most three at once, newest at the bottom.
 */
type Kind = 'plain' | 'ok' | 'error' | 'warn' | 'info'
type Toast = { id: number; kind: Kind; title: string; detail?: string }
type Ask = {
  id: number
  title: string
  body?: string
  ok: string
  cancel: string
  danger: boolean
  resolve: (yes: boolean) => void
}

let toasts: Toast[] = []
let ask: Ask | null = null
let seq = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }

function push(kind: Kind, title: string, detail?: string) {
  const id = ++seq
  toasts = [...toasts.slice(-2), { id, kind, title, detail }]
  emit()
  setTimeout(() => dismiss(id), kind === 'error' ? 6000 : 3000)
}
function dismiss(id: number) {
  if (!toasts.some(t => t.id === id)) return
  toasts = toasts.filter(t => t.id !== id)
  emit()
}

export const notify = Object.assign((title: string, detail?: string) => push('plain', title, detail), {
  ok: (title: string, detail?: string) => push('ok', title, detail),
  error: (title: string, detail?: string) => push('error', title, detail),
  warn: (title: string, detail?: string) => push('warn', title, detail),
  info: (title: string, detail?: string) => push('info', title, detail),
})

/** Resolves true on the confirm button, false on Cancel, Escape or a press outside. */
export function confirmBox(o: { title: string; body?: string; ok?: string; cancel?: string; danger?: boolean }): Promise<boolean> {
  return new Promise(resolve => {
    ask?.resolve(false)
    ask = { id: ++seq, title: o.title, body: o.body, ok: o.ok ?? (o.danger ? 'Delete' : 'OK'), cancel: o.cancel ?? 'Cancel', danger: !!o.danger, resolve }
    emit()
  })
}
function answer(yes: boolean) {
  const a = ask
  ask = null
  emit()
  a?.resolve(yes)
}

const ICON = { ok: CheckCircle2, error: XCircle, warn: AlertTriangle, info: Info } as const
const TINT = { ok: 'text-green-600', error: 'text-cyrixRed-600', warn: 'text-amber-600', info: 'text-sky-600' } as const

export default function Notifier() {
  const list = useSyncExternalStore(subscribe, () => toasts)
  const box = useSyncExternalStore(subscribe, () => ask)
  return createPortal(
    <>
      <div role="status" aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:px-6 print:hidden">
        {list.map(t => {
          const Icon = t.kind === 'plain' ? null : ICON[t.kind]
          return (
            <div key={t.id}
              className={clsx('animate-toast-in pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-xl px-4 py-2.5 text-sm shadow-lg',
                t.kind === 'plain' ? 'bg-ink-900 text-onInk' : 'border border-ink-200 bg-surface text-ink-900')}>
              {Icon && <Icon className={clsx('mt-0.5 h-4 w-4 shrink-0', TINT[t.kind as keyof typeof TINT])} />}
              <span className="min-w-0">
                <span className="block font-medium">{t.title}</span>
                {t.detail && <span className="block text-xs text-ink-500">{t.detail}</span>}
              </span>
              {t.kind === 'error' && (
                <button className="-mr-1 ml-1 rounded p-0.5 text-ink-400 hover:text-ink-900" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )
        })}
      </div>
      {box && <ConfirmCard key={box.id} box={box} />}
    </>,
    document.body,
  )
}

function ConfirmCard({ box }: { box: Ask }) {
  const okRef = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    okRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') answer(false) }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); opener?.focus?.() }
  }, [])
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-4 sm:items-center" role="alertdialog" aria-modal="true" aria-labelledby="kit-confirm-title">
      <button className="absolute inset-0 bg-black/40" aria-label="Cancel" onClick={() => answer(false)} />
      <div className="relative w-full max-w-sm rounded-2xl border border-ink-200 bg-surface p-5 shadow-xl">
        <div className="flex items-start gap-3">
          {box.danger && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyrixRed-100 text-cyrixRed-700">
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
          )}
          <div className="min-w-0">
            <h2 id="kit-confirm-title" className="text-base font-semibold text-ink-900">{box.title}</h2>
            {box.body && <p className="mt-1 text-sm text-ink-500">{box.body}</p>}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button className="rounded-lg px-3.5 py-2 text-sm font-medium text-ink-700 hover:bg-ink-100" onClick={() => answer(false)}>{box.cancel}</button>
          <button ref={okRef} disabled={busy}
            className={clsx('rounded-lg px-3.5 py-2 text-sm font-semibold disabled:opacity-60',
              box.danger ? 'bg-cyrixRed-600 text-white hover:bg-cyrixRed-700' : 'bg-ink-900 text-onInk hover:opacity-90')}
            onClick={() => { setBusy(true); answer(true) }}>
            {box.ok}
          </button>
        </div>
      </div>
    </div>
  )
}
