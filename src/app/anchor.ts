/* ==========================================================================
   Keep the control under the reader's finger still.
   Changing a parameter can change the height of things above it (a readout
   that wraps onto a second line, a drawing whose labels move), which pushes
   the control up or down the screen although the reader never scrolled.
   Chrome corrects this itself (CSS scroll anchoring); Safari does not. So:
   note where the control was when the input began, and after the widget has
   redrawn (next animation frame, before paint) scroll by however far it moved.
   If the page has scrolled meanwhile, leave it: either the reader scrolled, or
   the browser has made the correction itself.
   ========================================================================== */
export function keepInPlace(root: HTMLElement): () => void {
  let pending: { el: Element; top: number; y: number } | null = null, raf = 0;
  const note = (e: Event) => {
    const el = (e.target as Element | null)?.closest('input, select, button, label, summary');
    if (!el || !root.contains(el) || el.closest('.dock')) return; // a control inside a pinned plot moves with it
    if (!pending) pending = { el, top: el.getBoundingClientRect().top, y: window.scrollY };
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (!pending) return;
      const { el: a, top, y } = pending; pending = null;
      if (!a.isConnected || Math.abs(window.scrollY - y) > 0.5) return;
      const d = a.getBoundingClientRect().top - top;
      if (Math.abs(d) > 0.5) window.scrollBy(0, d);
    });
  };
  const opts = { capture: true, passive: true };
  for (const t of ['input', 'change', 'click'] as const) root.addEventListener(t, note, opts);
  return () => { cancelAnimationFrame(raf); for (const t of ['input', 'change', 'click'] as const) root.removeEventListener(t, note, opts); };
}
