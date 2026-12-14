/* ==========================================================================
   Spherical Bessel functions j_n(x), y_n(x) for integer n ≥ 0 and real x.

     j_n(x) = √(π/(2x)) J_{n+½}(x),  y_n(x) = √(π/(2x)) Y_{n+½}(x)
     j_0 = sin x / x,            j_1 = sin x / x² − cos x / x
     y_0 = −cos x / x,           y_1 = −cos x / x² − sin x / x
     recurrence  f_{n−1} + f_{n+1} = (2n+1)/x · f_n      (f = j or y)
     sum rule    Σ (2n+1) j_n(x)² = 1

   The recurrence is the trap. Run upward, it is stable for y_n (which grows
   with n) and for j_n while n < x, but once n passes x, j_n decays and the
   upward recurrence amplifies rounding error by roughly y_n/y_1, which grows
   very fast with n (spherical.test.ts checks the size of the error). So:

     small x       power series j_n = xⁿ Σ (−x²/2)^k / (k! (2n+2k+1)!!)
     n < x         upward recurrence from j_0, j_1
     otherwise     Miller's algorithm: recur downward from a starting index
                   well above n with arbitrary values, then scale with the
                   sum rule (sign from j_0 or j_1)
   ========================================================================== */

export const N_MAX = 200;
export type JMethod = 'closed form' | 'power series' | 'upward recurrence' | 'downward (Miller)';
export interface JResult { value: number; method: JMethod; terms: number }

/** Power series for j_n; accurate while x² is small compared with 4(n + 3/2) (see spherical.test.ts). */
export function sphJSeries(n: number, x: number): { value: number; terms: number } {
  // prefactor xⁿ / (2n+1)!!, built as a product to avoid overflow
  let pre = 1;
  for (let k = 1; k <= n; k++) pre *= x / (2 * k + 1);
  const q = -(x * x) / 2;
  let t = 1, s = 1, k = 1;
  for (; k < 400; k++) {
    t *= q / (k * (2 * n + 2 * k + 1));
    s += t;
    if (Math.abs(t) < 1e-17 * Math.abs(s)) break;
  }
  return { value: pre * s, terms: k + 1 };
}

/** Use the series when x is small relative to the order. */
export const useSeries = (n: number, x: number) => x * x <= Math.max(1, 0.5 * (n + 1.5));

const j0 = (x: number) => Math.sin(x) / x;
const j1 = (x: number) => (useSeries(1, x) ? sphJSeries(1, x).value : (Math.sin(x) / x - Math.cos(x)) / x);

/** Upward recurrence for j_n regardless of stability (for comparison only). */
export function sphJUpwardNaive(n: number, x: number): number {
  let a = Math.sin(x) / x, b = (Math.sin(x) / x - Math.cos(x)) / x;
  if (n === 0) return a;
  for (let k = 1; k < n; k++) { const c = ((2 * k + 1) / x) * b - a; a = b; b = c; }
  return b;
}

/** Miller: downward from a high start, normalised with Σ (2k+1) j_k² = 1. Returns j_0..j_n. */
export function sphJMiller(n: number, x: number): { values: Float64Array; start: number } {
  const m = Math.max(n, Math.ceil(x));
  const start = m + 20 + Math.ceil(Math.sqrt(40 * m));
  const out = new Float64Array(Math.max(n, 1) + 1);
  const keep = out.length - 1;
  let fp = 0, f = 1, sum = 0; // any start works; values are rescaled on the way down and normalised at the end
  for (let k = start; k >= 0; k--) {
    if (k <= keep) out[k] = f;
    sum += (2 * k + 1) * f * f;
    const fm = ((2 * k + 1) / x) * f - fp; // f_{k−1}
    fp = f; f = fm;
    if (Math.abs(f) > 1e150) { // rescale everything kept so far
      const r = 1e-150; f *= r; fp *= r; sum *= r * r;
      for (let i = k; i <= keep; i++) out[i] *= r; // entries stored so far
    }
  }
  // sign: match whichever of j_0, j_1 is larger in size (both are computed directly)
  const a = j0(x), b = j1(x), ref = Math.abs(a) >= Math.abs(b) ? { v: a, i: 0 } : { v: b, i: 1 };
  const scale = (Math.sign(ref.v) * Math.sign(out[ref.i] || 1)) / Math.sqrt(sum);
  for (let i = 0; i <= keep; i++) out[i] *= scale;
  return { values: out.subarray(0, n + 1), start };
}

export function sphJInfo(n: number, x: number): JResult {
  if (!Number.isInteger(n) || n < 0 || n > N_MAX) return { value: NaN, method: 'closed form', terms: 0 };
  if (x < 0) { const r = sphJInfo(n, -x); return { ...r, value: n % 2 ? -r.value : r.value }; }
  if (x === 0) return { value: n === 0 ? 1 : 0, method: 'closed form', terms: 0 };
  if (useSeries(n, x)) { const s = sphJSeries(n, x); return { value: s.value, method: 'power series', terms: s.terms }; }
  if (n === 0) return { value: j0(x), method: 'closed form', terms: 1 };
  if (n === 1) return { value: j1(x), method: 'closed form', terms: 1 };
  if (n < x) {
    let a = j0(x), b = j1(x);
    for (let k = 1; k < n; k++) { const c = ((2 * k + 1) / x) * b - a; a = b; b = c; }
    return { value: b, method: 'upward recurrence', terms: n };
  }
  const m = sphJMiller(n, x);
  return { value: m.values[n], method: 'downward (Miller)', terms: m.start };
}
export const sphJ = (n: number, x: number) => sphJInfo(n, x).value;

/** y_n by upward recurrence (always stable: y_n grows with n). */
export function sphY(n: number, x: number): number {
  if (!Number.isInteger(n) || n < 0 || n > N_MAX) return NaN;
  if (x < 0) return n % 2 ? sphY(n, -x) : -sphY(n, -x);
  if (x === 0) return -Infinity;
  let a = -Math.cos(x) / x;
  if (n === 0) return a;
  let b = -Math.cos(x) / (x * x) - Math.sin(x) / x;
  for (let k = 1; k < n; k++) { const c = ((2 * k + 1) / x) * b - a; a = b; b = c; if (!Number.isFinite(b)) return -Infinity; }
  return b;
}

/** j_n′(x) = j_{n−1}(x) − (n+1)/x · j_n(x), with j_0′ = −j_1. */
export function sphJPrime(n: number, x: number): number {
  if (n === 0) return -sphJ(1, x);
  if (x === 0) return n === 1 ? 1 / 3 : 0;
  return sphJ(n - 1, x) - ((n + 1) / x) * sphJ(n, x);
}

/** First `count` positive zeros of j_n: scan for sign changes (step well below the zero spacing π), then Newton. */
export function sphJZeros(n: number, count: number): number[] {
  const out: number[] = [];
  if (n === 0) { for (let k = 1; k <= count; k++) out.push(k * Math.PI); return out; }
  const h = 0.25;
  let x0 = Math.max(n, 0.5) * 0.9 + 0.1, f0 = sphJ(n, x0); // first zero lies beyond n (it exceeds n + 1/2)
  while (out.length < count) {
    const x1 = x0 + h, f1 = sphJ(n, x1);
    if (f0 === 0) out.push(x0);
    else if (f0 * f1 < 0) {
      // Newton safeguarded by bisection: the bracket [lo, hi] always holds the sign change
      let lo = x0, hi = x1, flo = f0, x = 0.5 * (lo + hi);
      for (let i = 0; i < 100; i++) {
        const fx = sphJ(n, x);
        if (fx === 0) break;
        if (fx * flo < 0) hi = x; else { lo = x; flo = fx; }
        let xn = x - fx / sphJPrime(n, x);
        if (!(xn > lo && xn < hi)) xn = 0.5 * (lo + hi);
        const done = Math.abs(xn - x) <= 2e-16 * xn || hi - lo <= 4e-16 * x;
        x = xn;
        if (done) break;
      }
      out.push(x);
    }
    x0 = x1; f0 = f1;
  }
  return out;
}

/** Rough size of the upward-recurrence error for j_n: rounding (≈1e-16 × |j_1|) amplified by y_n/y_1. */
export const upwardErrorGrowth = (n: number, x: number) => Math.abs(sphY(n, x) / sphY(1, x));
