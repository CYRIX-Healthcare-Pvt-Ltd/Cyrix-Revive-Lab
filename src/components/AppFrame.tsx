// cyrix-nav-kit v3.2 — keep identical across apps. Only Shell.tsx differs per app.
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import { Check, Grid2x2, LogOut, Menu, PanelLeft, Search, X } from 'lucide-react'
import CyraMark from '@/components/CyraMark'
import ThemeToggle from '@/components/ThemeToggle'
import ProfileCard, { type Who } from '@/components/kit/ProfileCard'
import Switcher, { isMac, useSwitcherKey } from '@/components/kit/Switcher'
import Notifier from '@/components/kit/notify'
import { TONE_SOFT, TONE_TEXT, type Tone } from '@/lib/tones'

/**
 * The frame every Cyrix module sits in (Adrian, 4 Dec 2026: "all the sub
 * applications [should] have the same nav panel design … collapsing feature,
 * icons to follow same pattern, theme switch syncing, top left logo … like
 * the landing Cyra dashboard").
 *
 *   Top bar     the portal's own: Cyra. by Cyrix at the left (back to the
 *               portal), then who is signed in, the theme switch, sign out.
 *   Left panel  on a computer: one row per page, icon on a soft patch of its
 *               tone, label, red count. A menu at its foot picks Expanded,
 *               Collapsed (64 px icons) or Expand on hover, as Supabase's
 *               dashboard does; kept under one key for every module, so the
 *               choice made in My Task holds in Travel.
 *   Bottom tabs on a phone: the same pages, then All apps.
 *
 * A module supplies only its pages (NavItem[]) and its name.
 *
 * Kit v3 adds the frame's share of the seven standards (Adrian, 4 Dec):
 * the profile card behind your face (ProfileCard), Ctrl+K / ⌘K to jump to
 * any page or app (Switcher; asks my_modules() once, on first use), toasts
 * and confirm boxes drawn here (kit/notify), and the tab title
 * "Cyra · <app> · <page>" from whichever page is open. The rest of the kit
 * (kit/states, kit/DataTable, kit/format) is for the pages themselves.
 *
 * v3.1 (5 Dec, for Travel and Revive): `actions` puts a module's own
 * buttons (bell, feedback) in the top bar before the profile card, and
 * `profileTo` adds "My profile" to the card for modules that have that page.
 *
 * v3.2 (5 Dec, Kevin): the open panel is 13 rem (208 px), not 15, so it
 * holds the labels without a band of blank space; a label too long for it
 * ends in an ellipsis and shows whole on hover.
 */
export type NavItem = {
  to: string
  label: string
  /** Phone tab label, when the full one is too long for a fifth of a screen. */
  short?: string
  icon: ComponentType<{ className?: string }>
  tone: Tone
  end?: boolean
  /** Somebody is waiting on you: shown red. */
  badge?: number
}

/** Shared by every module on app.cyrix.in (one origin, one localStorage). */
const NAV_KEY = 'cyrix.nav'

/**
 * How the panel sits, as Supabase's dashboard offers it (Adrian, 4 Dec):
 *   open    always expanded, labels showing
 *   folded  always the 64 px icon strip
 *   hover   the icon strip, opening over the page while the pointer is on it,
 *           so the page never shifts sideways
 */
export type NavMode = 'open' | 'folded' | 'hover'
const MODES: Array<{ id: NavMode; label: string }> = [
  { id: 'open', label: 'Expanded' },
  { id: 'folded', label: 'Collapsed' },
  { id: 'hover', label: 'Expand on hover' },
]

/** Each app's own fold switch before the shared one: read once so nobody's choice is lost. */
const LEGACY: Array<[key: string, foldedValue: string]> = [['workplace.sidebar', 'folded'], ['cyrix.projects.rail', 'collapsed']]

function readMode(): NavMode {
  try {
    const v = localStorage.getItem(NAV_KEY)
    if (v === 'open' || v === 'folded' || v === 'hover') return v
    for (const [key, foldedValue] of LEGACY) {
      const old = localStorage.getItem(key)
      if (old !== null) return old === foldedValue ? 'folded' : 'open'
    }
  } catch { /* private window: fall through to the default */ }
  // No choice made yet: icons only on a laptop (under 1280 px), where an open panel pushed wide tables into a sideways scroll (Workplace audit, 20 Nov).
  return typeof window !== 'undefined' && window.innerWidth < 1280 ? 'folded' : 'open'
}

function useNavMode(): [NavMode, (m: NavMode) => void] {
  const [mode, setLocal] = useState<NavMode>(readMode)
  // Another module open in another tab changes it: follow, as the theme does.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === NAV_KEY) setLocal(readMode()) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const set = (m: NavMode) => {
    try { localStorage.setItem(NAV_KEY, m) } catch { /* private window: not kept */ }
    setLocal(m)
  }
  return [mode, set]
}

export default function AppFrame({
  app, items, user, onSignOut, children, phoneBar, wide = false, actions, profileTo,
}: {
  /** The module's name, shown at the head of the panel. */
  app: string
  items: NavItem[]
  user?: Who
  onSignOut: () => void
  children: ReactNode
  /**
   * Which pages sit on the phone's bottom bar when there are more than five
   * (paths, in order); the rest open from More. Default: the first four.
   */
  phoneBar?: string[]
  /** Past 1536 px the page uses the whole width instead of an 80 rem column (wide tables). */
  wide?: boolean
  /** The module's own top-bar buttons (bell, feedback), drawn before the profile card. */
  actions?: ReactNode
  /** The module's own profile page, offered on the profile card. */
  profileTo?: string
}) {
  const [mode, setMode] = useNavMode()
  const [hovering, setHovering] = useState(false)
  const [menu, setMenu] = useState(false)
  const folded = !(mode === 'open' || (mode === 'hover' && (hovering || menu)))

  // Phone: five or fewer pages all sit on the bar; more, and four sit there with More opening the rest as a sheet.
  const crowded = items.length > 5
  const picked = (phoneBar ?? []).map(to => items.find(i => i.to === to)).filter((i): i is NavItem => !!i)
  const onBar = !crowded ? items : (picked.length ? picked : items.slice(0, 4))
  const rest = items.filter(i => !onBar.includes(i))
  const [more, setMore] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { setMore(false) }, [pathname])
  const inRest = rest.some(i => pathname.startsWith(i.to))

  const [switcher, setSwitcher] = useState(false)
  useSwitcherKey(setSwitcher)
  useEffect(() => { setSwitcher(false) }, [pathname])

  // Tab title: "Cyra · My Task · Team Task". The longest matching path wins, so "/" never shadows a deeper page.
  const here = [...items].sort((a, b) => b.to.length - a.to.length)
    .find(i => (i.end || i.to === '/' ? pathname === i.to || pathname === `${i.to}/` : pathname.startsWith(i.to)))
  useEffect(() => {
    document.title = ['Cyra', app, here && here.to !== '/' && here.label !== app ? here.label : null].filter(Boolean).join(' · ')
  }, [app, here])

  return (
    <div className="min-h-screen overflow-x-clip">
      <header className="sticky top-0 z-30 border-b border-ink-200 bg-surface print:hidden">
        <div className="flex h-14 items-center gap-3 px-4 sm:h-16 sm:px-6">
          <a href="/" className="btn-press flex shrink-0 items-center rounded-lg py-1 pr-1" aria-label="All Cyrix apps" title="All Cyrix apps">
            <CyraMark />
          </a>
          <button type="button" onClick={() => setSwitcher(true)} aria-label="Go to a page or app" title={`Go to a page or app (${isMac ? '⌘' : 'Ctrl'} K)`}
            className="ml-auto hidden h-9 w-64 items-center gap-2 whitespace-nowrap rounded-lg border border-ink-200 bg-ink-50 px-3 text-sm text-ink-400 hover:border-ink-300 md:flex">
            <Search className="h-4 w-4 shrink-0" />
            <span className="flex-1 truncate text-left">Go to…</span>
            <kbd className="rounded border border-ink-200 bg-surface px-1.5 py-0.5 text-[10px] font-medium">{isMac ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-3 md:ml-0">
            <button type="button" onClick={() => setSwitcher(true)} className="btn-icon md:hidden" aria-label="Go to a page or app">
              <Search className="h-4.5 w-4.5" />
            </button>
            {actions}
            <ProfileCard user={user} onSignOut={onSignOut} onSwitcher={() => setSwitcher(true)} profileTo={profileTo} />
            <ThemeToggle />
            <button onClick={onSignOut} className="btn-icon" aria-label="Sign out" title="Sign out">
              <LogOut className="h-4.5 w-4.5 text-cyrixRed-600" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* The outer box holds the page's space; in hover mode the panel inside opens over the page instead of pushing it. It carries z-20 itself: sticky makes it a stacking context, so without it a page's own raised boxes (filters, pinned columns) drew over the opened panel (Adrian, 5 Dec). */}
        <div className={clsx(
          'sticky top-14 z-20 hidden h-[calc(100vh-3.5rem)] shrink-0 transition-[width] duration-200 sm:top-16 sm:h-[calc(100vh-4rem)] lg:block print:!hidden',
          mode === 'open' ? 'w-52' : 'w-16',
        )}>
        <aside
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          onFocus={() => setHovering(true)}
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHovering(false) }}
          className={clsx(
            'absolute inset-y-0 left-0 z-20 flex flex-col border-r border-ink-200 bg-surface py-3 transition-[width,box-shadow] duration-200',
            folded ? 'w-16 px-2' : 'w-52 px-3',
            mode === 'hover' && !folded && 'shadow-xl',
          )}
          aria-label={`${app} pages`}
        >
          <div className={clsx('mb-2 flex h-9 items-center', folded ? 'justify-center' : 'pl-2')}>
            {folded
              ? <span className="h-1.5 w-1.5 rounded-full bg-cyrixRed-600" aria-hidden="true" />
              : <span className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">{app}</span>}
          </div>

          <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden">
            {items.map(item => (
              <PanelLink key={item.to} item={item} folded={folded} />
            ))}
          </nav>

          <div className="mt-2 flex flex-col gap-0.5 border-t border-ink-100 pt-2">
            <a href="/" title={folded ? 'All apps' : undefined}
              className={clsx('nav-link w-full', folded && 'justify-center px-0')}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-500">
                <Grid2x2 className="h-4 w-4" />
              </span>
              {!folded && <span className="truncate">All apps</span>}
            </a>
            <div className="relative">
              <button type="button" onClick={() => setMenu(m => !m)} aria-expanded={menu} aria-haspopup="menu"
                title={`Side menu: ${MODES.find(m => m.id === mode)?.label}`}
                className={clsx('nav-link w-full', folded && 'justify-center px-0')}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-400">
                  <PanelLeft className="h-4 w-4" />
                </span>
                {!folded && <span className="truncate text-ink-400">Side menu</span>}
              </button>
              {menu && (
                <ModeMenu mode={mode} onPick={m => { setMode(m); setMenu(false); if (m !== 'hover') setHovering(false) }} onClose={() => setMenu(false)} />
              )}
            </div>
          </div>
        </aside>
        </div>

        <main className={clsx('mx-auto min-w-0 max-w-7xl flex-1 px-4 py-6 pb-28 lg:pb-6', wide && '2xl:max-w-none 2xl:px-8')}>
          {children}
        </main>
      </div>

      {more && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="All pages">
          <button className="absolute inset-0 bg-black/30" aria-label="Close" onClick={() => setMore(false)} />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-ink-200 bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-ink-900">All pages</span>
              <button className="btn-icon" aria-label="Close" onClick={() => setMore(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {rest.map(item => (
                <NavLink key={item.to} to={item.to} end={item.end}
                  className={({ isActive }) => clsx('relative flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium',
                    isActive ? 'border-ink-900 bg-ink-50 text-ink-900' : 'border-ink-200 text-ink-700')}>
                  <span className={clsx('relative flex h-8 w-8 items-center justify-center rounded-lg', TONE_SOFT[item.tone])}>
                    <item.icon className="h-4.5 w-4.5" />
                    <Count n={item.badge} corner />
                  </span>
                  <span className="w-full truncate text-center">{item.label}</span>
                </NavLink>
              ))}
              <a href="/" className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl border border-ink-200 px-2 py-3 text-xs font-medium text-ink-700">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-100 text-ink-500"><Grid2x2 className="h-4.5 w-4.5" /></span>
                <span className="w-full truncate text-center">All apps</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {switcher && <Switcher app={app} pages={items.map(i => ({ to: i.to, label: i.label, icon: i.icon }))} onClose={() => setSwitcher(false)} />}
      <Notifier />

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-surface pb-[env(safe-area-inset-bottom,0px)] lg:hidden print:hidden">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${onBar.length + 1}, minmax(0, 1fr))` }}>
          {onBar.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => clsx(
                'relative flex min-w-0 flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium transition-colors',
                isActive ? 'text-[color:var(--page-strong)]' : 'text-ink-400',
              )}
            >
              <span className="relative">
                <item.icon className={clsx('h-5 w-5', TONE_TEXT[item.tone])} />
                <Count n={item.badge} corner />
              </span>
              <span className="w-full truncate text-center">{item.short ?? item.label}</span>
            </NavLink>
          ))}
          {crowded ? (
            <button type="button" onClick={() => setMore(m => !m)} aria-expanded={more}
              className={clsx('relative flex min-w-0 flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium transition-colors',
                more || inRest ? 'text-[color:var(--page-strong)]' : 'text-ink-400')}>
              <span className="relative">
                <Menu className="h-5 w-5" />
                {rest.some(i => (i.badge ?? 0) > 0) && <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-cyrixRed-600" />}
              </span>
              <span className="w-full truncate text-center">More</span>
            </button>
          ) : (
            <a href="/" className="relative flex min-w-0 flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium text-ink-400 transition-colors">
              <span className="relative"><Grid2x2 className="h-5 w-5" /></span>
              <span className="w-full truncate text-center">All apps</span>
            </a>
          )}
        </div>
      </nav>
    </div>
  )
}

/** One page in the panel: icon on its tone's soft patch, then the label and count; folded, the icon alone with a dot. */
function PanelLink({ item, folded }: { item: NavItem; folded: boolean }) {
  const count = item.badge && item.badge > 0 ? item.badge : 0
  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={`${item.label}${count ? ` · ${count} waiting` : ''}`}
      aria-label={folded ? item.label : undefined}
      className={clsx('nav-link w-full', folded && 'justify-center px-0')}
    >
      <span className={clsx('relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', TONE_SOFT[item.tone])}>
        <item.icon className="h-4 w-4" />
        {folded && <Count n={count} corner />}
      </span>
      {!folded && (
        <>
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          <Count n={count} />
        </>
      )}
    </NavLink>
  )
}

/** The three ways the panel can sit; opens upward from its button and closes on a pick, Escape or a press elsewhere. */
function ModeMenu({ mode, onPick, onClose }: { mode: NavMode; onPick: (m: NavMode) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDown = (e: PointerEvent) => { if (!ref.current?.parentElement?.contains(e.target as Node)) onClose() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [onClose])
  return (
    <div ref={ref} role="menu" aria-label="Side menu"
      className="absolute bottom-full left-0 z-30 mb-1 w-52 rounded-xl border border-ink-200 bg-surface p-1 shadow-xl">
      <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">Side menu</p>
      {MODES.map(m => (
        <button key={m.id} type="button" role="menuitemradio" aria-checked={mode === m.id} onClick={() => onPick(m.id)}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-ink-700 hover:bg-ink-100">
          <span className="flex h-4 w-4 items-center justify-center">{mode === m.id && <Check className="h-4 w-4 text-ink-900" />}</span>
          {m.label}
        </button>
      ))}
    </div>
  )
}

/** Red because a count here always means somebody is waiting on you. In a corner on an icon, or beside a name. */
function Count({ n, corner = false }: { n?: number; corner?: boolean }) {
  if (!n || n <= 0) return null
  const text = n > 99 ? '99+' : String(n)
  return corner
    ? <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-cyrixRed-600 px-1 text-[10px] font-bold text-white">{text}</span>
    : <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-cyrixRed-600 px-1.5 text-[11px] font-bold text-white">{text}</span>
}
