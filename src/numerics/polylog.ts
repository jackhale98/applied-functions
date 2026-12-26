/* ==========================================================================
   Riemann zeta function, polylogarithms, and Fermi–Dirac integrals
   (DLMF chapter 25), real arguments

     ζ(s) = Σ n^{−s}                         DLMF 25.2.1
     Li_s(z) = Σ zⁿ/n^s                      DLMF 25.12.10
     F_j(x) = −Li_{j+1}(−eˣ)                 DLMF 25.12.14, 25.12.16

   ζ(s): Euler–Maclaurin summation with ten leading terms (DLMF 25.2.9 with the
   Bernoulli-number tail), and the reflection formula DLMF 25.4.2 for s < 0.

   Li_s(z) for s a positive multiple of ½ and z ≤ 1, with u = ln|z|:
     |z| ≤ ½            the defining series
     ½ < z ≤ 1          powers of u with ζ(s − k) (DLMF 25.12.12; for whole s
                        its limit, which contains uˢ⁻¹(H_{s−1} − ln(−u)))
     −e^{1.6} ≤ z < −½  Li_s(−eᵘ) = −Σ η(s − k)uᵏ/k!, η(s) = (1 − 2^{1−s})ζ(s)
     z < −e^{1.6}       whole s: inversion, a polynomial in ln(−z) plus
                        (−1)^{s−1}Li_s(1/z) (DLMF 25.12.13 with 24.2.3);
                        half-odd s: −F_{s−1}(ln(−z)), below
   F_j(x), j half-odd, x > 1.6: with t = y² the integrand is even and analytic,
   so the trapezoidal rule on the whole line converges exponentially; its step
   is set by the nearest pole y² = x + iπ. From x = 40, Sommerfeld's expansion.
   ========================================================================== */
import { gamma } from './special';

/** B_{2k}/(2k)! for k = 1…12. */
const B2F = [1 / 12, -1 / 720, 1 / 30240, -1 / 1209600, 1 / 47900160, -691 / 1307674368000, 1 / 74724249600, -3617 / 10670622842880000, 43867 / 5109094217170944000, -174611 / 802857662698291200000, 77683 / 14101100039391805440000, -236364091 / 1693824136731743669452800000];

export function zeta(s: number): number {
  if (s === 1) return Infinity;
  if (s === 0) return -0.5;
  if (s < 0) {
    if (Number.isInteger(s) && s % 2 === 0) return 0;
    return 2 * (2 * Math.PI) ** (s - 1) * Math.sin((Math.PI / 2) * (s % 4)) * gamma(1 - s) * zeta(1 - s);
  }
  if (s > 60) return 1 + 2 ** -s;
  const N = 10;
  let sum = 0;
  for (let n = N - 1; n >= 1; n--) sum += n ** -s;
  let r = s * N ** (-s - 1), tail = N ** (1 - s) / (s - 1) + 0.5 * N ** -s; // r = s(s+1)…(s+2k−2) N^{−s−2k+1}
  for (let k = 1; k <= 12; k++) { tail += B2F[k - 1] * r; r *= ((s + 2 * k - 1) * (s + 2 * k)) / (N * N); }
  return sum + tail;
}
/** η(s) = (1 − 2^{1−s}) ζ(s) = 1 − 2^{−s} + 3^{−s} − …; η(1) = ln 2. */
export const etaFn = (s: number): number => (s === 1 ? Math.LN2 : -Math.expm1((1 - s) * Math.LN2) * zeta(s));

/* Coefficients ζ(s − k)/k! and η(s − k)/k! are reused for every z. */
const cache = new Map<string, Float64Array>();
function coeffs(kind: 'z' | 'e', s: number, K = 46): Float64Array {
  const key = `${kind}${s}`;
  let c = cache.get(key);
  if (!c) {
    c = new Float64Array(K);
    let f = 1;
    for (let k = 0; k < K; k++) { if (k) f *= k; c[k] = kind === 'z' && s - k === 1 ? 0 : (kind === 'z' ? zeta(s - k) : etaFn(s - k)) / f; }
    cache.set(key, c);
  }
  return c;
}
const isHalfStep = (s: number) => Number.isInteger(2 * s) && s > 0;

/** Li_s(z), s = ½, 1, 3⁄2, … (up to 12), z ≤ 1. */
export function polylog(s: number, z: number): number {
  if (!isHalfStep(s) || s > 12 || !(z <= 1)) return NaN;
  if (z === 0) return 0;
  if (s === 1) return -Math.log1p(-z);
  if (z === 1) return s > 1 ? zeta(s) : Infinity;
  if (Math.abs(z) <= 0.5) return series(s, z);
  if (z > 0) return liNearOne(s, Math.log(z));
  return -fermiLi(s, Math.log(-z));
}
function series(s: number, z: number): number {
  let sum = 0, p = 1;
  for (let n = 1; n < 80; n++) { p *= z; const t = p / n ** s; sum += t; if (Math.abs(t) < 1e-18 * Math.abs(sum)) break; }
  return sum;
}
/** Li_s(eᵘ) for u ≤ 0 given u itself: exact as z → 1, where ln z would lose digits. */
export function polylogExp(s: number, u: number): number {
  if (u === 0) return s > 1 ? zeta(s) : Infinity;
  if (s === 1) return u < -Math.LN2 ? -Math.log1p(-Math.exp(u)) : -Math.log(-Math.expm1(u));
  return u < -Math.LN2 ? series(s, Math.exp(u)) : liNearOne(s, u);
}
function liNearOne(s: number, u: number): number {
  const c = coeffs('z', s);
  let sum = 0;
  for (let k = c.length - 1; k >= 0; k--) sum = sum * u + c[k];
  if (Number.isInteger(s)) {
    let H = 0, f = 1;
    for (let k = 1; k < s; k++) { H += 1 / k; f *= k; }
    return sum + (u ** (s - 1) / f) * (H - Math.log(-u));
  }
  return sum + gamma(1 - s) * (-u) ** (s - 1);
}

export const FD_SERIES_MAX = 1.6;
export const FD_SOMMERFELD_MIN = 40;
/** −Li_s(−eˣ) = F_{s−1}(x) for x > −ln 2. */
function fermiLi(s: number, x: number): number {
  if (x <= FD_SERIES_MAX) {
    const c = coeffs('e', s);
    let sum = 0;
    for (let k = c.length - 1; k >= 0; k--) sum = sum * x + c[k];
    return sum;
  }
  if (Number.isInteger(s) || x >= FD_SOMMERFELD_MIN) {
    // whole s: exact inversion; otherwise Sommerfeld's expansion, whose error is of order e^{−x}
    let sum = 0, best = Infinity;
    for (let k = 0; k <= (Number.isInteger(s) ? Math.floor(s / 2) : 14); k++) {
      const t = (2 * (k ? etaFn(2 * k) : 0.5) * x ** (s - 2 * k)) / gamma(s - 2 * k + 1);
      if (!Number.isInteger(s) && Math.abs(t) > best) break; // asymptotic: stop at the smallest term
      best = Math.abs(t); sum += t;
    }
    return Number.isInteger(s) ? sum + (s % 2 ? -1 : 1) * series(s, -Math.exp(-x)) : sum;
  }
  return fdTrapezoid(s - 1, x);
}
/** F_j(x), j = −½, ½, 3⁄2, …: ∫ 2y^{2j+1}/(e^{y²−x} + 1) dy over y > 0, by the trapezoidal rule on the whole line. */
export function fdTrapezoid(j: number, x: number): number {
  // nearest pole of the integrand: y² = x + iπ, at height Im y
  const im = Math.sqrt((Math.hypot(x, Math.PI) - x) / 2), h = (2 * Math.PI * im) / 40, p = Math.round(2 * j + 1);
  let sum = p === 0 ? 0.5 / (Math.exp(-x) + 1) : 0;
  for (let i = 1; ; i++) {
    const y = i * h, e = y * y - x;
    const t = y ** p / (Math.exp(e) + 1);
    sum += t;
    if (e > 5 && t < 1e-18 * sum) break;
  }
  return (2 * h * sum) / gamma(j + 1);
}
/** Fermi–Dirac integral F_j(x) with DLMF's normalisation (→ eˣ as x → −∞), j = −½, 0, ½, 1, … */
export function fermiDirac(j: number, x: number): number {
  const s = j + 1;
  if (!isHalfStep(s) || s > 12) return NaN;
  if (s === 1) return x > 40 ? x : Math.log1p(Math.exp(x));
  return x <= -Math.LN2 ? -series(s, -Math.exp(x)) : fermiLi(s, x);
}
