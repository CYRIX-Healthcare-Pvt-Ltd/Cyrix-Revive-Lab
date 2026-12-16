import { useMemo } from 'react'
import { Outlet } from 'react-router-dom'
import { Boxes, ClipboardList, LayoutDashboard, ListChecks, PackagePlus, ShieldCheck, Users } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useMyTeam, usePartRequests, useTickets } from '@/lib/queries'
import { canRaise, observesOnly, stockRequestsWaitingOn, waitingOnMe, type Tone } from '@/lib/tickets'
import { indexTeam, ownerOfTicket } from '@/lib/team'
import AppFrame, { type NavItem } from '@/components/AppFrame'

/**
 * The frame every Revive Lab screen sits in.
 *
 * The shared Cyrix frame (AppFrame, cyrix-nav-kit): Cyra mark back to the
 * portal, side menu, profile card, Ctrl+K, phone tabs — the same in every
 * module, so moving between them feels like changing tab, not product.
 * Only the pages and their counts are Revive Lab's own.
 */
export default function Shell() {
  const { employee, me, signOut } = useAuth()
  const { data: tickets } = useTickets()
  const mine = (tickets ?? []).filter(t => waitingOnMe(t, me)).length
  // Component requests for the stock waiting on this person — the desk's to take on or add to stock,
  // Purchase's to order (rl_0044). They have no ticket, so Tickets cannot count them.
  // An Observer sees Stock, Spending and Scrap, view only (rl_0079, 16 Dec).
  const seesComponents = !!me && (me.is_coordinator || me.is_manager || me.is_admin || !!me.is_purchase || !!me.is_observer)
  const { data: parts } = usePartRequests(undefined, seesComponents)
  const prWaiting = stockRequestsWaitingOn(parts ?? [], me)
  /*
    My team is for the field side: a manager whose people send spares in
    (rl_0029). A Revive Lab's own manager, coordinator or engineer has a team
    too, but it is the Revive Lab's staff, who send nothing — their numbers are
    the Revive Lab's engineers, on the dashboard (the user, 23 Sep: "why trc
    manager need team tab? for them it should be their trc engineer data").
    So: anybody with people under them and no Revive Lab role, or anybody
    whose people have in fact sent a spare.
  */
  const { data: team } = useMyTeam()
  const hasTeam = useMemo(() => {
    // An observer has the dashboard and the tickets, and that is all (rl_0039).
    if (observesOnly(me)) return false
    if (!(team?.people ?? []).some(p => p.active)) return false
    const labRole = !!me && (me.is_engineer || me.is_coordinator || me.is_manager || me.is_admin || me.is_purchase)
    if (!labRole) return true
    const ix = indexTeam(team)
    return (tickets ?? []).some(t => ownerOfTicket(ix, t))
  }, [team, tickets, me])

  /*
    Two names per tab. The header has room for the whole one; the bar at
    the bottom of a phone splits its width five ways, and "People & Revive
    Labs" beside "Raise ticket" ran straight into it.
  */
  const items: NavItem[] = [
    { to: '/', label: 'Dashboard', short: 'Home', icon: LayoutDashboard, tone: 'indigo', end: true },
    { to: '/tickets', label: 'Tickets', short: 'Tickets', icon: ListChecks, tone: 'amber', badge: mine },
    ...(hasTeam ? [{ to: '/team', label: 'My team', short: 'Team', icon: Users, tone: 'violet' as Tone }] : []),
    // A Revive Lab's own engineer repairs what arrives; they never send one in.
    ...(canRaise(me) ? [{ to: '/new', label: 'Raise ticket', short: 'Raise', icon: PackagePlus, tone: 'red' as Tone }] : []),
    ...(seesComponents
      ? [{ to: '/components', label: 'Components', short: 'Parts', icon: Boxes, tone: 'orange' as Tone, badge: prWaiting }]
      // A Revive Lab engineer asks for components for the stock, with no ticket (rl_0044; the user, 7 Oct).
      : me?.is_engineer
        ? [{ to: '/components', label: 'Component requests', short: 'Parts', icon: ClipboardList, tone: 'orange' as Tone }]
        : []),
    ...(me?.is_admin
      ? [{ to: '/access', label: 'People & Revive Labs', short: 'People', icon: ShieldCheck, tone: 'violet' as Tone }]
      : []),
  ]

  const handleSignOut = async () => {
    await signOut()
    // The portal owns the session: signing out here signs out of every
    // module, so the way back is the portal's door, not this app's.
    window.location.assign('/')
  }

  return (
    <AppFrame
      app="Revive Lab"
      items={items}
      user={{ name: employee?.full_name, code: employee?.ecode, avatar: employee?.avatar, role: roleCaption(me).replace(/^ · /, '') || null }}
      onSignOut={handleSignOut}
      phoneBar={['/', '/tickets', '/new', '/components']}
    >
      <Outlet />
    </AppFrame>
  )
}

/** " · Revive Lab Coordinator", " · Revive Lab Manager + Engineer" — what the boxes add up to. */
function roleCaption(me: ReturnType<typeof useAuth>['me']): string {
  if (!me) return ''
  const parts = [
    me.is_manager && 'Revive Lab Manager',
    me.is_coordinator && 'Revive Lab Coordinator',
    me.is_engineer && 'Revive Lab Engineer',
    me.is_observer && 'Revive Lab Observer',
  ].filter(Boolean) as string[]
  if (parts.length === 0) return ''
  return ' · ' + parts[0] + (parts.length > 1 ? ` +${parts.length - 1}` : '')
}
