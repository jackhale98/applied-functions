/* ==========================================================================
   Canonical integrals with coalescing saddles (DLMF chapter 36)

     Ψ₁(x) = ∫ exp(i(t³ + xt)) dt = (2π/3^{1/3}) Ai(x/3^{1/3})     DLMF 36.2.13  (fold)
     Ψ₂(x, y) = ∫ exp(i(t⁴ + yt² + xt)) dt                        DLMF 36.2.14  (cusp; Pearcey)
   The cusp's caustic is 27x² = −8y³ (DLMF 36.4.6): three rays pass through
   each point inside it, one outside.

   Method: move the path to t = u + 0.2i tanh(2u). At both ends the integrand
   then decays like e^{−0.8|u|³}, and in between it never grows large (turning
   the whole path by π/8, the textbook choice, makes terms of size e^{y²/8} for
   y < 0 that must cancel). The trapezoidal rule with step 0.025 is then exact
   to rounding: absolute error below 10⁻¹² over |x| ≤ 16, −10 ≤ y ≤ 10.
   ========================================================================== */
import { ai } from './airy';

const H = 0.025, NP = 168; // u up to 4.2
/** Nodes for u ≥ 0: t = tr + i·ti, dt/du·H, and e^{it⁴}·dt already multiplied. t(−u) = −t(u), so the two halves combine to 2cos(xt). */
const nodes = Array.from({ length: NP + 1 }, (_, k) => {
  const u = k * H, th = Math.tanh(2 * u), tr = u, ti = 0.2 * th, di = 0.4 * (1 - th * th);
  const r2 = tr * tr - ti * ti, i2 = 2 * tr * ti, r4 = r2 * r2 - i2 * i2, i4 = 2 * r2 * i2;
  const m = (k ? 1 : 0.5) * H * Math.exp(-i4), c = m * Math.cos(r4), s = m * Math.sin(r4);
  return { tr, ti, r2, i2, wr: c - s * di, wi: s + c * di };
});
/** Ψ₂(x, y) as [real, imaginary]. */
export function pearcey(x: number, y: number): [number, number] {
  let re = 0, im = 0;
  for (const n of nodes) {
    // e^{iyt²}, then 2cos(xt) for complex t
    const m = Math.exp(-y * n.i2), a = y * n.r2, er = m * Math.cos(a), ei = m * Math.sin(a), pr = n.wr * er - n.wi * ei, pi = n.wr * ei + n.wi * er;
    const cr = 2 * Math.cos(x * n.tr) * Math.cosh(x * n.ti), ci = -2 * Math.sin(x * n.tr) * Math.sinh(x * n.ti);
    re += pr * cr - pi * ci; im += pr * ci + pi * cr;
  }
  return [re, im];
}
/** |Ψ₂| on a grid, rows ys[j], columns xs[i]: each node's term is a product of an x-factor and a y-factor. */
export function pearceyGrid(xs: number[], ys: number[]): Float32Array {
  const n = nodes.length, cr = new Float64Array(xs.length * n), ci = new Float64Array(xs.length * n), out = new Float32Array(xs.length * ys.length), pr = new Float64Array(n), pi = new Float64Array(n);
  xs.forEach((x, i) => nodes.forEach((q, k) => { cr[i * n + k] = 2 * Math.cos(x * q.tr) * Math.cosh(x * q.ti); ci[i * n + k] = -2 * Math.sin(x * q.tr) * Math.sinh(x * q.ti); }));
  ys.forEach((y, j) => {
    nodes.forEach((q, k) => { const m = Math.exp(-y * q.i2), a = y * q.r2, er = m * Math.cos(a), ei = m * Math.sin(a); pr[k] = q.wr * er - q.wi * ei; pi[k] = q.wr * ei + q.wi * er; });
    for (let i = 0; i < xs.length; i++) { let re = 0, im = 0; const o = i * n; for (let k = 0; k < n; k++) { re += pr[k] * cr[o + k] - pi[k] * ci[o + k]; im += pr[k] * ci[o + k] + pi[k] * cr[o + k]; } out[j * xs.length + i] = Math.hypot(re, im); }
  });
  return out;
}
export const pearceyAbs = (x: number, y: number): number => { const [a, b] = pearcey(x, y); return Math.hypot(a, b); };
/** Ψ₁(x). */
export const fold = (x: number): number => ((2 * Math.PI) / Math.cbrt(3)) * ai(x / Math.cbrt(3));
/** Half-width of the cusp at height y: |x| = (8/27)^{1/2} (−y)^{3/2}; 0 for y ≥ 0. */
export const cuspEdge = (y: number): number => (y >= 0 ? 0 : Math.sqrt((8 / 27) * (-y) ** 3));
/** Real stationary points of t⁴ + yt² + xt, in increasing order (one or three). */
export function cuspRays(x: number, y: number): number[] {
  // 4t³ + 2yt + x = 0
  const p = y / 2, q = x / 4, D = (q / 2) ** 2 + (p / 3) ** 3;
  if (D > 0) { const s = Math.sqrt(D), A = Math.cbrt(-q / 2 - Math.sign(q || 1) * s); return [A - (A === 0 ? 0 : p / (3 * A))]; }
  const r = Math.sqrt(Math.max(0, -p / 3)), th = Math.acos(Math.max(-1, Math.min(1, r === 0 ? 0 : -q / (2 * r ** 3)))) / 3;
  return [0, 1, 2].map((k) => 2 * r * Math.cos(th - (2 * Math.PI * k) / 3)).sort((a, b) => a - b);
}
