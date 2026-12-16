/**
 * A Revive Lab ticket: its states, its number, and what can be done to it.
 *
 * The database decides every one of these things — each action is a
 * function that checks the caller and the state before it moves anything.
 * This file only mirrors those rules closely enough to show the right
 * buttons. When the two disagree the server wins and says why, which is
 * the right way round: a button that should not have been offered costs a
 * sentence, a change that should not have been allowed costs the history.
 */

export type TicketStatus =
  | 'awaiting_approval'
  | 'approved'
  | 'not_approved'
  | 'pending_acceptance'
  | 'transferred'
  | 'accepted'
  | 'assigned'
  | 'in_repair'
  | 'parts_requested'
  | 'parts_ordered'
  | 'parts_ready'
  | 'pi_requested'
  | 'repaired'
  | 'not_repairable'
  | 'service_denied'
  | 'in_transit_return'
  | 'received_back'
  | 'closed'

export type TrcKind = 'regional' | 'project'

export const TRC_KIND_LABEL: Record<TrcKind, string> = {
  regional: 'Regional Revive Lab',
  project: 'Project Revive Lab',
}

/**
 * One colour per status, running the way a spare does: red when it has just
 * been raised and nobody has it, green when it is back and closed, the blues
 * in the middle while the Revive Lab works on it. Violet is the side road —
 * a transfer to another Revive Lab. The warm colours between in repair and
 * repaired are a repair waiting on something bought: orange asked for,
 * yellow being bought, cyan ready for the engineer. Rose is a spare that
 * cannot be repaired, slate one the customer would not have repaired.
 * Going to another Revive Lab waits on approval: fuchsia while it waits,
 * emerald approved, pink not approved.
 */
export type Tone =
  | 'red' | 'amber' | 'sky' | 'indigo' | 'lime' | 'teal' | 'green' | 'violet'
  | 'orange' | 'yellow' | 'cyan' | 'rose' | 'slate' | 'fuchsia' | 'emerald' | 'pink' | 'blue'

interface StatusMeta {
  /** The full sentence, for the ticket page and the email. */
  label: string
  /** For a badge, a chart axis and a filter. */
  short: string
  tone: Tone
  /** Where it sits in the journey, for ordering a board left to right. */
  order: number
  /** Whose move it is, said plainly. */
  waitingOn: string
}

export const STATUS: Record<TicketStatus, StatusMeta> = {
  awaiting_approval: {
    label: 'Waiting for approval', short: 'Waiting for approval', tone: 'fuchsia', order: 0.2,
    waitingOn: 'the Regional Revive Lab admins to approve it',
  },
  not_approved: {
    label: 'Not approved — to send elsewhere or discard', short: 'Not approved', tone: 'pink', order: 0.4,
    waitingOn: 'the field engineer to send it elsewhere or discard it',
  },
  approved: {
    label: 'Approved — ready to send', short: 'Approved', tone: 'emerald', order: 0.6,
    waitingOn: 'it to be sent',
  },
  pending_acceptance: {
    label: 'Pending Revive Lab acceptance', short: 'Pending acceptance', tone: 'red', order: 1,
    waitingOn: 'the Revive Lab coordinator to accept it',
  },
  transferred: {
    label: 'Transferred — on its way to another Revive Lab', short: 'Transferred', tone: 'violet', order: 1,
    waitingOn: 'the receiving Revive Lab to accept it',
  },
  accepted: {
    label: 'Accepted by the coordinator', short: 'Accepted', tone: 'amber', order: 2,
    waitingOn: 'the coordinator to assign an engineer',
  },
  assigned: {
    label: 'Assigned to an engineer', short: 'Assigned', tone: 'sky', order: 3,
    waitingOn: 'the engineer to accept the repair',
  },
  in_repair: {
    label: 'In repair', short: 'In repair', tone: 'indigo', order: 4,
    waitingOn: 'the engineer to finish the repair',
  },
  parts_requested: {
    label: 'Component requested — waiting to be taken on', short: 'Component requested', tone: 'orange', order: 4.2,
    waitingOn: 'the coordinator or Purchase to accept the component request',
  },
  parts_ordered: {
    label: 'Purchasing a component', short: 'Purchasing', tone: 'yellow', order: 4.4,
    waitingOn: 'the component to be purchased and sent to the engineer',
  },
  parts_ready: {
    label: 'Component ready — the engineer to confirm', short: 'Component ready', tone: 'cyan', order: 4.6,
    waitingOn: 'the engineer to confirm the purchase and carry on',
  },
  // The field engineer asked to raise a part intent in the other software; the repair waits for its parts (rl_0055).
  pi_requested: {
    label: 'Waiting for PI parts', short: 'Waiting for PI', tone: 'fuchsia', order: 4.8,
    waitingOn: 'the field engineer to raise the PI, and its parts to reach the Revive Lab',
  },
  repaired: {
    label: 'Repaired — pending dispatch', short: 'Pending dispatch', tone: 'lime', order: 5,
    waitingOn: 'the coordinator to dispatch it back',
  },
  not_repairable: {
    label: 'Not repairable — scrap or dispatch back', short: 'Not repairable', tone: 'rose', order: 5.2,
    waitingOn: 'the coordinator to move it to scrap or dispatch it back',
  },
  service_denied: {
    label: 'Customer denied service — pending dispatch', short: 'Customer denied', tone: 'slate', order: 5.4,
    waitingOn: 'the coordinator to dispatch it back',
  },
  in_transit_return: {
    label: 'Dispatched — in transit back', short: 'In transit back', tone: 'teal', order: 6,
    waitingOn: 'the field engineer to confirm it arrived',
  },
  received_back: {
    label: 'Back with the field engineer', short: 'Received back', tone: 'blue', order: 6.5,
    waitingOn: 'the field engineer to fit it and close the ticket',
  },
  closed: {
    label: 'Closed', short: 'Closed', tone: 'green', order: 7,
    waitingOn: 'nobody',
  },
}

export const STATUS_ORDER = (Object.keys(STATUS) as TicketStatus[])
  .sort((a, b) => STATUS[a].order - STATUS[b].order)

export const OPEN_STATUSES = STATUS_ORDER.filter(s => s !== 'closed')

/** Waiting on a component: requested, being bought, or ready for the engineer. */
export const PARTS_STATUSES: readonly TicketStatus[] = ['parts_requested', 'parts_ordered', 'parts_ready']

/** The engineer has it: repairing, or waiting on a component for the repair. */
export const REPAIRING: readonly TicketStatus[] = ['in_repair', ...PARTS_STATUSES, 'pi_requested']

/**
 * Where the spare came from (rl_0020): a hospital, sent in by its field
 * engineer, or a warehouse, whose defective stock the Revive Lab's desk
 * raises on arrival and whose in-charge follows it.
 */
export type TicketSource = 'hospital' | 'warehouse'

/** How a ticket ended: sent back, moved to scrap, or discarded before it went anywhere (rl_0014). */
export type Closure = 'returned' | 'scrapped' | 'discarded'

/**
 * What a badge says. A closed ticket says how it closed when that was not
 * the spare coming back — scrapped, or discarded — so a list shows it
 * without opening the ticket. A spare that cannot be repaired says what the
 * engineer proposed.
 */
export function statusLook(
  status: TicketStatus, closure?: Closure | null, proposal?: Proposal | null,
  /** Not repairable and no manager has approved it yet (rl_0034). */
  awaitingManager = false,
  /** Waiting for approval: true when the BEMMP's project head decides, false when the Regional admins do. */
  head?: boolean,
): { label: string; short: string; tone: Tone } {
  // Each approval named for who gives it (the user, 16 Dec: "how we differentiate it?").
  if (status === 'awaiting_approval' && head !== undefined) {
    return head
      ? { label: 'Another state — waiting for the project head to approve', short: 'Pending project head approval', tone: 'fuchsia' }
      : { label: 'Waiting for the Regional Revive Lab admins to approve', short: 'Pending Regional admin approval', tone: 'fuchsia' }
  }
  if (status === 'closed' && closure === 'scrapped') return { label: 'Scrapped — closed', short: 'Scrapped', tone: 'slate' }
  if (status === 'closed' && closure === 'discarded') return { label: 'Discarded — never sent', short: 'Discarded', tone: 'slate' }
  // Its own group in Waiting on you: the manager's, before the coordinator's.
  if (status === 'not_repairable' && awaitingManager) {
    return { label: 'Not repairable — waiting for a Revive Lab manager to approve', short: 'Pending Revive Lab manager approval', tone: 'rose' }
  }
  if (status === 'not_repairable' && proposal) {
    return {
      ...STATUS.not_repairable,
      label: proposal === 'scrap' ? 'Not repairable — to scrap' : proposal === 'oem' ? 'Not repairable — to send to the OEM' : 'Not repairable — to send back',
    }
  }
  return STATUS[status] ?? { label: status, short: status, tone: 'slate' }
}

/**
 * The status filter's value: the approvals each on their own line (16 Dec) — Manager approval (Not repairable,
 * a Revive Lab manager), Project head approval (another state's Revive Lab) and Regional approval.
 */
export type StatusKey = TicketStatus | 'nr_manager' | 'aw_head'
export const statusKey = (t: { status: TicketStatus; nr_approved_at?: string | null; approval?: Pick<Approval, 'status' | 'head_id'> | null }): StatusKey =>
  t.status === 'not_repairable' && !t.nr_approved_at ? 'nr_manager'
  : t.status === 'awaiting_approval' && waitsOnHead(t.approval) ? 'aw_head'
  : t.status
export const STATUS_KEY_ORDER: StatusKey[] = STATUS_ORDER.flatMap(s =>
  s === 'awaiting_approval' ? ['aw_head', s] as StatusKey[] : s === 'not_repairable' ? ['nr_manager', s] as StatusKey[] : [s])
export const statusKeyLabel = (k: string): string =>
  k === 'nr_manager' ? 'Pending Revive Lab manager approval' : k === 'aw_head' ? 'Pending project head approval'
  : k === 'awaiting_approval' ? 'Pending Regional admin approval' : STATUS[k as TicketStatus]?.short ?? k

/** Not repairable, and waiting for a manager of its Revive Lab to approve that (rl_0034). */
export const awaitingManager = (t: { status: TicketStatus; nr_approved_at?: string | null }): boolean =>
  t.status === 'not_repairable' && !t.nr_approved_at

/** Badge colours per tone, light and dark both — the tokens flip underneath. */
export const TONE_CLASS: Record<Tone, string> = {
  red: 'bg-cyrixRed-100 text-cyrixRed-900',
  amber: 'bg-amber-100 text-amber-900',
  sky: 'bg-sky-100 text-sky-900',
  indigo: 'bg-indigo-100 text-indigo-900',
  lime: 'bg-lime-100 text-lime-900',
  teal: 'bg-teal-100 text-teal-900',
  green: 'bg-green-100 text-green-900',
  violet: 'bg-violet-100 text-violet-900',
  orange: 'bg-orange-100 text-orange-900',
  yellow: 'bg-yellow-100 text-yellow-900',
  cyan: 'bg-cyan-100 text-cyan-900',
  rose: 'bg-rose-100 text-rose-900',
  slate: 'bg-slate-100 text-slate-900',
  fuchsia: 'bg-fuchsia-100 text-fuchsia-900',
  emerald: 'bg-emerald-100 text-emerald-900',
  pink: 'bg-pink-100 text-pink-900',
  blue: 'bg-blue-100 text-blue-900',
}

/** An icon on a soft patch of its colour: section headings and the history. */
export const TONE_SOFT: Record<Tone, string> = {
  red: 'bg-cyrixRed-100 text-cyrixRed-700',
  amber: 'bg-amber-100 text-amber-700',
  sky: 'bg-sky-100 text-sky-700',
  indigo: 'bg-indigo-100 text-indigo-700',
  lime: 'bg-lime-100 text-lime-700',
  teal: 'bg-teal-100 text-teal-700',
  green: 'bg-green-100 text-green-700',
  violet: 'bg-violet-100 text-violet-700',
  orange: 'bg-orange-100 text-orange-700',
  yellow: 'bg-yellow-100 text-yellow-700',
  cyan: 'bg-cyan-100 text-cyan-700',
  rose: 'bg-rose-100 text-rose-700',
  slate: 'bg-slate-100 text-slate-700',
  fuchsia: 'bg-fuchsia-100 text-fuchsia-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  pink: 'bg-pink-100 text-pink-700',
  blue: 'bg-blue-100 text-blue-700',
}

/**
 * An icon in its colour on a plain ground — a tab, a button. Literal shades
 * that read on white and on the dark page alike.
 */
export const TONE_TEXT: Record<Tone, string> = {
  red: 'text-cyrixRed-600',
  amber: 'text-amber-600',
  sky: 'text-sky-600',
  indigo: 'text-indigo-500',
  lime: 'text-lime-600',
  teal: 'text-teal-600',
  green: 'text-green-600',
  violet: 'text-violet-500',
  orange: 'text-orange-600',
  yellow: 'text-yellow-600',
  cyan: 'text-cyan-600',
  rose: 'text-rose-600',
  slate: 'text-slate-500',
  fuchsia: 'text-fuchsia-600',
  emerald: 'text-emerald-600',
  pink: 'text-pink-600',
  blue: 'text-blue-600',
}

/** Chart fills, in the same order of meaning as the badges. */
export const TONE_FILL: Record<Tone, string> = {
  red: '#e30613',
  amber: '#d97706',
  sky: '#0284c7',
  indigo: '#4f46e5',
  lime: '#65a30d',
  teal: '#0d9488',
  green: '#16a34a',
  violet: '#7c3aed',
  orange: '#ea580c',
  yellow: '#ca8a04',
  cyan: '#0891b2',
  rose: '#e11d48',
  slate: '#64748b',
  fuchsia: '#c026d3',
  emerald: '#059669',
  pink: '#db2777',
  blue: '#2563eb',
}

/** The edge of a control lit in its tone — a filter that is narrowing the list. */
export const TONE_EDGE: Record<Tone, string> = {
  red: 'border-cyrixRed-300',
  amber: 'border-amber-300',
  sky: 'border-sky-300',
  indigo: 'border-indigo-300',
  lime: 'border-lime-300',
  teal: 'border-teal-300',
  green: 'border-green-300',
  violet: 'border-violet-300',
  orange: 'border-orange-300',
  yellow: 'border-yellow-300',
  cyan: 'border-cyan-300',
  rose: 'border-rose-300',
  slate: 'border-slate-300',
  fuchsia: 'border-fuchsia-300',
  emerald: 'border-emerald-300',
  pink: 'border-pink-300',
  blue: 'border-blue-300',
}

/** A filled dot in the tone's colour — a tab, a marker beside a label. */
export const TONE_DOT: Record<Tone, string> = {
  red: 'bg-cyrixRed-600',
  amber: 'bg-amber-500',
  sky: 'bg-sky-500',
  indigo: 'bg-indigo-500',
  lime: 'bg-lime-500',
  teal: 'bg-teal-500',
  green: 'bg-green-500',
  violet: 'bg-violet-500',
  orange: 'bg-orange-500',
  yellow: 'bg-yellow-500',
  cyan: 'bg-cyan-500',
  rose: 'bg-rose-500',
  slate: 'bg-slate-400',
  fuchsia: 'bg-fuchsia-500',
  emerald: 'bg-emerald-500',
  pink: 'bg-pink-500',
  blue: 'bg-blue-500',
}

/**
 * RL-01 … RL-09, RL-10 … RL-99, then RL-100.
 *
 * Padded to two and never cut: the database's own generated column does
 * the same, and a helper that truncated 100 to "10" would show a second
 * ticket's number on the first.
 */
export function ticketCode(n: number, series: 'RL' | 'WRL' = 'RL'): string {
  return `${series}-${n < 10 ? '0' : ''}${n}`
}

/**
 * "RL-07", "rl-7", "7" → "RL-07"; "WRL-3", "wrl3" → "WRL-03". Anything else → null.
 * A warehouse's tickets are numbered on their own (rl_0063), so a number alone is not a ticket: its code is.
 */
export function parseTicketCode(raw: string | null | undefined): string | null {
  const m = String(raw ?? '').trim().match(/^(w?rl)?\s*-?\s*0*(\d{1,7})$/i)
  if (!m) return null
  const n = Number(m[2])
  return Number.isInteger(n) && n > 0 ? ticketCode(n, m[1]?.toLowerCase() === 'wrl' ? 'WRL' : 'RL') : null
}

export interface Me {
  employee_id: string
  is_engineer: boolean
  is_coordinator: boolean
  is_manager: boolean
  is_admin: boolean
  is_sw_admin: boolean
  trc_ids: string[]
  /** Buys what engineers request as a purchase, for the Revive Labs ticked (rl_0013). */
  is_purchase?: boolean
  /** Approves where a spare goes: an admin of a Regional Revive Lab (rl_0014). */
  approves?: boolean
  /** Only watches: the tickets of the Revive Labs ticked for them, with nothing to press (rl_0039). */
  is_observer?: boolean
  /** An Observer who also raises tickets, as a field engineer does (rl_0040). */
  may_raise?: boolean
  /** Raises their warehouse's defective spares themselves, as a field engineer does (rl_0063). */
  is_warehouse?: boolean
  /** The warehouse(s) they raise for: their card offers only these. */
  warehouse_ids?: string[]
}

/* ------------------------------------------------------------------ */

/**
 * Which state a Revive Lab or a BEMMP is for. No state is Regional: every
 * state's. A field engineer's route card offers the state's own and the
 * Regional ones; any other Revive Lab is asked for, and approved first.
 */
export const serves = (x: { state: string | null }, state: string | null | undefined): boolean =>
  !x.state || x.state === state

export const stateLabel = (state: string | null | undefined): string => state || 'Regional'

/**
 * Who approves where a spare goes, by name: the admins of a Regional Revive
 * Lab — or every admin, while no Regional Revive Lab has one. The same rule
 * as revive_approves(), so the name shown is the person who can.
 */
export function approversOf(
  members: ReadonlyArray<{ full_name: string; is_admin: boolean; trc_ids: string[] }>,
  labs: ReadonlyArray<{ id: string; state: string | null }>,
): string[] {
  const regional = new Set(labs.filter(l => !l.state).map(l => l.id))
  const admins = members.filter(m => m.is_admin)
  const there = admins.filter(m => m.trc_ids.some(id => regional.has(id)))
  return (there.length ? there : admins).map(m => m.full_name)
}

/** "Henry", "Henry or Saranya", "Henry, Anu or Saranya". */
export function orList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
}

export type ApprovalKind = 'raise' | 'transfer' | 'return'
export type ApprovalStatus = 'pending' | 'approved' | 'declined' | 'cancelled' | 'sent'

/** A request to go to another Revive Lab, and what became of it (rl_0014). */
export interface Approval {
  id: string
  /** raise: another state's Revive Lab, asked for on the route card. transfer: the desk moving a ticket on. */
  kind: ApprovalKind
  status: ApprovalStatus
  from_trc_id: string | null
  from_trc_name: string | null
  asked_trc_id: string
  asked_trc_name: string
  /** What was approved — which may not be what was asked for. */
  to_trc_id: string
  to_trc_name: string
  to_trc_state: string | null
  reason: string
  /** Where a transfer carries on from if it is not approved. */
  back_to: TicketStatus | null
  requested_by_name: string
  requested_at: string
  decided_by_name: string | null
  decided_at: string | null
  decision_note: string | null
  /** Another state's Revive Lab: the BEMMP's project head approves first (rl_0047). */
  head_id?: string | null
  head_name?: string | null
  head_decided_at?: string | null
  head_note?: string | null
}

/** Another state's Revive Lab with a project head: the head alone approves it (rl_0048). */
export const waitsOnHead = (a: Pick<Approval, 'status' | 'head_id'> | null | undefined): boolean =>
  !!a && a.status === 'pending' && !!a.head_id

/** Not repairable: what the engineer proposes becomes of it. */
export type Proposal = 'scrap' | 'return' | 'oem'

export const PROPOSAL_LABEL: Record<Proposal, string> = {
  scrap: 'Move to scrap',
  return: 'Send back to the field engineer',
  oem: 'Send to OEM',
}

/* ------------------------------------------------------------------ */

/** A component request, as the ticket list carries it: enough to know whose move it is. */
export type PartRoute = 'local' | 'purchase'

/**
 * A component request's journey (rl_0016). Everything asked for reaches the
 * coordinator first: they buy it locally, or pass it to Purchase. Whoever
 * buys it attaches the bill; the coordinator then writes it into the Revive
 * Lab's stock and sends it to the engineer, who confirms it. A request for
 * the stock, with no ticket (PR-01 on, rl_0044), ends there: stocked.
 */
export type PartStatus =
  | 'requested' | 'forwarded' | 'accepted' | 'bought' | 'sent' | 'received' | 'stocked' | 'declined' | 'cancelled'

export interface PartSummary {
  id: string
  route: PartRoute
  status: PartStatus
}

/** Stock an engineer has taken, and whether the coordinator has approved it (rl_0016). */
export type StockUseStatus = 'requested' | 'approved' | 'declined' | 'cancelled'

export interface StockUseSummary {
  id: string
  status: StockUseStatus
}

export const STOCK_USE_STATUS: Record<StockUseStatus, { label: string; tone: Tone }> = {
  requested: { label: 'Waiting for the coordinator', tone: 'orange' },
  approved: { label: 'Off the stock', tone: 'green' },
  declined: { label: 'Not approved', tone: 'rose' },
  cancelled: { label: 'Taken back', tone: 'slate' },
}

export const PART_ROUTE_LABEL: Record<PartRoute, string> = {
  local: 'Local purchase',
  purchase: 'Purchase',
}

export const PART_STATUS: Record<PartStatus, { label: string; tone: Tone }> = {
  requested: { label: 'With the coordinator', tone: 'orange' },
  forwarded: { label: 'With Purchase', tone: 'amber' },
  accepted: { label: 'Being purchased', tone: 'yellow' },
  bought: { label: 'Purchased — to go into stock', tone: 'violet' },
  sent: { label: 'Sent — engineer to confirm', tone: 'cyan' },
  received: { label: 'Confirmed', tone: 'green' },
  stocked: { label: 'In stock', tone: 'green' },
  declined: { label: 'Declined', tone: 'rose' },
  cancelled: { label: 'Cancelled', tone: 'slate' },
}

/** Where the coordinator's local purchase stands, while it is being bought (rl_0019). */
export type PartProgress = 'enquiry_given' | 'order_placed'

export const PART_PROGRESS: Record<PartProgress, string> = {
  enquiry_given: 'Enquiry given',
  order_placed: 'Order placed',
}

/**
 * A request's status as it reads: Purchase's order says when it is due,
 * since it waits with the coordinator until it arrives (rl_0019).
 */
export function partStatusLook(r: { route: PartRoute; status: PartStatus; po_number?: string | null; edd?: string | null }): { label: string; tone: Tone } {
  if (r.status === 'bought' && r.route === 'purchase' && r.po_number) {
    const due = r.edd ? new Date(r.edd.slice(0, 10) + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null
    return { label: due ? `Ordered — due ${due}` : 'Ordered', tone: 'violet' }
  }
  return PART_STATUS[r.status]
}

/** "PO 1042", but "PO/2026/42" as it is — a number that says PO already is not told twice. */
export const poLabel = (po: string) => (/^p.?s?o(?![a-z])/i.test(po.trim()) ? po.trim() : `PO ${po.trim()}`)

/** Still going: it has not reached the engineer, and nobody has given up on it. */
export const partOpen = (s: PartStatus) =>
  s === 'requested' || s === 'forwarded' || s === 'accepted' || s === 'bought'

export interface TicketLike {
  status: TicketStatus
  trc_id: string
  engineer_id: string | null
  stakeholder_id: string
  raised_by: string
  parts?: readonly PartSummary[] | null
  stock?: readonly StockUseSummary[] | null
  closure?: Closure | null
  proposal?: Proposal | null
  /** Not repairable: when a manager approved it (rl_0034). */
  nr_approved_at?: string | null
  approval?: Pick<Approval, 'kind' | 'status' | 'head_id'> | null
  /** Its latest transfer to another field engineer (rl_0028). */
  handover?: { status: 'pending' | 'accepted' | 'declined' | 'cancelled'; to_id: string } | null
}

/**
 * The desk of that Revive Lab: one of its coordinators, or a Revive Lab
 * admin. A manager is not the desk — they approve a spare as not repairable
 * and it passes to the coordinator; taking a spare in, assigning it, its
 * components and sending it out are not theirs (rl_0036, the user, 1 Oct:
 * "only coordinator should have it", then "coordinator and admin only").
 */
export function runsTrc(me: Me | null | undefined, trcId: string): boolean {
  return !!me && (me.is_admin || (me.is_coordinator && me.trc_ids.includes(trcId)))
}

/** A manager of that Revive Lab: approves a spare as not repairable (rl_0034). */
export function managesTrc(me: Me | null | undefined, trcId: string): boolean {
  return !!me && me.is_manager && me.trc_ids.includes(trcId)
}

/** Not repairable, waiting on this manager's approval: its own card and sub-tab in Waiting on you (the user, 12 Nov). */
export function isMyApproval(t: { status: TicketStatus; nr_approved_at?: string | null; trc_id: string }, me: Me | null | undefined): boolean {
  return awaitingManager(t) && managesTrc(me, t.trc_id)
}

/**
 * Somebody who only watches (rl_0039): an Observer with no other Revive Lab
 * role. They get a plain dashboard and the tickets of the Revive Labs ticked
 * for them — no Waiting on you, no ticket to raise, nothing to press (the
 * user, 1 Oct: "for observer just basic dashboard without waiting for you,
 * and ticket log").
 */
export function observesOnly(me: Me | null | undefined): boolean {
  return !!me && !!me.is_observer
    && !(me.is_engineer || me.is_coordinator || me.is_manager || me.is_admin || me.is_purchase)
}

/** Holds the Purchase role for that Revive Lab. */
export function buysFor(me: Me | null | undefined, trcId: string): boolean {
  return !!me && !!me.is_purchase && me.trc_ids.includes(trcId)
}

/**
 * Purchase sees a request only once the coordinator has passed it to them (the purchase team,
 * 14 Oct): an engineer choosing "Purchase" leaves it with the coordinator until it is forwarded.
 */
// The database decides the rest (rl_0052): a declined request comes back only when Purchase declined it.
const PASSED_TO_PURCHASE: ReadonlySet<PartStatus> = new Set(['forwarded', 'accepted', 'bought', 'sent', 'received', 'stocked', 'declined'])
export function purchaseSees(me: Me | null | undefined, r: { route: PartRoute; status: PartStatus; trc_id: string }): boolean {
  return r.route === 'purchase' && PASSED_TO_PURCHASE.has(r.status) && buysFor(me, r.trc_id)
}

/** Who buys a request: the desk for a local purchase, Purchase for a purchase. */
export function handlesPart(me: Me | null | undefined, route: PartRoute, trcId: string): boolean {
  return route === 'local' ? runsTrc(me, trcId) : buysFor(me, trcId)
}

/**
 * May ask for a component for that Revive Lab's stock, with no ticket under
 * it (rl_0044; the user, 7 Oct: "TRC eng, or coordinator"): its engineers,
 * and its desk.
 */
export function requestsStockAt(me: Me | null | undefined, trcId: string): boolean {
  return runsTrc(me, trcId) || (!!me && me.is_engineer && me.trc_ids.includes(trcId))
}

/** Requests for the stock waiting on this person: to take on, order, or add to stock. */
export function stockRequestsWaitingOn(
  requests: ReadonlyArray<{ ticket_id: string | null; trc_id: string; route: PartRoute; status: PartStatus }>,
  me: Me | null | undefined,
): number {
  return requests.filter(r => r.ticket_id === null && partActor(r, me, r.trc_id, null)).length
}

/**
 * Whose move a component request is now (rl_0016). It starts and ends with
 * the Revive Lab: the coordinator decides how it is bought and writes what
 * came back into stock; Purchase buys what is passed to them; the engineer
 * confirms it and carries on.
 */
export function partActor(
  part: { route: PartRoute; status: PartStatus },
  me: Me | null | undefined,
  trcId: string,
  engineerId?: string | null,
): boolean {
  switch (part.status) {
    case 'requested': return runsTrc(me, trcId)
    case 'forwarded': return buysFor(me, trcId)
    case 'accepted': return handlesPart(me, part.route, trcId)
    case 'bought': return runsTrc(me, trcId)
    case 'sent': return !!me && !!engineerId && engineerId === me.employee_id
    default: return false
  }
}

export type Action =
  | 'accept' | 'assign' | 'start' | 'return' | 'complete' | 'observe'
  | 'dispatch' | 'transfer' | 'received' | 'close_ticket' | 'courier'
  | 'use_part' | 'request_part' | 'expect' | 'scrap'
  | 'approve' | 'decline_approval' | 'send' | 'cancel_transfer' | 'reroute' | 'discard'
  | 'hand_over' | 'accept_handover' | 'decline_handover' | 'cancel_handover'
  | 'approve_nr' | 'decline_nr'
  | 'request_pi' | 'pi_received'

/**
 * What this person may do to this ticket now, in the order the buttons
 * should appear — the forward move first, the side-steps after.
 *
 * What is done to one component request — accept it, buy it, confirm it —
 * sits on the request itself, not here.
 */
export function actionsFor(t: TicketLike, me: Me | null | undefined): Action[] {
  if (!me) return []
  const desk = runsTrc(me, t.trc_id)
  const mine = t.engineer_id === me.employee_id
  const sender = t.raised_by === me.employee_id || t.stakeholder_id === me.employee_id
  const open = t.approval && (t.approval.status === 'pending' || t.approval.status === 'approved') ? t.approval : null
  const out: Action[] = []

  // Going to another Revive Lab (rl_0014): the Regional Revive Lab admins
  // decide; approved, whoever asked sends it — the field engineer for their
  // own ticket, the desk for a transfer.
  // Another state's Revive Lab: its BEMMP's project head; with no head, the Regional admins (rl_0048).
  if (t.status === 'awaiting_approval') {
    const head = waitsOnHead(t.approval)
    if (head ? t.approval!.head_id === me.employee_id || me.is_sw_admin : me.approves) out.push('approve', 'decline_approval')
  }
  if (t.status === 'approved' && open && (open.kind === 'raise' ? sender : desk)) out.push('send')
  // Not approved: their own state's or a Regional Revive Lab instead.
  if (sender && t.status === 'not_approved') out.push('reroute')

  if (desk && (t.status === 'pending_acceptance' || t.status === 'transferred')) out.push('accept')
  // Approved for this lab and already here without the Send (rl_0074, RL-935).
  if (desk && t.status === 'approved' && open?.kind === 'raise') out.push('accept')
  // Whoever sent it in, until it arrives: a card is often raised before the
  // courier has given a tracking number (rl_0011).
  if (sender && t.status === 'pending_acceptance') out.push('courier')
  if (mine && t.status === 'assigned') out.push('start')
  if (mine && t.status === 'in_repair') out.push('complete')
  // While it is being repaired — and while a component for it is on its way.
  if (mine && (t.status === 'in_repair' || PARTS_STATUSES.includes(t.status))) out.push('use_part', 'request_part', 'observe', 'expect')
  // Many parts: the field engineer raises a PI in the other software (rl_0055). Asked with no component on its way;
  // once its parts reach the Revive Lab, the engineer carries on.
  if (mine && t.status === 'in_repair') out.push('request_pi')
  if (mine && t.status === 'pi_requested') out.push('pi_received', 'observe', 'expect')
  if (desk && (t.status === 'accepted' || t.status === 'assigned')) out.push('assign')
  if (desk && (t.status === 'repaired' || t.status === 'service_denied')) out.push('dispatch')
  // Not repairable waits for a manager of its Revive Lab — any of them, the
  // engineer too when they are one (rl_0035: "if only 1 manager in trc then
  // what happens") — before the coordinator moves it (rl_0034).
  const waits = awaitingManager(t)
  if (waits && managesTrc(me, t.trc_id)) out.push('approve_nr', 'decline_nr')
  // Approved, it passes to the desk: the one move the engineer proposed —
  // dispatched back, or to the OEM (rl_0033), or scrapped. The manager who
  // approved it is not offered it (rl_0036). A repair closed by an app from
  // before the proposal leaves the desk both (rl_0014).
  if (desk && t.status === 'not_repairable' && !waits) {
    if (t.proposal !== 'scrap') out.push('dispatch')
    if (t.proposal !== 'return' && t.proposal !== 'oem') out.push('scrap')
  }
  // Only the field engineer it was sent back to: the Revive Lab dispatched
  // it and cannot know it has landed (rl_0005). Not going to be there, they
  // hand it to one who will — and, waiting on their answer, can take it back (rl_0028).
  const handing = t.handover?.status === 'pending' ? t.handover : null
  if (t.stakeholder_id === me.employee_id && t.status === 'in_transit_return') {
    out.push(...(handing ? ['cancel_handover' as const] : ['received' as const, 'hand_over' as const]))
  }
  // Asked to take it over: theirs to accept or decline. Accepted, it is theirs — the same two buttons, and on.
  if (handing && handing.to_id === me.employee_id && t.status === 'in_transit_return') out.push('accept_handover', 'decline_handover')
  // Back in their hands: they fit it, then close the ticket saying whether it works.
  if (t.stakeholder_id === me.employee_id && t.status === 'received_back') out.push('close_ticket')
  if (mine && (t.status === 'assigned' || t.status === 'in_repair')) out.push('return')
  if (desk && (t.status === 'accepted' || t.status === 'assigned' || t.status === 'in_repair')) out.push('transfer')
  if (desk && open?.kind === 'transfer' && (t.status === 'awaiting_approval' || t.status === 'approved')) out.push('cancel_transfer')
  // A return to another state's Revive Lab, asked for by the field engineer (rl_0047).
  if (t.stakeholder_id === me.employee_id && open?.kind === 'return' && t.status === 'awaiting_approval') out.push('cancel_transfer')
  // A ticket raised for another state's Revive Lab that never went anywhere.
  if (sender && (t.status === 'not_approved' || (open?.kind === 'raise' && (t.status === 'awaiting_approval' || t.status === 'approved')))) {
    out.push('discard')
  }

  return out
}

/**
 * Components waiting on this person: a request whose move is theirs, and
 * stock an engineer has taken that the desk has not approved yet.
 */
export function partsWaitingOn(t: TicketLike, me: Me | null | undefined): number {
  if (!me) return 0
  const requests = (t.parts ?? []).filter(p => partActor(p, me, t.trc_id, t.engineer_id)).length
  const stock = runsTrc(me, t.trc_id)
    ? (t.stock ?? []).filter(u => u.status === 'requested').length
    : 0
  return requests + stock
}

const SIDE_STEPS: readonly Action[] = [
  'transfer', 'return', 'observe', 'courier', 'use_part', 'request_part', 'expect',
  'decline_approval', 'cancel_transfer', 'discard', 'request_pi', 'pi_received', 'hand_over', 'cancel_handover', 'decline_handover', 'decline_nr',
]

/**
 * Whether a ticket is waiting on this person specifically, for "Waiting on
 * you". Reassigning is a choice the desk has, not a wait: once an engineer
 * has it, it waits on the engineer (the user, 23 Sep: "how is assigned
 * waiting for him?").
 */
export function waitingOnMe(t: TicketLike, me: Me | null | undefined): boolean {
  const forward = (a: Action) => !SIDE_STEPS.includes(a) && !(a === 'assign' && t.status !== 'accepted')
  /*
    The desk's queue is the coordinator's (the user, 29 Sep: "why in manager
    the pending of coordinator role showing?"). An admin has the desk's
    buttons at every Revive Lab, to step in; what waits on them is the desk
    work of the Revive Labs they coordinate, and whatever else is theirs —
    an approval, a repair of their own. A manager has no desk buttons at
    all (rl_0036): approving a spare as not repairable is what waits on them.
  */
  const queue = me?.is_admin ? { ...me, is_admin: false } : me
  // Asked to raise a PI for the parts, in the other software: the field engineer's until the parts reach the Revive Lab (rl_0055).
  if (t.status === 'pi_requested' && !!me && t.stakeholder_id === me.employee_id) return true
  return actionsFor(t, queue).some(forward) || partsWaitingOn(t, queue) > 0
}

/**
 * In which of this person's roles a ticket waits on them — the sub-tabs of Waiting on you
 * (the user, 12 Nov: "add all, and role wise also, split everything else").
 */
export type WaitRole = 'manager' | 'coordinator' | 'engineer' | 'purchase' | 'approver' | 'field'
export const WAIT_ROLES: ReadonlyArray<{ id: WaitRole; label: string }> = [
  { id: 'manager', label: 'Manager approval' },
  { id: 'coordinator', label: 'Coordinator' },
  { id: 'engineer', label: 'Revive Lab engineer' },
  { id: 'purchase', label: 'Purchase' },
  { id: 'approver', label: 'Approver' },
  { id: 'field', label: 'Field engineer' },
]
export function waitRole(t: TicketLike, me: Me | null | undefined): WaitRole {
  if (!me) return 'coordinator'
  if (isMyApproval(t, me)) return 'manager'
  // Their own, with no Revive Lab role at all: raised by them, sent back to them, a PI to raise.
  const base: Me = { ...me, is_engineer: false, is_coordinator: false, is_manager: false, is_admin: false, is_purchase: false, approves: false }
  if (waitingOnMe(t, base)) return 'field'
  if (me.approves && waitingOnMe(t, { ...base, approves: true })) return 'approver'
  if (me.is_engineer && waitingOnMe(t, { ...base, is_engineer: true })) return 'engineer'
  if (me.is_purchase && waitingOnMe(t, { ...base, is_purchase: true })) return 'purchase'
  return 'coordinator'
}

/**
 * What the Revive Lab says a spare is, on arrival (rl_0024): its category,
 * which sets how long the Revive Lab may keep it, and whether it is
 * critical. A spare under a CAMC contract is always critical — the route
 * card says so, and nobody changes it.
 */
export type SpareCategory = 'A' | 'B' | 'C'
export type Criticality = 'critical' | 'non_critical'
export type ContractType = 'AMC' | 'CAMC' | 'OTS'

/** How a contract type reads (rl_0057: OTS / Stock). */
export const CONTRACT_LABEL: Record<ContractType, string> = { AMC: 'AMC', CAMC: 'CAMC', OTS: 'OTS / Stock' }

/**
 * Whoever raised a ticket corrects what they entered on the route card: the field engineer until the Revive Lab
 * accepts it, the coordinator until it is dispatched back (rl_0057; the database says the same).
 */
export function canEditCard(t: TicketLike & { raised_as?: 'engineer' | 'coordinator' }, me: Me | null | undefined): boolean {
  if (!me) return false
  // An admin edits every route card, at any stage (rl_0073, 25 Nov).
  if (me.is_admin) return true
  if (t.raised_by !== me.employee_id) return false
  return t.raised_as === 'coordinator'
    ? !['in_transit_return', 'received_back', 'closed'].includes(t.status)
    : ['awaiting_approval', 'approved', 'not_approved', 'pending_acceptance'].includes(t.status)
}

export const SPARE_CATEGORIES: readonly SpareCategory[] = ['A', 'B', 'C']

/** Days the Revive Lab has to repair it, from acceptance until the engineer closes the repair (rl_0030). */
export const CATEGORY_TAT_DAYS: Record<SpareCategory, number> = { A: 3, B: 2, C: 1 }

export const CRITICALITY_LABEL: Record<Criticality, string> = { critical: 'Critical', non_critical: 'Non-critical' }

/** From acceptance until it is dispatched back: while the desk may still change them. */
const CLASSIFIABLE: readonly TicketStatus[] = [
  'accepted', 'assigned', 'in_repair', 'parts_requested', 'parts_ordered', 'parts_ready', 'pi_requested',
  'repaired', 'not_repairable', 'service_denied', 'awaiting_approval', 'approved',
]

export function canClassify(
  t: { trc_id: string; status: TicketStatus; accepted_at?: string | null },
  me: Me | null | undefined,
): boolean {
  return runsTrc(me, t.trc_id) && !!t.accepted_at && CLASSIFIABLE.includes(t.status)
}

/**
 * Tickets in groups by where they stand — Pending acceptance, Pending
 * dispatch … — in the order a spare goes through them, for a list of what
 * is waiting on somebody (the user, 23 Sep).
 */
export function statusGroups<T extends TicketLike>(rows: readonly T[]): Array<{ key: string; label: string; tone: Tone; rows: T[] }> {
  const groups = new Map<string, { key: string; label: string; tone: Tone; order: number; rows: T[] }>()
  for (const t of rows) {
    const waits = awaitingManager(t)
    const look = statusLook(t.status, t.closure, t.proposal, waits)
    const key = look.short
    // The manager's approval comes just before the coordinator's not-repairable moves.
    const g = groups.get(key) ?? { key, label: look.short, tone: look.tone, order: waits ? 5.1 : STATUS[t.status]?.order ?? 99, rows: [] }
    g.rows.push(t)
    groups.set(key, g)
  }
  return [...groups.values()].sort((a, b) => a.order - b.order).map(({ key, label, tone, rows }) => ({ key, label, tone, rows }))
}

/* ------------------------------------------------------------------ */

export type TabId = 'all' | 'mine' | 'repair' | 'assigned' | 'unassigned' | 'parts' | 'open' | 'closed'

export interface TicketTab {
  id: TabId
  label: string
  /** The colour of what the tab holds, so the row of them reads at a glance. */
  tone: Tone
  match: (t: TicketLike) => boolean
}

/**
 * The tabs on the ticket list, by what the person does.
 *
 * The desk sorts what has no engineer yet and what is waiting on a
 * component. An engineer follows repairs and assignments. Purchase sees
 * what came to them as a purchase request (the database shows them nothing
 * else), with what is still to be bought apart. Anybody else, a field
 * engineer, sees theirs open and closed.
 */
export function ticketTabs(me: Me | null | undefined): TicketTab[] {
  const closed = (t: TicketLike) => t.status === 'closed'
  const partsPending = (t: TicketLike) => PARTS_STATUSES.includes(t.status)

  // What waits on this person, whoever they are — second, after All (the user, 23 Sep).
  const mine: TicketTab = { id: 'mine', label: 'Waiting on you', tone: 'rose', match: t => waitingOnMe(t, me) }

  if (me && (me.is_coordinator || me.is_manager || me.is_admin)) {
    return [
      { id: 'all', label: 'All', tone: 'slate', match: () => true },
      mine,
      { id: 'unassigned', label: 'Not assigned', tone: 'red', match: t => ['pending_acceptance', 'transferred', 'accepted'].includes(t.status) },
      { id: 'parts', label: 'Component pending', tone: 'orange', match: partsPending },
      { id: 'closed', label: 'Closed', tone: 'green', match: closed },
    ]
  }
  if (me?.is_engineer) {
    return [
      { id: 'all', label: 'All', tone: 'slate', match: () => true },
      mine,
      { id: 'repair', label: 'In repair', tone: 'indigo', match: t => REPAIRING.includes(t.status) },
      { id: 'assigned', label: 'Assigned', tone: 'sky', match: t => t.status === 'assigned' },
      { id: 'closed', label: 'Closed', tone: 'green', match: closed },
    ]
  }
  if (me?.is_purchase) {
    // All is everything they can see: the purchase requests that came to
    // them, and anything else of theirs — a ticket once raised under the
    // same code was hidden here while the badge counted it.
    return [
      { id: 'all', label: 'All', tone: 'slate', match: () => true },
      mine,
      { id: 'parts', label: 'Component pending', tone: 'orange', match: t => (t.parts ?? []).some(p => p.route === 'purchase' && partOpen(p.status)) },
      { id: 'closed', label: 'Closed', tone: 'green', match: closed },
    ]
  }
  // An observer watches: nothing waits on them, so no tab says so (rl_0039).
  if (observesOnly(me)) {
    return [
      { id: 'all', label: 'All', tone: 'slate', match: () => true },
      { id: 'open', label: 'Open', tone: 'amber', match: t => !closed(t) },
      { id: 'closed', label: 'Closed', tone: 'green', match: closed },
    ]
  }
  return [
    { id: 'all', label: 'All', tone: 'slate', match: () => true },
    mine,
    { id: 'open', label: 'Open', tone: 'amber', match: t => !closed(t) },
    { id: 'closed', label: 'Closed', tone: 'green', match: closed },
  ]
}

/*
  A Revive Lab manager — not an admin too — sees the list in two (the user, 23 Oct): My tickets, what is theirs to do
  or touch, and Team tickets, everything at their Revive Labs. Nothing waits on them in the team's, so it has no
  Waiting on you; it has the desk's view of the work instead.
*/
export type TicketScope = 'mine' | 'team'

export const splitsByScope = (me: Me | null | undefined): boolean => !!me && me.is_manager && !me.is_admin && !me.is_sw_admin

/** Theirs: repairing it, raised it, sent it, or waiting on them. */
export function isMyTicket(t: TicketLike, me: Me | null | undefined): boolean {
  if (!me) return false
  const id = me.employee_id
  return t.engineer_id === id || t.raised_by === id || t.stakeholder_id === id || waitingOnMe(t, me)
}

export function scopeTabs(me: Me | null | undefined, scope: TicketScope): TicketTab[] {
  const closed = (t: TicketLike) => t.status === 'closed'
  const all: TicketTab = { id: 'all', label: 'All', tone: 'slate', match: () => true }
  const done: TicketTab = { id: 'closed', label: 'Closed', tone: 'green', match: closed }
  if (scope === 'team') {
    return [
      all,
      { id: 'unassigned', label: 'Not assigned', tone: 'red', match: t => ['pending_acceptance', 'transferred', 'accepted'].includes(t.status) },
      { id: 'repair', label: 'In repair', tone: 'indigo', match: t => t.status === 'assigned' || REPAIRING.includes(t.status) },
      { id: 'parts', label: 'Component pending', tone: 'orange', match: t => PARTS_STATUSES.includes(t.status) },
      done,
    ]
  }
  const waiting: TicketTab = { id: 'mine', label: 'Waiting on you', tone: 'rose', match: t => waitingOnMe(t, me) }
  if (me?.is_engineer) {
    return [
      all, waiting,
      { id: 'repair', label: 'In repair', tone: 'indigo', match: t => REPAIRING.includes(t.status) },
      { id: 'assigned', label: 'Assigned', tone: 'sky', match: t => t.status === 'assigned' },
      done,
    ]
  }
  return [all, waiting, { id: 'open', label: 'Open', tone: 'amber', match: t => !closed(t) }, done]
}

/**
 * Who raises tickets: whoever sends spares in. A Revive Lab's own engineer
 * repairs what arrives, its manager approves, Purchase buys for it and an
 * observer only watches; none of them sends one, so none is offered it —
 * unless they also run a desk, as a coordinator or an admin, where spares
 * arrive and cards are written for them (rl_0015, rl_0019, rl_0036,
 * rl_0039; the database refuses them too). An Observer ticked "May raise
 * tickets" raises as a field engineer does (rl_0040; the user, 1 Oct: "if
 * 1 id want to raise tickets but need to see all tickets").
 */
export function canRaise(me: Me | null | undefined): boolean {
  if (!me) return true
  const watchesOnly = !!me.is_observer && !me.may_raise
  return !(me.is_engineer || me.is_purchase || me.is_manager || watchesOnly) || me.is_coordinator || me.is_admin
}

/* ------------------------------------------------------------------ */

/** How the engineer closed the repair (rl_0013). */
export type Outcome = 'repaired' | 'not_repairable' | 'customer_denied'

export const OUTCOME_LABEL: Record<Outcome, string> = {
  repaired: 'Repaired',
  not_repairable: 'Not repairable',
  customer_denied: 'Customer denied service',
}

/* ------------------------------------------------------------------ */

/**
 * What was sent in: a spare, an accessory from the same machine — the
 * power cable, the probe — or the whole machine (rl_0019). A ticket carries
 * at least one and at most ten (rl_0011), in the order they were entered.
 */
export type ItemKind = 'spare' | 'accessory' | 'full_machine'

export interface TicketItem {
  kind: ItemKind
  name: string
}

export const ITEM_KIND_LABEL: Record<ItemKind, string> = {
  spare: 'Spare',
  accessory: 'Accessory',
  full_machine: 'Full Machine',
}

export const MAX_ITEMS = 10

/** The lines worth sending: names trimmed, blank lines dropped. */
export function cleanItems(items: readonly TicketItem[]): TicketItem[] {
  return items
    .map(i => ({ kind: i.kind, name: i.name.trim() }))
    .filter(i => i.name.length > 0)
}

/**
 * What a list or a heading calls it: the first name, and how many more.
 * A ticket from before the list existed has only its spare name.
 */
export function itemsSummary(t: { spare_name: string | null; items?: readonly TicketItem[] | null }): string | null {
  const items = t.items ?? []
  if (items.length === 0) return t.spare_name
  return items.length === 1 ? items[0].name : `${items[0].name} +${items.length - 1} more`
}

/* ------------------------------------------------------------------ */

/**
 * Which time round the spare is on: 1, then 2 once the field engineer has
 * sent it back not working, and so on (rl_0027). A later round's photos and
 * recordings are named for it, so the first round's stay.
 */
export const roundOf = (t: { field_returns?: readonly unknown[] | null }): number => (t.field_returns?.length ?? 0) + 1

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st. */
export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

/* ------------------------------------------------------------------ */

/** Enough of a history step to see what it was. */
export interface StepLike {
  kind: string
  status: string
  from_status: string | null
  action: string | null
  actor_name: string | null
  note: string | null
  at: string
}

/**
 * The desk's own raise, as the one step it was. The spare is already in the
 * coordinator's hands, so the ticket is raised and taken in at once — and
 * the database writes that as two steps in the same moment: raised, then
 * "accepted on arrival" (rl_0023). The user, 23 Sep: "why saying accepted
 * when coord raising? … merge it, for all". Every such pair, old or new,
 * becomes one step — raised at the Revive Lab, with what the coordinator
 * said the spare is — and nothing else is touched.
 */
export function mergeDeskRaise<T extends StepLike>(trail: readonly T[]): T[] {
  const out: T[] = []
  for (let i = 0; i < trail.length; i++) {
    const e = trail[i]
    const next = trail[i + 1]
    if (
      next && e.kind === 'status' && e.from_status === null && next.kind === 'status'
      && next.status === 'accepted' && next.from_status === e.status
      && next.at === e.at && next.actor_name === e.actor_name
      && (next.note ?? '').startsWith('Accepted on arrival')
    ) {
      const said = (next.note ?? '').replace(/^Accepted on arrival[^·]*(· )?/, '').trim()
      out.push({ ...e, status: 'accepted', action: 'raised_at_lab', note: said || null })
      i++
      continue
    }
    out.push(e)
  }
  return out
}
