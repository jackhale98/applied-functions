/* ==========================================================================
   Pinned plot dock for narrow screens.

   When a widget stacks its figures above (or below) its controls, scrolling
   through the controls hides the plots they change. While the controls are in
   view and the chosen figure is off screen, the dock pins that figure under the
   top bar. The figure element itself is moved (charts and canvases redraw on
   resize), and a same-height placeholder keeps the page from jumping.

     chips   choose which figure (or the key readouts) is pinned
     All     pin everything, chosen item first
     Hide    collapse to the chip bar

   Works for any widget with a `.ctl` element and `figure.fig` elements outside
   it; key readouts (`dl.readouts` outside `.ctl`) are offered as one more item.
   ========================================================================== */
const MOBILE = '(max-width: 1099px)';

export function enableDock(w: HTMLElement): () => void {
  const found = w.querySelector<HTMLElement>('.ctl');
  if (!found) return () => {};
  const ctl: HTMLElement = found;
  const items: HTMLElement[] = [...w.querySelectorAll<HTMLElement>('figure.fig')].filter((f) => !ctl.contains(f) && !f.closest('.dock'));
  const ro = w.querySelector<HTMLElement>('dl.readouts');
  if (ro && !ctl.contains(ro)) items.push(ro);
  if (!items.length) return () => {};
  const names = items.map((el, i) => (el.tagName === 'DL' ? 'Readouts' : el.querySelector('figcaption b')?.textContent?.trim() || `Plot ${i + 1}`));

  const mq = matchMedia(MOBILE);
  // Start on the widget's primary plot (data-dock="primary"), else the first chart, else the first item.
  const primary = items.findIndex((el) => el.dataset.dock === 'primary');
  const firstChart = items.findIndex((el) => el.querySelector('svg.chart'));
  let sel = primary >= 0 ? primary : Math.max(0, firstChart), expanded = false, minimized = false, active = false, raf = 0;
  const dock = document.createElement('div');
  dock.className = 'dock';
  dock.hidden = true;
  dock.setAttribute('role', 'region');
  dock.setAttribute('aria-label', 'Pinned plots');
  dock.innerHTML = `<div class="dockbar"><div class="dchips" role="group" aria-label="Choose pinned plot">${names.map((n, i) => `<button type="button" data-i="${i}">${n.replace(/[<>&]/g, '')}</button>`).join('')}</div>
    ${items.length > 1 ? '<button type="button" class="dexp" aria-pressed="false" title="Pin every plot">All</button>' : ''}<button type="button" class="dmin" aria-expanded="true">Hide</button></div><div class="dbody"></div>`;
  document.body.appendChild(dock);
  const body = dock.querySelector('.dbody') as HTMLElement;
  const homes = new Map<HTMLElement, HTMLElement>();

  function place(list: HTMLElement[]) {
    for (const el of items) {
      const want = list.includes(el);
      if (want && !homes.has(el)) {
        const ph = document.createElement('div');
        ph.className = 'dock-ph';
        ph.style.height = `${el.offsetHeight}px`;
        el.replaceWith(ph);
        homes.set(el, ph);
      } else if (!want && homes.has(el)) {
        homes.get(el)!.replaceWith(el);
        homes.delete(el);
      }
    }
    for (const el of list) body.appendChild(el); // order: chosen first
  }
  function refresh() {
    const list = !active || minimized ? [] : expanded ? [items[sel], ...items.filter((_, i) => i !== sel)] : [items[sel]];
    place(list);
    dock.hidden = !active;
    dock.classList.toggle('all', expanded);
    dock.querySelectorAll<HTMLButtonElement>('.dchips button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.i! === sel)));
    dock.querySelector('.dexp')?.setAttribute('aria-pressed', String(expanded));
    const chips = dock.querySelector('.dchips') as HTMLElement, on = chips.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on && active) chips.scrollLeft = Math.max(0, on.offsetLeft - chips.offsetLeft - 8); // keep the chosen chip in view
    const m = dock.querySelector('.dmin') as HTMLButtonElement;
    m.textContent = minimized ? 'Show' : 'Hide';
    m.setAttribute('aria-expanded', String(!minimized));
  }
  function check() {
    raf = 0;
    if (!mq.matches) { if (active) { active = false; refresh(); } return; }
    const top = (document.querySelector('.top') as HTMLElement | null)?.offsetHeight ?? 56;
    const c = ctl.getBoundingClientRect();
    const anchor = homes.get(items[sel]) ?? items[sel];
    const o = anchor.getBoundingClientRect();
    // Controls count as "in use" as soon as they enter the lower part of the screen
    // (not only once their top has scrolled under the header).
    const inControls = c.top < innerHeight - 140 && c.bottom > top + 160;
    const chosenVisible = o.bottom > top + 40 && o.top < innerHeight - 40;
    const next = inControls && !chosenVisible;
    if (next !== active) { active = next; refresh(); }
  }
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
  dock.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.i) { sel = +b.dataset.i; minimized = false; }
    else if (b.classList.contains('dexp')) { expanded = !expanded; minimized = false; }
    else if (b.classList.contains('dmin')) minimized = !minimized;
    refresh();
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  mq.addEventListener('change', onScroll);
  check();
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    mq.removeEventListener('change', onScroll);
    active = false;
    place([]);
    dock.remove();
  };
}
