/* ==========================================================================
   Normalized incomplete gamma functions (DLMF chapter 8)

     P(a, x) = γ(a, x)/Γ(a),   Q(a, x) = Γ(a, x)/Γ(a),   P + Q = 1     DLMF 8.2.4, 8.2.5

   Engineers meet them as the chi-squared and Poisson distributions:
     chi-squared, ν degrees of freedom:  Pr(χ² ≤ c) = P(ν/2, c/2)
     Poisson, mean m:                    Pr(N ≤ n) = Q(n + 1, m)        DLMF 8.4.10

   Method (P is summed directly below x = a + 1, Q directly above it; the other
   is then 1 − the one computed. A small tail probability is therefore always
   the one computed directly, and keeps its relative accuracy):
     • the prefactor D = xᵃ e⁻ˣ/Γ(a + 1) is formed as
         exp(a·(ln(1 + t) − t)) / (√(2πa) Γ*(a)),  t = x/a − 1,
       with Γ*(a) from Stirling's series, for a ≥ 10. The naive
       exp(a ln x − x − ln Γ(a + 1)) loses about a·ε of relative accuracy
       to cancellation when a is large;
     • x < a + 1: P from the series P = D Σ xᵏ/((a+1)…(a+k)) (DLMF 8.7.1);
     • x ≥ a + 1: Q from the continued fraction DLMF 8.9.2, in its even
       (contracted) form, evaluated by the modified Lentz algorithm;
     • a < 1 and x < 1.5, where P is close to 1 and Q is small (the
       troublesome corner): Q = −expm1(ln D) − D·S with
         S = a Σ_{k≥1} (−x)ᵏ/(k!(a + k)),
       D = xᵃ/Γ(a + 1) here (no e⁻ˣ), from the second form of 8.7.1
       (P = D(1 + S)), and ln Γ(1 + a) summed from its
       Maclaurin series (DLMF 5.7.3), so no 1 − P is formed.
   Inverse: x with P(a, x) = p (or Q = q), by Halley's method on whichever
   tail is smaller, from the Wilson–Hilferty starting value.
   ========================================================================== */
import { lgamma, ZM1 } from './gammafn';

const EULER = 0.5772156649015329;
const LN_SQRT_2PI = 0.5 * Math.log(2 * Math.PI);

/** ln(1 + t) − t without cancellation for small t. */
function log1pmx(t: number): number {
  if (Math.abs(t) > 0.5) return Math.log1p(t) - t;
  // −t²/2 + t³/3 − …
  let s = 0, tk = t;
  for (let k = 2; k < 200; k++) {
    tk *= -t;
    const term = tk / k;
    s += term;
    if (Math.abs(term) < 1e-17 * Math.abs(s)) break;
  }
  return s;
}

/** ln Γ*(a) = ln Γ(a) − ((a − ½) ln a − a + ln √(2π)), Stirling's series (DLMF 5.11.1), a ≥ 10. */
function lnGammaStar(a: number): number {
  const r = 1 / a, r2 = r * r;
  return r * (1 / 12 - r2 * (1 / 360 - r2 * (1 / 1260 - r2 * (1 / 1680 - r2 * (1 / 1188 - r2 * (691 / 360360))))));
}

/** ln Γ(1 + a) for |a| ≤ 0.5 from DLMF 5.7.3, accurate in relative terms near a = 0. */
export function lgamma1p(a: number): number {
  if (Math.abs(a) > 0.5) return lgamma(1 + a);
  let s = (a - Math.log1p(a)) - EULER * a, ak = a;
  for (let k = 2; k <= 60; k++) {
    ak *= a;
    const t = (k % 2 ? -1 : 1) * ZM1[k - 2] * ak / k;
    s += t;
    if (Math.abs(t) < 1e-18 * Math.abs(s)) break;
  }
  return s;
}

/** ln of D = xᵃ e⁻ˣ / Γ(a + 1). */
export function lnPrefactor(a: number, x: number): number {
  if (a >= 10) {
    // ln(x/a) − (x/a − 1): near x = a through log1pmx (no cancellation); far from it directly, since 1 + t would lose digits
    const t = (x - a) / a, m = Math.abs(t) < 0.5 ? log1pmx(t) : Math.log(x / a) - t;
    return a * m - Math.log(a) * 0.5 - LN_SQRT_2PI - lnGammaStar(a);
  }
  return a * Math.log(x) - x - (a <= 0.5 ? lgamma1p(a) : lgamma(a + 1));
}

/** P(a, x) by the series of DLMF 8.7.1 (good for x < a + 1). */
function pSeries(a: number, x: number): number {
  let term = 1, sum = 1;
  for (let k = 1; k < 100000; k++) {
    term *= x / (a + k);
    sum += term;
    if (term < 1e-17 * sum) break;
  }
  return Math.exp(lnPrefactor(a, x)) * sum;
}

/** Q(a, x) by the continued fraction DLMF 8.9.2 (even form), modified Lentz (good for x ≥ a + 1). */
function qFraction(a: number, x: number): number {
  const tiny = 1e-300;
  let b = x + 1 - a, c = 1 / tiny, d = 1 / b, h = d;
  for (let i = 1; i < 100000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b; if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c; if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  // xᵃ e⁻ˣ / Γ(a) = a · D
  return Math.exp(lnPrefactor(a, x)) * a * h;
}

export interface PQ { P: number; Q: number }

/** P and Q for a < 1, x < 1.5, each formed directly (P is tiny for tiny x, Q is small when P is near 1). */
function pqSmallA(a: number, x: number): PQ {
  let S = 0, term = 1;
  for (let k = 1; k < 200; k++) {
    term *= -x / k;
    const t = (a * term) / (a + k);
    S += t;
    if (Math.abs(t) < 1e-18 * Math.max(Math.abs(S), 1e-300)) break;
  }
  // here D = xᵃ/Γ(a + 1), without the e⁻ˣ: P = D(1 + S)
  const lnD = a * Math.log(x) - lgamma1p(a), D = Math.exp(lnD);
  return { P: D * (1 + S), Q: -Math.expm1(lnD) - D * S };
}

/** P(a, x) and Q(a, x) for a > 0, x ≥ 0. */
export function gammaPQ(a: number, x: number): PQ {
  if (!(a > 0) || !(x >= 0)) return { P: NaN, Q: NaN };
  if (x === 0) return { P: 0, Q: 1 };
  if (x === Infinity) return { P: 1, Q: 0 };
  if (a < 1 && x < 1.5) return pqSmallA(a, x);
  if (x < a + 1) { const P = pSeries(a, x); return { P, Q: 1 - P }; }
  const Q = qFraction(a, x);
  return { P: 1 - Q, Q };
}
export const gammaP = (a: number, x: number) => gammaPQ(a, x).P;
export const gammaQ = (a: number, x: number) => gammaPQ(a, x).Q;

/** x such that P(a, x) = p (lower = true) or Q(a, x) = p (lower = false). */
export function gammaInv(a: number, p: number, lower = true): number {
  if (!(a > 0) || !(p >= 0 && p <= 1)) return NaN;
  if (p === 0) return lower ? 0 : Infinity;
  if (p === 1) return lower ? Infinity : 0;
  // lower tail P(a, x) ≈ xᵃ/Γ(a + 1) for small x: below 1e-300 the answer underflows
  const pLow = lower ? p : 1 - p;
  if (pLow < 0.5 && (Math.log(pLow) + lgamma(a + 1)) / a < Math.log(1e-300)) return lower ? 0 : 0;
  // work on the smaller tail
  let useP = lower, target = p;
  if (p > 0.5) { useP = !lower; target = 1 - p; }
  // Wilson–Hilferty start: chi-squared with 2a degrees of freedom is ≈ normal in its cube root
  const zq = normalQuantile(useP ? target : 1 - target);
  const s = 1 / (9 * a);
  let x = a * Math.pow(Math.max(1 - s + zq * Math.sqrt(s), 1e-3), 3);
  if (a < 1) {
    // small a: P ≈ xᵃ/Γ(a + 1) near 0
    const pl = useP ? target : 1 - target;
    const x0 = Math.exp((Math.log(pl) + lgamma(a + 1)) / a);
    if (x0 < 1) x = x0;
  }
  let lo = 0, hi = Infinity;
  for (let it = 0; it < 200; it++) {
    const { P, Q } = gammaPQ(a, x);
    const f = useP ? P - target : Q - target;
    if (useP ? f < 0 : f > 0) lo = x; else hi = x;
    if (f === 0) return x;
    // d/dx P = x^(a−1) e^(−x)/Γ(a) = a·D/x
    const dens = (Math.exp(lnPrefactor(a, x)) * a) / x;
    const fp = useP ? dens : -dens;
    if (!(dens > 0)) { x = Number.isFinite(hi) ? 0.5 * (lo + hi) : 2 * x + 1; continue; }
    const step = f / fp, curv = (a - 1) / x - 1; // f''/f' = (a−1)/x − 1
    let xn = x - step / (1 - 0.5 * Math.min(1, Math.max(-1, step * curv)));
    if (!(xn > lo && xn < hi)) xn = Number.isFinite(hi) ? 0.5 * (lo + hi) : Math.max(2 * x, lo * 2 + 1);
    if (Math.abs(xn - x) <= 1e-15 * xn) return xn;
    x = xn;
  }
  return x;
}

/** Standard normal quantile (Acklam's rational approximation, relative error 1.2e-9: only a starting value here). */
export function normalQuantile(p: number): number {
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - 0.02425) return -normalQuantile(1 - p);
  const q = p - 0.5, r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/* ---------------- distributions ---------------- */
/** Pr(χ²_ν ≤ c) and its upper tail. */
export const chi2cdf = (nu: number, c: number) => gammaP(nu / 2, c / 2);
export const chi2sf = (nu: number, c: number) => gammaQ(nu / 2, c / 2);
/** χ² value exceeded with probability `upper` (e.g. upper = 0.1 gives the 90th percentile). */
export const chi2inv = (nu: number, upper: number) => 2 * gammaInv(nu / 2, upper, false);
/** Pr(N ≤ n) for Poisson mean m (DLMF 8.4.10). */
export const poissonCdf = (n: number, m: number) => (n < 0 ? 0 : gammaQ(n + 1, m));
/** Pr(N > n). */
export const poissonSf = (n: number, m: number) => (n < 0 ? 1 : gammaP(n + 1, m));
