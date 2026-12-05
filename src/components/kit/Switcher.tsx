// cyrix-nav-kit v3 — keep identical across apps.
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { ArrowRight, CornerDownLeft, Grid2x2, Search } from 'lucide-react'
import { supabase } from '@/lib/supabase'

/**
 * Ctrl+K (⌘K on a Mac): jump to any page of this app or any other Cyra app
 * the person can open (Adrian, 4 Dec 2026, standard 2 of 7). Type to narrow,
 * arrows to move, Enter to go.
 *
 * The app list is my_modules(), the same call the portal makes for its
 * tiles, asked once on the first open and kept for this browser tab, so the
 * shortcut costs the database nothing on a visit where nobody presses it.
 */
export type Page = { to: string; label: string; icon: ComponentType<{ className?: string }> }
type Module = { code: string; name: string; path: string; description?: string | null }
type Hit = { id: string; label: string; hint: string; go: () => void; icon?: ComponentType<{ className?: string }> }

const CACHE = 'cyrix.switcher.modules'
let pending: Promise<Module[]> | null = null

function loadModules(): Promise<Module[]> {
  try {
    const hit = sessionStorage.getItem(CACHE)
    if (hit) return Promise.resolve(JSON.parse(hit) as Module[])
  } catch { /* fall through */ }
  pending ??= Promise.resolve(supabase.rpc('my_modules')).then(({ data, error }) => {
    if (error || !Array.isArray(data)) { pending = null; return [] }
    const list = (data as Module[]).filter(m => m.path).map(m => ({ code: m.code, name: m.name, path: m.path, description: m.description }))
    try { sessionStorage.setItem(CACHE, JSON.stringify(list)) } catch { /* not kept */ }
    return list
  })
  return pending
}

/** CYRA has its own accounts: the portal hands it a fresh token, as its tile does. */
async function openCyra() {
  let { data: { session } } = await supabase.auth.getSession()
  const issued = (() => {
    try { return JSON.parse(atob(session!.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).iat as number } catch { return 0 }
  })()
  if (session && Date.now() / 1000 - issued > 300) session = (await supabase.auth.refreshSession()).data.session
  if (session) window.location.assign(`/cyra/sso#pt=${encodeURIComponent(session.access_token)}`)
  else window.location.assign('/')
}

/** Opens on Ctrl+K / ⌘K anywhere, or when `open` is set by the top bar's search button. */
export function useSwitcherKey(setOpen: (v: boolean) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpen])
}

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

export default function Switcher({ app, pages, onClose }: { app: string; pages: Page[]; onClose: () => void }) {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [modules, setModules] = useState<Module[] | null>(null)
  const [at, setAt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)

  useEffect(() => {
    input.current?.focus()
    let alive = true
    void loadModules().then(m => { if (alive) setModules(m) })
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { alive = false; document.body.style.overflow = overflow }
  }, [])

  const hits = useMemo<Hit[]>(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const match = (s: string) => words.every(w => s.toLowerCase().includes(w))
    const here: Hit[] = pages.filter(p => match(`${p.label} ${app}`)).map(p => ({
      id: `p:${p.to}`, label: p.label, hint: app, icon: p.icon, go: () => { onClose(); navigate(p.to) },
    }))
    const apps: Hit[] = [
      { code: 'home', name: 'All apps', path: '/', description: 'The Cyra home screen' } as Module,
      ...(modules ?? []),
    ].filter(m => match(`${m.name} ${m.description ?? ''}`)).map(m => ({
      id: `m:${m.code}`, label: m.name, hint: m.code === 'home' ? 'Home' : 'App',
      go: () => { onClose(); if (m.code === 'cyra') void openCyra(); else window.location.assign(m.path) },
    }))
    return [...here, ...apps]
  }, [q, pages, modules, app, navigate, onClose])

  useEffect(() => { setAt(0) }, [q])
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${at}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [at])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAt(i => Math.min(i + 1, hits.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); hits[at]?.go() }
  }

  const firstApp = hits.findIndex(h => h.id.startsWith('m:'))

  return createPortal(
    <div className="fixed inset-0 z-[75] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Go to a page or app" onKeyDown={onKey}>
      <button className="absolute inset-0 bg-black/40" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-ink-200 bg-surface shadow-2xl">
        <div className="flex items-center gap-2 border-b border-ink-100 px-4">
          <Search className="h-4.5 w-4.5 shrink-0 text-ink-400" />
          <input ref={input} value={q} onChange={e => setQ(e.target.value)} placeholder="Go to a page or app…"
            role="combobox" aria-expanded="true" aria-controls="kit-switcher-list" aria-activedescendant={hits[at] ? `kit-hit-${at}` : undefined}
            className="h-12 w-full bg-transparent text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none" />
          <kbd className="hidden rounded border border-ink-200 px-1.5 py-0.5 text-[10px] font-medium text-ink-400 sm:block">Esc</kbd>
        </div>
        <ul ref={list} id="kit-switcher-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
          {hits.map((h, i) => (
            <li key={h.id} role="presentation">
              {i === 0 && !h.id.startsWith('m:') && <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">{app}</p>}
              {i === firstApp && <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">Apps</p>}
              <button id={`kit-hit-${i}`} data-i={i} role="option" aria-selected={i === at} type="button"
                onMouseMove={() => setAt(i)} onClick={h.go}
                className={clsx('flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm', i === at ? 'bg-ink-100 text-ink-900' : 'text-ink-700')}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-500">
                  {h.icon ? <h.icon className="h-4 w-4" /> : <Grid2x2 className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{h.label}</span>
                {i === at ? <CornerDownLeft className="h-4 w-4 text-ink-400" /> : <ArrowRight className="h-4 w-4 text-ink-300" />}
              </button>
            </li>
          ))}
          {!hits.length && <li className="px-3 py-6 text-center text-sm text-ink-500">Nothing matches “{q}”.</li>}
          {modules === null && <li className="px-3 py-2 text-xs text-ink-400">Loading your apps…</li>}
        </ul>
      </div>
    </div>,
    document.body,
  )
}
