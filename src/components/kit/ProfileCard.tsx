// cyrix-nav-kit v3.1 — keep identical across apps.
import { useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { Grid2x2, IdCard, Keyboard, LogOut, Monitor, Moon, Sun } from 'lucide-react'
import Avatar from '@/components/Avatar'
import { readTheme, setTheme, THEME_KEY, type Theme } from '@/lib/theme'
import { isMac } from './Switcher'

/**
 * Who is signed in, the same card in every module (Adrian, 4 Dec 2026,
 * standard 1 of 7): press your face in the top bar for your name, code and
 * role, the theme (Light, Dark or System), All apps, and Sign out.
 */
export type Who = { name?: string | null; code?: string | null; avatar?: string | null; role?: string | null; email?: string | null }

const THEMES: Array<{ id: Theme; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
]

export default function ProfileCard({ user, onSignOut, onSwitcher, profileTo }: { user?: Who; onSignOut: () => void; onSwitcher: () => void; profileTo?: string }) {
  const [open, setOpen] = useState(false)
  const [theme, setLocal] = useState<Theme>(readTheme)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setLocal(readTheme())
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const pick = (t: Theme) => {
    setTheme(t)
    setLocal(t)
    // The theme switch beside this card listens for the storage event; a same-tab write sends none, so send one.
    try { window.dispatchEvent(new StorageEvent('storage', { key: THEME_KEY, newValue: t })) } catch { /* old browser: switch catches up on reload */ }
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="dialog"
        className="btn-press flex items-center gap-3 rounded-lg py-1 pl-2 pr-1 hover:bg-ink-50" title="Your profile">
        <span className="hidden text-right lg:block">
          <span className="block text-sm font-medium leading-tight text-ink-900">{user?.name}</span>
          <span className="block text-xs leading-tight text-ink-500">{user?.code}</span>
        </span>
        <Avatar name={user?.name ?? undefined} src={user?.avatar ?? undefined} size="header" />
      </button>

      {open && (
        <div role="dialog" aria-label="Your profile"
          className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-ink-200 bg-surface p-2 shadow-xl">
          <div className="flex items-center gap-3 px-2 pb-3 pt-2">
            <Avatar name={user?.name ?? undefined} src={user?.avatar ?? undefined} size="header" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-900">{user?.name ?? 'Signed in'}</p>
              <p className="truncate text-xs text-ink-500">{[user?.code, user?.role].filter(Boolean).join(' · ')}</p>
              {user?.email && <p className="truncate text-xs text-ink-400">{user.email}</p>}
            </div>
          </div>

          <div className="border-t border-ink-100 px-2 py-2.5">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">Theme</p>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-ink-100 p-1">
              {THEMES.map(t => (
                <button key={t.id} type="button" onClick={() => pick(t.id)} aria-pressed={theme === t.id}
                  className={clsx('flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium',
                    theme === t.id ? 'bg-surface text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-900')}>
                  <t.icon className="h-3.5 w-3.5" />{t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-0.5 border-t border-ink-100 pt-1.5">
            {profileTo && (
              <Link to={profileTo} onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink-700 hover:bg-ink-100">
                <IdCard className="h-4 w-4 text-ink-400" />My profile
              </Link>
            )}
            <button type="button" onClick={() => { setOpen(false); onSwitcher() }}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-ink-700 hover:bg-ink-100">
              <Keyboard className="h-4 w-4 text-ink-400" />
              <span className="flex-1">Go to a page or app</span>
              <kbd className="rounded border border-ink-200 px-1.5 py-0.5 text-[10px] text-ink-400">{isMac ? '⌘' : 'Ctrl'} K</kbd>
            </button>
            <a href="/" className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink-700 hover:bg-ink-100">
              <Grid2x2 className="h-4 w-4 text-ink-400" />All apps
            </a>
            <button type="button" onClick={onSignOut}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-cyrixRed-700 hover:bg-cyrixRed-50">
              <LogOut className="h-4 w-4" />Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
