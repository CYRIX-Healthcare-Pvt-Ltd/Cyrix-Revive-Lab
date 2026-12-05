// cyrix-nav-kit v3 — keep identical across apps.
/**
 * Dates, times and money, written the one way every Cyrix module writes them
 * (Adrian, 4 Dec 2026, standard 6 of 7):
 *
 *   date       4 Dec 2026          always India time, whatever the device says
 *   time       11:53 AM            twelve-hour, AM/PM
 *   date+time  4 Dec 2026, 11:53 AM
 *   money      ₹1,23,45,678        Indian grouping (lakh, crore)
 *   short      ₹12.3 L, ₹4.56 Cr   for tiles and chart labels
 *
 * A date-only value from the database ("2026-12-04") is a calendar day, not a
 * moment: it is read as that day and never shifted by a time zone.
 */
const IST = 'Asia/Kolkata'
type When = string | number | Date | null | undefined

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/

function toDate(at: When): Date | null {
  if (at === null || at === undefined || at === '') return null
  if (typeof at === 'string' && DAY_ONLY.test(at)) return new Date(`${at}T12:00:00+05:30`)
  const d = at instanceof Date ? at : new Date(at)
  return Number.isNaN(d.getTime()) ? null : d
}

const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: IST })
const dayNoYearFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: IST })
const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST })

/** en-IN writes "Sept"; everyone here writes "Sep". */
const tidy = (s: string) => s.replace('Sept', 'Sep')

/** "4 Dec 2026", or "4 Dec" with withYear false. "" for nothing. */
export function fmtDate(at: When, withYear = true): string {
  const d = toDate(at)
  return d ? tidy((withYear ? dayFmt : dayNoYearFmt).format(d)) : ''
}

/** "11:53 AM" in India time. */
export function fmtTime(at: When): string {
  const d = toDate(at)
  return d ? timeFmt.format(d) : ''
}

/** "4 Dec 2026, 11:53 AM". */
export function fmtDateTime(at: When, withYear = true): string {
  const d = toDate(at)
  return d ? `${fmtDate(d, withYear)}, ${fmtTime(d)}` : ''
}

/** "just now", "5 min ago", "3 h ago", "yesterday", then the date. */
export function fmtAgo(at: When, now = Date.now()): string {
  const d = toDate(at)
  if (!d) return ''
  const s = Math.round((now - d.getTime()) / 1000)
  if (s < 0) return fmtDateTime(d)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 172800) return 'yesterday'
  return fmtDate(d)
}

const inr0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** "₹1,23,456" (paise with decimals true: "₹1,23,456.50"). Negative as "-₹500". */
export function fmtINR(n: number | null | undefined, decimals = false): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return ''
  const body = (decimals ? inr2 : inr0).format(Math.abs(n))
  return `${n < 0 ? '-' : ''}₹${body}`
}

/** "₹950", "₹12.3 K", "₹12.3 L", "₹4.56 Cr": for tiles and chart labels. */
export function fmtINRShort(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return ''
  const a = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  const cut = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.?0+$/, '')
  if (a >= 1e7) return `${sign}₹${cut(a / 1e7)} Cr`
  if (a >= 1e5) return `${sign}₹${cut(a / 1e5)} L`
  if (a >= 1e3) return `${sign}₹${cut(a / 1e3)} K`
  return `${sign}₹${inr0.format(a)}`
}

/** Plain counts with Indian grouping: "1,23,456". */
export function fmtNum(n: number | null | undefined): string {
  return n === null || n === undefined || !Number.isFinite(n) ? '' : inr0.format(n)
}
