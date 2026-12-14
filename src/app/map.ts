/* ==========================================================================
   Map of connections, drawn on a canvas for smooth touch interaction.
   Applications cluster by problem area; functions sit between them; cited uses
   in other fields hang off their functions. Choosing a node animates to its
   neighbourhood and lists what it reaches through shared functions.

   Interaction: drag to pan (with momentum), pinch or wheel to zoom about the
   fingers or cursor, double-tap to zoom in, tap to choose. Touch gestures on
   the canvas are captured so the page itself never zooms or scrolls.
   Labels keep a constant size and are placed in priority order; a label that
   would overlap one already placed is skipped, so more appear as you zoom in.
   ========================================================================== */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import type { IndexEntry } from '../content/schema';
import { onTheme } from '../widgets/chart';
import { type Library, TYPE_LABEL, esc, fmt, topicHref } from './data';

interface N extends SimulationNodeDatum {
  id: string; kind: 'app' | 'fn' | 'lib' | 'use'; label: string; live: boolean; domain?: string; field?: string;
  t?: IndexEntry; use?: Library['index']['elsewhere'][number]; r: number; bridge: number; w?: number;
}
interface E { a: string; b: string; kind: 'rel' | 'use' | 'twin' }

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
    <label class="mapfind"><span class="sr">Find on the map</span><input type="search" list="mapnames" placeholder="Find on the map…" autocomplete="off" enterkeyhint="go"><datalist id="mapnames"></datalist></label>
    <div class="mapchips" role="group" aria-label="Show on the map"><button type="button" data-t="uses" aria-pressed="true">Other fields</button><button type="button" data-t="planned" aria-pressed="false">Planned</button></div>
  </div>
  <div class="mapwrap">
    <div class="mapstage">
      <canvas class="mapcv" role="img" aria-label="Map of topics and their connections. Use the list of topics below the map to choose one with a keyboard or screen reader."></canvas>
      <div class="mapzoom">${btn('plus', 'Zoom in', 'data-z="in"')}${btn('minus', 'Zoom out', 'data-z="out"')}${btn('fit', 'Show everything', 'data-z="fit"')}${btn('full', 'Full screen', 'data-z="full" aria-pressed="false"')}</div>
      <div class="mapcard" hidden></div>
      <p class="maphint small">Drag to move · pinch to zoom · tap to choose</p>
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

export function mountMap(root: HTMLElement, lib: Library, focus0: string | null, setFocus: (id: string | null) => void): () => void {
  const doms = lib.index.taxonomy.domains.map((d) => d.id);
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
  for (const n of nodes) if (n.kind !== 'use') n.r = n.kind === 'fn' ? 6 + 3 * Math.sqrt(n.bridge) : n.kind === 'app' ? 7 : 5.5;

  /* ---------------- state ---------------- */
  const cv = root.querySelector<HTMLCanvasElement>('canvas.mapcv')!, stage = root.querySelector<HTMLElement>('.mapstage')!;
  const panel = root.querySelector<HTMLElement>('.mappanel')!, card = root.querySelector<HTMLElement>('.mapcard')!, zoomBox = root.querySelector<HTMLElement>('.mapzoom')!, hint = root.querySelector<HTMLElement>('.maphint')!;
  let showUses = true, showPlanned = !!(focus0 && byId.get(focus0) && !byId.get(focus0)!.live);
  root.querySelector('[data-t="planned"]')!.setAttribute('aria-pressed', String(showPlanned));
  const isVis = (n: N): boolean => n.kind === 'use' ? showUses && isVis(byId.get(n.use!.function)!) : showPlanned || n.live;
  let vis: N[] = [], visE: { s: N; t: N; kind: E['kind'] }[] = [];
  let focus: N | null = null, near = new Set<string>(), far = new Set<string>();
  let k = 1, tx = 0, ty = 0, W = 0, H = 0, dpr = 1;
  let dirty = true, raf = 0, anim: { k: number; tx: number; ty: number; k0: number; tx0: number; ty0: number; t0: number; ms: number } | null = null;
  let vel = { x: 0, y: 0 }, coasting = false;

  /* ---------------- layout (deterministic; recomputed when the visible set changes) ---------------- */
  function layout() {
    vis = nodes.filter(isVis);
    const ids = new Set(vis.map((n) => n.id));
    for (const n of vis) { delete n.vx; delete n.vy; }
    const ls = edges.filter((e) => ids.has(e.a) && ids.has(e.b)).map((e) => ({ source: e.a, target: e.b, kind: e.kind }));
    // stretch the layout to the shape of the screen: tall on phones, wide on desktops
    const bb = cv.getBoundingClientRect(), asp = bb.width ? Math.min(2, Math.max(0.6, bb.height / bb.width)) : 1;
    const R = 240, ax = R / Math.sqrt(asp), ay = R * Math.sqrt(asp);
    const anchor = new Map(doms.map((d, i) => [d, { x: ax * Math.cos((2 * Math.PI * i) / doms.length - Math.PI / 2), y: ay * Math.sin((2 * Math.PI * i) / doms.length - Math.PI / 2) }]));
    // Fewer crossing links: pull each function, equation or cited use towards the problem areas it connects
    // (mean anchor of the applications one link away, plus a third weight for two links away), drawn in
    // to 60 % of the ring, and start every node near its target. Measured on this library's graph, this
    // roughly halves the number of crossing links against pulling them all to the centre.
    const nbr = new Map<string, string[]>();
    for (const l of ls) { (nbr.get(l.source) ?? nbr.set(l.source, []).get(l.source)!).push(l.target); (nbr.get(l.target) ?? nbr.set(l.target, []).get(l.target)!).push(l.source); }
    const goal = new Map<string, { x: number; y: number }>();
    for (const n of vis) {
      if (n.kind === 'app') { goal.set(n.id, anchor.get(n.domain!)!); continue; }
      let gx = 0, gy = 0, w = 0;
      const add = (id: string, wt: number) => { const o = byId.get(id)!; if (o.kind === 'app') { const a = anchor.get(o.domain!)!; gx += wt * a.x; gy += wt * a.y; w += wt; } };
      for (const m of nbr.get(n.id) ?? []) { add(m, 1); for (const m2 of nbr.get(m) ?? []) if (m2 !== n.id) add(m2, 0.35); }
      goal.set(n.id, w ? { x: (0.6 * gx) / w, y: (0.6 * gy) / w } : { x: 0, y: 0 });
    }
    for (const n of vis) { // deterministic jitter from the id, so the map looks the same on every visit
      const g = goal.get(n.id)!; let h = 0; for (const ch of n.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
      n.x = g.x + ((h % 37) - 18); n.y = g.y + (((h >> 5) % 37) - 18);
    }
    const sim = forceSimulation(vis)
      .force('link', forceLink<N, (typeof ls)[number]>(ls).id((d) => d.id).distance((l) => (l.kind === 'use' ? 46 : l.kind === 'twin' ? 90 : 64)).strength(0.3))
      .force('charge', forceManyBody<N>().strength((d) => (d.kind === 'use' ? -70 : -200)))
      .force('collide', forceCollide<N>((d) => (d.kind === 'fn' ? d.r * 1.3 : d.r) + 8).iterations(2))
      .force('x', forceX<N>((d) => goal.get(d.id)!.x).strength((d) => (d.kind === 'app' ? 0.16 : 0.05)))
      .force('y', forceY<N>((d) => goal.get(d.id)!.y).strength((d) => (d.kind === 'app' ? 0.16 : 0.05)))
      .stop();
    for (let i = 0; i < 500; i++) sim.tick();
    visE = ls.map((l) => ({ s: l.source as unknown as N, t: l.target as unknown as N, kind: l.kind }));
    listHtml();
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
  const clampK = (v: number) => Math.max(0.25, Math.min(5, v));
  function zoomAt(f: number, cx: number, cy: number) { const nk = clampK(k * f); tx = cx - (cx - tx) * (nk / k); ty = cy - (cy - ty) * (nk / k); k = nk; dirty = true; kick(); }
  function bounds(ns: N[]) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of ns) { x0 = Math.min(x0, n.x!); y0 = Math.min(y0, n.y!); x1 = Math.max(x1, n.x!); y1 = Math.max(y1, n.y!); }
    return { x0, y0, x1, y1 };
  }
  function target(ns: N[], maxK: number) {
    const b = bounds(ns), padX = Math.min(110, W * 0.2), padTop = 40, padBot = card.hidden ? 50 : 130;
    const kk = clampK(Math.min(maxK, (W - 2 * padX) / Math.max(1, b.x1 - b.x0), (H - padTop - padBot) / Math.max(1, b.y1 - b.y0)));
    return { k: kk, tx: W / 2 - kk * (b.x0 + b.x1) / 2, ty: padTop + (H - padTop - padBot) / 2 - kk * (b.y0 + b.y1) / 2 };
  }
  function animateTo(t: { k: number; tx: number; ty: number }, ms = 380) {
    coasting = false;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 0;
    anim = { ...t, k0: k, tx0: tx, ty0: ty, t0: performance.now(), ms }; kick();
  }
  const fitAll = (ms = 380) => vis.length && animateTo(target(vis, 2.2), ms);

  /* ---------------- drawing ---------------- */
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now: number) {
    raf = 0;
    if (anim) {
      const u = anim.ms ? Math.min(1, (now - anim.t0) / anim.ms) : 1, e = 1 - (1 - u) ** 3;
      // interpolate the zoom geometrically so the motion feels even
      k = anim.k0 * (anim.k / anim.k0) ** e; tx = anim.tx0 + (anim.tx - anim.tx0) * e; ty = anim.ty0 + (anim.ty - anim.ty0) * e;
      dirty = true;
      if (u >= 1) anim = null;
    }
    if (coasting) {
      tx += vel.x; ty += vel.y; vel.x *= 0.92; vel.y *= 0.92; dirty = true;
      if (Math.hypot(vel.x, vel.y) < 0.25) coasting = false;
    }
    if (dirty) draw();
    if (anim || coasting) kick();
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
      g.strokeStyle = e.kind === 'twin' ? C.red : focus && st === 1 ? C.ink : C.mute;
      g.lineWidth = e.kind === 'twin' ? 2 : focus && st === 1 ? 1.3 : 0.9;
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
      const col = n.kind === 'app' ? C[n.domain!] : n.kind === 'fn' ? C.ink : C.mute;
      shape(g, n, x, y, r);
      if (!n.live) { g.fillStyle = C.bg; g.fill(); g.setLineDash([2.5, 2]); g.strokeStyle = col; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
      else if (n.kind === 'use') { g.fillStyle = C.bg; g.fill(); g.strokeStyle = C.mute; g.lineWidth = 1.4; g.stroke(); }
      else { g.fillStyle = col; g.fill(); g.strokeStyle = C.bg; g.lineWidth = 1.5; g.stroke(); }
      if (s === 'on') { shape(g, n, x, y, r + 4); g.strokeStyle = C.red; g.lineWidth = 2.5; g.stroke(); }
    }
    // labels: priority order, skip overlaps, constant size
    g.globalAlpha = 1;
    const zb = zoomBox.getBoundingClientRect(), cb = cv.getBoundingClientRect();
    const placed: number[][] = [[zb.left - cb.left - 4, zb.top - cb.top - 4, zb.right - cb.left + 4, zb.bottom - cb.top + 4]];
    if (!hint.hidden) { const hb = hint.getBoundingClientRect(); placed.push([hb.left - cb.left, hb.top - cb.top, hb.right - cb.left, hb.bottom - cb.top]); }
    const cands = vis.filter((n) => state(n) !== 'dim').sort((a, b) => prio(b) - prio(a));
    for (const n of cands) {
      const p = prio(n);
      if (!focus && p < 60 && k < 1.3) continue; // minor labels wait for some zoom
      const strong = n.kind === 'fn' || (n.live && n.kind === 'app') || state(n) === 'on';
      g.font = `${strong ? 600 : 400} ${(n.kind === 'use' ? 11.5 : 12.5) * fs}px ${font}`;
      const text = n.kind === 'use' ? n.field! : n.label;
      const w = g.measureText(text).width, h = 15, x = sx(n.x!), y = sy(n.y!), r = rs(n);
      let bx: number, by: number, align: CanvasTextAlign = 'center';
      if (n.kind === 'use') { const f = byId.get(n.use!.function)!, right = n.x! >= f.x!; align = right ? 'left' : 'right'; bx = right ? x + r + 4 : x - r - 4 - w; by = y - h / 2; }
      else { bx = x - w / 2; by = y + r * (n.kind === 'fn' ? 1.3 : 1) + 3; }
      if (bx + w < 0 || bx > W || by + h < 0 || by > H) continue;
      const box = [bx - 2, by - 1, bx + w + 2, by + h + 1];
      if (placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
      placed.push(box);
      g.textAlign = align; g.textBaseline = 'top';
      const ax = align === 'center' ? x : align === 'left' ? bx : bx + w;
      g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = C.bg; g.strokeText(text, ax, by);
      g.fillStyle = n.live && n.kind !== 'use' ? C.ink : C.mute; g.fillText(text, ax, by);
    }
  }
  const lit = (e: { s: N; t: N }) => {
    const a = e.s.id, b = e.t.id, f = focus!.id;
    return ((a === f || b === f) && (near.has(a) || near.has(b))) || (far.has(a) && near.has(b)) || (far.has(b) && near.has(a));
  };
  const rank = (n: N) => ({ dim: 0, all: 1, far: 2, near: 3, on: 4 })[state(n)] * 10 + (n.kind === 'fn' ? 2 : 1);
  function prio(n: N) {
    const s = state(n);
    const base = n.kind === 'fn' ? 100 + 10 * n.bridge : n.kind === 'app' ? (n.live ? 90 : 35) : n.kind === 'lib' ? (n.live ? 70 : 30) : 25;
    return base + (s === 'on' ? 1000 : s === 'near' ? 400 : s === 'far' ? 200 : 0);
  }

  /* ---------------- sizing ---------------- */
  let lastAsp = 0;
  function resize() {
    const b = cv.getBoundingClientRect(); if (!b.width) return;
    const asp = b.height / b.width;
    if (lastAsp && Math.abs(Math.log(asp / lastAsp)) > 0.4) { lastAsp = asp; W = 0; layout(); }
    lastAsp ||= asp;
    const cx = W ? (W / 2 - tx) / k : 0, cy = H ? (H / 2 - ty) / k : 0, first = !W;
    W = b.width; H = b.height; dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (first) { const t = focus ? target([focus, ...[...near, ...far].map((i) => byId.get(i)!).filter(isVis)], 2.4) : target(vis, 2.2); k = t.k; tx = t.tx; ty = t.ty; }
    else { tx = W / 2 - k * cx; ty = H / 2 - k * cy; }
    dirty = true; kick();
  }

  /* ---------------- gestures ---------------- */
  const pts = new Map<number, { x: number; y: number }>();
  let down: { x: number; y: number; t: number } | null = null, moved = 0, lastTap = { t: 0, x: 0, y: 0 };
  let pinch: { d: number; cx: number; cy: number } | null = null, samples: { x: number; y: number; t: number }[] = [];
  const local = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const twoFinger = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; };
  cv.addEventListener('pointerdown', (e) => {
    const p = local(e); pts.set(e.pointerId, p);
    if (!hint.hidden) { hint.hidden = true; dirty = true; }
    try { cv.setPointerCapture(e.pointerId); } catch { /* */ }
    anim = null; coasting = false;
    if (pts.size === 1) { down = { ...p, t: performance.now() }; moved = 0; samples = [{ ...p, t: performance.now() }]; }
    if (pts.size === 2) { pinch = twoFinger(); moved = 99; }
  });
  cv.addEventListener('pointermove', (e) => {
    const prev = pts.get(e.pointerId); if (!prev) return;
    const p = local(e); pts.set(e.pointerId, p);
    if (pts.size >= 2 && pinch) {
      const now = twoFinger();
      zoomAt(now.d / pinch.d, now.cx, now.cy);
      tx += now.cx - pinch.cx; ty += now.cy - pinch.cy;
      pinch = now; dirty = true; kick(); return;
    }
    tx += p.x - prev.x; ty += p.y - prev.y; moved += Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y);
    const t = performance.now(); samples.push({ ...p, t }); while (samples.length > 2 && t - samples[0].t > 90) samples.shift();
    dirty = true; kick();
  });
  function up(e: PointerEvent) {
    if (!pts.has(e.pointerId)) return;
    const p = local(e); pts.delete(e.pointerId);
    if (pts.size === 1) { pinch = null; const [q] = [...pts.values()]; samples = [{ ...q, t: performance.now() }]; return; } // continue panning with the other finger
    if (pts.size > 0) return;
    pinch = null;
    const t = performance.now();
    if (down && moved < 8 && t - down.t < 450) {
      if (t - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) { animateTo({ k: clampK(k * 2), tx: p.x - (p.x - tx) * (clampK(k * 2) / k), ty: p.y - (p.y - ty) * (clampK(k * 2) / k) }, 300); lastTap.t = 0; }
      else { lastTap = { t, x: p.x, y: p.y }; const n = hit(p.x, p.y); if (n) choose(n.id); else if (focus) choose(null); }
    } else if (samples.length >= 2) {
      const a = samples[0], b = samples[samples.length - 1], dt = Math.max(16, b.t - a.t);
      vel = { x: ((b.x - a.x) / dt) * 16, y: ((b.y - a.y) / dt) * 16 };
      if (Math.hypot(vel.x, vel.y) > 1.5 && t - b.t < 80) { coasting = true; kick(); }
    }
    down = null;
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => {
    e.preventDefault(); anim = null; coasting = false;
    const p = { x: e.offsetX, y: e.offsetY };
    zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016) * (e.deltaMode === 1 ? 16 : 1)), p.x, p.y);
  }, { passive: false });
  // iOS: stop the page from zooming or scrolling while a gesture is on the map
  const stopPage = (e: Event) => e.preventDefault();
  cv.addEventListener('touchstart', stopPage, { passive: false });
  cv.addEventListener('touchmove', stopPage, { passive: false });
  cv.addEventListener('gesturestart', stopPage as EventListener);
  cv.addEventListener('gesturechange', stopPage as EventListener);
  cv.addEventListener('dblclick', (e) => e.preventDefault());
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
  function choose(id: string | null, fromUser = true) {
    focus = id ? byId.get(id) ?? null : null;
    if (focus && !isVis(focus)) { if (!focus.live) setPlanned(true); if (focus.kind === 'use') setUses(true); }
    near = new Set(); far = new Set();
    if (focus) {
      for (const m of adj.get(focus.id) ?? []) if (isVis(byId.get(m)!)) near.add(m);
      // a second hop through functions reaches other fields
      if (focus.kind !== 'fn') for (const m of near) if (byId.get(m)!.kind === 'fn') for (const x of adj.get(m) ?? []) { const o = byId.get(x)!; if (x !== focus.id && !near.has(x) && isVis(o) && (o.kind === 'app' || o.kind === 'use')) far.add(x); }
    }
    panel.innerHTML = focus ? panelHtml(focus) : idlePanel();
    card.hidden = !focus;
    card.innerHTML = focus ? cardHtml(focus) : '';
    if (fromUser) setFocus(focus && focus.kind !== 'use' ? focus.id : null);
    if (W) { if (focus) animateTo(target([focus, ...[...near, ...far].map((i) => byId.get(i)!)], 2.4)); else fitAll(); }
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
    const top = nodes.filter((n) => n.kind === 'fn' && isVis(n)).sort((a, b) => b.bridge - a.bridge).slice(0, 5);
    return `<h3>Start anywhere</h3><p class="small">Tap a node, or search above. Functions that connect the most fields:</p><ul>${top.map((n) => `<li data-go="${n.id}">${nm(n)} <span class="mute small">${n.bridge} fields</span></li>`).join('')}</ul>`;
  };
  function listHtml() {
    root.querySelector('.maplist')!.innerHTML = vis.filter((n) => n.kind !== 'use').sort((a, b) => a.label.localeCompare(b.label)).map((n) => `<li><button type="button" data-go="${esc(n.id)}">${fmt(n.label)}</button> <span class="mute small">${esc(areaOf(n))}${n.live ? '' : ' · planned'}</span></li>`).join('');
    root.querySelector('#mapnames')!.innerHTML = vis.filter((n) => n.kind !== 'use').map((n) => `<option value="${esc(n.label)}"></option>`).join('');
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
    const n = nodes.find((x) => x.kind !== 'use' && x.label.toLowerCase() === v) ?? nodes.find((x) => x.kind !== 'use' && x.label.toLowerCase().includes(v));
    if (n) { choose(n.id); find.value = ''; find.blur(); }
  };
  find.addEventListener('change', doFind);
  find.addEventListener('keydown', (e) => { if (e.key === 'Enter') doFind(); });
  function setUses(on: boolean) { showUses = on; root.querySelector('[data-t="uses"]')!.setAttribute('aria-pressed', String(on)); relayout(); }
  function setPlanned(on: boolean) { showPlanned = on; root.querySelector('[data-t="planned"]')!.setAttribute('aria-pressed', String(on)); relayout(); }
  function relayout() { layout(); if (W) { const t = target(vis, 2.2); k = t.k; tx = t.tx; ty = t.ty; } dirty = true; kick(); }
  root.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    const keep = focus?.id ?? null;
    if (b.dataset.t === 'uses') setUses(on); else setPlanned(on);
    if (keep && byId.get(keep) && isVis(byId.get(keep)!)) choose(keep, false); else choose(null, true);
  }));

  /* ---------------- start ---------------- */
  layout();
  readColours();
  const offTheme = onTheme(readColours);
  const ro = new ResizeObserver(resize); ro.observe(cv);
  choose(focus0 && byId.has(focus0) ? focus0 : null, false);
  resize();
  return () => {
    ro.disconnect(); offTheme(); cancelAnimationFrame(raf);
    document.removeEventListener('fullscreenchange', onFsChange); document.removeEventListener('keydown', onKey);
    if (full) { document.documentElement.classList.remove('mapfull'); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => { /* ignore */ }); }
  };
}
