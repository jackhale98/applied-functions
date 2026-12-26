/* ==========================================================================
   Arrange a small graph (up to about 40 nodes) in a fixed frame, in pixels.
   Used by the map on small screens, where every label has to be readable
   without zooming. Simulated annealing on a cost that counts, most important
   first: boxes that overlap each other or an obstacle (the map's buttons),
   links through a node, links behind a label, crossing links, long links.
   The random numbers are seeded, so the same graph always looks the same.
   ========================================================================== */
export interface Box { r: number; w: number; below: number } // r: node radius; w: width of node and label; below: height under the centre, label included
export interface Rect { x0: number; y0: number; x1: number; y1: number }
export interface Frame { w: number; h: number; obstacles: Rect[] }

/** Share of the frame the boxes would cover. Up to about this much everything finds a clear place; beyond that boxes start to overlap. */
export const FULL = 0.68;
export function fill(boxes: Box[], f: Frame): number {
  const free = f.w * f.h - f.obstacles.reduce((a, o) => a + (o.x1 - o.x0) * (o.y1 - o.y0), 0);
  return boxes.reduce((a, b) => a + (b.w + GAP) * (b.r + b.below + GAP), 0) / Math.max(1, free);
}

const GAP = 5; // clear space between boxes

export function arrange(boxes: Box[], links: [number, number][], frame: Frame, start?: { x: number; y: number }[]): { x: number; y: number }[] {
  const N = boxes.length, E = links.length;
  if (!N) return [];
  let seed = 0x9e3779b9;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hw = Float64Array.from(boxes, (b) => b.w / 2), up = Float64Array.from(boxes, (b) => b.r), dn = Float64Array.from(boxes, (b) => b.below), rad = up;
  const lo = (half: number, size: number) => Math.min(half + GAP, size / 2), hi = (half: number, size: number) => Math.max(size - half - GAP, size / 2);
  const cx = (i: number, v: number) => Math.max(lo(hw[i], frame.w), Math.min(hi(hw[i], frame.w), v));
  const cy = (i: number, v: number) => Math.max(lo(up[i], frame.h), Math.min(hi(dn[i], frame.h), v));
  const px = new Float64Array(N), py = new Float64Array(N);
  for (let i = 0; i < N; i++) { px[i] = cx(i, start?.[i].x ?? rnd() * frame.w); py[i] = cy(i, start?.[i].y ?? rnd() * frame.h); }
  const ea = Int32Array.from(links, (l) => l[0]), eb = Int32Array.from(links, (l) => l[1]);
  const inc: number[][] = boxes.map(() => []);
  for (let e = 0; e < E; e++) { inc[ea[e]].push(e); inc[eb[e]].push(e); }

  const side = (ax: number, ay: number, bx: number, by: number, x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const crosses = (e: number, f: number) => {
    const a = ea[e], b = eb[e], c = ea[f], d = eb[f];
    if (a === c || a === d || b === c || b === d) return false;
    const x1 = px[a], y1 = py[a], x2 = px[b], y2 = py[b], x3 = px[c], y3 = py[c], x4 = px[d], y4 = py[d];
    if ((x1 < x3 && x1 < x4 && x2 < x3 && x2 < x4) || (x1 > x3 && x1 > x4 && x2 > x3 && x2 > x4) || (y1 < y3 && y1 < y4 && y2 < y3 && y2 < y4) || (y1 > y3 && y1 > y4 && y2 > y3 && y2 > y4)) return false;
    return side(x1, y1, x2, y2, x3, y3) * side(x1, y1, x2, y2, x4, y4) < 0 && side(x3, y3, x4, y4, x1, y1) * side(x3, y3, x4, y4, x2, y2) < 0;
  };
  /** Cost of link e passing node o: 30 through the node itself, up to 5 behind its label. */
  const passes = (e: number, o: number) => {
    const a = ea[e], b = eb[e];
    if (o === a || o === b) return 0;
    const x = px[a], y = py[a], X = px[b], Y = py[b], ox = px[o], oy = py[o], h = Math.max(hw[o], rad[o] + 4), top = oy - rad[o] - 4, bot = oy + Math.max(dn[o], rad[o] + 4);
    if ((x < ox - h && X < ox - h) || (x > ox + h && X > ox + h) || (y < top && Y < top) || (y > bot && Y > bot)) return 0; // wholly to one side: most links
    const dx = X - x, dy = Y - y, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((ox - x) * dx + (oy - y) * dy) / L2)), ex = x + t * dx - ox, ey = y + t * dy - oy;
    if (ex * ex + ey * ey < (rad[o] + 4) ** 2) return 30;
    // the part of the link inside the label's rectangle: where it is between the sides, and between top and bottom
    let t0 = 0, t1 = 1;
    const p = (ox - hw[o] - x) / dx, q = (ox + hw[o] - x) / dx, u = (oy + rad[o] - y) / dy, v = (oy + dn[o] - y) / dy;
    if (dx) { t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } else if (Math.abs(x - ox) > hw[o]) return 0;
    if (dy) { t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } else if (y < oy + rad[o] || y > oy + dn[o]) return 0;
    return t1 > t0 ? 2 + Math.min(3, ((t1 - t0) * Math.sqrt(L2)) / 25) : 0;
  };
  // Overlap is measured from the centres, so that a small box wholly inside a large one is still pushed towards its edge.
  const hh = Float64Array.from(boxes, (b) => (b.r + b.below) / 2), mid = Float64Array.from(boxes, (b) => (b.below - b.r) / 2);
  const over = (ox: number, oy: number) => (ox > 0 && oy > 0 ? 40 + 3 * Math.min(ox, oy) : 0);
  const pair = (i: number, j: number) => over(hw[i] + hw[j] + GAP - Math.abs(px[i] - px[j]), hh[i] + hh[j] + GAP - Math.abs(py[i] + mid[i] - py[j] - mid[j]));
  const block = (i: number, o: Rect) => 4 * over( // hidden under a button is worse than touching a neighbour
    hw[i] + (o.x1 - o.x0) / 2 + GAP - Math.abs(px[i] - (o.x0 + o.x1) / 2), hh[i] + (o.y1 - o.y0) / 2 + GAP - Math.abs(py[i] + mid[i] - (o.y0 + o.y1) / 2));
  /** Everything in the cost that depends on where node i is. */
  const local = (i: number) => {
    let c = 0;
    for (let j = 0; j < N; j++) if (j !== i) c += pair(i, j);
    for (const o of frame.obstacles) c += block(i, o);
    for (const e of inc[i]) {
      const dx = px[ea[e]] - px[eb[e]], dy = py[ea[e]] - py[eb[e]];
      c += 0.025 * Math.sqrt(dx * dx + dy * dy);
      for (let f = 0; f < E; f++) if (f !== e && crosses(e, f)) c += 5;
      for (let o = 0; o < N; o++) c += passes(e, o);
    }
    for (let e = 0; e < E; e++) c += passes(e, i);
    return c;
  };
  const steps = 1500 * N, T0 = 40, T1 = 0.4;
  for (let s = 0; s < steps; s++) {
    const u = s / steps, T = T0 * (T1 / T0) ** u, i = Math.floor(rnd() * N), x = px[i], y = py[i];
    if (N > 2 && rnd() < 0.15) { // exchange two nodes: gets past arrangements that single moves cannot leave
      const j = Math.floor(rnd() * N); if (j === i) continue;
      const X = px[j], Y = py[j], before = local(i) + local(j);
      px[i] = cx(i, X); py[i] = cy(i, Y); px[j] = cx(j, x); py[j] = cy(j, y);
      const d = local(i) + local(j) - before;
      if (d > 0 && rnd() >= Math.exp(-d / T)) { px[i] = x; py[i] = y; px[j] = X; py[j] = Y; }
      continue;
    }
    const before = local(i), reach = 0.5 * (1 - u) ** 1.5 + 0.02;
    px[i] = cx(i, x + (rnd() - 0.5) * 2 * reach * frame.w); py[i] = cy(i, y + (rnd() - 0.5) * 2 * reach * frame.h);
    const d = local(i) - before;
    if (d > 0 && rnd() >= Math.exp(-d / T)) { px[i] = x; py[i] = y; }
  }
  return Array.from(px, (x, i) => ({ x, y: py[i] }));
}
