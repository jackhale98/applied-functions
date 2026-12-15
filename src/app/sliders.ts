/* ==========================================================================
   Sliders that work with a finger.
   iOS only moves a range input when the touch lands on its thumb, and a
   tap on the track does nothing; Android jumps the value on touch-down even
   when the reader meant to scroll. On touch screens the slider itself
   ignores touches, and this code takes over: a tap anywhere on the track
   sets the value there, a sideways drag moves it, and a mostly vertical
   drag is left to the browser, so the page scrolls and nothing changes. The track's filled
   part (CSS --fill) follows the value in every browser.
   ========================================================================== */
const fillOf = (r: HTMLInputElement) => {
  const lo = +r.min || 0, hi = r.max === '' ? 100 : +r.max, v = +r.value;
  r.style.setProperty('--fill', `${hi > lo ? ((v - lo) / (hi - lo)) * 100 : 0}%`);
};

function valueAt(r: HTMLInputElement, clientX: number): string {
  const b = r.getBoundingClientRect(), thumb = 26, lo = +r.min || 0, hi = r.max === '' ? 100 : +r.max;
  const f = Math.min(1, Math.max(0, (clientX - b.left - thumb / 2) / Math.max(1, b.width - thumb)));
  let v = lo + f * (hi - lo);
  const st = r.step === 'any' || r.step === '' ? 0 : +r.step;
  if (st > 0) v = lo + Math.round((v - lo) / st) * st;
  return String(+v.toFixed(10));
}

export function enhanceSliders(root: HTMLElement): () => void {
  const sync = () => root.querySelectorAll<HTMLInputElement>('input[type=range]').forEach(fillOf);
  sync();
  const onInput = (e: Event) => { const t = e.target as HTMLInputElement; if (t.type === 'range') fillOf(t); };
  let active: { r: HTMLInputElement; x0: number; y0: number; mode: '' | 'drag' | 'scroll' } | null = null;
  const set = (r: HTMLInputElement, x: number) => { const v = valueAt(r, x); if (v !== r.value) { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); } };
  // On touch screens the sliders ignore touches themselves (CSS pointer-events: none under (pointer: coarse)), so the browser
  // never jumps or grabs them; this finds the slider under the finger instead, with a generous band above and below.
  const hit = (x: number, y: number) => [...root.querySelectorAll<HTMLInputElement>('input[type=range]')].find((r) => {
    const b = r.getBoundingClientRect(); return b.width > 0 && x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 4 && y <= b.bottom + 4;
  }) ?? null;
  const start = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    const r = hit(e.touches[0].clientX, e.touches[0].clientY);
    if (!r || r.disabled) return;
    active = { r, x0: e.touches[0].clientX, y0: e.touches[0].clientY, mode: '' };
  };
  const move = (e: TouchEvent) => {
    if (!active) return;
    const t = e.touches[0], dx = t.clientX - active.x0, dy = t.clientY - active.y0;
    if (!active.mode && Math.hypot(dx, dy) > 6) active.mode = Math.abs(dx) > Math.abs(dy) ? 'drag' : 'scroll';
    if (active.mode === 'drag') { e.preventDefault(); set(active.r, t.clientX); }
  };
  const end = (e: TouchEvent) => {
    if (!active) return;
    const a = active; active = null;
    if (a.mode === '') { set(a.r, a.x0); a.r.dispatchEvent(new Event('change', { bubbles: true })); a.r.focus({ preventScroll: true }); } // a tap: jump there
    else if (a.mode === 'drag') a.r.dispatchEvent(new Event('change', { bubbles: true }));
    void e;
  };
  root.addEventListener('input', onInput);
  root.addEventListener('touchstart', start, { passive: true });
  root.addEventListener('touchmove', move, { passive: false });
  root.addEventListener('touchend', end);
  root.addEventListener('touchcancel', () => { active = null; });
  // widgets also set slider values from code (a preset, a typed number, a tap on a chart): refresh the fill after any of those
  let raf = 0;
  const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); };
  for (const t of ['change', 'click', 'keyup'] as const) root.addEventListener(t, later);
  return () => {
    cancelAnimationFrame(raf);
    for (const t of ['change', 'click', 'keyup'] as const) root.removeEventListener(t, later);
    root.removeEventListener('input', onInput); root.removeEventListener('touchstart', start); root.removeEventListener('touchmove', move); root.removeEventListener('touchend', end);
  };
}
