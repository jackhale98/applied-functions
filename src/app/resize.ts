/* Resize handling for widgets: redraw on the next animation frame, not inside the ResizeObserver callback.
   A redraw that changes layout inside the callback makes browsers report "ResizeObserver loop completed
   with undelivered notifications" (WebKit raises it as a page error), and several resizes in one frame,
   such as when the pinned-plot dock moves a figure, would otherwise redraw several times. */
export interface ResizeHandle { disconnect(): void }
export function observeResize(targets: Element | Element[], redraw: () => void): ResizeHandle {
  let raf = 0;
  const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; redraw(); }); });
  for (const t of Array.isArray(targets) ? targets : [targets]) ro.observe(t);
  return { disconnect() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); } };
}
