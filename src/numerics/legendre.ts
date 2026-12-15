/* ==========================================================================
   Legendre polynomials P_n(x) on [−1, 1] and Gauss–Legendre quadrature.

   P_n is computed by the three-term recurrence (DLMF 18.9.1 with Table
   18.9.1): (n+1)P_{n+1} = (2n+1)x P_n − n P_{n−1}, P₀ = 1, P₁ = x. It is
   stable upwards for |x| ≤ 1 (|P_n| ≤ 1 there), and costs n steps.
   The derivative is carried along by P′_{k+1} = P′_{k−1} + (2k+1)P_k, which
   has no division and so stays accurate right up to x = ±1 (the form
   (1 − x²)P_n′ = n(P_{n−1} − x P_n), DLMF 14.10.5 with μ = 0, divides two
   small numbers there).

   Gauss–Legendre nodes are the n zeros of P_n; the weights are
   w_k = 2/((1 − x_k²) P_n′(x_k)²) (from DLMF 3.5.18 with w(x) = 1). The zeros
   start from Tricomi's asymptotic estimate and are polished by Newton's
   method on the recurrence. The rule integrates every polynomial of degree
   ≤ 2n − 1 exactly (DLMF 3.5.20_1); its error is γ_n f^{(2n)}(ξ)/(2n)!
   (3.5.19) with γ_n = 2^{2n+1}(n!)⁴/((2n+1)((2n)!)²) (3.5.21).
   ========================================================================== */

/** P_n(x) and P_{n−1}(x) together (n ≥ 1), by the recurrence. */
function pPair(n: number, x: number): [number, number] {
  let p0 = 1, p1 = x;
  if (n === 0) return [1, 0];
  for (let k = 1; k < n; k++) { const p2 = ((2 * k + 1) * x * p1 - k * p0) / (k + 1); p0 = p1; p1 = p2; }
  return [p1, p0];
}

export const legendreP = (n: number, x: number): number => (n === 0 ? 1 : pPair(n, x)[0]);

/** P_n(x) and P_n′(x) together. */
export function legendrePD(n: number, x: number): [number, number] {
  if (n === 0) return [1, 0];
  let p0 = 1, p1 = x, d0 = 0, d1 = 1;
  for (let k = 1; k < n; k++) {
    const p2 = ((2 * k + 1) * x * p1 - k * p0) / (k + 1), d2 = d0 + (2 * k + 1) * p1;
    p0 = p1; p1 = p2; d0 = d1; d1 = d2;
  }
  return [p1, d1];
}
/** P_n′(x). */
export const legendrePd = (n: number, x: number): number => legendrePD(n, x)[1];

/** All P_0 … P_N at x. */
export function legendreAll(N: number, x: number): Float64Array {
  const out = new Float64Array(N + 1);
  out[0] = 1; if (N >= 1) out[1] = x;
  for (let k = 1; k < N; k++) out[k + 1] = ((2 * k + 1) * x * out[k] - k * out[k - 1]) / (k + 1);
  return out;
}

export interface GaussRule { x: Float64Array; w: Float64Array; steps: number }
const cacheGL = new Map<number, GaussRule>();
/** n-point Gauss–Legendre nodes (ascending) and weights on [−1, 1]. */
export function gaussLegendre(n: number): GaussRule {
  const hit = cacheGL.get(n); if (hit) return hit;
  const x = new Float64Array(n), w = new Float64Array(n);
  let maxSteps = 0;
  const m = Math.floor((n + 1) / 2);
  for (let i = 0; i < m; i++) {
    // Tricomi: x_k ≈ (1 − 1/(8n²) + 1/(8n³)) cos(π(4k − 1)/(4n + 2)), k = i + 1, largest first
    const th = (Math.PI * (4 * (i + 1) - 1)) / (4 * n + 2);
    let z = (1 - 1 / (8 * n * n) + 1 / (8 * n * n * n)) * Math.cos(th), steps = 0, dp = 0;
    for (; steps < 20; steps++) {
      const [p, d] = legendrePD(n, z);
      const dz = p / d;
      z -= dz;
      if (Math.abs(dz) <= 1e-16) { steps++; break; }
    }
    dp = legendrePD(n, z)[1];
    maxSteps = Math.max(maxSteps, steps);
    const wk = 2 / ((1 - z) * (1 + z) * dp * dp);
    x[n - 1 - i] = z; x[i] = -z; w[n - 1 - i] = wk; w[i] = wk;
  }
  if (n % 2 === 1) x[m - 1] = 0; // the middle node is exactly 0
  const r = { x, w, steps: maxSteps };
  if (n <= 2000) cacheGL.set(n, r);
  return r;
}

/** ∫_a^b f with n-point Gauss–Legendre. */
export function gaussIntegrate(f: (x: number) => number, a: number, b: number, n: number): number {
  const { x, w } = gaussLegendre(n), h = 0.5 * (b - a), c = 0.5 * (a + b);
  let s = 0;
  for (let i = 0; i < n; i++) s += w[i] * f(c + h * x[i]);
  return s * h;
}
/** Composite trapezium rule with N intervals (N + 1 evaluations). */
export function trapezoid(f: (x: number) => number, a: number, b: number, N: number): number {
  const h = (b - a) / N; let s = 0.5 * (f(a) + f(b));
  for (let i = 1; i < N; i++) s += f(a + i * h);
  return s * h;
}
/** Composite Simpson's rule with N intervals (N even; N + 1 evaluations). */
export function simpson(f: (x: number) => number, a: number, b: number, N: number): number {
  if (N % 2) N += 1;
  const h = (b - a) / N; let s = f(a) + f(b);
  for (let i = 1; i < N; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}
/** γ_n of DLMF 3.5.21 for Gauss–Legendre on [−1, 1], as a logarithm (it underflows quickly). */
export function logGammaN(n: number): number {
  let lf = 0, l2f = 0;
  for (let k = 2; k <= n; k++) lf += Math.log(k);
  for (let k = 2; k <= 2 * n; k++) l2f += Math.log(k);
  return (2 * n + 1) * Math.LN2 + 4 * lf - Math.log(2 * n + 1) - 2 * l2f;
}

/** Legendre coefficients c_n = (2n+1)/2 ∫ f P_n dx (orthogonality, DLMF Table 18.3.1: h_n = 2/(2n+1)), by Gauss quadrature on `pieces` sub-intervals. */
export function legendreCoefficients(f: (x: number) => number, N: number, pieces: number[] = [-1, 1], q = 200): Float64Array {
  const c = new Float64Array(N + 1);
  const { x, w } = gaussLegendre(q);
  for (let p = 0; p < pieces.length - 1; p++) {
    const a = pieces[p], b = pieces[p + 1], h = 0.5 * (b - a), m = 0.5 * (a + b);
    for (let i = 0; i < q; i++) {
      const t = m + h * x[i], fv = f(t) * w[i] * h, P = legendreAll(N, t);
      for (let n = 0; n <= N; n++) c[n] += fv * P[n];
    }
  }
  for (let n = 0; n <= N; n++) c[n] *= (2 * n + 1) / 2;
  return c;
}
export function legendreSum(c: Float64Array, x: number, upTo = c.length - 1): number {
  const P = legendreAll(upTo, x); let s = 0;
  for (let n = 0; n <= upTo; n++) s += c[n] * P[n];
  return s;
}
