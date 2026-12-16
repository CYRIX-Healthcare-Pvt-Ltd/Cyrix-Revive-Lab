/**
 * The shared pieces, taken from KPI's components/ui.tsx as they are.
 *
 * Copied rather than re-drawn, so a loader, an alert, an empty state and a
 * stat tile look the same in every module — the platform is meant to read
 * as one product. Only the appraisal-specific pieces (score pills, bands)
 * are left behind; nothing here has been restyled.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, ChevronsUpDown, Forward, Info, Loader2, RotateCcw, Warehouse } from 'lucide-react'
import { STATUS, TONE_CLASS, statusLook, type Closure, type Proposal, type TicketStatus } from '@/lib/tickets'

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx('animate-spin', className ?? 'h-5 w-5')} />
}

/** Five bars, staggered — KPI's loader, in the page accent. */
export function ChartLoader({ className }: { className?: string }) {
  const bars = [0.55, 0.8, 1, 0.65, 0.9]
  return (
    <div
      className={clsx('flex items-end gap-[3px]', className ?? 'h-7')}
      role="status"
      aria-label="Loading"
    >
      {bars.map((h, i) => (
        <span
          key={i}
          className="animate-chart-bar w-[5px] rounded-sm"
          style={{
            height: `${h * 100}%`,
            animationDelay: `${i * 70}ms`,
            backgroundColor: 'var(--score-accent)',
          }}
        />
      ))}
    </div>
  )
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-ink-500">
      <ChartLoader />
      <p className="text-sm">{label}</p>
    </div>
  )
}

export function Alert({
  kind = 'info',
  title,
  children,
}: {
  kind?: 'info' | 'error' | 'success' | 'warning'
  title?: string
  children?: ReactNode
}) {
  // An error comes to you, then stays pinned under the header while you
  // are on the page — the message and the button that failed, together.
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (kind !== 'error' && kind !== 'warning') return
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [kind])

  const styles = {
    info: 'bg-ink-50 border-ink-200 text-ink-800',
    error: 'bg-cyrixRed-50 border-cyrixRed-200 text-cyrixRed-900',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
  }[kind]
  const Icon = { info: Info, error: AlertCircle, success: CheckCircle2, warning: AlertCircle }[kind]

  return (
    <div
      ref={ref}
      role={kind === 'error' ? 'alert' : undefined}
      className={clsx(
        'flex gap-3 rounded-lg border p-3.5 text-sm',
        styles,
        kind === 'error' && 'animate-pop-in sticky top-16 z-20 shadow-lg',
      )}
    >
      <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={clsx(title && 'mt-1')}>{children}</div>}
      </div>
    </div>
  )
}

/**
 * What stops a button, said again on every press (the user, 24 Oct): the same message twice would otherwise change
 * nothing on the page, and a second press looks ignored. `nth` counts the refusals — given as the error Alert's key,
 * the message pops in and is scrolled to each time. Shown beside the button that was pressed, never only at the top.
 */
export function useError() {
  const [error, set] = useState<string | null>(null)
  const [nth, setNth] = useState(0)
  const setError = useCallback((text: string | null) => {
    set(text)
    if (text) setNth(n => n + 1)
  }, [])
  return [error, setError, nth] as const
}

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon?: React.ComponentType<{ className?: string }>
  title: string
  children?: ReactNode
}) {
  return (
    <div className="card flex flex-col items-center gap-3 p-10 text-center">
      {Icon && <Icon className="h-9 w-9 text-ink-300" />}
      <p className="font-medium text-ink-700">{title}</p>
      {children && <div className="max-w-md text-sm text-ink-500">{children}</div>}
    </div>
  )
}

export function StatTile({
  label,
  value,
  sub,
  tone = 'default',
}: {
  label: string
  value: ReactNode
  sub?: string
  tone?: 'default' | 'brand'
}) {
  return (
    <div
      className={clsx(
        'card flex flex-col p-4',
        tone === 'brand' && 'border-ink-300 bg-ink-50',
      )}
    >
      <p className="label !mb-0">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-ink-900">{value}</p>
      <p className="mt-0.5 min-h-4 text-xs text-ink-400">{sub}</p>
    </div>
  )
}

/** A column heading that sorts its table — KPI’s, with its mark always showing. */
export function SortHeader<K extends string>({
  label, col, align = 'left', sortKey, asc, onSort, className,
}: {
  label: string
  col: K
  align?: 'left' | 'right'
  sortKey: K | null
  asc: boolean
  onSort: (key: K) => void
  className?: string
}) {
  const active = sortKey === col
  return (
    <th
      className={clsx('px-4 py-2.5 font-medium', align === 'right' && 'text-right', className)}
      aria-sort={active ? (asc ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(col)}
        className={clsx(
          'group inline-flex items-center gap-1 whitespace-nowrap uppercase tracking-wide hover:text-ink-900',
          active ? 'text-ink-900' : 'text-ink-500',
        )}
        aria-label={`Sort by ${label}`}
      >
        {label}
        {/* Unlike KPI's copy, a heading that sorts says so before it is
            clicked: asked "how to sort?", the answer should be on screen. */}
        {active
          ? (asc ? <ArrowUp className="h-3 w-3 shrink-0" /> : <ArrowDown className="h-3 w-3 shrink-0" />)
          : <ChevronsUpDown aria-hidden className="h-3 w-3 shrink-0 text-ink-300 group-hover:text-ink-500" />}
      </button>
    </th>
  )
}

/**
 * A spare from a warehouse rather than a hospital (rl_0020), marked wherever
 * the ticket shows — dark on light and light on dark, so it never reads as
 * one of the status colours.
 */
/**
 * Whose equipment it is, after the hospital's name: Pvt — the private
 * contract, whose customer can be billed — or Govt, every government
 * programme (KL, AP, RJ, UP …). The user, 23 Sep: "DH Kannur - Pvt; except
 * Pvt it should be Govt". A warehouse's spare has neither; it says Warehouse.
 */
export function SectorTag({ ticket: t, className }: {
  ticket: { source?: string | null; bemmp_code?: string | null; asks_billing_estimate?: boolean | null; ends_at_dispatch?: boolean | null }
  className?: string
}) {
  if (t.source === 'warehouse' || !t.bemmp_code) return null
  // The private BEMMP is the one that asks for a billing estimate; by its code until the list says (rl_0025).
  const pvt = t.asks_billing_estimate ?? t.bemmp_code.toLowerCase() === 'pvt'
  // Marketing is neither (the user, 8 Dec).
  const mkt = !!t.ends_at_dispatch || t.bemmp_code.toLowerCase() === 'marketing'
  return (
    <span
      className={clsx(
        'inline-block whitespace-nowrap rounded px-1.5 py-px align-middle text-[10px] font-semibold',
        mkt ? 'bg-amber-100 text-amber-900' : pvt ? 'bg-fuchsia-100 text-fuchsia-900' : 'bg-ink-100 text-ink-700',
        className,
      )}
      title={`BEMMP ${t.bemmp_code}`}
    >
      {mkt ? 'Marketing' : pvt ? 'Pvt' : 'Govt'}
    </span>
  )
}

/**
 * Fitted, not working, and sent back to the Revive Lab on the same ticket —
 * once or more (rl_0027). Beside the status, so a list shows a spare on its
 * second time round without opening it; it stays once the ticket is closed.
 */
export function ReturnedTag({ ticket: t, className }: {
  ticket: { field_returns?: ReadonlyArray<{ reason: string }> | null }
  className?: string
}) {
  const n = t.field_returns?.length ?? 0
  if (n === 0) return null
  return (
    <span
      className={clsx(
        // The status badge's own pill — same height, shape and type — so the two sit level (the user, 29 Sep).
        'badge gap-1 whitespace-nowrap bg-rose-100 align-middle font-semibold text-rose-900',
        className,
      )}
      title={`Returned not working${n > 1 ? `, ${n} times` : ''}: ${t.field_returns![n - 1].reason}`}
    >
      <RotateCcw aria-hidden className="h-3 w-3" /> Returned{n > 1 ? ` ×${n}` : ''}
    </span>
  )
}

/** Being handed to another field engineer, waiting for them to accept it (rl_0028). */
export function TransferTag({ ticket: t, className }: {
  ticket: { handover?: { status: string; from_name: string; to_name: string } | null }
  className?: string
}) {
  const h = t.handover
  if (!h || h.status !== 'pending') return null
  return (
    <span
      className={clsx(
        'badge gap-1 whitespace-nowrap bg-violet-100 align-middle font-semibold text-violet-900',
        className,
      )}
      title={`From ${h.from_name} to ${h.to_name} — waiting for them to accept`}
    >
      <Forward aria-hidden className="h-3 w-3" /> Transfer pending
    </span>
  )
}

export function WarehouseChip({ className }: { className?: string }) {
  return (
    <span className={clsx('badge inline-flex items-center gap-1 whitespace-nowrap bg-ink-800 text-ink-50', className)}>
      <Warehouse aria-hidden className="h-3 w-3" /> Warehouse
    </span>
  )
}

/** A ticket's status, in the colour of where it is in the journey. */
/** A closed ticket that did not come back says so: Scrapped, Discarded. */
export function StatusBadge({ status, closure, proposal, awaiting = false, head, full = false }: {
  status: TicketStatus
  closure?: Closure | null
  proposal?: Proposal | null
  /** Not repairable, waiting for a manager to approve it (rl_0034). */
  awaiting?: boolean
  /** Waiting for approval: who gives it — the project head (true) or the Regional admins (false). */
  head?: boolean
  full?: boolean
}) {
  if (!STATUS[status]) return <span className="badge bg-ink-100 text-ink-700">{status}</span>
  const look = statusLook(status, closure, proposal, awaiting, head)
  return (
    <span className={clsx('badge whitespace-nowrap', TONE_CLASS[look.tone])}>
      {full ? look.label : look.short}
    </span>
  )
}
