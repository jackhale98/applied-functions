/* ==========================================================================
   Transient conduction in a slab, long cylinder and sphere with the surface
   suddenly held at T_s (Dirichlet, i.e. Bi → ∞), uniform initial T_i,
   constant properties, no generation.

   Dimensionless form: theta = (T − T_s)/(T_i − T_s), rho = position / L,
   Fo = alpha t / L^2, where L is the slab half-thickness or the radius.

     theta(rho, Fo) = Σ c_n X(lambda_n rho) exp(−lambda_n^2 Fo)

   geometry   X(z)        lambda_n            c_n                mean weight
   slab       cos z       (n − 1/2) π         2(−1)^{n+1}/λ      2/λ²
   cylinder   J0(z)       zeros of J0         2/(λ J1(λ))        4/λ²
   sphere     sin z / z   n π                 2(−1)^{n+1}        6/λ²

   The surface gradient is −∂θ/∂ρ|₁ = 2 Σ exp(−λ_n² Fo) in all three cases.
   Derivations: docs/numerics.md. Verified in conduction.test.ts against an
   independent finite-volume solver.
   ========================================================================== */
import { besselJ, besselJ0Zeros } from './special';

export type Geometry = 'slab' | 'cylinder' | 'sphere';
export const GEOMETRIES: Geometry[] = ['slab', 'cylinder', 'sphere'];
export const NMAX = 2000;

export interface Modes {
  geometry: Geometry;
  lam: Float64Array;
  c: Float64Array;
  meanW: Float64Array;
}

const cache = new Map<Geometry, Modes>();

export function modes(g: Geometry): Modes {
  const hit = cache.get(g);
  if (hit) return hit;
  const lam = g === 'cylinder' ? besselJ0Zeros(NMAX) : new Float64Array(NMAX);
  const c = new Float64Array(NMAX), meanW = new Float64Array(NMAX);
  for (let i = 0; i < NMAX; i++) {
    const n = i + 1, sgn = n % 2 === 1 ? 1 : -1;
    if (g === 'slab') lam[i] = (n - 0.5) * Math.PI;
    if (g === 'sphere') lam[i] = n * Math.PI;
    const l = lam[i];
    if (g === 'slab') { c[i] = (2 * sgn) / l; meanW[i] = 2 / (l * l); }
    if (g === 'cylinder') { c[i] = 2 / (l * besselJ(1, l)); meanW[i] = 4 / (l * l); }
    if (g === 'sphere') { c[i] = 2 * sgn; meanW[i] = 6 / (l * l); }
  }
  const m = { geometry: g, lam, c, meanW };
  cache.set(g, m);
  return m;
}

/** Eigenfunction X(z) for the geometry. */
export function shape(g: Geometry, z: number): number {
  if (g === 'slab') return Math.cos(z);
  if (g === 'cylinder') return besselJ(0, z);
  return z === 0 ? 1 : Math.sin(z) / z;
}

/** Smallest N whose first omitted term |c_N| e^{−λ_N² Fo} is below tol. */
export function termsForTolerance(g: Geometry, Fo: number, tol = 1e-10): number {
  const { lam, c } = modes(g);
  for (let n = 0; n < NMAX; n++) if (Math.abs(c[n]) * Math.exp(-(lam[n] ** 2) * Fo) < tol) return Math.max(n, 1);
  return NMAX;
}

export function theta(g: Geometry, rho: number, Fo: number, N: number): number {
  const { lam, c } = modes(g);
  let s = 0;
  for (let n = 0; n < Math.min(N, NMAX); n++) {
    const e = Math.exp(-(lam[n] ** 2) * Fo);
    if (e === 0) break;
    s += c[n] * shape(g, lam[n] * rho) * e;
  }
  return s;
}

/** Volume-averaged theta. */
export function meanTheta(g: Geometry, Fo: number, N: number): number {
  const { lam, meanW } = modes(g);
  let s = 0;
  for (let n = 0; n < Math.min(N, NMAX); n++) s += meanW[n] * Math.exp(-(lam[n] ** 2) * Fo);
  return s;
}

/** −∂θ/∂ρ at the surface. */
export function surfaceGradient(g: Geometry, Fo: number, N: number): number {
  const { lam } = modes(g);
  let s = 0;
  for (let n = 0; n < Math.min(N, NMAX); n++) s += 2 * Math.exp(-(lam[n] ** 2) * Fo);
  return s;
}

/** Fo at which the centre reaches theta = target (0 < target < 1), by bisection in log Fo. */
export function foForCentreTheta(g: Geometry, target: number): number {
  if (!(target > 0 && target < 1)) return NaN;
  const f = (Fo: number) => theta(g, 0, Fo, termsForTolerance(g, Fo, 1e-12)) - target;
  let lo = 1e-6, hi = 20;
  if (f(lo) < 0 || f(hi) > 0) return NaN;
  for (let i = 0; i < 100 && hi / lo - 1 > 1e-11; i++) {
    const mid = Math.sqrt(lo * hi);
    if (f(mid) > 0) lo = mid; else hi = mid;
  }
  return Math.sqrt(lo * hi);
}

/* ---- dimensional wrapper (SI units) ---- */
export interface ConductionInput {
  geometry: Geometry;
  L: number; // m, half-thickness or radius
  k: number; // W/(m K)
  rho: number; // kg/m^3
  cp: number; // J/(kg K)
  Ti: number; // °C or K
  Ts: number; // °C or K
}
export const diffusivity = (p: ConductionInput) => p.k / (p.rho * p.cp);
export const fourier = (p: ConductionInput, t: number) => (diffusivity(p) * t) / (p.L * p.L);

/** Converged temperature at position x (0 ≤ x ≤ L) and time t > 0. */
export function temperature(p: ConductionInput, x: number, t: number): number {
  const Fo = fourier(p, t);
  return p.Ts + (p.Ti - p.Ts) * theta(p.geometry, x / p.L, Fo, termsForTolerance(p.geometry, Fo, 1e-12));
}
