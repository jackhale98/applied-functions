/* ==========================================================================
   Free vibration of a uniform Euler–Bernoulli beam with any pair of the
   classical end conditions: clamped, pinned (simply supported) or free.

     EI w'''' + ρA ẅ = 0,  w = φ(x) cos ωt  ⇒  φ'''' = β⁴φ,  λ = βL,
     ω_n = λ_n² √(EI / (ρA L⁴))

   The textbook basis {cosh, sinh, cos, sin} of y = λx/L makes the boundary
   equations and the mode shapes differences of huge numbers for high modes.
   Here the solution is written in a basis that is bounded by 1 along the beam:

     b1 = e^{−y},  b2 = e^{y−λ},  b3 = cos y,  b4 = sin y      (0 ≤ y ≤ λ)

   (cosh y and sinh y are combinations of b1 and b2 by DLMF 4.28.1–4.28.2.)
   Each end contributes two rows of a 4×4 matrix M(λ) (clamped: φ = φ′ = 0;
   pinned: φ = φ″ = 0; free: φ″ = φ‴ = 0). The natural frequencies are the
   roots of det M(λ) = 0; every entry is O(1), so the determinant is well
   scaled for any mode, and the mode shape is the null vector of M.
   Roots are located by scanning for sign changes, then polished by Illinois.
   ========================================================================== */
import { solve } from './roots';
import { gaussLegendre01 } from './quadrature';

export type End = 'clamped' | 'pinned' | 'free';
export const ENDS: End[] = ['clamped', 'pinned', 'free'];
const ORDERS: Record<End, [number, number]> = { clamped: [0, 1], pinned: [0, 2], free: [2, 3] };

/** k-th derivative (in y) of the four basis functions at y, for a beam with eigenvalue λ. */
function basisDeriv(k: number, y: number, l: number): [number, number, number, number] {
  const em = Math.exp(-y), ep = Math.exp(y - l), c = Math.cos(y + (k * Math.PI) / 2), s = Math.sin(y + (k * Math.PI) / 2);
  return [k % 2 ? -em : em, ep, c, s];
}

/** Boundary matrix M(λ): rows from the left end (y = 0) then the right end (y = λ). */
export function bcMatrix(left: End, right: End, l: number): number[][] {
  return [...ORDERS[left].map((k) => basisDeriv(k, 0, l)), ...ORDERS[right].map((k) => basisDeriv(k, l, l))];
}

function det3(a: number[][]): number {
  return a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
}
const minor = (m: number[][], r: number, c: number) => m.filter((_, i) => i !== r).map((row) => row.filter((_, j) => j !== c));
export function det4(m: number[][]): number { let d = 0; for (let j = 0; j < 4; j++) d += (j % 2 ? -1 : 1) * m[0][j] * det3(minor(m, 0, j)); return d; }

/** The frequency function: det M(λ), well scaled for every mode. */
export const freqFn = (left: End, right: End) => (l: number) => det4(bcMatrix(left, right, l));

/** Rigid-body modes (λ = 0) that the beam can also move in: free–free has two, pinned–free one. */
export function rigidModes(left: End, right: End): number {
  const ends = [left, right].sort().join('-');
  return ends === 'free-free' ? 2 : ends === 'free-pinned' ? 1 : 0;
}

const rootCache = new Map<string, Float64Array>();
/** First `count` positive eigenvalues λ_n (elastic modes only). */
export function beamRoots(left: End, right: End, count: number): Float64Array {
  const key = `${left}|${right}|${count}`;
  const hit = rootCache.get(key); if (hit) return hit;
  const f = freqFn(left, right), out = new Float64Array(count), h = Math.PI / 40;
  // start above 0: as λ → 0 the two exponentials coincide and det M → 0 for every pair except clamped–free (→ 8); no elastic root lies below 1.8
  let a = 0.5, fa = f(a), n = 0;
  while (n < count) {
    const b = a + h, fb = f(b);
    if (fa === 0) out[n++] = a;
    else if (fa * fb < 0) out[n++] = solve('illinois', { f, a, b, x0: 0.5 * (a + b) }, 1e-15, 200).x;
    a = b; fa = fb;
  }
  if (rootCache.size > 60) rootCache.clear();
  rootCache.set(key, out);
  return out;
}

/** Null vector of M(λ) by cofactors of the row whose removal leaves the best-conditioned 3×3 system. */
export function modeCoeffs(left: End, right: End, l: number): [number, number, number, number] {
  const m = bcMatrix(left, right, l);
  let best: number[] = [0, 0, 0, 0], bn = -1;
  for (let r = 0; r < 4; r++) {
    const v = [0, 1, 2, 3].map((c) => ((r + c) % 2 ? -1 : 1) * det3(minor(m, r, c)));
    const nv = Math.hypot(...v);
    if (nv > bn) { bn = nv; best = v; }
  }
  return best.map((x) => x / bn) as [number, number, number, number];
}

const GL = gaussLegendre01(20);
/** Mode shape φ(ξ), 0 ≤ ξ ≤ 1, normalised so ∫₀¹ φ² dξ = 1 and the largest deflection is positive. */
export function beamMode(left: End, right: End, l: number): (xi: number) => number {
  const v = modeCoeffs(left, right, l);
  const raw = (xi: number) => { const y = l * xi, b = basisDeriv(0, y, l); return v[0] * b[0] + v[1] * b[1] + v[2] * b[2] + v[3] * b[3]; };
  const P = Math.max(40, Math.ceil(l * 2));
  let s = 0, mx = 0, at = 0;
  for (let p = 0; p < P; p++) for (let i = 0; i < GL.x.length; i++) { const xi = (p + GL.x[i]) / P, f = raw(xi); s += GL.w[i] * f * f; if (Math.abs(f) > mx) { mx = Math.abs(f); at = f; } }
  const scale = (Math.sign(at) || 1) / Math.sqrt(s / P);
  return (xi) => scale * raw(xi);
}

/** Asymptotic positions of the roots for large n, for the explorer's notes. */
export function asymptote(left: End, right: End, n: number): number {
  const ends = [left, right].sort().join('-');
  const off: Record<string, number> = { 'clamped-free': -0.5, 'clamped-clamped': 0.5, 'free-free': 0.5, 'pinned-pinned': 0, 'clamped-pinned': 0.25, 'free-pinned': 0.25 };
  return (n + off[ends]) * Math.PI;
}
