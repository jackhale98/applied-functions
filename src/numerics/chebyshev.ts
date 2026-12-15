/* ==========================================================================
   Chebyshev polynomials and Chebyshev interpolation.

   T_n(cos θ) = cos nθ and U_n(cos θ) = sin((n+1)θ)/sin θ (DLMF 18.5.1–18.5.2).
   Both obey p_{n+1} = 2x p_n − p_{n−1} (DLMF 18.9.1, Table 18.9.1), with
   T₀ = U₀ = 1, T₁ = x, U₁ = 2x. Outside [−1, 1] T_n grows like
   cosh(n arccosh |x|), which is what makes a Chebyshev filter cut off sharply.

   For |x| ≤ 1 the recurrence is used; for |x| > 1 the closed form
   sign(x)ⁿ cosh(n arccosh|x|), which cannot lose digits to cancellation.

   Interpolation at the n + 1 Chebyshev points x_k = cos(kπ/n) (the extrema
   of T_n) gives coefficients by the discrete orthogonality of DLMF 3.11.9,
   and the series is summed by Clenshaw's algorithm (DLMF 3.11.15).
   ========================================================================== */

export function chebT(n: number, x: number): number {
  if (Math.abs(x) > 1) { const v = Math.cosh(n * Math.acosh(Math.abs(x))); return x < 0 && n % 2 ? -v : v; }
  let t0 = 1, t1 = x;
  if (n === 0) return 1;
  for (let k = 1; k < n; k++) { const t2 = 2 * x * t1 - t0; t0 = t1; t1 = t2; }
  return t1;
}
export function chebU(n: number, x: number): number {
  let u0 = 1, u1 = 2 * x;
  if (n === 0) return 1;
  for (let k = 1; k < n; k++) { const u2 = 2 * x * u1 - u0; u0 = u1; u1 = u2; }
  return u1;
}
/** Zeros of T_n: cos((2k − 1)π/(2n)), k = 1 … n. */
export const chebZeros = (n: number) => Array.from({ length: n }, (_, k) => Math.cos(((2 * k + 1) * Math.PI) / (2 * n)));
/** Extrema of T_n on [−1, 1] (the Chebyshev–Lobatto points): cos(kπ/n), k = 0 … n. */
export const chebExtrema = (n: number) => Array.from({ length: n + 1 }, (_, k) => Math.cos((k * Math.PI) / n));

/** Coefficients c_0 … c_n of the interpolant through f at cos(kπ/n) (DLMF 3.11.9 with the double-prime sums); f ≈ Σ′ c_j T_j. */
export function chebCoefficients(f: (x: number) => number, n: number): Float64Array {
  const fx = Array.from({ length: n + 1 }, (_, k) => f(Math.cos((k * Math.PI) / n)));
  const c = new Float64Array(n + 1);
  for (let j = 0; j <= n; j++) {
    let s = 0;
    for (let k = 0; k <= n; k++) { const w = k === 0 || k === n ? 0.5 : 1; s += w * fx[k] * Math.cos((j * k * Math.PI) / n); }
    c[j] = (2 / n) * s;
  }
  c[n] *= 0.5; // the last coefficient of an interpolant at the n + 1 extrema is halved as well
  return c;
}
/** Clenshaw's algorithm for Σ′ c_j T_j(x) (first term halved), DLMF 3.11.15. */
export function clenshaw(c: Float64Array | number[], x: number): number {
  let u1 = 0, u2 = 0;
  for (let k = c.length - 1; k >= 0; k--) { const u0 = 2 * x * u1 - u2 + c[k]; u2 = u1; u1 = u0; }
  // u1 = u_0, u2 = u_1; Σ′ = (u_0 − u_2)/2 with u_2 = 2x u_1 − u_0 + c_0 rearranged: Σ′ = u_0 − x u_1 − c_0/2
  return u1 - x * u2 - 0.5 * c[0];
}
/** Polynomial interpolation through equally spaced points on [−1, 1] (barycentric form), for comparison. */
export function equispacedInterpolant(f: (x: number) => number, n: number): (x: number) => number {
  const xs = Array.from({ length: n + 1 }, (_, k) => -1 + (2 * k) / n), fs = xs.map(f);
  // barycentric weights for equispaced nodes: w_k = (−1)^k C(n, k)
  const w: number[] = []; let b = 1;
  for (let k = 0; k <= n; k++) { w.push((k % 2 ? -1 : 1) * b); b = (b * (n - k)) / (k + 1); }
  return (x: number) => {
    let num = 0, den = 0;
    for (let k = 0; k <= n; k++) { const d = x - xs[k]; if (d === 0) return fs[k]; const t = w[k] / d; num += t * fs[k]; den += t; }
    return num / den;
  };
}
/** Max |error| of an approximation on a fine grid of [−1, 1]. */
export function maxError(f: (x: number) => number, g: (x: number) => number, m = 2001): number {
  let e = 0;
  for (let i = 0; i < m; i++) { const x = -1 + (2 * i) / (m - 1); e = Math.max(e, Math.abs(f(x) - g(x))); }
  return e;
}
