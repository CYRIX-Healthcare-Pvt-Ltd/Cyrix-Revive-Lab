/**
 * Back to a list lands where you were (the user, 17 Dec: "I click RL-101, then back, it goes to the top of the page;
 * it should be where I clicked"). One copy in every app, started from main.
 *
 * Every app opens a row's page by swapping the list out, so the list comes back fresh at the top. This watches for that,
 * whatever the screen: a press on a list row (tr, li or role=row) remembers the row and how far it sat from the top of the
 * window. When that row has left the page (its own page opened) and a row like it comes back (the list again), the window
 * is scrolled so it sits where it was. A row that never leaves (a tick box, a button inside it) changes nothing.
 */
type Mark = { tag: string; text: string; top: number; y: number; at: number; gone: boolean };

const ROW = 'tr, li, [role="row"]';
const textOf = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
let mark: Mark | null = null;
let watch: MutationObserver | null = null;

function stop() { watch?.disconnect(); watch = null; mark = null; }

function findBack(m: Mark): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(m.tag)) {
    if (el.matches(ROW) && textOf(el) === m.text && el.getClientRects().length) return el;
  }
  return null;
}

function check() {
  const m = mark;
  if (!m) return;
  if (Date.now() - m.at > 10 * 60 * 1000) { stop(); return; }
  const el = findBack(m);
  if (!m.gone) { if (!el) m.gone = true; return; }   // the row's own page is open now
  if (!el) return;
  // The list is back: put the row where it was, then let the page settle once more (rows arriving late).
  // Again a little later: an app's own scroll-to-top, or rows drawn afresh, can come after.
  const place = () => {
    const row = findBack(m) ?? el;
    if (!document.contains(row)) return;
    window.scrollBy(0, row.getBoundingClientRect().top - m.top);
    if (Math.abs(row.getBoundingClientRect().top - m.top) > 40) row.scrollIntoView({ block: 'center' });
  };
  stop();
  place();
  requestAnimationFrame(place);
  setTimeout(place, 250);
  setTimeout(place, 700);
}

export function keepListPlace() {
  if (typeof document === 'undefined') return;
  document.addEventListener('click', (e) => {
    const row = (e.target as Element | null)?.closest?.(ROW);
    if (!row || (e.target as Element).closest('input, select, textarea, label')) return;
    const text = textOf(row);
    if (!text) return;
    stop();
    mark = { tag: row.tagName.toLowerCase(), text, top: row.getBoundingClientRect().top, y: window.scrollY, at: Date.now(), gone: false };
    let queued = false;   // one look per frame, however many changes
    watch = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; check(); }); } });
    watch.observe(document.body, { childList: true, subtree: true });
    // A press that opens nothing within 3 s was not opening a page.
    setTimeout(() => { if (mark && !mark.gone) stop(); }, 3000);
  }, true);
}
