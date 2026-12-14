/* ==========================================================================
   Modified Bessel functions I_n and K_n of integer order n ≥ 0, real x > 0.

     x² w″ + x w′ − (x² + n²) w = 0                          DLMF 10.25.1

   I_n grows like eˣ and K_n decays like e⁻ˣ (DLMF 10.40.1–10.40.2), so both
   are computed in scaled form, e^{−x} I_n(x) and eˣ K_n(x), which stay of
   moderate size for any x; the unscaled values overflow or underflow past
   x ≈ 700.

   I_n:
     · power series (DLMF 10.25.2) for x ≤ 1, or n ≥ x²/4 + 1: every term is
       positive, so nothing cancels;
     · otherwise Miller's method: the recurrence (DLMF 10.29.1)
         I_{k−1} = (2k/x) I_k + I_{k+1}
       run downwards from a start far above n, where it is stable, and the
       result normalised with the sum rule 1 = e^{−x}[I_0 + 2(I_1 + I_2 + …)]
       (DLMF 10.35.2 at θ = 0), whose terms are all positive.
   K_n:
     · K_0, K_1 from their series (DLMF 10.31.2, 10.31.1) for x ≤ 2;
     · otherwise from the integral K_ν(x) = ∫₀^∞ e^{−x cosh t} cosh νt dt
       (DLMF 10.32.9) by the trapezoidal rule, which for this smooth, doubly
       exponentially decaying integrand converges geometrically fast;
     · K_n for n ≥ 2 by the same recurrence run upwards, where it is stable
       for K.
   ========================================================================== */

export type IMethod = 'series' | 'Miller' | 'zero';
export type KMethod = 'series' | 'integral';

const EULER = 0.5772156649015329;

/** e^{−x} I_n(x) by the power series. */
function iSeriesScaled(n: number, x: number): { v: number; terms: number } {
  const q = (x * x) / 4;
  let t = 1, pre = Math.exp(-x); // e^{−x} (x/2)^n / n!: in this branch x ≤ 1 or n ≥ x²/4 + 1, so it cannot overflow
  for (let k = 1; k <= n; k++) pre *= x / 2 / k;
  let s = 0, k = 0;
  for (; k < 2000; k++) {
    s += t;
    t *= q / ((k + 1) * (n + k + 1));
    if (t < 1e-17 * s) { k++; break; }
  }
  return { v: s * pre, terms: k + 1 };
}

/** Starting index for Miller's recurrence: well beyond n and beyond where e^{−x} I_k(x) is significant (I_k/I_0 ≈ e^{−k²/2x} for large x). */
export const millerStart = (n: number, x: number) => Math.max(n, Math.ceil(Math.sqrt(90 * x))) + 30;

/** e^{−x} I_n(x) by Miller's downward recurrence with the sum rule. */
function iMillerScaled(n: number, x: number): { v: number; terms: number } {
  const N = millerStart(n, x);
  let fp = 0, f = 1e-30, sum = 0, val = 0; // f = f_k, fp = f_{k+1}
  for (let k = N; k >= 1; k--) {
    const fm = ((2 * k) / x) * f + fp; // f_{k−1}
    sum += 2 * f;
    if (k === n) val = f;
    fp = f; f = fm;
    if (f > 1e250) { f *= 1e-250; fp *= 1e-250; sum *= 1e-250; val *= 1e-250; }
  }
  sum += f; // f_0
  if (n === 0) val = f;
  return { v: val / sum, terms: N };
}

export function besselIScaledInfo(n: number, x: number): { value: number; method: IMethod; terms: number } {
  if (!Number.isInteger(n) || n < 0) throw new RangeError('order must be a non-negative integer');
  const ax = Math.abs(x), sgn = x < 0 && n % 2 ? -1 : 1;
  if (ax === 0) return { value: n === 0 ? 1 : 0, method: 'zero', terms: 0 };
  const useSeries = ax <= 1 || n >= (ax * ax) / 4 + 1;
  const r = useSeries ? iSeriesScaled(n, ax) : iMillerScaled(n, ax);
  return { value: sgn * r.v, method: useSeries ? 'series' : 'Miller', terms: r.terms };
}
/** e^{−|x|} I_n(x). */
export const besselIScaled = (n: number, x: number) => besselIScaledInfo(n, x).value;
/** I_n(x); overflows to ±Infinity past |x| ≈ 714 (eˣ is applied in two halves, since eˣ alone overflows at 709.8). */
export const besselI = (n: number, x: number) => { const s = besselIScaled(n, x); if (s === 0) return 0; const e = Math.exp(Math.abs(x) / 2); return s * e * e; };

/* ---------------- K ---------------- */

/** K_0 and K_1 by their series (DLMF 10.31.2, 10.31.1), for 0 < x ≤ 2. */
function kSeries01(x: number): [number, number] {
  const q = (x * x) / 4, L = Math.log(x / 2);
  // I_0, I_1 series and the ψ sums together; H_k = 1 + 1/2 + … + 1/k, ψ(k+1) = −γ + H_k
  let t0 = 1, t1 = 1, H = 0, H1 = 1; // t0 = q^k/(k!)², t1 = q^k/(k!(k+1)!), H = H_k, H1 = H_{k+1}
  let i0 = 0, i1 = 0, s0 = 0, s1 = 0;
  for (let k = 0; k < 60; k++) {
    i0 += t0; i1 += t1;
    s0 += H * t0; // K_0: Σ H_k q^k/(k!)²  (the −γ part is folded into the I_0 term)
    s1 += (H + H1 - 2 * EULER) * t1; // ψ(k+1) + ψ(k+2)
    t0 *= q / ((k + 1) * (k + 1)); t1 *= q / ((k + 1) * (k + 2));
    H += 1 / (k + 1); H1 += 1 / (k + 2);
    if (t0 < 1e-18 * i0 && t1 < 1e-18 * i1) break;
  }
  const I1 = (x / 2) * i1;
  const K0 = -(L + EULER) * i0 + s0;
  const K1 = 1 / x + L * I1 - (x / 4) * s1;
  return [K0, K1];
}

/** eˣ K_ν(x) for ν = 0 and 1 by the trapezoidal rule on DLMF 10.32.9: eˣK_ν = ∫₀^∞ e^{−x(cosh t − 1)} cosh νt dt. */
function kIntegral01(x: number): { k0: number; k1: number; terms: number } {
  // Step: the error is about e^{−π²/2h} from the width of the strip where the integrand is analytic, and,
  // for large x, about e^{−2π²/(x h²)} from the peak of width ~1/√x at t = 0. Both are below 1e-17 here.
  const h = Math.min(0.1, 0.6 / Math.sqrt(x));
  let s0 = 0.5, s1 = 0.5, j = 1; // t = 0 term, halved
  for (; j < 2000; j++) {
    const t = j * h, sh = Math.sinh(t / 2), c = Math.cosh(t), e = Math.exp(-2 * x * sh * sh); // cosh t − 1 = 2 sinh²(t/2): no cancellation for small t
    s0 += e; s1 += e * c;
    if (e < 1e-18) break;
  }
  return { k0: s0 * h, k1: s1 * h, terms: j + 1 };
}

export function besselKScaledInfo(n: number, x: number): { value: number; method: KMethod; terms: number } {
  if (!Number.isInteger(n) || n < 0) throw new RangeError('order must be a non-negative integer');
  if (!(x > 0)) return { value: x === 0 ? Infinity : NaN, method: 'series', terms: 0 };
  let k0: number, k1: number, method: KMethod, terms: number;
  if (x <= 2) { [k0, k1] = kSeries01(x); const e = Math.exp(x); k0 *= e; k1 *= e; method = 'series'; terms = 0; }
  else { const r = kIntegral01(x); k0 = r.k0; k1 = r.k1; method = 'integral'; terms = r.terms; }
  if (n === 0) return { value: k0, method, terms };
  let km = k0, k = k1;
  for (let j = 1; j < n; j++) { const kp = km + ((2 * j) / x) * k; km = k; k = kp; if (!Number.isFinite(k)) break; }
  return { value: k, method, terms };
}
/** eˣ K_n(x). */
export const besselKScaled = (n: number, x: number) => besselKScaledInfo(n, x).value;
/** K_n(x); underflows to 0 past x ≈ 705. */
export const besselK = (n: number, x: number) => besselKScaled(n, x) * Math.exp(-x);
