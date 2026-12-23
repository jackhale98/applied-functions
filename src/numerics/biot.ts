/* ==========================================================================
   Transient conduction with a convective surface (finite Biot number) in a
   slab (half-thickness L), long cylinder (radius R) and sphere (radius R).

   Body starts at T_i; fluid at T_∞; surface condition −k ∂T/∂r = h (T − T_∞).
   θ = (T − T_∞)/(T_i − T_∞), ρ = r/L, Fo = αt/L², Bi = hL/k (L = half-thickness or radius).

     θ(ρ, Fo) = Σ C_n X(λ_n ρ) e^{−λ_n² Fo}

   geometry   X(z)        eigenvalue equation          bracket for λ_n              C_n
   slab       cos z       λ tan λ = Bi                 ((n−1)π, (n−½)π)             4 sin λ / (2λ + sin 2λ)
   cylinder   J0(z)       λ J1(λ) / J0(λ) = Bi         (j_{1,n−1}, j_{0,n}), j_{1,0}=0  (2/λ) J1 / (J0² + J1²)
   sphere     sin z / z   1 − λ cot λ = Bi             ((n−1)π, nπ)                 4 (sin λ − λ cos λ) / (2λ − sin 2λ)

   Each eigenvalue equation is rewritten without poles (e.g. λ sin λ − Bi cos λ = 0)
   and solved inside its bracket, where it changes sign exactly once, by the
   Illinois variant of regula falsi (never leaves the bracket, converges fast).

   Limits: Bi → ∞ gives the surface-held-at-T_∞ series (conduction.ts);
   Bi → 0 gives one mode with λ₁² ≈ (d+1) Bi: lumped capacitance,
   θ ≈ exp(−(d+1) Bi Fo) = exp(−t/τ), τ = ρ c V/(hA).
   ========================================================================== */
import { besselJ, besselJ0Zeros, besselJZeros } from './special';
import type { Geometry } from './conduction';
import { erfc, erfcx } from './erf';

export const NB = 200; // modes kept
export const dimOf = (g: Geometry) => ({ slab: 0, cylinder: 1, sphere: 2 }[g]);

/** Illinois regula falsi on [a, b] where f(a), f(b) have opposite signs. */
export function illinois(f: (x: number) => number, a: number, b: number, fa = f(a), fb = f(b)): number {
  if (fa === 0) return a;
  if (fb === 0) return b;
  let side = 0;
  for (let i = 0; i < 200; i++) {
    const c = (a * fb - b * fa) / (fb - fa), fc = f(c);
    if (fc === 0 || Math.abs(b - a) <= 4e-16 * Math.abs(c)) return c;
    if (fc * fb > 0) { b = c; fb = fc; if (side === -1) fa /= 2; side = -1; }
    else { a = c; fa = fc; if (side === 1) fb /= 2; side = 1; }
    if (Math.abs(b - a) <= 4e-16 * Math.max(Math.abs(a), Math.abs(b))) return 0.5 * (a + b);
  }
  return 0.5 * (a + b);
}

let j0z: Float64Array | null = null, j1z: number[] | null = null;
const zerosJ0 = () => (j0z ??= besselJ0Zeros(NB + 1));
const zerosJ1 = () => (j1z ??= besselJZeros(1, NB + 1));

/** Pole-free form of each eigenvalue equation. */
export function eigenFn(g: Geometry, Bi: number): (l: number) => number {
  if (g === 'slab') return (l) => l * Math.sin(l) - Bi * Math.cos(l);
  if (g === 'cylinder') return (l) => l * besselJ(1, l) - Bi * besselJ(0, l);
  return (l) => (1 - Bi) * Math.sin(l) - l * Math.cos(l);
}
/** Bracket (lo, hi) for the n-th eigenvalue (n = 1, 2, …). */
export function bracket(g: Geometry, n: number): [number, number] {
  if (g === 'slab') return [(n - 1) * Math.PI, (n - 0.5) * Math.PI];
  if (g === 'cylinder') return [n === 1 ? 0 : zerosJ1()[n - 2], zerosJ0()[n - 1]];
  return [(n - 1) * Math.PI, n * Math.PI];
}

/** sin λ − λ cos λ, with its Taylor series for small λ (the direct form cancels: it is ≈ λ³/3). */
export function sinMinusLcos(l: number): number {
  if (l > 0.1) return Math.sin(l) - l * Math.cos(l);
  const q = l * l; // λ³ (1/3 − λ²/30 + λ⁴/840 − λ⁶/45360)
  return l * q * (1 / 3 - q * (1 / 30 - q * (1 / 840 - q / 45360)));
}
/** 2λ − sin 2λ, with its Taylor series for small λ (≈ 4λ³/3). */
export function twoLMinusSin2L(l: number): number {
  if (l > 0.1) return 2 * l - Math.sin(2 * l);
  const u = 2 * l, q = u * u; // u³/6 − u⁵/120 + u⁷/5040 − u⁹/362880
  return u * q * (1 / 6 - q * (1 / 120 - q * (1 / 5040 - q / 362880)));
}

export interface BiotModes { g: Geometry; Bi: number; lam: Float64Array; C: Float64Array; meanW: Float64Array }
const cache = new Map<string, BiotModes>();

/** Eigenvalues, coefficients and mean-temperature weights for Bi > 0. */
export function biotModes(g: Geometry, Bi: number, N = NB): BiotModes {
  const key = `${g}:${Bi}:${N}`;
  const hit = cache.get(key); if (hit) return hit;
  const f = eigenFn(g, Bi), lam = new Float64Array(N), C = new Float64Array(N), meanW = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    let [lo, hi] = bracket(g, i + 1);
    if (lo === 0) lo = Math.min(1e-300, hi * 1e-12) || 1e-300; // the first root may be tiny for small Bi
    const l = illinois(f, lo, hi);
    lam[i] = l;
    const s = Math.sin(l);
    if (g === 'slab') { C[i] = (4 * s) / (2 * l + Math.sin(2 * l)); meanW[i] = C[i] * (s / l); }
    else if (g === 'cylinder') { const a = besselJ(0, l), b = besselJ(1, l); C[i] = ((2 / l) * b) / (a * a + b * b); meanW[i] = C[i] * ((2 * b) / l); }
    else { const p = sinMinusLcos(l); C[i] = (4 * p) / twoLMinusSin2L(l); meanW[i] = C[i] * ((3 * p) / (l * l * l)); }
  }
  const m = { g, Bi, lam, C, meanW };
  if (cache.size > 64) cache.clear();
  cache.set(key, m);
  return m;
}

const shapeOf = (g: Geometry, z: number) => (g === 'slab' ? Math.cos(z) : g === 'cylinder' ? besselJ(0, z) : z === 0 ? 1 : Math.sin(z) / z);

/** Terms needed so the first omitted term is below tol (and at least one). */
export function biotTerms(m: BiotModes, Fo: number, tol = 1e-12): number {
  for (let n = 0; n < m.lam.length; n++) if (Math.abs(m.C[n]) * Math.exp(-(m.lam[n] ** 2) * Fo) < tol) return Math.max(1, n);
  return m.lam.length;
}

/**
 * Before Fo = 1e-4 the 200 kept modes no longer converge, but the change is then confined to a thin skin and has a
 * closed form. Writing θ = 1 − ρ^{−c}·w with c = 0, ½, 1 for slab, cylinder, sphere turns the problem into a flat wall
 * with surface coefficient b = Bi − c (exact for slab and sphere up to e^{−1/4Fo}; error O(Fo) for the cylinder):
 *   1 − θ = ρ^{−c} (Bi/b) [erfc η − e^{−η²} erfcx(η + b√Fo)],  η = (1 − ρ)/(2√Fo).
 */
export const FO_EARLY = 1e-4;
export function biotEarly(g: Geometry, Bi: number, rho: number, Fo: number): number {
  if (Fo <= 0) return 1;
  const s = Math.sqrt(Fo), eta = (1 - rho) / (2 * s);
  if (eta > 8) return 1; // erfc(8) ≈ 1e-29
  const c = dimOf(g) / 2, b0 = Bi - c, b = Math.abs(b0) < 1e-6 ? 1e-6 : b0;
  return 1 - rho ** -c * (Bi / b) * (erfc(eta) - Math.exp(-eta * eta) * erfcx(eta + b * s));
}
/** Early mean from the heat balance: 1 − θ̄ = (d+1) Bi ∫₀^Fo θ_surface dFo, by Simpson's rule in √Fo, where the integrand is smooth. */
function biotEarlyMean(g: Geometry, Bi: number, Fo: number): number {
  const n = 64, S = Math.sqrt(Fo); let sum = 0;
  for (let i = 1; i <= n; i++) { const s = (S * i) / n; sum += (i === n ? 1 : i % 2 ? 4 : 2) * biotEarly(g, Bi, 1, s * s) * 2 * s; }
  return 1 - (dimOf(g) + 1) * Bi * ((sum * S) / (3 * n));
}

export function biotTheta(g: Geometry, Bi: number, rho: number, Fo: number, N?: number): number {
  if (Bi === 0) return 1;
  if (N === undefined && Fo < FO_EARLY) return biotEarly(g, Bi, rho, Fo);
  const m = biotModes(g, Bi), n = N ?? biotTerms(m, Fo);
  let s = 0;
  for (let i = 0; i < n; i++) { const e = Math.exp(-(m.lam[i] ** 2) * Fo); if (e === 0) break; s += m.C[i] * shapeOf(g, m.lam[i] * rho) * e; }
  return s;
}
export function biotMean(g: Geometry, Bi: number, Fo: number, N?: number): number {
  if (Bi === 0) return 1;
  if (N === undefined && Fo < FO_EARLY) return biotEarlyMean(g, Bi, Fo);
  const m = biotModes(g, Bi), n = N ?? biotTerms(m, Fo);
  let s = 0;
  for (let i = 0; i < n; i++) s += m.meanW[i] * Math.exp(-(m.lam[i] ** 2) * Fo);
  return s;
}

/** Lumped capacitance: θ = exp(−(d+1) Bi Fo), i.e. exp(−t/τ) with τ = ρcV/(hA). */
export const lumpedTheta = (g: Geometry, Bi: number, Fo: number) => Math.exp(-(dimOf(g) + 1) * Bi * Fo);
/** Biot number on the length V/A that the lumped rule of thumb uses: Bi_c = Bi/(d+1). */
export const biotVA = (g: Geometry, Bi: number) => Bi / (dimOf(g) + 1);

/** Fo at which the centre reaches θ = target, by bisection in log Fo. */
export function biotFoForCentre(g: Geometry, Bi: number, target: number): number {
  if (!(target > 0 && target < 1) || Bi <= 0) return NaN;
  const f = (Fo: number) => biotTheta(g, Bi, 0, Fo) - target;
  let lo = 1e-3, hi = 1; // the centre has not moved before Fo ≈ 1e-3 in any geometry, and 200 terms converge from there
  while (f(hi) > 0 && hi < 1e12) hi *= 4;
  if (f(lo) < 0 || f(hi) > 0) return NaN;
  for (let i = 0; i < 200 && hi / lo - 1 > 1e-12; i++) { const mid = Math.sqrt(lo * hi); if (f(mid) > 0) lo = mid; else hi = mid; }
  return Math.sqrt(lo * hi);
}
