/* ==========================================================================
   Map of connections. Applications cluster by problem area; functions and
   other library topics sit between them; cited uses in other fields hang off
   their functions. Choosing a node shows what it connects to, including the
   other fields reached through a shared function.
   ========================================================================== */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import type { IndexEntry } from '../content/schema';
import { type Library, TYPE_LABEL, esc, fmt, topicHref } from './data';

interface N extends SimulationNodeDatum {
  id: string; kind: 'app' | 'fn' | 'lib' | 'use'; label: string; live: boolean; domain?: string; field?: string;
  t?: IndexEntry; use?: Library['index']['elsewhere'][number]; r: number; bridge: number;
}
interface L extends SimulationLinkDatum<N> { kind: 'rel' | 'use' | 'twin' }

export function mapShell(lib: Library): string {
  const doms = lib.index.taxonomy.domains;
  return `<div class="crumbs"><a href="#/">Home</a> › <span>Map of connections</span></div>
  <div class="lede"><h1>Map of connections</h1><p class="mute">Problems, the mathematics they use, and other fields that use the same mathematics. Choose anything to see where it leads. Larger diamonds are functions that connect more fields.</p></div>
  <div class="mapbar">
    <label class="mapfind"><span class="sr">Find on the map</span><input type="search" list="mapnames" placeholder="Find on the map…" autocomplete="off"><datalist id="mapnames"></datalist></label>
    <button type="button" class="ghost" data-t="uses" aria-pressed="true">Other fields</button>
    <button type="button" class="ghost" data-t="planned" aria-pressed="true">Planned topics</button>
    <button type="button" class="ghost" data-fit>Fit</button>
  </div>
  <div class="mapwrap"><svg class="map" role="group" aria-label="Map of topics and their connections"><g class="vp"><g class="edges"></g><g class="nodes"></g></g></svg>
    <aside class="mappanel" aria-live="polite"></aside></div>
  <div class="maplegend small">${doms.map((d) => `<span><i class="sw app" data-d="${d.id}"></i>${esc(d.title)}</span>`).join('')}
    <span><i class="sw fn"></i>Function</span><span><i class="sw lib"></i>Equation, method or concept</span><span><i class="sw use"></i>Use in another field (cited)</span><span><i class="sw twin"></i>Proven twin</span><span><i class="sw pl"></i>Planned</span></div>`;
}

export function mountMap(root: HTMLElement, lib: Library, focus0: string | null, setFocus: (id: string | null) => void): () => void {
  const doms = lib.index.taxonomy.domains.map((d) => d.id);
  /* ---- graph ---- */
  const nodes: N[] = [], byId = new Map<string, N>();
  for (const t of lib.index.topics) {
    const kind = t.type === 'application' ? 'app' : t.type === 'function' ? 'fn' : 'lib';
    const n: N = { id: t.id, kind, label: t.short ?? t.title, live: t.live, domain: kind === 'app' ? t.domains[0] : undefined, t, r: 0, bridge: 0 };
    nodes.push(n); byId.set(n.id, n);
  }
  lib.index.elsewhere.forEach((e, i) => {
    if (e.topic) return; // the page itself is already on the map
    const n: N = { id: `use:${i}`, kind: 'use', label: e.title, field: e.field, live: true, use: e, r: 5, bridge: 0 };
    nodes.push(n); byId.set(n.id, n);
  });
  const links: L[] = [];
  const seen = new Set<string>();
  const link = (a: string, b: string, kind: L['kind']) => {
    const k = [a, b].sort().join('|');
    if (seen.has(k) && kind !== 'twin') return;
    seen.add(k); links.push({ source: a, target: b, kind });
  };
  for (const t of lib.index.topics) for (const r of t.relations) link(t.id, r.target, 'rel');
  lib.index.elsewhere.forEach((e, i) => link(e.topic ?? `use:${i}`, e.function, 'use'));
  for (const a of lib.index.analogies) link(a.a, a.b, 'twin');
  const adj = new Map<string, Set<string>>();
  for (const l of links) for (const [x, y] of [[l.source, l.target], [l.target, l.source]] as [string, string][]) { if (!adj.has(x)) adj.set(x, new Set()); adj.get(x)!.add(y); }
  // bridge score: distinct problem areas and outside fields a function reaches
  for (const n of nodes) {
    if (n.kind !== 'fn') continue;
    const reach = new Set<string>();
    for (const m of adj.get(n.id) ?? []) { const o = byId.get(m)!; if (o.kind === 'app') reach.add(o.domain!); if (o.kind === 'use') reach.add(`f:${o.field}`); if (o.t && lib.index.elsewhere.some((e) => e.topic === o.id)) reach.add(`f:${lib.index.elsewhere.find((e) => e.topic === o.id)!.field}`); }
    n.bridge = reach.size;
  }
  for (const n of nodes) n.r = n.kind === 'fn' ? 6 + 3.2 * Math.sqrt(n.bridge) : n.kind === 'app' ? 7.5 : n.kind === 'lib' ? 6 : 4.5;

  /* ---- layout (deterministic, run to rest before drawing) ---- */
  const R = 280, anchor = new Map(doms.map((d, i) => [d, { x: R * Math.cos((2 * Math.PI * i) / doms.length - Math.PI / 2), y: R * Math.sin((2 * Math.PI * i) / doms.length - Math.PI / 2) }]));
  const sim = forceSimulation(nodes)
    .force('link', forceLink<N, L>(links).id((d) => d.id).distance((l) => (l.kind === 'use' ? 58 : l.kind === 'twin' ? 100 : 72)).strength(0.3))
    .force('charge', forceManyBody<N>().strength((d) => (d.kind === 'use' ? -110 : -240)))
    .force('collide', forceCollide<N>((d) => (d.kind === 'fn' ? d.r * 1.25 : d.r) + (d.live || d.kind === 'fn' || d.kind === 'use' ? 16 : 6)).iterations(2))
    .force('x', forceX<N>((d) => (d.kind === 'app' ? anchor.get(d.domain!)!.x : 0)).strength((d) => (d.kind === 'app' ? 0.16 : d.kind === 'use' ? 0.02 : 0.06)))
    .force('y', forceY<N>((d) => (d.kind === 'app' ? anchor.get(d.domain!)!.y : 0)).strength((d) => (d.kind === 'app' ? 0.16 : d.kind === 'use' ? 0.02 : 0.06)))
    .stop();
  for (let i = 0; i < 600; i++) sim.tick();

  /* ---- draw ---- */
  const svg = root.querySelector<SVGSVGElement>('svg.map')!, vp = svg.querySelector<SVGGElement>('.vp')!;
  const gE = svg.querySelector('.edges')!, gN = svg.querySelector('.nodes')!, panel = root.querySelector<HTMLElement>('.mappanel')!;
  const shape = (n: N) => {
    const r = n.r;
    if (n.kind === 'fn') return `<path d="M0 ${-r * 1.25}L${r * 1.25} 0L0 ${r * 1.25}L${-r * 1.25} 0Z"/>`;
    if (n.kind === 'lib') return `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" rx="2"/>`;
    return `<circle r="${r}"/>`;
  };
  // labels of cited uses point away from their function so a fan of leaves stays readable
  const labelEl = (n: N) => {
    if (n.kind !== 'use') return `<text y="${n.r + 3}">${esc(n.label)}</text>`;
    const f = byId.get(n.use!.function)!, dx = n.x! - f.x!, right = dx >= 0;
    return `<text class="side" x="${right ? n.r + 4 : -(n.r + 4)}" style="text-anchor:${right ? 'start' : 'end'}">${esc(n.field!)}</text>`;
  };
  const showLabel = (n: N) => n.kind === 'fn' || (n.live && n.kind !== 'use');
  gE.innerHTML = links.map((l, i) => { const s = l.source as N, t = l.target as N; return `<line data-i="${i}" class="e ${l.kind}" x1="${s.x!.toFixed(1)}" y1="${s.y!.toFixed(1)}" x2="${t.x!.toFixed(1)}" y2="${t.y!.toFixed(1)}"/>`; }).join('');
  gN.innerHTML = nodes.map((n) => `<g class="n ${n.kind}${n.live ? '' : ' pl'}${showLabel(n) ? ' lab' : ''}" data-id="${esc(n.id)}" ${n.domain ? `data-d="${n.domain}"` : ''} transform="translate(${n.x!.toFixed(1)},${n.y!.toFixed(1)})" tabindex="0" role="button" aria-label="${esc(n.kind === 'use' ? `${n.field}: ${n.label}` : `${n.label}, ${TYPE_LABEL[n.t!.type]}${n.live ? '' : ', planned'}`)}">
      ${shape(n)}${labelEl(n)}<title>${esc(n.kind === 'use' ? `${n.field}: ${n.label}` : n.label)}</title></g>`).join('');
  const dl = root.querySelector('#mapnames')!;
  dl.innerHTML = nodes.filter((n) => n.kind !== 'use').map((n) => `<option value="${esc(n.label)}"></option>`).join('');

  /* ---- view transform: pan, wheel and pinch zoom ---- */
  let k = 1, tx = 0, ty = 0;
  const apply = () => { vp.setAttribute('transform', `translate(${tx},${ty}) scale(${k})`); svg.style.setProperty('--k', String(k)); svg.classList.toggle('zoomed', k > 1.6); };
  const visible = () => nodes.filter((n) => !(svg.classList.contains('nouse') && n.kind === 'use') && !(svg.classList.contains('noplan') && !n.live));
  function fit(ns = visible(), pad = 28, maxK = 3) {
    const b = svg.getBoundingClientRect(); if (!b.width) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of ns) { x0 = Math.min(x0, n.x! - n.r - 30); y0 = Math.min(y0, n.y! - n.r); x1 = Math.max(x1, n.x! + n.r + 30); y1 = Math.max(y1, n.y! + n.r + 18); }
    k = Math.min(maxK, Math.min((b.width - 2 * pad) / (x1 - x0), (b.height - 2 * pad) / (y1 - y0)));
    tx = b.width / 2 - k * (x0 + x1) / 2; ty = b.height / 2 - k * (y0 + y1) / 2; apply();
  }
  const pts = new Map<number, { x: number; y: number }>();
  let moved = 0, pinch0: { d: number; k: number; cx: number; cy: number; tx: number; ty: number } | null = null;
  svg.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; try { svg.setPointerCapture(e.pointerId); } catch { /* */ }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), k, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, tx, ty }; } });
  svg.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 1) { tx += e.clientX - p.x; ty += e.clientY - p.y; moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y); apply(); }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch0) {
      const [a, b] = [...pts.values()], bb = svg.getBoundingClientRect();
      const nk = Math.max(0.3, Math.min(6, pinch0.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d)), cx = pinch0.cx - bb.left, cy = pinch0.cy - bb.top;
      tx = cx - (cx - pinch0.tx) * (nk / pinch0.k); ty = cy - (cy - pinch0.ty) * (nk / pinch0.k); k = nk; moved = 99; apply();
    }
  });
  const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null; };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const b = svg.getBoundingClientRect(), cx = e.clientX - b.left, cy = e.clientY - b.top, nk = Math.max(0.3, Math.min(6, k * Math.exp(-e.deltaY * 0.0015)));
    tx = cx - (cx - tx) * (nk / k); ty = cy - (cy - ty) * (nk / k); k = nk; apply();
  }, { passive: false });

  /* ---- focus ---- */
  const nodeEls = new Map([...gN.querySelectorAll<SVGGElement>('.n')].map((g) => [g.dataset.id!, g]));
  const edgeEls = [...gE.querySelectorAll<SVGLineElement>('.e')];
  function focus(id: string | null, fromUser = true) {
    const f = id ? byId.get(id) : null;
    svg.classList.toggle('focused', !!f);
    if (!f) { nodeEls.forEach((g) => g.classList.remove('on', 'near', 'far')); edgeEls.forEach((e) => e.classList.remove('on')); panel.innerHTML = idlePanel(); if (fromUser) { setFocus(null); fit(); } return; }
    // one hop, plus a second hop through functions: that is where other fields appear
    const near = new Set<string>([f.id, ...(adj.get(f.id) ?? [])]), far = new Set<string>();
    for (const m of adj.get(f.id) ?? []) if (byId.get(m)!.kind === 'fn' && f.kind !== 'fn') for (const x of adj.get(m) ?? []) if (!near.has(x) && (byId.get(x)!.kind === 'app' || byId.get(x)!.kind === 'use')) far.add(x);
    nodeEls.forEach((g, nid) => { g.classList.toggle('on', nid === f.id); g.classList.toggle('near', near.has(nid) && nid !== f.id); g.classList.toggle('far', far.has(nid)); });
    edgeEls.forEach((e, i) => { const l = links[i], s = (l.source as N).id, t = (l.target as N).id; e.classList.toggle('on', (near.has(s) && near.has(t) && (s === f.id || t === f.id)) || (far.has(s) && near.has(t)) || (far.has(t) && near.has(s))); });
    panel.innerHTML = panelHtml(f, near, far);
    if (fromUser) setFocus(f.kind === 'use' ? null : f.id);
    fit([...near, ...far].map((i) => byId.get(i)!).filter((n) => !(svg.classList.contains('nouse') && n.kind === 'use') && !(svg.classList.contains('noplan') && !n.live)), 28, 2.4);
  }
  const nm = (n: N) => n.kind === 'use' ? `${esc(n.label)} <small class="mute">cited use</small>` : n.live ? `<a href="${topicHref(n.id)}">${fmt(n.label)}</a>` : `${fmt(n.label)} <small class="mute">planned</small>`;
  const areaOf = (n: N) => n.kind === 'app' ? lib.index.taxonomy.domains.find((d) => d.id === n.domain)?.title ?? '' : n.kind === 'use' ? n.field! : TYPE_LABEL[n.t!.type];
  function panelHtml(f: N, near: Set<string>, far: Set<string>): string {
    const list = (ids: string[]) => ids.map((i) => byId.get(i)!).sort((a, b) => Number(b.live) - Number(a.live)).map((n) => `<li data-go="${esc(n.id)}"><span class="mute small">${esc(areaOf(n))}</span> ${nm(n)}</li>`).join('');
    const direct = [...near].filter((i) => i !== f.id);
    // group the second hop by the function it passes through
    const via = new Map<string, string[]>();
    for (const x of far) for (const m of adj.get(x) ?? []) if (near.has(m) && byId.get(m)!.kind === 'fn') { if (!via.has(m)) via.set(m, []); via.get(m)!.push(x); }
    const otherAreas = new Set([...far].map((i) => areaOf(byId.get(i)!)).filter((a) => a !== areaOf(f)));
    const head = f.kind === 'use'
      ? `<p class="mute small">Use in another field</p><h3>${esc(f.label)}</h3><p>${esc(f.use!.note)}</p><p class="small">Source: <a href="${esc(f.use!.source.url)}" target="_blank" rel="noopener">${esc(f.use!.source.label)}</a></p>`
      : `<p class="mute small">${esc(areaOf(f))}${f.kind === 'fn' && f.bridge ? ` · connects ${f.bridge} fields` : ''}</p><h3>${fmt(f.t!.title)}</h3><p class="small">${fmt(f.t!.summary)}</p>${f.live ? `<p><a class="btnlink" href="${topicHref(f.id)}">Open the page →</a></p>` : '<p class="mute small">Planned: no page yet.</p>'}`;
    return `${head}<h4>Connected directly</h4><ul>${list(direct)}</ul>
      ${via.size ? `<h4>Through the same functions${otherAreas.size ? ` · ${otherAreas.size} other field${otherAreas.size === 1 ? '' : 's'}` : ''}</h4>${[...via].map(([m, xs]) => `<p class="small via">via ${nm(byId.get(m)!)}</p><ul>${list(xs)}</ul>`).join('')}` : ''}
      <p><button type="button" class="ghost" data-clear>Clear</button></p>`;
  }
  const idlePanel = () => {
    const top = nodes.filter((n) => n.kind === 'fn').sort((a, b) => b.bridge - a.bridge).slice(0, 5);
    return `<h3>Start anywhere</h3><p class="small">Choose a node, or search above. Functions that connect the most fields:</p><ul>${top.map((n) => `<li data-go="${n.id}">${nm(n)} <span class="mute small">${n.bridge} fields</span></li>`).join('')}</ul>`;
  };
  gN.addEventListener('click', (e) => { if (moved > 6) return; const g = (e.target as Element).closest<SVGGElement>('.n'); if (g) focus(g.dataset.id!); });
  gN.addEventListener('keydown', (ev) => { const e = ev as KeyboardEvent; const g = (e.target as Element).closest<SVGGElement>('.n'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); focus(g.dataset.id!); } });
  svg.addEventListener('click', (e) => { if (moved < 6 && !(e.target as Element).closest('.n')) focus(null); });
  panel.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    if (el.closest('[data-clear]')) return focus(null);
    const li = el.closest<HTMLElement>('[data-go]'); if (li && !el.closest('a')) focus(li.dataset.go!);
  });
  const find = root.querySelector<HTMLInputElement>('.mapfind input')!;
  find.addEventListener('change', () => { const v = find.value.trim().toLowerCase(); const n = nodes.find((x) => x.label.toLowerCase() === v) ?? nodes.find((x) => x.label.toLowerCase().includes(v)); if (n) { focus(n.id); find.value = ''; find.blur(); } });
  root.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on));
    svg.classList.toggle(b.dataset.t === 'uses' ? 'nouse' : 'noplan', !on);
  }));
  root.querySelector('[data-fit]')!.addEventListener('click', () => fit());
  const ro = new ResizeObserver(() => { if (!svg.classList.contains('focused')) fit(); }); ro.observe(svg);
  fit();
  if (focus0 && byId.has(focus0)) focus(focus0, false); else focus(null, false);
  return () => { ro.disconnect(); sim.stop(); };
}
