/* ==========================================================================
   Pinned plot dock for narrow screens, on request.

   When a widget stacks its figures above (or below) its controls, scrolling
   through the controls hides the plots they change. A Pin button in the main
   plot's caption lets the reader choose: when pinned, and while the controls
   are in view with the chosen figure off screen, the dock holds that figure
   under the top bar. The choice is remembered across pages (Unpin turns it
   off). Small widgets whose plot and controls share a screen never need it. The figure element itself is moved (charts and canvases redraw on
   resize), and a same-height placeholder keeps the page from jumping.

     menu    choose which figure (or the key readouts) is pinned
     All     pin everything, chosen item first
     Unpin   stop pinning plots (everywhere)

   Works for any widget with a `.ctl` element and `figure.fig` elements outside
   it; key readouts (`dl.readouts` outside `.ctl`) are offered as one more item.
   ========================================================================== */
const MOBILE = '(max-width: 1099px)';
const SLIDE_MS = 240; // keep in step with the .dock transition in main.css
let uidCounter = 0;

/* ---- the reader's choice, shared by every widget and remembered ---- */
const PIN_KEY = 'af-pin-plots';
let pinned = false;
try { pinned = localStorage.getItem(PIN_KEY) === '1'; } catch { /* storage unavailable */ }
const pinListeners = new Set<() => void>();
function setPinned(v: boolean) {
  pinned = v;
  try { localStorage.setItem(PIN_KEY, v ? '1' : '0'); } catch { /* ignore */ }
  pinListeners.forEach((f) => f());
}
const PIN_SVG = (on: boolean) => `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 1.5h4l-.6 4.2 2.6 2.3v1.5H8.8V15L8 15.8 7.2 15V9.5H4V8l2.6-2.3z" ${on ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"'}/></svg>`;

export function enableDock(w: HTMLElement): () => void {
  const found = w.querySelector<HTMLElement>('.ctl');
  if (!found) return () => {};
  const ctl: HTMLElement = found;
  const items: HTMLElement[] = [...w.querySelectorAll<HTMLElement>('figure.fig')].filter((f) => !ctl.contains(f) && !f.closest('.dock'));
  const ro = w.querySelector<HTMLElement>('dl.readouts');
  if (ro && !ctl.contains(ro)) items.push(ro);
  if (!items.length) return () => {};
  const names = items.map((el, i) => (el.tagName === 'DL' ? 'Readouts' : el.querySelector('figcaption b')?.textContent?.trim() || `Plot ${i + 1}`));

  const mq = matchMedia(MOBILE), uid = ++uidCounter;
  // Start on the widget's primary plot (data-dock="primary"), else the first chart, else the first item.
  const primary = items.findIndex((el) => el.dataset.dock === 'primary');
  const firstChart = items.findIndex((el) => el.querySelector('svg.chart'));
  let sel = primary >= 0 ? primary : Math.max(0, firstChart), expanded = false, active = false, raf = 0, outTimer = 0;
  // Once the user picks something in the dock, keep it pinned while the controls are in use,
  // even if that plot is also visible further down the page.
  let userPinned = false;
  const dock = document.createElement('div');
  dock.className = 'dock';
  dock.setAttribute('role', 'region');
  dock.setAttribute('aria-label', 'Pinned plots');
  dock.innerHTML = `<div class="dockbar"><label class="vh" for="dock-${uid}">Pinned plot</label><select id="dock-${uid}" class="dsel">${names.map((n, i) => `<option value="${i}">${n.replace(/[<>&]/g, '')}</option>`).join('')}</select>
    ${items.length > 1 ? '<button type="button" class="dexp" aria-pressed="false" title="Pin every plot">All</button>' : ''}<button type="button" class="dunpin" title="Stop pinning plots while scrolling">Unpin</button></div><div class="dbody"></div>`;
  document.body.appendChild(dock);
  // Pin toggle in the caption of the widget's main plot (shown on narrow screens only)
  const home = items[sel].tagName === 'FIGURE' ? items[sel] : items.find((el) => el.tagName === 'FIGURE');
  const pinBtn = document.createElement('button');
  pinBtn.type = 'button';
  pinBtn.className = 'pinbtn';
  const pinLabel = () => {
    pinBtn.setAttribute('aria-pressed', String(pinned));
    pinBtn.innerHTML = `${PIN_SVG(pinned)}<span>${pinned ? 'Pinned' : 'Pin'}</span>`;
    pinBtn.title = pinned ? 'Plots stay in view while you scroll through the controls. Tap to unpin.' : 'Keep this plot in view while scrolling through the controls';
  };
  pinLabel();
  home?.querySelector('figcaption')?.appendChild(pinBtn);
  pinBtn.addEventListener('click', () => setPinned(!pinned));
  const onPinChange = () => { pinLabel(); if (!pinned) { userPinned = false; expanded = false; } check(); };
  pinListeners.add(onPinChange);
  const body = dock.querySelector('.dbody') as HTMLElement;
  const homes = new Map<HTMLElement, HTMLElement>();

  function place(list: HTMLElement[]) {
    for (const el of items) {
      const want = list.includes(el);
      if (want && !homes.has(el)) {
        // The placeholder takes the figure's full box, margins included, so nothing below it moves.
        const cs = getComputedStyle(el), ph = document.createElement('div');
        ph.className = 'dock-ph';
        ph.style.height = `${el.getBoundingClientRect().height}px`;
        ph.style.margin = cs.margin;
        el.replaceWith(ph);
        homes.set(el, ph);
      } else if (!want && homes.has(el)) {
        homes.get(el)!.replaceWith(el);
        homes.delete(el);
        redraw(el); // back at full size now, not a frame later, so the page does not shrink and grow again
      }
    }
    for (const el of list) { body.appendChild(el); redraw(el); } // order: chosen first
  }
  /** Charts size themselves on the next animation frame after a resize; ask them to do it now. */
  const redraw = (el: HTMLElement) => el.querySelectorAll('svg.chart').forEach((s) => s.dispatchEvent(new Event('af:redraw')));
  function refresh() {
    clearTimeout(outTimer);
    if (active) {
      place(expanded ? [items[sel], ...items.filter((_, i) => i !== sel)] : [items[sel]]);
      dock.classList.add('on'); // slides down (CSS transition)
    } else {
      dock.classList.remove('on'); // slides up, then the figures go home
      outTimer = window.setTimeout(() => { if (!active) place([]); }, SLIDE_MS);
    }
    dock.classList.toggle('all', expanded);
    (dock.querySelector('.dsel') as HTMLSelectElement).value = String(sel);
    dock.querySelector('.dexp')?.setAttribute('aria-pressed', String(expanded));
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
    const next = pinned && inControls && (userPinned || !chosenVisible);
    if (!inControls) userPinned = false;
    if (next !== active) { active = next; refresh(); }
  }
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
  dock.querySelector('.dsel')!.addEventListener('change', (e) => { sel = +(e.target as HTMLSelectElement).value; userPinned = true; refresh(); });
  dock.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    userPinned = true;
    if (b.classList.contains('dunpin')) { setPinned(false); return; }
    if (b.classList.contains('dexp')) expanded = !expanded;
    refresh();
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  mq.addEventListener('change', onScroll);
  check();
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(outTimer);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    mq.removeEventListener('change', onScroll);
    active = false;
    place([]);
    dock.remove();
    pinListeners.delete(onPinChange);
    pinBtn.remove();
  };
}
