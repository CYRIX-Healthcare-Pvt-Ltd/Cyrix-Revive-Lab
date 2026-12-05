// cyrix-nav-kit v3 — keep identical across apps.
import { useMemo, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { ArrowDown, ArrowUp, ChevronsUpDown, Download, Search } from 'lucide-react'
import { writeSheet, saveBlob } from './xlsx'
import { Empty, Failed, Loading } from './states'
import { fmtDate, fmtINR, fmtNum } from './format'
import { notify } from './notify'

/**
 * One table, the same in every module (Adrian, 4 Dec 2026, standard 5 of 7):
 * a search box, click a heading to sort (up, down, off), the heading row
 * stays in view while the rows scroll, and an Excel button that downloads
 * exactly what is on screen (after search and sort). Phones scroll it
 * sideways inside its own box, never the page.
 *
 *   <DataTable
 *     rows={tasks} rowKey={t => t.id} name="tasks"
 *     columns={[
 *       { key: 'title', header: 'Task', value: t => t.title },
 *       { key: 'due', header: 'Due', value: t => t.due_on, render: t => fmtDate(t.due_on), kind: 'date' },
 *       { key: 'amount', header: 'Amount', value: t => t.amount, kind: 'money' },
 *     ]}
 *   />
 *
 * `value` is what is sorted, searched and exported; `render` (optional) is
 * what is drawn. Excel gets money and numbers as numbers (so they sum) and
 * everything else as text (so codes keep their leading zeros).
 */
export type Column<T> = {
  key: string
  header: string
  value: (row: T) => string | number | null | undefined
  render?: (row: T) => ReactNode
  kind?: 'text' | 'number' | 'money' | 'date'
  align?: 'left' | 'right' | 'center'
  /** Leave out of the search box (long notes, ids). */
  noSearch?: boolean
  /** Leave out of the Excel file. */
  noExport?: boolean
  className?: string
}

function show<T>(c: Column<T>, r: T): ReactNode {
  const v = c.value(r)
  if (c.kind === 'date') return fmtDate(v)
  if (c.kind === 'money') return typeof v === 'number' ? fmtINR(v) : v
  if (c.kind === 'number') return typeof v === 'number' ? fmtNum(v) : v
  return v
}

type Sort = { key: string; dir: 'asc' | 'desc' } | null

export default function DataTable<T>({
  rows, columns, rowKey, name, loading, error, onRetry, onRowClick, empty, tools, search = true, maxHeight = '70vh',
}: {
  rows: T[] | undefined
  columns: Column<T>[]
  rowKey: (row: T) => string | number
  /** File name for the Excel download, without the date: "tasks" becomes tasks-2026-12-04.xlsx. */
  name: string
  loading?: boolean
  error?: unknown
  onRetry?: () => void
  onRowClick?: (row: T) => void
  empty?: { title: string; hint?: ReactNode }
  /** Extra controls on the toolbar, left of the Excel button. */
  tools?: ReactNode
  search?: boolean
  maxHeight?: string
}) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>(null)

  const shown = useMemo(() => {
    let out = rows ?? []
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length) {
      const hay = (r: T) => columns.filter(c => !c.noSearch).map(c => String(c.value(r) ?? '')).join(' ').toLowerCase()
      out = out.filter(r => { const h = hay(r); return words.every(w => h.includes(w)) })
    }
    if (sort) {
      const col = columns.find(c => c.key === sort.key)
      if (col) {
        const sign = sort.dir === 'asc' ? 1 : -1
        out = [...out].sort((a, b) => {
          const x = col.value(a), y = col.value(b)
          // Blanks last whichever way: they are the rows with nothing to compare.
          const bx = x === null || x === undefined || x === '', by = y === null || y === undefined || y === ''
          if (bx || by) return bx === by ? 0 : bx ? 1 : -1
          if (typeof x === 'number' && typeof y === 'number') return (x - y) * sign
          return String(x).localeCompare(String(y), 'en-IN', { numeric: true, sensitivity: 'base' }) * sign
        })
      }
    }
    return out
  }, [rows, columns, q, sort])

  const cycle = (key: string) => setSort(s => (!s || s.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null))

  async function exportXlsx() {
    try {
      const cols = columns.filter(c => !c.noExport)
      const blob = await writeSheet({
        sheetName: name.slice(0, 31),
        columns: cols.map(c => ({ header: c.header, key: c.key, numeric: c.kind === 'number' || c.kind === 'money' })),
        rows: shown.map(r => Object.fromEntries(cols.map(c => {
          const v = c.value(r)
          return [c.key, c.kind === 'date' ? fmtDate(v) : v]
        }))),
      })
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
      saveBlob(blob, `${name}${q.trim() ? '-filtered' : ''}-${today}.xlsx`)
      notify.ok('Excel file downloaded', `${shown.length} row${shown.length === 1 ? '' : 's'}`)
    } catch (e) {
      notify.error('Could not make the Excel file', e instanceof Error ? e.message : undefined)
    }
  }

  const alignOf = (c: Column<T>) => c.align ?? (c.kind === 'number' || c.kind === 'money' ? 'right' : 'left')

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {search && (
          <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search"
              className="w-full rounded-lg border border-ink-200 bg-surface py-2 pl-8 pr-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-ink-400 focus:outline-none" />
          </label>
        )}
        {rows && q.trim() && <span className="text-xs text-ink-500">{shown.length} of {rows.length}</span>}
        <div className="ml-auto flex items-center gap-2">
          {tools}
          <button type="button" onClick={exportXlsx} disabled={!shown.length}
            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-surface px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-50">
            <Download className="h-4 w-4" /> Excel
          </button>
        </div>
      </div>

      {error ? <Failed error={error} onRetry={onRetry} />
        : loading && !rows ? <Loading rows={5} />
        : !shown.length ? <Empty title={q.trim() ? 'Nothing matches the search' : (empty?.title ?? 'Nothing here yet')} hint={q.trim() ? 'Try fewer or different words.' : empty?.hint} />
        : (
          <div className="overflow-auto rounded-xl border border-ink-200 bg-surface" style={{ maxHeight }}>
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-ink-50">
                <tr>
                  {columns.map(c => {
                    const on = sort?.key === c.key ? sort.dir : null
                    const Icon = on === 'asc' ? ArrowUp : on === 'desc' ? ArrowDown : ChevronsUpDown
                    return (
                      <th key={c.key} scope="col" aria-sort={on === 'asc' ? 'ascending' : on === 'desc' ? 'descending' : 'none'}
                        className={clsx('whitespace-nowrap border-b border-ink-200 px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-500',
                          alignOf(c) === 'right' ? 'text-right' : alignOf(c) === 'center' ? 'text-center' : 'text-left')}>
                        <button type="button" onClick={() => cycle(c.key)} className="inline-flex items-center gap-1 hover:text-ink-900">
                          {c.header}<Icon className={clsx('h-3.5 w-3.5', on ? 'text-ink-900' : 'text-ink-300')} />
                        </button>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {shown.map(r => (
                  <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined}
                    className={clsx('border-b border-ink-100 last:border-0', onRowClick && 'cursor-pointer hover:bg-ink-50')}>
                    {columns.map(c => (
                      <td key={c.key} className={clsx('px-3 py-2.5 text-ink-800',
                        alignOf(c) === 'right' ? 'text-right tabular-nums' : alignOf(c) === 'center' ? 'text-center' : 'text-left', c.className)}>
                        {c.render ? c.render(r) : show(c, r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  )
}
