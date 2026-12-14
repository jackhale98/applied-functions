/* ==========================================================================
   Bending vibration of a uniform cantilever (Euler–Bernoulli), clamped at
   x = 0, free at x = L, optionally carrying a point mass M at the tip.

     EI w'''' + ρA ẅ = 0,  w = φ(x) cos ωt,  λ = βL,  β⁴ = ρAω²/(EI)
     ω_n = λ_n² √(EI / (ρA L⁴))

   Frequency equation (μ = M/(ρAL), tip mass without rotary inertia):
     raw     1 + cos λ cosh λ + μλ (cos λ sinh λ − sin λ cosh λ) = 0
     scaled  sech λ + cos λ + μλ (cos λ tanh λ − sin λ) = 0      (divide by cosh λ)
   The raw form multiplies everything by cosh λ (≈ 10¹⁸ by the 14th mode). Its
   sign still changes in the right place, but its values near a root are rounding
   noise thousands of times larger than the function, so |f| cannot be used to
   judge convergence, and past λ ≈ 710 cosh overflows and the raw form returns
   ±∞ or NaN. The scaled form stays of order one. At λ = kπ the scaled form has the sign (−1)^k, so the n-th root lies
   in ((n−1)π, nπ). With μ = 0 the roots tend to (2n − 1)π/2.

   Mode shape (ξ = x/L, y = λξ):
     φ = cosh y − cos y − σ (sinh y − sin y),  σ = (cosh λ + cos λ)/(sinh λ + sin λ)
   σ comes from zero moment at the tip and does not depend on μ. Written this
   way φ is the small difference of two huge numbers for high modes, so it is
   evaluated as cosh y − σ sinh y = ½[(1−σ) e^y + (1+σ) e^{−y}] with 1 − σ and
   σ formed from e^{−λ}-scaled pieces: no overflow and no cancellation.
   ========================================================================== */
import { solve } from './roots';

export const freqEqRaw = (l: number, mu = 0) => 1 + Math.cos(l) * Math.cosh(l) + mu * l * (Math.cos(l) * Math.sinh(l) - Math.sin(l) * Math.cosh(l));
export const freqEq = (l: number, mu = 0) => 1 / Math.cosh(l) + Math.cos(l) + mu * l * (Math.cos(l) * Math.tanh(l) - Math.sin(l));

const rootCache = new Map<string, Float64Array>();
/** First `count` roots λ_n of the scaled frequency equation, one per bracket ((n−1)π, nπ). */
export function cantileverRoots(count: number, mu = 0): Float64Array {
  const key = `${count}:${mu}`;
  const hit = rootCache.get(key); if (hit) return hit;
  const out = new Float64Array(count);
  for (let n = 1; n <= count; n++) {
    const a = (n - 1) * Math.PI, b = n * Math.PI;
    out[n - 1] = solve('illinois', { f: (l) => freqEq(l, mu), a, b, x0: 0.5 * (a + b) }, 1e-15, 200).x;
  }
  if (rootCache.size > 100) rootCache.clear();
  rootCache.set(key, out);
  return out;
}

/** σ from e^{−λ}-scaled pieces (exact algebra, no overflow), and the scaled denominator D. */
export function sigma(l: number): { s: number; D: number } {
  const e = Math.exp(-l), e2 = e * e;
  const D = (1 - e2) / 2 + Math.sin(l) * e; // (sinh λ + sin λ) e^{−λ}
  const s = ((1 + e2) / 2 + Math.cos(l) * e) / D; // (cosh λ + cos λ) e^{−λ} / D
  return { s, D };
}

/** Mode shape φ(ξ) for root λ, stable for any mode number. φ(1) = ±2 for μ = 0. */
export function modeShape(l: number, xi: number): number {
  const { s, D } = sigma(l), y = l * xi, e = Math.exp(-l);
  // 1 − σ = q e^{−λ} with q = (−e^{−λ} + sin λ − cos λ)/D, so (1 − σ) e^y = q e^{y−λ}: never overflows
  const q = (-e + Math.sin(l) - Math.cos(l)) / D;
  const coshMinusSigmaSinh = 0.5 * (q * Math.exp(y - l) + (1 + s) * Math.exp(-y));
  return coshMinusSigmaSinh - Math.cos(y) + s * Math.sin(y);
}

/** Textbook evaluation, for comparison only: loses all accuracy for high modes. */
export function modeShapeNaive(l: number, xi: number): number {
  const s = (Math.cosh(l) + Math.cos(l)) / (Math.sinh(l) + Math.sin(l)), y = l * xi;
  return Math.cosh(y) - Math.cos(y) - s * (Math.sinh(y) - Math.sin(y));
}

/* ---------------- cross-sections and the dimensional wrapper ---------------- */
export type Section = { kind: 'rect'; b: number; h: number } | { kind: 'tube'; D: number; t: number } | { kind: 'rod'; D: number };
/** Area (m²) and second moment of area about the bending axis (m⁴). For 'rect', h is the depth in the bending direction. */
export function sectionProps(s: Section): { A: number; I: number } {
  if (s.kind === 'rect') return { A: s.b * s.h, I: (s.b * s.h ** 3) / 12 };
  if (s.kind === 'rod') return { A: (Math.PI * s.D ** 2) / 4, I: (Math.PI * s.D ** 4) / 64 };
  const di = Math.max(0, s.D - 2 * s.t);
  return { A: (Math.PI * (s.D ** 2 - di ** 2)) / 4, I: (Math.PI * (s.D ** 4 - di ** 4)) / 64 };
}

export interface Cantilever { E: number; rho: number; L: number; section: Section; tipMass: number }
export function cantileverFrequencies(c: Cantilever, count = 4) {
  const { A, I } = sectionProps(c.section), m = c.rho * A * c.L, mu = c.tipMass / m;
  const scale = Math.sqrt((c.E * I) / (c.rho * A * c.L ** 4));
  const lam = cantileverRoots(count, mu);
  const f = Array.from(lam, (l) => (l * l * scale) / (2 * Math.PI));
  const k = (3 * c.E * I) / c.L ** 3; // static tip stiffness
  const rayleigh = Math.sqrt(k / (c.tipMass + (33 / 140) * m)) / (2 * Math.PI);
  return { lam, f, mu, beamMass: m, A, I, k, rayleigh };
}

/** Rayleigh's one-mode estimate in dimensionless form: λ₁⁴ ≈ 3 / (μ + 33/140). */
export const rayleighLambda = (mu: number) => (3 / (mu + 33 / 140)) ** 0.25;
