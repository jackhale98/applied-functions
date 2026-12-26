/* ==========================================================================
   Map of connections, drawn on a canvas for smooth touch interaction.
   Applications cluster by problem area; functions sit between them; cited uses
   in other fields hang off their functions. Choosing a node animates to its
   neighbourhood and lists what it reaches through shared functions.

   Interaction (d3-zoom): drag to pan, pinch or wheel to zoom about the fingers
   or cursor, tap to choose. Touch gestures on the canvas are captured so the
   page itself never zooms or scrolls.
   Layout: sized to the screen and spaced by each node's label box, so the
   labels of the important nodes fit side by side at the starting zoom.
   Labels keep a constant size and are placed in priority order; a label that
   would overlap one already placed is skipped, so more appear as you zoom in.
   Small screens: the whole library does not fit legibly on a phone, so with no
   area chosen the map is an overview instead: the problem areas, joined by the
   mathematics that most widely connects them. Tapping an area opens its map;
   choosing a topic shows that topic and its connections alone.
   ========================================================================== */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { select } from 'd3-selection';
import { zoom, zoomIdentity } from 'd3-zoom';
import type { IndexEntry } from '../content/schema';
import { onTheme } from '../widgets/chart';
import { FULL, arrange, fill } from './arrange';
import { type Library, TYPE_LABEL, esc, fmt, topicHref } from './data';

interface N extends SimulationNodeDatum {
  id: string; kind: 'app' | 'fn' | 'lib' | 'use' | 'area'; label: string; live: boolean; domain?: string; field?: string;
  t?: IndexEntry; use?: Library['index']['elsewhere'][number]; r: number; bridge: number; w?: number; lw?: number; count?: number;
}
interface E { a: string; b: string; kind: 'rel' | 'use' | 'twin' | 'area'; n?: number }
const SHARED = 3, MOST = 14; // the overview shows mathematics used in at least this many problem areas, and at most so many of them

const ICON = {
  plus: '<path d="M9 3v12M3 9h12" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  minus: '<path d="M3 9h12" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  fit: '<path d="M2 6V2h4M12 2h4v4M16 12v4h-4M6 16H2v-4" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  full: '<path d="M2 7V2h5M11 2h5v5M16 11v5h-5M7 16H2v-5M2 2l5 5M16 2l-5 5M16 16l-5-5M2 16l5-5" stroke="currentColor" stroke-width="1.5" fill="none"/>',
  unfull: '<path d="M7 2v5H2M11 2v5h5M16 11h-5v5M2 11h5v5" stroke="currentColor" stroke-width="1.6" fill="none"/>',
};
const btn = (k: keyof typeof ICON, label: string, attr: string) => `<button type="button" ${attr} aria-label="${label}" title="${label}"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${ICON[k]}</svg></button>`;

export function mapShell(lib: Library): string {
  const doms = lib.index.taxonomy.domains;
  return `<div class="crumbs"><a href="#/">Home</a> › <span>Map of connections</span></div>
  <div class="lede"><h1>Map of connections</h1><p class="mute">Problems, the mathematics they use, and other fields that use the same mathematics. Tap anything to see where it leads. Larger diamonds are functions that connect more fields.</p></div>
  <div class="mapbar">
    <label class="maparea"><span class="vh">Problem area to show</span><select data-area><option value="">All problem areas</option>${doms.map((d) => `<option value="${d.id}">${esc(d.title)}</option>`).join('')}</select></label>
    <label class="mapfind"><span class="vh">Find on the map</span><input type="search" list="mapnames" placeholder="Find on the map…" autocomplete="off" enterkeyhint="go"><datalist id="mapnames"></datalist></label>
    <div class="mapchips" role="group" aria-label="Show on the map"><button type="button" data-t="uses" aria-pressed="true">Other fields</button><button type="button" data-t="planned" aria-pressed="false">Planned</button></div>
  </div>
  <div class="mapwrap">
    <div class="mapstage">
      <canvas class="mapcv" role="img" aria-label="Map of topics and their connections. Use the list of topics below the map to choose one with a keyboard or screen reader."></canvas>
      <div class="mapzoom">${btn('plus', 'Zoom in', 'data-z="in"')}${btn('minus', 'Zoom out', 'data-z="out"')}${btn('fit', 'Show everything', 'data-z="fit"')}${btn('full', 'Full screen', 'data-z="full" aria-pressed="false"')}</div>
      <button type="button" class="mapback" hidden>‹ All areas</button>
      <div class="mapcard" hidden></div>
      <p class="maphint small">Drag, pinch to zoom, tap to choose, tap again to open</p>
    </div>
    <aside class="mappanel" aria-live="polite"></aside>
  </div>
  <div class="maplegend small">${doms.map((d) => `<span><i class="sw app" data-d="${d.id}"></i>${esc(d.title)}</span>`).join('')}
    <span><i class="sw fn"></i>Function</span><span><i class="sw lib"></i>Equation, method or concept</span><span><i class="sw use"></i>Use in another field (cited)</span><span><i class="sw twin"></i>Proven twin</span><span><i class="sw pl"></i>Planned</span></div>
  <details class="maplistwrap"><summary>All topics on the map as a list</summary><ul class="maplist"></ul></details>`;
}

/** Resolve a CSS colour (including light-dark() and var()) to rgb() via a probe element. */
function resolver() {
  const p = document.createElement('i');
  p.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden';
  document.body.appendChild(p);
  const get = (v: string) => { p.style.color = v; return getComputedStyle(p).color; };
  return { get, done: () => p.remove() };
}

export function mountMap(root: HTMLElement, lib: Library, focus0: string | null, area0: string | null, setParam: (key: 'focus' | 'area', v: string | null, push?: boolean) => void): () => void {
  const doms = lib.index.taxonomy.domains.map((d) => d.id);
  // The first step from the overview into an area or a topic is a history entry, so the phone's Back returns to the overview.
  let stepped = false;
  const step = (push: boolean) => { const p = push && small.matches && !stepped; if (p) stepped = true; return p; };
  const setFocus = (id: string | null, push = false) => setParam('focus', id, step(push));
  /* ---------------- graph ---------------- */
  const nodes: N[] = [], byId = new Map<string, N>();
  for (const t of lib.index.topics) {
    const kind = t.type === 'application' ? 'app' : t.type === 'function' ? 'fn' : 'lib';
    const n: N = { id: t.id, kind, label: (t.short ?? t.title).replace(/_\{?([^}\s,]+)\}?/g, '$1'), live: t.live, domain: kind === 'app' ? t.domains[0] : undefined, t, r: 0, bridge: 0 };
    nodes.push(n); byId.set(n.id, n);
  }
  lib.index.elsewhere.forEach((e, i) => {
    if (e.topic) return; // that page is on the map already
    const n: N = { id: `use:${i}`, kind: 'use', label: e.title, field: e.field, live: true, use: e, r: 4.5, bridge: 0 };
    nodes.push(n); byId.set(n.id, n);
  });
  for (const d of lib.index.taxonomy.domains) { // problem areas as single nodes, for the overview on small screens
    const n: N = { id: `area:${d.id}`, kind: 'area', label: d.title, domain: d.id, live: true, r: 17, bridge: 0, count: 0 };
    nodes.push(n); byId.set(n.id, n);
  }
  const edges: E[] = [], seen = new Set<string>();
  const link = (a: string, b: string, kind: E['kind']) => { const k = [a, b].sort().join('|'); if (seen.has(k) && kind !== 'twin') return; seen.add(k); edges.push({ a, b, kind }); };
  for (const t of lib.index.topics) for (const r of t.relations) link(t.id, r.target, 'rel');
  lib.index.elsewhere.forEach((e, i) => link(e.topic ?? `use:${i}`, e.function, 'use'));
  for (const a of lib.index.analogies) link(a.a, a.b, 'twin');
  const adj = new Map<string, Set<string>>();
  for (const e of edges) for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) { if (!adj.has(x)) adj.set(x, new Set()); adj.get(x)!.add(y); }
  const fieldOfTopic = new Map(lib.index.elsewhere.filter((e) => e.topic).map((e) => [e.topic!, e.field]));
  for (const n of nodes) {
    if (n.kind !== 'fn') continue;
    const reach = new Set<string>();
    for (const m of adj.get(n.id) ?? []) { const o = byId.get(m)!; if (o.kind === 'app') reach.add(o.domain!); if (o.kind === 'use') reach.add(`f:${o.field}`); const f = fieldOfTopic.get(o.id); if (f) reach.add(`f:${f}`); }
    n.bridge = reach.size;
  }
  for (const n of nodes) if (n.kind !== 'use' && n.kind !== 'area') n.r = n.kind === 'fn' ? 6 + 3 * Math.sqrt(n.bridge) : n.kind === 'app' ? 7 : 5.5;

  /* ---------------- state ---------------- */
  const cv = root.querySelector<HTMLCanvasElement>('canvas.mapcv')!, stage = root.querySelector<HTMLElement>('.mapstage')!;
  const panel = root.querySelector<HTMLElement>('.mappanel')!, card = root.querySelector<HTMLElement>('.mapcard')!, zoomBox = root.querySelector<HTMLElement>('.mapzoom')!, hint = root.querySelector<HTMLElement>('.maphint')!, back = root.querySelector<HTMLButtonElement>('.mapback')!;
  // The cited uses in other fields add some 30 small nodes: the full map and phones start without them (one tap on the chip shows them).
  const usesFirst = () => (!!area && !matchMedia('(max-width: 600px)').matches) || !!focus0?.startsWith('use:');
  let showUses = false, usesChosen = false, showPlanned = !!(focus0 && byId.get(focus0) && !byId.get(focus0)!.live);
  root.querySelector('[data-t="planned"]')!.setAttribute('aria-pressed', String(showPlanned));
  // one problem area at a time: its problems, the mathematics they use, and that mathematics' uses in other fields
  let area = area0 && doms.includes(area0) ? area0 : '';
  const areaSel = root.querySelector<HTMLSelectElement>('[data-area]')!;
  const baseVis = (n: N) => showPlanned || n.live;
  const inArea = (n: N) => !area || (n.kind === 'app' ? n.t!.domains.includes(area) : [...(adj.get(n.id) ?? [])].some((m) => { const o = byId.get(m)!; return o.kind === 'app' && baseVis(o) && o.t!.domains.includes(area); }));
  const member = (n: N): boolean => n.kind === 'area' ? false : n.kind === 'use' ? showUses && member(byId.get(n.use!.function)!) : baseVis(n) && inArea(n);
  if (focus0 && byId.has(focus0) && !member(byId.get(focus0)!)) area = ''; // a link to a topic outside the area shows the topic
  areaSel.value = area;
  /** Until the reader decides with the chip, the cited uses come and go with the area. */
  function firstUses() { if (!usesChosen) { showUses = usesFirst(); root.querySelector('[data-t="uses"]')!.setAttribute('aria-pressed', String(showUses)); } }
  firstUses();
  let vis: N[] = [], visE: { s: N; t: N; kind: E['kind']; n?: number }[] = [];
  let focus: N | null = null, near = new Set<string>(), far = new Set<string>();
  // small screens with no area chosen: the overview, or the chosen topic with its connections (see the top of this file)
  const small = matchMedia('(max-width: 600px), (max-height: 500px) and (pointer: coarse)');
  const overview = () => small.matches && !area;
  /** Problems per area that use `n` directly. */
  const joins = (n: N) => {
    const m = new Map<string, number>();
    for (const id of adj.get(n.id) ?? []) { const o = byId.get(id)!; if (o.kind === 'app' && baseVis(o)) for (const d of o.t!.domains) if (doms.includes(d)) m.set(d, (m.get(d) ?? 0) + 1); }
    return m;
  };
  const isVis = (n: N): boolean => {
    if (!overview()) return member(n);
    if (focus) return n === focus || near.has(n.id) || far.has(n.id);
    if (n.kind === 'use') return false;
    return n.kind === 'area' ? n.count! > 0 : n.kind !== 'app' && baseVis(n) && joins(n).size >= SHARED;
  };
  const isApp = (n: N) => n.kind === 'app' || n.kind === 'area';
  const domsOf = (n: N) => n.kind === 'area' ? [n.domain!] : n.kind === 'app' ? n.t!.domains : [];
  let k = 1, tx = 0, ty = 0, W = 0, H = 0, dpr = 1;
  let dirty = true, raf = 0, anim: { k: number; tx: number; ty: number; k0: number; tx0: number; ty0: number; t0: number; ms: number } | null = null;

  /* ---------------- layout (deterministic; recomputed when the visible set changes) ---------------- */
  let tUntangle = 0, tLayout = 0;
  const cache = {
    read(): [string, number[]][] { try { return JSON.parse(localStorage.getItem('af-map-layout') || '[]'); } catch { return []; } },
    get(k: string) { return this.read().find((e) => e[0] === k)?.[1]; },
    set(k: string, v: number[]) { try { localStorage.setItem('af-map-layout', JSON.stringify([[k, v], ...this.read().filter((e) => e[0] !== k)].slice(0, 12))); } catch { /* storage full or blocked */ } },
  };
  function layout() {
    const tl0 = performance.now();
    for (const n of nodes) if (n.kind === 'area') n.count = nodes.filter((o) => o.kind === 'app' && baseVis(o) && o.t!.domains.includes(n.domain!)).length;
    vis = nodes.filter(isVis);
    const ov = overview();
    const frame = small.matches ? smallFrame() : null;
    if (frame) measureLabels();
    const boxOf = (n: N) => { const rr = n.kind === 'fn' ? n.r * 1.3 : n.r; return { r: rr, w: Math.max(2 * rr, n.lw!), below: rr + 5 + 16 * fs * linesOf(n).length }; };
    if (ov && !focus) { // keep the mathematics that joins the most areas: fewer on a very small screen or with very large text
      const extra = vis.filter((n) => n.kind !== 'area').sort((a, b) => joins(a).size - joins(b).size || a.bridge - b.bridge);
      while (extra.length && (extra.length > MOST || fill(vis.map(boxOf), frame!) > FULL)) { const n = extra.shift()!; vis = vis.filter((o) => o !== n); }
    }
    const ids = new Set(vis.map((n) => n.id));
    for (const n of vis) { delete n.vx; delete n.vy; }
    const es: E[] = edges.filter((e) => ids.has(e.a) && ids.has(e.b));
    if (ov && !focus) es.length = 0; // the overview links mathematics to areas only
    if (ov && !focus) for (const n of vis) if (n.kind === 'fn' || n.kind === 'lib') for (const [d, c] of joins(n)) es.push({ a: `area:${d}`, b: n.id, kind: 'area', n: c });
    const ls = es.map((e) => ({ source: e.a, target: e.b, kind: e.kind, n: e.n }));
    // stretch the layout to the shape of the screen: tall on phones, wide on desktops
    // Sized to the screen, so the starting zoom is close to 1 and labels (a constant 12.5 px) fit as laid out.
    const bb = cv.getBoundingClientRect(), Wl = Math.max(340, bb.width || 800), Hl = Math.max(420, bb.height || 600);
    const ax = 0.36 * Wl, ay = 0.36 * Hl;
    measureLabels();
    // The layout takes a few hundred milliseconds; keep the last few results, keyed by everything they depend on
    // (the label widths stand in for the font and the reader's text size).
    const key = `v5|${frame ? `s:${JSON.stringify(frame)}` : ''}${ov ? `ov:${focus?.id ?? ''}` : area}|${vis.map((n) => n.id).join(',')}|${Math.round(Wl / 40)}x${Math.round(Hl / 40)}|${Math.round(vis.reduce((a, n) => a + (n.lw ?? 0), 0))}`;
    const saved = cache.get(key);
    if (saved) {
      vis.forEach((n, i) => { n.x = saved[2 * i]; n.y = saved[2 * i + 1]; });
      visE = ls.map((l) => ({ s: byId.get(l.source)!, t: byId.get(l.target)!, kind: l.kind, n: l.n }));
      tLayout = performance.now() - tl0; tUntangle = 0;
      listHtml();
      return;
    }
    if (frame) {
      const at = new Map(vis.map((n, i) => [n.id, i]));
      const boxes = vis.map(boxOf), byPrio = vis.map((_, i) => i).filter((i) => vis[i] !== focus).sort((a, b) => prio(vis[a]) - prio(vis[b]));
      while (byPrio.length && fill(boxes, frame) > FULL) { const i = byPrio.shift()!, rr = boxes[i].r; boxes[i] = { r: rr, w: 2 * rr, below: rr }; } // no room kept for the least important labels: they show where they fit, or on zooming in
      const xy = arrange(boxes, ls.map((l) => [at.get(l.source)!, at.get(l.target)!]), frame);
      vis.forEach((n, i) => { n.x = xy[i].x; n.y = xy[i].y; });
      visE = ls.map((l) => ({ s: byId.get(l.source)!, t: byId.get(l.target)!, kind: l.kind, n: l.n }));
      tLayout = performance.now() - tl0;
      cache.set(key, vis.flatMap((n) => [Math.round(n.x! * 10) / 10, Math.round(n.y! * 10) / 10]));
      listHtml();
      return;
    }
    const order = ringOrder(ls);
    const anchor = area || (ov && focus) ? new Map(doms.map((d) => [d, { x: 0, y: 0 }])) : new Map(order.map((d, i) => [d, { x: ax * Math.cos((2 * Math.PI * i) / order.length - Math.PI / 2), y: ay * Math.sin((2 * Math.PI * i) / order.length - Math.PI / 2) }]));
    // Fewer crossing links: pull each function, equation or cited use towards the problem areas it connects
    // (mean anchor of the applications one link away, plus a third weight for two links away), drawn in
    // to 60 % of the ring, and start every node near its target. Measured on this library's graph, this
    // roughly halves the number of crossing links against pulling them all to the centre.
    const nbr = new Map<string, string[]>();
    for (const l of ls) { (nbr.get(l.source) ?? nbr.set(l.source, []).get(l.source)!).push(l.target); (nbr.get(l.target) ?? nbr.set(l.target, []).get(l.target)!).push(l.source); }
    const goal = new Map<string, { x: number; y: number }>();
    for (const n of vis) {
      if (isApp(n)) { goal.set(n.id, anchor.get(n.domain!)!); continue; }
      let gx = 0, gy = 0, w = 0;
      const add = (id: string, wt: number) => { const o = byId.get(id)!; if (isApp(o)) { const a = anchor.get(o.domain!)!; gx += wt * a.x; gy += wt * a.y; w += wt; } };
      for (const m of nbr.get(n.id) ?? []) { add(m, 1); for (const m2 of nbr.get(m) ?? []) if (m2 !== n.id) add(m2, 0.35); }
      goal.set(n.id, w ? { x: (0.6 * gx) / w, y: (0.6 * gy) / w } : { x: 0, y: 0 });
    }
    for (const n of vis) { // deterministic jitter from the id, so the map looks the same on every visit
      const g = goal.get(n.id)!; let h = 0; for (const ch of n.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
      n.x = g.x + ((h % 37) - 18); n.y = g.y + (((h >> 5) % 37) - 18);
    }
    const run = (scale: number) => {
    for (const n of vis) { const g = goal.get(n.id)!; let h = 0; for (const ch of n.id) h = (h * 31 + ch.charCodeAt(0)) | 0; n.x = g.x + ((h % 37) - 18); n.y = g.y + (((h >> 5) % 37) - 18); delete n.vx; delete n.vy; }
    const lb = labelBoxes(Wl / Hl, scale);
    const sim = forceSimulation(vis)
      .force('link', forceLink<N, (typeof ls)[number]>(ls).id((d) => d.id).distance((l) => (l.kind === 'use' ? 46 : l.kind === 'twin' ? 90 : 64)).strength(0.3))
      .force('charge', forceManyBody<N>().strength((d) => (d.kind === 'use' ? -70 : -200)))
      .force('collide', forceCollide<N>((d) => (d.kind === 'fn' ? d.r * 1.3 : d.r) + 8).iterations(2))
      .force('labels', lb)
      .force('x', forceX<N>((d) => goal.get(d.id)!.x).strength((d) => (isApp(d) ? 0.16 : 0.05)))
      .force('y', forceY<N>((d) => goal.get(d.id)!.y).strength((d) => (isApp(d) ? 0.16 : 0.05)))
      .stop();
    for (let i = 0; i < 320; i++) sim.tick(); // alpha has decayed to d3's stopping point (0.001) by about 300 ticks
    lb.settle(60); // the other forces leave a few labels touching; finish by separating them directly
    return lb;
    };
    // Labels are drawn at a constant screen size, so their room in layout units is (size ÷ zoom). Lay out once,
    // find the zoom that fits the screen, and if it is below 1 lay out again with label boxes scaled to it.
    let lb = run(1);
    const b0 = bounds(vis), kFit = Math.min((Wl - 40) / Math.max(1, b0.x1 - b0.x0), (Hl - 90) / Math.max(1, b0.y1 - b0.y0));
    if (kFit < 0.95) lb = run(Math.min(1.6, 1 / kFit));
    const t0 = performance.now(), L = ls as unknown as { source: N; target: N }[];
    // Untangle twice: first as bare points (only kept 30 px apart), where nodes can pass each other freely, then
    // separate the labels, which moves nodes only a little, and tidy up with the labels in place.
    // On this library's graph this cuts crossing links to about a quarter of the force layout's.
    untangle(L, (n, x, y) => { for (const o of vis) { const dx = o.x! - x, dy = o.y! - y; if (dx * dx + dy * dy < 900 && o !== n) return false; } return true; }, (n) => ({ w: 2 * n.r + 14, h: 2 * n.r + 14, cy: 0 }), 5);
    lb.settle(120);
    untangle(L, lb.fits, lb.box, 3); tUntangle = performance.now() - t0;
    // Use the whole frame: stretch the layout along its slack direction to the shape of the space `target` fits it into.
    // Stretching keeps the crossings as they are and only moves labels apart.
    const p = pads(Wl, Hl), b1 = bounds(vis), bw = Math.max(1, b1.x1 - b1.x0), bh = Math.max(1, b1.y1 - b1.y0);
    const slack = Math.max(0.4, Math.min(2.5, ((Wl - p.l - p.r) / (Hl - p.top - p.bot)) * (bh / bw)));
    if (vis.length > 2) for (const n of vis) { if (slack > 1) n.x! *= slack; else n.y! /= slack; }
    // Nodes keep about the same size on the screen however far the view is zoomed out: part any two that would touch.
    for (let i = 0; i < 80; i++) {
      const b = bounds(vis), sep = 22 / Math.min(1, (Wl - p.l - p.r) / Math.max(1, b.x1 - b.x0), (Hl - p.top - p.bot) / Math.max(1, b.y1 - b.y0));
      let touching = false;
      for (let a = 0; a < vis.length; a++) for (let c = a + 1; c < vis.length; c++) {
        const A = vis[a], C = vis[c], dx = C.x! - A.x!, dy = C.y! - A.y!, d = Math.hypot(dx, dy) || 1;
        if (d >= sep || A.kind === 'use' || C.kind === 'use') continue; // uses sit in a tight ring round their function
        const m = (0.52 * (sep - d)) / d; touching = true;
        A.x! -= m * dx; A.y! -= m * dy; C.x! += m * dx; C.y! += m * dy;
      }
      if (!touching) break;
    }
    visE = ls.map((l) => ({ s: l.source as unknown as N, t: l.target as unknown as N, kind: l.kind, n: l.n }));
    tLayout = performance.now() - tl0;
    cache.set(key, vis.flatMap((n) => [Math.round(n.x! * 10) / 10, Math.round(n.y! * 10) / 10]));
    listHtml();
  }

  /** Number of pairs of links that cross (links sharing an end do not count). */
function crossings(es: { s: N; t: N }[]): number {
  let c = 0;
  const side = (ax: number, ay: number, bx: number, by: number, px: number, py: number) => Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const A = es[i], B = es[j];
    if (A.s === B.s || A.s === B.t || A.t === B.s || A.t === B.t) continue;
    if (side(A.s.x!, A.s.y!, A.t.x!, A.t.y!, B.s.x!, B.s.y!) * side(A.s.x!, A.s.y!, A.t.x!, A.t.y!, B.t.x!, B.t.y!) < 0 &&
        side(B.s.x!, B.s.y!, B.t.x!, B.t.y!, A.s.x!, A.s.y!) * side(B.s.x!, B.s.y!, B.t.x!, B.t.y!, A.t.x!, A.t.y!) < 0) c++;
  }
  return c;
}

  /**
   * The problem areas sit on a ring. Their order decides how far links between areas must reach across it:
   * try every cyclic order (5!/2 = 60 for six areas) and keep the one where functions shared by several areas
   * have those areas next to each other (least total spread of each node's linked areas around the ring).
   */
  function ringOrder(ls: { source: string | N; target: string | N }[]): string[] {
    const id = (v: string | N) => (typeof v === 'string' ? v : v.id);
    const nb = new Map<string, Set<string>>();
    for (const l of ls) for (const [a, b] of [[id(l.source), id(l.target)], [id(l.target), id(l.source)]]) { const o = byId.get(b)!; if (isApp(o)) { if (!nb.has(a)) nb.set(a, new Set()); for (const d of domsOf(o)) if (doms.includes(d)) nb.get(a)!.add(d); } }
    const sets = [...nb.values()].filter((v) => v.size > 1).map((v) => [...v]);
    for (const n of vis) if (n.kind === 'app' && n.t!.domains.length > 1) sets.push(n.t!.domains.filter((d) => doms.includes(d)));
    const perms = (a: string[]): string[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
    let best = doms, bestCost = Infinity;
    for (const rest of perms(doms.slice(1))) { // fix the first area: rotations of the ring are the same order
      const o = [doms[0], ...rest], pos = new Map(o.map((d, i) => [d, i])), m = o.length;
      let cost = 0;
      for (const s of sets) { // spread = ring length minus the largest gap between the areas used
        const ps = s.map((d) => pos.get(d)!).sort((a, b) => a - b);
        let gap = ps[0] + m - ps[ps.length - 1];
        for (let i = 1; i < ps.length; i++) gap = Math.max(gap, ps[i] - ps[i - 1]);
        cost += m - gap;
      }
      if (cost < bestCost - 1e-9) { bestCost = cost; best = o; }
    }
    return best;
  }

  /**
   * Fewer crossing links: move one node at a time to whichever nearby spot (or the middle of its neighbours) has the fewest
   * crossings on its own links, as long as its label stays clear. Repeats until a sweep changes nothing.
   */
  function untangle(ls: { source: N; target: N }[], fits: (n: N, x: number, y: number) => boolean, box: (n: N) => { w: number; h: number; cy: number }, sweeps = 5) {
    // Plain number arrays: this loop runs a few million times.
    const V = vis.length, E = ls.length, idx = new Map(vis.map((n, i) => [n, i]));
    const px = vis.map((n) => n.x!), py = vis.map((n) => n.y!);
    const ea = ls.map((l) => idx.get(l.source)!), eb = ls.map((l) => idx.get(l.target)!);
    const bw = vis.map((n) => box(n).w / 2 - 4), bh = vis.map((n) => box(n).h / 2 - 4), bc = vis.map((n) => box(n).cy);
    const inc: number[][] = vis.map(() => []);
    for (let e = 0; e < E; e++) { inc[ea[e]].push(e); inc[eb[e]].push(e); }
    const side = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    // Bounds of every link, kept up to date as nodes move: most pairs are told apart by these alone.
    const lx = new Float64Array(E), hx = new Float64Array(E), ly = new Float64Array(E), hy = new Float64Array(E);
    const bound = (e: number) => { const a = ea[e], b = eb[e]; if (px[a] < px[b]) { lx[e] = px[a]; hx[e] = px[b]; } else { lx[e] = px[b]; hx[e] = px[a]; } if (py[a] < py[b]) { ly[e] = py[a]; hy[e] = py[b]; } else { ly[e] = py[b]; hy[e] = py[a]; } };
    for (let e = 0; e < E; e++) bound(e);
    const cross = (e: number, f: number) => {
      if (hx[e] < lx[f] || hx[f] < lx[e] || hy[e] < ly[f] || hy[f] < ly[e]) return false;
      const a = ea[e], b = eb[e], c = ea[f], d = eb[f];
      if (a === c || a === d || b === c || b === d) return false;
      return side(px[a], py[a], px[b], py[b], px[c], py[c]) * side(px[a], py[a], px[b], py[b], px[d], py[d]) < 0 && side(px[c], py[c], px[d], py[d], px[a], py[a]) * side(px[c], py[c], px[d], py[d], px[b], py[b]) < 0;
    };
    // A link drawn through another node or its label reads almost as badly as a crossing: count it at 0.7.
    const through = (e: number, o: number) => {
      const a = ea[e], b = eb[e];
      if (a === o || b === o) return false;
      const hw = bw[o], hh = bh[o], cx = px[o], cy = py[o] + bc[o];
      if (hx[e] < cx - hw || lx[e] > cx + hw || hy[e] < cy - hh || ly[e] > cy + hh) return false; // wholly to one side: most links
      const x = px[a], y = py[a], dx = px[b] - x, dy = py[b] - y;
      let t0 = 0, t1 = 1; // Liang–Barsky clip of the link against the box
      const clip = (p: number, q: number) => { if (p === 0) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
      return clip(-dx, x - (cx - hw)) && clip(dx, cx + hw - x) && clip(-dy, y - (cy - hh)) && clip(dy, cy + hh - y);
    };
    /** Crossings and pass-throughs on node i's links; stops counting once past `limit` (that spot has already lost). */
    const local = (i: number, limit = Infinity) => {
      let c = 0, len = 0;
      for (const e of inc[i]) {
        len += Math.hypot(px[ea[e]] - px[eb[e]], py[ea[e]] - py[eb[e]]);
        for (let f = 0; f < E; f++) if (f !== e && cross(e, f) && ++c > limit) return c;
        for (let o = 0; o < V; o++) if (through(e, o) && (c += 0.7) > limit) return c;
      }
      for (let f = 0; f < E; f++) if (through(f, i) && (c += 0.7) > limit) return c;
      return c + len * 1e-4;
    };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < V; i++) { x0 = Math.min(x0, px[i]); x1 = Math.max(x1, px[i]); y0 = Math.min(y0, py[i]); y1 = Math.max(y1, py[i]); }
    const G = 12, cands: [number, number][] = [];
    for (let sweep = 0; sweep < sweeps; sweep++) {
      let moved = false;
      for (let i = 0; i < V; i++) {
        if (!inc[i].length) continue;
        const n = vis[i], ox = px[i], oy = py[i];
        let best = local(i), bx = ox, by = oy, mx = 0, my = 0;
        for (const e of inc[i]) { const o = ea[e] === i ? eb[e] : ea[e]; mx += px[o]; my += py[o]; }
        cands.length = 0;
        cands.push([mx / inc[i].length, my / inc[i].length]); // the middle of its neighbours
        for (const r of [24, 48, 90, 150]) for (let a = 0; a < 12; a++) cands.push([ox + r * Math.cos((a * Math.PI) / 6), oy + r * Math.sin((a * Math.PI) / 6)]);
        for (let a = 0; a <= G; a++) for (let b = 0; b <= G; b++) cands.push([x0 + ((x1 - x0) * a) / G, y0 + ((y1 - y0) * b) / G]); // anywhere: a node tangled on the far side can jump out
        for (const [x, y] of cands) {
          n.x = x; n.y = y; // fits() reads the node objects
          const ok = fits(n, x, y);
          n.x = ox; n.y = oy;
          if (!ok) continue;
          px[i] = x; py[i] = y; for (const e of inc[i]) bound(e);
          const c = local(i, best - 0.3);
          if (c < best - 0.3) { best = c; bx = x; by = y; } // only for a real gain, not for shorter links alone
        }
        px[i] = bx; py[i] = by; n.x = bx; n.y = by; for (const e of inc[i]) bound(e);
        if (bx !== ox || by !== oy) moved = true;
      }
      if (!moved) break;
    }
  }

  /** A label's lines: long ones are broken near the middle on small screens. */
  function linesOf(n: N): string[] {
    const s = n.kind === 'use' ? n.field! : n.label;
    if (!small.matches || s.length <= 12) return [s];
    const at = [...s.matchAll(/ /g)].map((m) => m.index!).sort((a, b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2))[0];
    return at === undefined ? [s] : [s.slice(0, at), s.slice(at + 1)];
  }
  /** Height kept for the hint at the bottom; the same after it has gone, so that a view looks the same when it is opened again. */
  const hintRooms = new Map<string, number>();
  function hintRoom() {
    const s = hint.textContent!;
    if (hint.offsetHeight) hintRooms.set(s, hint.offsetHeight + 12);
    return hintRooms.get(s) ?? 34;
  }
  /** The part of the canvas small screens arrange the map in, with the buttons (and the card, when open) as obstacles. */
  function smallFrame() {
    const cb = cv.getBoundingClientRect();
    const rect = (el: HTMLElement) => { const b = el.getBoundingClientRect(); return { x0: Math.round(b.left - cb.left), y0: Math.round(b.top - cb.top), x1: Math.round(b.right - cb.left), y1: Math.round(b.bottom - cb.top) }; };
    const foot = !card.hidden && overview() ? rect(card).y0 : Math.round(cb.height) - hintRoom();
    return { w: Math.round(cb.width), h: foot, obstacles: [zoomBox, back].filter((el) => !el.hidden).map(rect) };
  }
  /** Width of each label in pixels at the base size (only for labels shown without zooming in). */
  function measureLabels() {
    const g = cv.getContext('2d'); if (!g) return;
    g.font = `600 ${12.5 * (fs || 1)}px ${font}`;
    for (const n of nodes) n.lw = small.matches || (n.kind !== 'use' && n.live) ? Math.max(...linesOf(n).map((s) => g.measureText(s).width)) : 0;
  }
  /** Keeps label boxes (node plus the label under it) from overlapping: pushes overlapping pairs apart along the shorter overlap. */
  function labelBoxes(aspect: number, scale: number) {
    let ns: N[] = [], bs: { w: number; h: number; cy: number }[] = []; // a node's box does not change while it moves
    const box = (n: N) => { const r = n.kind === 'fn' ? n.r * 1.3 : n.r, w = Math.max(2 * r, (n.lw ?? 0) * scale) + 10; return n.lw ? { w, h: 2 * r + 20 * scale, cy: 10 * scale } : { w: 2 * r + 10, h: 2 * r + 10, cy: 0 }; };
    const f = (alpha: number, direct = false) => {
      for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) {
        const a = ns[i], b = ns[j], A = bs[i], B = bs[j];
        if (!A.cy && !B.cy) continue; // two unlabelled nodes: the collide force handles them
        const dx = b.x! - a.x!, dy = b.y! + B.cy - (a.y! + A.cy), ox = (A.w + B.w) / 2 - Math.abs(dx), oy = (A.h + B.h) / 2 - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        const s = direct ? 0.5 : 0.5 * Math.min(1, alpha * 4), X = direct ? 'x' : 'vx', Y = direct ? 'y' : 'vy';
        // on a tall screen, separate mostly up and down
        if (ox < oy * 0.6 * aspect) { const m = ox * s * (dx < 0 ? -1 : 1); a[X]! -= m / 2; b[X]! += m / 2; }
        else { const m = oy * s * (dy < 0 ? -1 : 1); a[Y]! -= m / 2; b[Y]! += m / 2; }
      }
    };
    f.initialize = (n: N[]) => { ns = n; bs = n.map(box); };
    f.box = box;
    /** Would node `n` at (x, y) keep its label box clear of every other node's? */
    f.fits = (n: N, x: number, y: number) => {
      const A = box(n);
      for (let i = 0; i < ns.length; i++) {
        const o = ns[i], B = bs[i];
        if (o === n) continue;
        if (!A.cy && !B.cy) { if (Math.hypot(o.x! - x, o.y! - y) < A.w / 2 + B.w / 2 - 6) return false; continue; }
        if ((A.w + B.w) / 2 - Math.abs(o.x! - x) > 0 && (A.h + B.h) / 2 - Math.abs(o.y! + B.cy - (y + A.cy)) > 0) return false;
      }
      return true;
    };
    /** Move the nodes themselves until no label boxes overlap (or give up after `iters` sweeps). */
    f.settle = (iters: number) => { for (let i = 0; i < iters; i++) f(1, true); };
    return f;
  }

  /* ---------------- colours ---------------- */
  let C: Record<string, string> = {}, fs = 1; // fs: the reader's text size
  const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
  function readColours() {
    const r = resolver();
    C = { ink: r.get('var(--ink)'), mute: r.get('var(--mute)'), bg: r.get('var(--bg)'), rule: r.get('var(--rule)'), red: r.get('var(--red)') };
    for (const d of doms) C[d] = r.get(`var(--d-${d})`);
    fs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 1;
    r.done();
    dirty = true; kick();
  }

  /* ---------------- camera ---------------- */
  const sx = (x: number) => tx + k * x, sy = (y: number) => ty + k * y;
  const rs = (n: N) => n.r * Math.min(1.7, Math.max(0.8, Math.sqrt(k)));
  const K_MIN = 0.2, K_MAX = 6, clampK = (v: number) => Math.max(K_MIN, Math.min(K_MAX, v));
  // d3-zoom owns the camera: pan, pinch and wheel; programmatic moves go through setView so its state stays in step.
  const sel = select(cv);
  const zoomer = zoom<HTMLCanvasElement, unknown>().scaleExtent([K_MIN, K_MAX]).clickDistance(6).tapDistance(12)
    .on('start', (e) => { if (e.sourceEvent) { anim = null; if (!hint.hidden) hint.hidden = true; } })
    .on('zoom', (e) => { k = e.transform.k; tx = e.transform.x; ty = e.transform.y; dirty = true; kick(); });
  sel.call(zoomer).on('dblclick.zoom', null); // a tap chooses a node; no double-tap zoom to fight with it
  const setView = (nk: number, ntx: number, nty: number) => zoomer.transform(sel, zoomIdentity.translate(ntx, nty).scale(nk));
  function bounds(ns: N[]) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of ns) { x0 = Math.min(x0, n.x!); y0 = Math.min(y0, n.y!); x1 = Math.max(x1, n.x!); y1 = Math.max(y1, n.y!); }
    return { x0, y0, x1, y1 };
  }
  function pads(w: number, _h: number) {
    const l = Math.min(110, Math.max(24, w * 0.08));
    return { l, r: Math.max(l, (zoomBox.offsetWidth || 44) + 28), top: back.hidden ? 40 : 64, bot: card.hidden ? 72 : 140 };
  }
  function target(ns: N[], maxK: number) {
    // keep the nodes clear of the zoom buttons (top right) and of the card that appears at the bottom
    const b = bounds(ns), { l: padL, r: padR, top: padTop, bot: padBot } = pads(W, H);
    const kk = clampK(Math.min(maxK, (W - padL - padR) / Math.max(1, b.x1 - b.x0), (H - padTop - padBot) / Math.max(1, b.y1 - b.y0)));
    return { k: kk, tx: padL + (W - padL - padR) / 2 - kk * (b.x0 + b.x1) / 2, ty: padTop + (H - padTop - padBot) / 2 - kk * (b.y0 + b.y1) / 2 };
  }
  function animateTo(t: { k: number; tx: number; ty: number }, ms = 380) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 0;
    anim = { ...t, k0: k, tx0: tx, ty0: ty, t0: performance.now(), ms }; kick();
  }
  /** The view that shows everything: on small screens the map is arranged in screen pixels, so that is the identity. */
  const whole = () => small.matches ? { k: 1, tx: 0, ty: 0 } : target(vis, 2.2);
  const fitAll = (ms = 380) => vis.length && animateTo(whole(), ms);

  /* ---------------- drawing ---------------- */
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now: number) {
    raf = 0;
    if (anim) {
      const u = anim.ms ? Math.min(1, (now - anim.t0) / anim.ms) : 1, e = 1 - (1 - u) ** 3;
      // interpolate the zoom geometrically so the motion feels even
      const a = anim;
      if (u >= 1) anim = null;
      setView(a.k0 * (a.k / a.k0) ** e, a.tx0 + (a.tx - a.tx0) * e, a.ty0 + (a.ty - a.ty0) * e);
    }
    if (dirty) draw();
    if (anim) kick();
  }
  const state = (n: N) => (!focus ? 'all' : n === focus ? 'on' : near.has(n.id) ? 'near' : far.has(n.id) ? 'far' : 'dim');
  function shape(g: CanvasRenderingContext2D, n: N, x: number, y: number, r: number) {
    g.beginPath();
    if (n.kind === 'fn') { const d = r * 1.3; g.moveTo(x, y - d); g.lineTo(x + d, y); g.lineTo(x, y + d); g.lineTo(x - d, y); g.closePath(); }
    else if (n.kind === 'lib') g.rect(x - r, y - r, 2 * r, 2 * r);
    else g.arc(x, y, r, 0, 2 * Math.PI);
  }
  function draw() {
    dirty = false;
    const g = cv.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    cv.dataset.k = k.toFixed(3);
    // edges
    for (const e of visE) {
      const st = focus ? (lit(e) ? 1 : 0.07) : e.kind === 'use' ? 0.45 : 0.6;
      g.globalAlpha = st;
      g.strokeStyle = e.kind === 'twin' ? C.red : e.kind === 'area' ? C[e.s.domain!] : focus && st === 1 ? C.ink : C.mute;
      g.lineWidth = e.kind === 'twin' ? 2 : e.kind === 'area' ? 0.8 + 0.7 * e.n! : focus && st === 1 ? 1.3 : 0.9;
      g.setLineDash(e.kind === 'twin' ? [6, 4] : e.kind === 'use' ? [2, 3] : []);
      g.beginPath(); g.moveTo(sx(e.s.x!), sy(e.s.y!)); g.lineTo(sx(e.t.x!), sy(e.t.y!)); g.stroke();
    }
    g.setLineDash([]);
    // nodes
    const order = [...vis].sort((a, b) => rank(a) - rank(b));
    for (const n of order) {
      const x = sx(n.x!), y = sy(n.y!), r = rs(n), s = state(n);
      if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
      g.globalAlpha = s === 'dim' ? 0.12 : s === 'far' ? 0.85 : 1;
      const col = isApp(n) ? C[n.domain!] : n.kind === 'fn' ? C.ink : C.mute;
      shape(g, n, x, y, r);
      if (!n.live) { g.fillStyle = C.bg; g.fill(); g.setLineDash([2.5, 2]); g.strokeStyle = col; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
      else if (n.kind === 'use') { g.fillStyle = C.bg; g.fill(); g.strokeStyle = C.mute; g.lineWidth = 1.4; g.stroke(); }
      else { g.fillStyle = col; g.fill(); g.strokeStyle = C.bg; g.lineWidth = 1.5; g.stroke(); }
      if (n.kind === 'area') { g.font = `600 ${14 * fs}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.bg; g.fillText(String(n.count), x, y + 0.5); }
      if (s === 'on') { shape(g, n, x, y, r + 4); g.strokeStyle = C.red; g.lineWidth = 2.5; g.stroke(); }
    }
    // labels: priority order, skip overlaps, constant size
    g.globalAlpha = 1;
    const zb = zoomBox.getBoundingClientRect(), cb = cv.getBoundingClientRect();
    const placed: number[][] = [[zb.left - cb.left - 4, zb.top - cb.top - 4, zb.right - cb.left + 4, zb.bottom - cb.top + 4]];
    if (!hint.hidden) { const hb = hint.getBoundingClientRect(); placed.push([hb.left - cb.left, hb.top - cb.top, hb.right - cb.left, hb.bottom - cb.top]); }
    if (!back.hidden) { const hb = back.getBoundingClientRect(); placed.push([hb.left - cb.left - 4, hb.top - cb.top - 4, hb.right - cb.left + 4, hb.bottom - cb.top + 4]); }
    const cands = vis.filter((n) => state(n) !== 'dim').sort((a, b) => prio(b) - prio(a));
    for (const n of cands) {
      const p = prio(n);
      if (!focus && p < 60 && k < 1.3 && !small.matches) continue; // minor labels wait for some zoom
      const strong = n.kind === 'fn' || n.kind === 'area' || (n.live && n.kind === 'app') || state(n) === 'on';
      g.font = `${strong ? 600 : 400} ${(n.kind === 'use' ? 11.5 : 12.5) * fs}px ${font}`;
      const lines = linesOf(n), lh = 16 * fs;
      const w = Math.max(...lines.map((s) => g.measureText(s).width)), h = 15 + lh * (lines.length - 1), x = sx(n.x!), y = sy(n.y!), r = rs(n);
      let bx: number, by: number, align: CanvasTextAlign = 'center';
      if (n.kind === 'use' && !small.matches) { const f = byId.get(n.use!.function)!, right = n.x! >= f.x!; align = right ? 'left' : 'right'; bx = right ? x + r + 4 : x - r - 4 - w; by = y - h / 2; }
      else { bx = x - w / 2; by = y + r * (n.kind === 'fn' ? 1.3 : 1) + 3; }
      if (bx + w < 0 || bx > W || by + h < 0 || by > H) continue;
      if (align === 'center') bx = Math.max(4, Math.min(W - w - 4, bx)); // keep a label near the edge whole by sliding it in
      const boxAt = (X: number, Y: number) => [X - 2, Y - 1, X + w + 2, Y + h + 1];
      const free = (b: number[]) => !placed.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
      let box = boxAt(bx, by);
      const covers = (b: number[]) => vis.some((o) => { if (o === n) return false; const ox = sx(o.x!), oy = sy(o.y!), q = rs(o); return ox + q > b[0] && ox - q < b[2] && oy + q > b[1] && oy - q < b[3]; });
      if (!free(box) || (small.matches && covers(box))) { // taken: try above, right, then left, where that covers no other node and stays in the frame
        if (n.kind === 'use' && !small.matches) continue;
        const rr = r * (n.kind === 'fn' ? 1.3 : 1);
        const alt = ([[x - w / 2, y - rr - 3 - h], [x + rr + 5, y - h / 2], [x - rr - 5 - w, y - h / 2]] as const).find(([X, Y]) => {
          const b = boxAt(X, Y);
          return b[0] > 0 && b[2] < W && b[1] > 0 && b[3] < H && free(b) && !covers(b);
        });
        if (!alt) continue;
        [bx, by] = alt; box = boxAt(bx, by);
      }
      placed.push(box);
      g.textAlign = align; g.textBaseline = 'top';
      const ax = align === 'center' ? bx + w / 2 : align === 'left' ? bx : bx + w;
      g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = C.bg; lines.forEach((s, i) => g.strokeText(s, ax, by + i * lh));
      g.fillStyle = n.live && n.kind !== 'use' ? C.ink : C.mute; lines.forEach((s, i) => g.fillText(s, ax, by + i * lh));
    }
  }
  const lit = (e: { s: N; t: N }) => {
    const a = e.s.id, b = e.t.id, f = focus!.id;
    return ((a === f || b === f) && (near.has(a) || near.has(b))) || (far.has(a) && near.has(b)) || (far.has(b) && near.has(a));
  };
  const rank = (n: N) => ({ dim: 0, all: 1, far: 2, near: 3, on: 4 })[state(n)] * 10 + (n.kind === 'fn' ? 2 : 1);
  function prio(n: N) {
    const s = state(n);
    const base = n.kind === 'area' ? 500 : n.kind === 'fn' ? 100 + 10 * n.bridge : n.kind === 'app' ? (n.live ? 90 : 35) : n.kind === 'lib' ? (n.live ? 70 : 30) : 25;
    return base + (s === 'on' ? 1000 : s === 'near' ? 400 : s === 'far' ? 200 : 0);
  }

  /* ---------------- sizing ---------------- */
  let lastAsp = 0, W0 = 0, H0 = 0;
  function resize() {
    const b = cv.getBoundingClientRect(); if (!b.width) return;
    const asp = b.height / b.width;
    if (lastAsp && (small.matches ? Math.abs(b.width - W0) > 4 || Math.abs(b.height - H0) > 4 : Math.abs(Math.log(asp / lastAsp)) > 0.4)) { lastAsp = asp; W = 0; layout(); }
    lastAsp ||= asp; W0 = b.width; H0 = b.height;
    const cx = W ? (W / 2 - tx) / k : 0, cy = H ? (H / 2 - ty) / k : 0, first = !W;
    W = b.width; H = b.height; dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (first) { const t = focus && !overview() ? target([focus, ...[...near, ...far].map((i) => byId.get(i)!).filter(isVis)], 2.4) : whole(); setView(t.k, t.tx, t.ty); }
    else setView(k, W / 2 - k * cx, H / 2 - k * cy);
    dirty = true; kick();
  }

  /* ---------------- taps ---------------- */
  // d3-zoom suppresses the click that ends a drag, so a click here is a tap or a still mouse click.
  cv.addEventListener('click', (e) => {
    if (!hint.hidden) { hint.hidden = true; dirty = true; }
    const n = hit(e.offsetX, e.offsetY);
    // like the reference graph: the first tap chooses a node, a second tap on it opens its page
    if (n && n === focus && n.live && n.kind !== 'use') location.hash = topicHref(n.id);
    else if (n) choose(n.id); else if (focus) choose(null);
  });
  // iOS Safari: keep its own pinch-to-zoom of the page off the map
  const stopPage = (e: Event) => e.preventDefault();
  cv.addEventListener('gesturestart', stopPage as EventListener);
  cv.addEventListener('gesturechange', stopPage as EventListener);
  function hit(x: number, y: number): N | null {
    let best: N | null = null, bd = Infinity;
    for (const n of vis) {
      if (focus && state(n) === 'dim') continue;
      const d = Math.hypot(sx(n.x!) - x, sy(n.y!) - y), lim = Math.max(18, rs(n) * (n.kind === 'fn' ? 1.3 : 1) + 8);
      if (d < lim && d < bd) { bd = d; best = n; }
    }
    return best;
  }
  root.querySelectorAll<HTMLButtonElement>('[data-z]').forEach((b) => b.addEventListener('click', () => {
    const z = b.dataset.z;
    if (z === 'fit') { if (focus) choose(null); else fitAll(); return; }
    if (z === 'full') { setFull(!full); return; }
    const f = z === 'in' ? 1.8 : 1 / 1.8, nk = clampK(k * f);
    animateTo({ k: nk, tx: W / 2 - (W / 2 - tx) * (nk / k), ty: H / 2 - (H / 2 - ty) * (nk / k) }, 260);
  }));

  /* ---------------- full screen ----------------
     The stage covers the window (CSS), and the browser's own full screen is requested where it exists
     (not on iPhone, where the covering stage is all there is). Esc, the button or leaving the browser's
     full screen returns to the page. */
  let full = false;
  const fullBtn = root.querySelector<HTMLButtonElement>('[data-z="full"]')!;
  function setFull(on: boolean) {
    if (on === full) return;
    full = on;
    stage.classList.toggle('full', on);
    document.documentElement.classList.toggle('mapfull', on);
    fullBtn.setAttribute('aria-pressed', String(on));
    const label = on ? 'Exit full screen' : 'Full screen';
    fullBtn.setAttribute('aria-label', label); fullBtn.title = label;
    fullBtn.querySelector('svg')!.innerHTML = ICON[on ? 'unfull' : 'full'];
    try {
      if (on && document.fullscreenEnabled && !document.fullscreenElement) stage.requestFullscreen?.().catch(() => { /* the covering stage still works */ });
      if (!on && document.fullscreenElement) document.exitFullscreen?.().catch(() => { /* ignore */ });
    } catch { /* fullscreen API unavailable */ }
    requestAnimationFrame(() => { W = 0; resize(); }); // refit to the new size
  }
  const onFsChange = () => { if (!document.fullscreenElement && full) setFull(false); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && full) setFull(false); };
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('keydown', onKey);

  /* ---------------- focus, panel, card ---------------- */
  const nm = (n: N) => n.kind === 'use' ? `${esc(n.label)} <small class="mute">cited use</small>` : n.live ? `<a href="${topicHref(n.id)}">${fmt(n.label)}</a>` : `${fmt(n.label)} <small class="mute">planned</small>`;
  const areaOf = (n: N) => n.kind === 'app' ? lib.index.taxonomy.domains.find((d) => d.id === n.domain)?.title ?? '' : n.kind === 'use' ? n.field! : TYPE_LABEL[n.t!.type];
  /** Show one area's map, or every area (''). */
  function openArea(d: string) {
    if (focus && focus.kind !== 'area') setFocus(null);
    area = d; showArea(!!d); focus = null; relayout(); choose(null);
  }
  function choose(id: string | null, fromUser = true) {
    focus = id ? byId.get(id) ?? null : null;
    if (focus?.kind === 'area') { openArea(focus.domain!); return; }
    near = new Set(); far = new Set();
    if (focus && !member(focus) && area) { area = ''; showArea(); relayout(); } // chosen from the search or a list: widen to every area
    if (focus && !member(focus)) { if (!focus.live) setPlanned(true); if (focus.kind === 'use') setUses(true); }
    if (focus) {
      for (const m of adj.get(focus.id) ?? []) if (member(byId.get(m)!)) near.add(m);
      // a second hop through functions reaches other fields
      if (focus.kind !== 'fn') for (const m of near) if (byId.get(m)!.kind === 'fn') for (const x of adj.get(m) ?? []) { const o = byId.get(x)!; if (x !== focus.id && !near.has(x) && member(o) && (o.kind === 'app' || o.kind === 'use')) far.add(x); }
    }
    panel.innerHTML = focus ? panelHtml(focus) : idlePanel();
    card.hidden = !focus;
    card.innerHTML = focus ? cardHtml(focus) : '';
    if (fromUser) setFocus(focus && focus.kind !== 'use' ? focus.id : null, overview() && !!focus);
    if (overview() && (W || focus)) relayout(); // a different set of nodes: arranged and shown at once
    else if (W) { if (focus) animateTo(target([focus, ...[...near, ...far].map((i) => byId.get(i)!)], 2.4)); else fitAll(); }
    dirty = true; kick();
  }
  function cardHtml(f: N) {
    const n = near.size + far.size;
    return `<div><span class="mute small">${esc(areaOf(f))}</span><b>${f.kind === 'use' ? esc(f.label) : fmt(f.t!.title)}</b></div>
      <div class="acts">${f.kind !== 'use' && f.live ? `<a class="btnlink" href="${topicHref(f.id)}">Open</a>` : ''}<button type="button" class="ghost" data-more>${n} connection${n === 1 ? '' : 's'} ↓</button><button type="button" class="ghost x" data-clear aria-label="Clear">✕</button></div>`;
  }
  function panelHtml(f: N): string {
    const list = (ids: string[]) => ids.map((i) => byId.get(i)!).sort((a, b) => Number(b.live) - Number(a.live)).map((n) => `<li data-go="${esc(n.id)}"><span class="mute small">${esc(areaOf(n))}</span> ${nm(n)}</li>`).join('');
    const via = new Map<string, string[]>();
    for (const x of far) for (const m of adj.get(x) ?? []) if (near.has(m) && byId.get(m)!.kind === 'fn') { if (!via.has(m)) via.set(m, []); via.get(m)!.push(x); }
    const others = new Set([...far].map((i) => areaOf(byId.get(i)!)).filter((a) => a !== areaOf(f)));
    const head = f.kind === 'use'
      ? `<p class="mute small">Use in another field</p><h3>${esc(f.label)}</h3><p>${esc(f.use!.note)}</p><p class="small">Source: <a href="${esc(f.use!.source.url)}" target="_blank" rel="noopener">${esc(f.use!.source.label)}</a></p>`
      : `<p class="mute small">${esc(areaOf(f))}${f.kind === 'fn' && f.bridge ? ` · connects ${f.bridge} fields` : ''}</p><h3>${fmt(f.t!.title)}</h3><p class="small">${fmt(f.t!.summary)}</p>${f.live ? `<p><a class="btnlink" href="${topicHref(f.id)}">Open the page →</a></p>` : '<p class="mute small">Planned: no page yet.</p>'}`;
    return `${head}<h4>Connected directly</h4><ul>${list([...near])}</ul>
      ${via.size ? `<h4>Through the same functions${others.size ? ` · ${others.size} other field${others.size === 1 ? '' : 's'}` : ''}</h4>${[...via].map(([m, xs]) => `<p class="small via">via ${nm(byId.get(m)!)}</p><ul>${list(xs)}</ul>`).join('')}` : ''}
      <p><button type="button" class="ghost" data-clear>Clear</button></p>`;
  }
  const idlePanel = () => {
    const top = nodes.filter((n) => n.kind === 'fn' && member(n)).sort((a, b) => b.bridge - a.bridge).slice(0, 5);
    if (overview()) return `<h3>Start with a problem area</h3><p class="small">Each circle is a problem area, with its number of problems. Between them is the mathematics that joins the most areas.</p><ul>${nodes.filter((n) => n.kind === 'area' && n.count).map((n) => `<li><button type="button" data-go="${n.id}">${esc(n.label)}</button> <span class="mute small">${n.count} problem${n.count === 1 ? '' : 's'}</span></li>`).join('')}</ul>
      <h4>Functions that connect the most fields</h4><ul>${top.map((n) => `<li data-go="${n.id}">${nm(n)} <span class="mute small">${n.bridge} fields</span></li>`).join('')}</ul>`;
    return `<h3>Start anywhere</h3><p class="small">Tap a node, or search above. Functions that connect the most fields:</p><ul>${top.map((n) => `<li data-go="${n.id}">${nm(n)} <span class="mute small">${n.bridge} fields</span></li>`).join('')}</ul>`;
  };
  function listHtml() {
    const all = nodes.filter((n) => n.kind !== 'use' && member(n)); // every topic, also where the overview draws only some
    root.querySelector('.maplist')!.innerHTML = [...all].sort((a, b) => a.label.localeCompare(b.label)).map((n) => `<li><button type="button" data-go="${esc(n.id)}">${fmt(n.label)}</button> <span class="mute small">${esc(areaOf(n))}${n.live ? '' : ' · planned'}</span></li>`).join('');
    root.querySelector('#mapnames')!.innerHTML = all.map((n) => `<option value="${esc(n.label)}"></option>`).join('');
  }
  const onClick = (e: Event) => {
    const el = e.target as HTMLElement;
    if (el.closest('[data-clear]')) return choose(null);
    if (el.closest('[data-more]')) return panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const li = el.closest<HTMLElement>('[data-go]');
    if (li && !el.closest('a')) { choose(li.dataset.go!); if (li.closest('.maplist')) stage.scrollIntoView({ block: 'center' }); }
  };
  panel.addEventListener('click', onClick); card.addEventListener('click', onClick); root.querySelector('.maplist')!.addEventListener('click', onClick);
  const find = root.querySelector<HTMLInputElement>('.mapfind input')!;
  const doFind = () => {
    const v = find.value.trim().toLowerCase(); if (!v) return;
    const n = nodes.find((x) => x.kind !== 'use' && x.kind !== 'area' && x.label.toLowerCase() === v) ?? nodes.find((x) => x.kind !== 'use' && x.kind !== 'area' && x.label.toLowerCase().includes(v));
    if (n) { choose(n.id); find.value = ''; find.blur(); }
  };
  find.addEventListener('change', doFind);
  find.addEventListener('keydown', (e) => { if (e.key === 'Enter') doFind(); });
  function setUses(on: boolean) { showUses = on; usesChosen = true; root.querySelector('[data-t="uses"]')!.setAttribute('aria-pressed', String(on)); relayout(); }
  function setPlanned(on: boolean) { showPlanned = on; root.querySelector('[data-t="planned"]')!.setAttribute('aria-pressed', String(on)); relayout(); }
  function showArea(push = false) { firstUses(); areaSel.value = area; setParam('area', area || null, step(push)); }
  back.addEventListener('click', () => openArea(''));
  const usesBtn = root.querySelector<HTMLButtonElement>('[data-t="uses"]')!; // the overview is about the areas alone
  let hintFor = '';
  const hintAll = hint.textContent!, hintNow = () => overview() ? 'Tap an area to open it' : small.matches ? 'Tap to choose, tap again to open' : hintAll;
  areaSel.addEventListener('change', () => {
    area = areaSel.value; showArea();
    const keep = focus && member(focus) && !overview() ? focus.id : null;
    if (!keep) focus = null;
    relayout();
    choose(keep, !keep);
  });
  function relayout() { back.hidden = !(small.matches && area); usesBtn.hidden = overview() && !focus; if (hintFor !== hintNow()) { hintFor = hintNow(); hint.textContent = hintFor; } layout(); if (W) { const t = whole(); setView(t.k, t.tx, t.ty); } dirty = true; kick(); }
  root.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    const keep = focus?.id ?? null;
    if (b.dataset.t === 'uses') setUses(on); else setPlanned(on);
    if (keep && byId.get(keep) && member(byId.get(keep)!)) choose(keep, false); else choose(null, true);
  }));

  /* ---------------- start ---------------- */
  try { if (localStorage.getItem('af-debug-map')) (window as unknown as { __map: () => unknown }).__map = () => ({ k, tx, ty, W, H, nodes: vis.map((n) => [n.id, Math.round(n.x!), Math.round(n.y!), n.kind]), edges: visE.map((e) => [e.s.id, e.t.id, e.kind]), crossings: crossings(visE), through: visE.reduce((a, e) => a + vis.filter((o) => o !== e.s && o !== e.t && Math.hypot(o.x! - e.s.x!, o.y! - e.s.y!) + Math.hypot(o.x! - e.t.x!, o.y! - e.t.y!) < Math.hypot(e.s.x! - e.t.x!, e.s.y! - e.t.y!) + 2).length, 0), tUntangle, tLayout }); } catch { /* no storage */ }
  readColours();
  if (!(overview() && focus0 && byId.has(focus0))) relayout(); // otherwise choosing the topic lays out its connections
  const offTheme = onTheme(readColours);
  const ro = new ResizeObserver(resize); ro.observe(cv);
  choose(focus0 && byId.has(focus0) ? focus0 : null, false);
  resize();
  const onSmall = () => { relayout(); choose(focus?.id ?? null, false); }; // turning the phone or resizing the window past the limit
  small.addEventListener('change', onSmall);
  // If the web font arrived after the first layout, the labels were measured in the fallback font: lay out again.
  let gone = false;
  const lwSum = () => vis.reduce((a, n) => a + (n.lw ?? 0), 0), lw0 = lwSum();
  document.fonts?.ready.then(() => { if (gone) return; measureLabels(); if (Math.abs(lwSum() - lw0) > 1) relayout(); });
  return () => {
    gone = true;
    ro.disconnect(); small.removeEventListener('change', onSmall); offTheme(); cancelAnimationFrame(raf); sel.on('.zoom', null);
    document.removeEventListener('fullscreenchange', onFsChange); document.removeEventListener('keydown', onKey);
    if (full) { document.documentElement.classList.remove('mapfull'); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => { /* ignore */ }); }
  };
}
