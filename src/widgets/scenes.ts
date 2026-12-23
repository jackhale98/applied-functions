/* ==========================================================================
   Real-world drawings that sit beside the plots: the fin on its wall or tube
   coloured by temperature, the cantilever arm swinging in a mode, the column
   bowing under its load. Pure SVG strings (plus one small animation helper),
   coloured from the theme so they follow light and dark mode.
   ========================================================================== */
import { css, type Colours, fT, rampAt, sig } from './chart';

const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--mute)', size = 16) =>
  `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="var(--sans)">${s}</text>`;
const hatch = (x: number, y: number, w: number, h: number, step = 10) => {
  let s = '';
  for (let k = -h; k < w; k += step) {
    const x0 = Math.max(x, x + k), y0 = k < 0 ? y - k : y, x1 = Math.min(x + w, x + k + h), y1 = y + (x1 - (x + k));
    s += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="var(--mute)" stroke-width="1"/>`;
  }
  return s;
};
let gid = 0;

/** A temperature colour bar from the air (θ = 0) to the base (θ_b). */
function colourBar(C: Colours, x: number, y: number, w: number, thetaB: number, id: string) {
  const stops = Array.from({ length: 9 }, (_, i) => `<stop offset="${i / 8}" stop-color="${css(rampAt(C, i / 8))}"/>`).join('');
  return `<defs><linearGradient id="${id}">${stops}</linearGradient></defs><rect x="${x}" y="${y}" width="${w}" height="10" fill="url(#${id})" stroke="var(--rule)"/>`
    + txt(x, y + 28, 'air', 'start', 'var(--mute)', 14) + txt(x + w, y + 28, `${sig(thetaB, 3)} K above`, 'end', 'var(--mute)', 14);
}

export interface FinSceneIn { C: Colours; L: number; thick: number; kind: 'pin' | 'plate'; theta: (x: number) => number; thetaB: number; tipLoses: boolean; endless?: boolean }
/** Side view of a straight fin on a hot wall: coloured by temperature, with arrows for the heat leaving each part of the surface. */
export function finScene(s: FinSceneIn): string {
  const W = 640, H = 262, bx = 30, bw = 56, x0 = bx + bw, Lpx = 470, cy = 132, id = `fs${++gid}`;
  const tpx = Math.min(54, Math.max(10, (s.thick / s.L) * Lpx)), scaled = tpx > (s.thick / s.L) * Lpx * 1.05;
  const stops = Array.from({ length: 21 }, (_, i) => `<stop offset="${i / 20}" stop-color="${css(rampAt(s.C, s.theta((s.L * i) / 20)))}"/>`).join('');
  let g = `<defs><linearGradient id="${id}">${stops}</linearGradient></defs>`;
  // the hot wall the fin stands on
  g += `<rect x="${bx}" y="${cy - 80}" width="${bw}" height="160" fill="${css(rampAt(s.C, 1))}" stroke="var(--ink)" stroke-width="1.5"/>`;
  g += `<g opacity="0.45">${hatch(bx, cy - 80, bw, 160, 12)}</g>`;
  // the fin
  const r = s.kind === 'pin' ? tpx / 2 : 2;
  g += `<rect x="${x0}" y="${cy - tpx / 2}" width="${Lpx}" height="${tpx}" rx="${r}" fill="url(#${id})" stroke="var(--ink)" stroke-width="1.5"/>`;
  // heat leaving the surface: arrow length ∝ local θ (the flux is h θ)
  for (let i = 0; i < 9; i++) {
    const x = (s.L * (i + 0.5)) / 9, X = x0 + (Lpx * (i + 0.5)) / 9, len = 8 + 30 * Math.max(0, s.theta(x));
    for (const sg of [-1, 1]) {
      const y0 = cy + sg * (tpx / 2 + 4), y1 = y0 + sg * len;
      g += `<path d="M${X},${y0} C${X - 5},${(y0 + y1) / 2} ${X + 5},${(y0 + y1) / 2} ${X},${y1}" fill="none" stroke="var(--red)" stroke-width="1.6" opacity="0.75"/>`;
      g += `<path d="M${X},${y1 + sg * 6} l-4,${-sg * 7} h8 z" fill="var(--red)" opacity="0.75"/>`;
    }
  }
  if (s.tipLoses) { const X = x0 + Lpx + 4, len = 8 + 30 * s.theta(s.L); g += `<line x1="${X}" x2="${X + len}" y1="${cy}" y2="${cy}" stroke="var(--red)" stroke-width="1.6" opacity="0.75"/><path d="M${X + len + 6},${cy} l-7,-4 v8 z" fill="var(--red)" opacity="0.75"/>`; }
  g += txt(bx, cy + 104, `wall ${sig(s.thetaB, 3)} K`, 'start', 'var(--ink)');
  g += txt(x0 + Lpx, cy + 104, s.endless ? 'the first part of an endless fin' : `tip ${sig(s.thetaB * s.theta(s.L), 3)} K above the air`, 'end', 'var(--ink)');
  g += colourBar(s.C, W - 220, 8, 200, s.thetaB, `${id}b`);
  if (scaled) g += txt(x0, 22, `${s.kind === 'pin' ? 'diameter' : 'thickness'} drawn ${sig(tpx / ((s.thick / s.L) * Lpx), 2)}× true size`, 'start', 'var(--mute)', 14);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The fin on its wall, coloured by temperature, with arrows for the heat it gives off" style="display:block">${g}</svg>`;
}

export interface AnnularSceneIn { C: Colours; r1: number; r2: number; theta: (r: number) => number; thetaB: number }
/** End view of a disc fin on a tube, coloured by temperature from the tube outwards. */
export function annularScene(s: AnnularSceneIn): string {
  const W = 400, H = 330, cx = 165, cy = 170, R2 = 150, id = `as${++gid}`;
  const R1 = Math.max(0.1 * R2, (s.r1 / s.r2) * R2), f1 = R1 / R2;
  const stops = Array.from({ length: 21 }, (_, i) => { const rr = s.r1 + ((s.r2 - s.r1) * i) / 20; return `<stop offset="${f1 + ((1 - f1) * i) / 20}" stop-color="${css(rampAt(s.C, s.theta(rr)))}"/>`; }).join('');
  let g = `<defs><radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${css(rampAt(s.C, 1))}"/>${stops}</radialGradient></defs>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R2}" fill="url(#${id})" stroke="var(--ink)" stroke-width="1.5"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R1}" fill="${css(rampAt(s.C, 1))}" stroke="var(--ink)" stroke-width="1.5"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R1 * 0.78}" fill="var(--bg)" stroke="var(--ink)" stroke-width="1"/>`;
  g += txt(cx, cy + 5, 'tube', 'middle', 'var(--mute)', 14);
  g += txt(cx, cy - R2 - 6, `rim ${sig(s.thetaB * s.theta(s.r2), 3)} K above the air`, 'middle', 'var(--ink)', 15);
  g += colourBar(s.C, W - 120, H - 52, 110, s.thetaB, `${id}b`);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="End view of the disc fin on its tube, coloured by temperature" style="display:block;max-width:420px;margin:0 auto">${g}</svg>`;
}

export interface ColumnSceneIn { shape: (xi: number) => number; ends: 'pinned-pinned' | 'fixed-free' | 'fixed-pinned' | 'fixed-fixed'; K: number; bow: number; ampPx: number; ratio: number }
/**
 * The column standing upright with its end fittings and the load on top, bowed by `bow` (true size, in the units of L)
 * drawn exaggerated; the effective length KL is marked between the points where the bent shape has no curvature.
 */
export function columnScene(s: ColumnSceneIn): string {
  const W = 360, H = 384, cx = 150, base = H - 64, flag = s.ends === 'fixed-free';
  const Hc = flag ? 140 : 270, top = base - Hc, amp = s.ampPx, n = 120;
  const pts = Array.from({ length: n + 1 }, (_, i) => { const xi = i / n; return [cx + amp * s.shape(xi), base - Hc * xi] as [number, number]; });
  const path = (p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  let g = '';
  // ends: fixed = a block the column is built into; pinned = a pin in a clevis; free = nothing
  const fixedEnd = (y: number, up: boolean) => `<rect x="${cx - 42}" y="${up ? y - 16 : y}" width="84" height="16" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5"/>${hatch(cx - 42, up ? y - 16 : y, 84, 16, 9)}`;
  const pinEnd = (x: number, y: number, up: boolean) => `<path d="M${x - 13},${up ? y - 20 : y + 20} L${x - 13},${y} A13,13 0 0 ${up ? 1 : 0} ${x + 13},${y} L${x + 13},${up ? y - 20 : y + 20}" fill="none" stroke="var(--ink)" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="4.5" fill="var(--ink)"/>`
    + (up ? `<line x1="${x - 30}" x2="${x + 30}" y1="${y - 20}" y2="${y - 20}" stroke="var(--ink)" stroke-width="1.5"/>` : `<line x1="${x - 30}" x2="${x + 30}" y1="${y + 20}" y2="${y + 20}" stroke="var(--ink)" stroke-width="1.5"/>${hatch(x - 30, y + 20, 60, 8, 8)}`);
  g += s.ends === 'pinned-pinned' ? pinEnd(cx, base, false) : fixedEnd(base, false);
  const tx = pts[n][0];
  if (s.ends === 'pinned-pinned' || s.ends === 'fixed-pinned') g += pinEnd(tx, top, true);
  if (s.ends === 'fixed-fixed') g += fixedEnd(top, true);
  // the straight column, then the bowed one
  g += `<line x1="${cx}" x2="${cx}" y1="${base}" y2="${top}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="4 4"/>`;
  if (flag) g += `<path d="${path(pts.map(([x, y]) => [2 * pts[n][0] - x, 2 * top - y] as [number, number]).reverse())}" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="5 4"/>`;
  g += `<path d="${path(pts)}" fill="none" stroke="${s.ratio >= 1 ? 'var(--red)' : 'var(--ink)'}" stroke-width="8" stroke-linecap="butt" opacity="0.85"/>`;
  // the load
  const ly = s.ends === 'fixed-free' ? top - 6 : top - (s.ends === 'fixed-fixed' ? 22 : 26);
  g += `<line x1="${tx}" x2="${tx}" y1="${ly - 56}" y2="${ly - 10}" stroke="var(--red)" stroke-width="2.5"/><path d="M${tx},${ly} l-6,-11 h12 z" fill="var(--red)"/>`;
  const room = tx + 10 <= W - 140;
  g += txt(room ? tx + 16 : tx - 16, Math.max(18, ly - 26), `P = ${sig(100 * s.ratio, 3)} % of P<tspan dy="4" font-size="11">cr</tspan>`, room ? 'start' : 'end', 'var(--ink)', 15);
  // effective length: between zero-curvature points (by finite differences), or 2L for the flagpole
  const curv = (xi: number) => { const h = 1e-3; return s.shape(Math.min(1, xi + h)) - 2 * s.shape(xi) + s.shape(Math.max(0, xi - h)); };
  let a = 0, b = 1;
  if (s.ends === 'fixed-fixed' || s.ends === 'fixed-pinned') {
    for (let i = 1; i < 400; i++) { const u = i / 400, v = (i + 1) / 400; if (curv(u) * curv(v) <= 0) { a = u; break; } }
    if (s.ends === 'fixed-fixed') b = 1 - a;
  }
  const bxL = 300, ya = base - Hc * a, yb = flag ? base - 2 * Hc : base - Hc * b;
  g += `<line x1="${bxL}" x2="${bxL}" y1="${ya}" y2="${yb}" stroke="var(--blue)" stroke-width="1.5"/>`;
  for (const y of [ya, yb]) g += `<line x1="${bxL - 7}" x2="${bxL + 7}" y1="${y}" y2="${y}" stroke="var(--blue)" stroke-width="1.5"/><line x1="${cx + 30}" x2="${bxL - 8}" y1="${y}" y2="${y}" stroke="var(--blue)" stroke-width="1" stroke-dasharray="2 3"/>`;
  g += txt(bxL + 6, (ya + yb) / 2 - 4, 'KL', 'start', 'var(--blue)', 16) + txt(bxL + 6, (ya + yb) / 2 + 14, `= ${sig(s.K, 3)}L`, 'start', 'var(--blue)', 14);
  g += txt(8, H - 8, s.ratio >= 1 ? 'at or past the critical load: it buckles' : `largest bow ≈ ${sig(s.bow * 1000, 2)} mm, drawn larger`, 'start', s.ratio >= 1 ? 'var(--red)' : 'var(--mute)', 14);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The column with its end fittings and load, bowing sideways; the effective length is marked" style="display:block;max-width:380px;margin:0 auto">${g}</svg>`;
}

export interface ArmSceneIn { shape: (xi: number) => number; payload: number; beamMass: number; f: number; mode: number }
/**
 * A cantilever arm built into a wall, swinging in one mode. Returns markup for one instant: phase in [0, 2π).
 * The swing is slowed to one cycle every 1.5 s and drawn exaggerated; the caption states the real frequency.
 */
export function armScene(s: ArmSceneIn, phase: number): string {
  const W = 640, H = 210, x0 = 70, Lpx = 500, cy = 100, amp = 46, n = 100, c = Math.cos(phase);
  const pts = Array.from({ length: n + 1 }, (_, i) => [x0 + (Lpx * i) / n, cy + amp * c * s.shape(i / n)] as [number, number]);
  let g = `<rect x="${x0 - 30}" y="${cy - 60}" width="30" height="120" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5"/>${hatch(x0 - 30, cy - 60, 30, 120, 10)}`;
  g += `<line x1="${x0}" x2="${x0 + Lpx}" y1="${cy}" y2="${cy}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="4 4"/>`;
  g += `<path d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('')}" fill="none" stroke="var(--ink)" stroke-width="8" opacity="0.85"/>`;
  if (s.payload > 0) {
    const side = Math.max(12, Math.min(40, 12 + 28 * Math.sqrt(s.payload / Math.max(s.beamMass, 1e-9) / 3))), [tx, ty] = pts[n];
    g += `<rect x="${tx - side / 2}" y="${ty - side / 2}" width="${side}" height="${side}" rx="3" fill="var(--blue)" opacity="0.85"/>`;
  }
  g += txt(x0 - 30, H - 10, `mode ${s.mode}: ${sig(s.f, 3)} Hz, shown slowed and exaggerated`, 'start', 'var(--mute)', 15);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The arm swinging in the chosen mode, slowed down" style="display:block">${g}</svg>`;
}

/** Runs `draw(phase)` about 30 times a second while the element is on screen; static (phase 0 and π overlaid) if the reader prefers reduced motion. */
export function animate(el: HTMLElement, draw: (phase: number) => string, periodMs = 1500): () => void {
  let raf = 0, on = false, last = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = (t: number) => { if (!on) return; if (t - last > 30) { el.innerHTML = draw(((t % periodMs) / periodMs) * 2 * Math.PI); last = t; } raf = requestAnimationFrame(tick); };
  const io = new IntersectionObserver(([e]) => {
    on = e.isIntersecting && !reduce;
    cancelAnimationFrame(raf);
    if (on) raf = requestAnimationFrame(tick);
    else el.innerHTML = draw(0);
  });
  el.innerHTML = draw(0);
  io.observe(el);
  return () => { on = false; cancelAnimationFrame(raf); io.disconnect(); };
}

export interface ThickSceneIn {
  C: Colours; bc: 'temperature' | 'flux' | 'convection'; T: (depth: number) => number; depthMax: number; // m
  Ti: number; Tdrive: number; q0: number; probe: number; delta: number; t: string;
}
/** A slice through a thick body heated (or cooled) at its top surface, coloured by temperature with depth. */
export function thickScene(s: ThickSceneIn): string {
  const W = 640, H = 300, x0 = 140, x1 = 470, y0 = 78, y1 = H - 22, id = `ts${++gid}`;
  const temps = Array.from({ length: 41 }, (_, i) => s.T((s.depthMax * i) / 40));
  const lo = Math.min(s.Ti, s.Tdrive, ...temps), hi = Math.max(s.Ti, s.Tdrive, ...temps), span = Math.max(hi - lo, 1e-9);
  const col = (T: number) => css(rampAt(s.C, (T - lo) / span));
  const yOf = (d: number) => y0 + ((y1 - y0) * d) / s.depthMax;
  let g = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${temps.map((T, i) => `<stop offset="${i / 40}" stop-color="${col(T)}"/>`).join('')}</linearGradient></defs>`;
  g += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="url(#${id})" stroke="var(--ink)" stroke-width="1.5"/>`;
  // what acts on the surface
  if (s.bc === 'convection') {
    g += `<rect x="${x0}" y="${y0 - 52}" width="${x1 - x0}" height="50" fill="${col(s.Tdrive)}" opacity="0.35"/>`;
    for (let x = x0 + 20; x < x1; x += 46) g += `<path d="M${x},${y0 - 36} q10,-8 20,0 t20,0" fill="none" stroke="var(--mute)" stroke-width="1.4"/>`;
    g += txt(x1 + 10, y0 - 22, `fluid ${fT(s.Tdrive)} °C`, 'start', 'var(--ink)', 15);
  } else if (s.bc === 'flux') {
    for (let x = x0 + 24; x < x1; x += 40) g += `<line x1="${x}" x2="${x}" y1="${y0 - 46}" y2="${y0 - 10}" stroke="var(--red)" stroke-width="2"/><path d="M${x},${y0 - 2} l-5,-9 h10 z" fill="var(--red)"/>`;
    g += txt(x1 + 10, y0 - 22, `${sig(s.q0 / 1000, 3)} kW/m² in`, 'start', 'var(--ink)', 15);
  } else {
    g += `<rect x="${x0 - 6}" y="${y0 - 14}" width="${x1 - x0 + 12}" height="12" fill="${col(s.Tdrive)}" stroke="var(--ink)" stroke-width="1"/>`;
    g += txt(x1 + 10, y0 - 4, `held at ${fT(s.Tdrive)} °C`, 'start', 'var(--ink)', 15);
  }
  // depth scale, the 1 % depth and the probe
  for (const f of [0, 0.5, 1]) { const y = yOf(f * s.depthMax); g += `<line x1="${x0 - 8}" x2="${x0}" y1="${y}" y2="${y}" stroke="var(--mute)"/>` + txt(x0 - 12, y + 5, `${sig(f * s.depthMax * 1000, 3)} mm`, 'end', 'var(--mute)', 14); }
  if (s.delta < s.depthMax) { const y = yOf(s.delta); g += `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="5 4"/>` + txt(x1 + 10, Math.min(y + 5, y1 - 40), 'change below 1 %', 'start', 'var(--mute)', 14); }
  if (s.probe <= s.depthMax) { const y = yOf(s.probe); g += `<circle cx="${(x0 + x1) / 2}" cy="${y}" r="5" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/>` + txt((x0 + x1) / 2 + 10, y - 8, `probe ${fT(s.T(s.probe))} °C`, 'start', 'var(--ink)', 15).replace('<text ', '<text class="halo" '); }
  g += txt(x1 + 10, y1 - 20, `started at ${fT(s.Ti)} °C`, 'start', 'var(--mute)', 14) + txt(x1 + 10, y1, `t = ${s.t}`, 'start', 'var(--mute)', 14);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Slice through the body below the heated surface, coloured by temperature" style="display:block">${g}</svg>`;
}

/**
 * A batch of 100 identical units at the mission time: the expected number failed, round(100 F), marked in a fixed
 * pseudo-random order so the pattern only grows as time moves on.
 */
export function batchScene(F: number, tLabel: string): string {
  const N = 100, cols = 20, W = 640, H = 210, dx = 28, dy = 30, x0 = (W - (cols - 1) * dx) / 2, y0 = 28;
  const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101)); // a fixed shuffle
  const nf = Math.round(N * Math.min(1, Math.max(0, F))), dead = new Set(order.slice(0, nf));
  let g = '';
  for (let i = 0; i < N; i++) {
    const X = x0 + (i % cols) * dx, Y = y0 + Math.floor(i / cols) * dy;
    if (dead.has(i)) g += `<circle cx="${X}" cy="${Y}" r="10" fill="none" stroke="var(--red)" stroke-width="1.5" opacity="0.8"/><path d="M${X - 6},${Y - 6} L${X + 6},${Y + 6} M${X + 6},${Y - 6} L${X - 6},${Y + 6}" stroke="var(--red)" stroke-width="2.2"/>`;
    else g += `<circle cx="${X}" cy="${Y}" r="10" fill="var(--blue)" opacity="0.8"/><circle cx="${X}" cy="${Y}" r="3.5" fill="var(--bg)"/>`;
  }
  g += txt(x0 - 10, H - 18, `${nf} of 100 failed by ${tLabel} (100 F, rounded); which ones is down to chance`, 'start', 'var(--mute)', 15);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="A batch of 100 units with the expected number failed by the mission time" style="display:block">${g}</svg>`;
}

/** A linear stage moving its carriage to a commanded position: y is the fraction of the move done (1 = on target). */
export function stageScene(y: number, t: string, osLim: number): string {
  const W = 640, H = 170, x0 = 60, span = 360, rail = 92, X = (v: number) => x0 + span * v;
  let g = `<rect x="${x0 - 30}" y="${rail + 18}" width="${W - 60}" height="10" rx="3" fill="var(--panel)" stroke="var(--rule)"/>`;
  g += `<rect x="${X(0.98)}" y="${rail - 46}" width="${X(1.02) - X(0.98)}" height="74" fill="var(--blue)" opacity="0.14"/>`;
  g += `<line x1="${X(1)}" x2="${X(1)}" y1="${rail - 52}" y2="${rail + 34}" stroke="var(--blue)" stroke-width="2"/>` + txt(X(1), rail - 58, 'target', 'middle', 'var(--blue)', 14);
  g += `<line x1="${X(osLim)}" x2="${X(osLim)}" y1="${rail - 40}" y2="${rail + 34}" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="5 4"/>` + txt(X(osLim) + 4, rail + 50, 'overshoot limit', 'start', 'var(--red)', 15);
  g += `<line x1="${X(0)}" x2="${X(0)}" y1="${rail - 20}" y2="${rail + 34}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="3 3"/>` + txt(X(0), rail + 50, 'start', 'middle', 'var(--mute)', 15);
  const cx = X(Math.max(-0.1, Math.min(1.7, y)));
  g += `<rect x="${cx - 26}" y="${rail - 22}" width="52" height="40" rx="4" fill="var(--ink)" opacity="0.85"/><line x1="${cx}" x2="${cx}" y1="${rail - 30}" y2="${rail + 18}" stroke="var(--bg)" stroke-width="2"/>`;
  g += txt(16, H - 12, `t = ${t}: the carriage plays the step response you placed (replayed in a 3 s loop)`, 'start', 'var(--mute)', 14);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="A linear stage carriage moving to its target with the designed response" style="display:block">${g}</svg>`;
}

/**
 * A length of pipe (or artery) cut along its axis, with arrows across the bore for the velocity at this moment of
 * the cycle; u(s) is the velocity at s = r/R ∈ [−1, 1] already divided by the largest speed in the cycle.
 */
export function pipeScene(u: (s: number) => number, phaseDeg: number, label: string): string {
  const W = 640, H = 230, x0 = 30, x1 = W - 30, yTop = 40, yBot = H - 40, cyc = (yTop + yBot) / 2, R = (yBot - yTop) / 2, amax = 150;
  let g = `<rect x="${x0}" y="${yTop - 14}" width="${x1 - x0}" height="14" fill="var(--red)" opacity="0.25"/><rect x="${x0}" y="${yBot}" width="${x1 - x0}" height="14" fill="var(--red)" opacity="0.25"/>`;
  g += `<line x1="${x0}" x2="${x1}" y1="${yTop}" y2="${yTop}" stroke="var(--ink)" stroke-width="1.5"/><line x1="${x0}" x2="${x1}" y1="${yBot}" y2="${yBot}" stroke="var(--ink)" stroke-width="1.5"/>`;
  g += `<line x1="${x0}" x2="${x1}" y1="${cyc}" y2="${cyc}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="6 5"/>`;
  // two stations along the pipe, each with arrows across the bore and the profile drawn through their tips
  for (const xs of [x0 + 150, x0 + 400]) {
    const pts: string[] = [];
    for (let i = 0; i <= 12; i++) {
      const s = -1 + i / 6, y = cyc - s * R * 0.97, v = u(s), L = v * amax;
      pts.push(`${(xs + L).toFixed(1)},${y.toFixed(1)}`);
      if (Math.abs(L) < 3) continue;
      const dir = Math.sign(L);
      g += `<line x1="${xs}" x2="${xs + L - dir * 6}" y1="${y}" y2="${y}" stroke="var(--blue)" stroke-width="2"/><path d="M${xs + L},${y} l${-dir * 8},-4 v8 z" fill="var(--blue)"/>`;
    }
    g += `<line x1="${xs}" x2="${xs}" y1="${yTop}" y2="${yBot}" stroke="var(--mute)" stroke-width="1"/>`;
    g += `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--blue)" stroke-width="1.2" opacity="0.6"/>`;
  }
  g += txt(x0, H - 10, `${label} · ${Math.round(phaseDeg)}° into the cycle`, 'start', 'var(--mute)', 14);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The pipe cut along its axis with velocity arrows across the bore" style="display:block">${g}</svg>`;
}

/** An oscilloscope view: the sampled input (wanted tone plus an interferer) and the filter's output, both against time. */
export function scopeScene(xin: number[], yout: number[], fs: number, label: string): string {
  const W = 640, H = 250, x0 = 20, x1 = W - 20, n = xin.length, X = (i: number) => x0 + ((x1 - x0) * i) / (n - 1);
  const amp = Math.max(1e-12, ...xin.map(Math.abs));
  const lane = (arr: number[], cy: number, h: number, col: string) => `<polyline points="${arr.map((v, i) => `${X(i).toFixed(1)},${(cy - (v / amp) * h).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="1.6"/>`;
  let g = `<rect x="${x0 - 8}" y="8" width="${x1 - x0 + 16}" height="${H - 40}" rx="6" fill="var(--panel)" stroke="var(--rule)"/>`;
  for (const cy of [80, 180]) g += `<line x1="${x0}" x2="${x1}" y1="${cy}" y2="${cy}" stroke="var(--rule)"/>`;
  g += lane(xin, 80, 36, 'var(--mute)') + lane(yout, 180, 36, 'var(--blue)');
  g += txt(x0, 26, 'in: wanted tone + interference above the stop-band edge', 'start', 'var(--mute)', 15);
  g += txt(x0, 134, 'out: after the filter (delayed by M/2 samples)', 'start', 'var(--blue)', 15);
  g += txt(x0 - 8, H - 10, `${n} samples at ${sig(fs, 3)} Hz · ${label}`, 'start', 'var(--mute)', 15);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Input and filtered output signals against time" style="display:block">${g}</svg>`;
}
