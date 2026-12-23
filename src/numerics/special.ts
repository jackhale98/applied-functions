/* ==========================================================================
   Special functions: Gamma and Bessel J_nu for real nu >= 0, real x >= 0.

   Algorithms (DLMF numbers refer to https://dlmf.nist.gov/10):
     x = 0       exact limit, DLMF 10.7.3
     0 < x <= 12 power series, DLMF 10.2.2, Lanczos Gamma for 1/Gamma(nu+k+1)
     x > 12      Hankel expansion, DLMF 10.17.1–10.17.3, for the two lowest
                 orders mu = frac(nu) and mu + 1 (both < 2, so the asymptotic
                 series reaches ~1e-15 for x > 12), then forward recurrence
                 DLMF 10.6.1 to order nu. Upward recurrence is stable only while
                 the order stays below x, so this branch is limited to nu <= 11.
   Zeros j_{nu,m}: sign scan + safeguarded Newton; for nu = 0 McMahon's
                 expansion (DLMF 10.21.19) seeds Newton directly.
   Measured accuracy: see src/numerics/special.test.ts (fixtures from mpmath).
   ========================================================================== */
import type { EvalResult } from './types';

const SQRT2PI = Math.sqrt(2 * Math.PI);
const LANCZOS_G = 7;
const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];

/** Gamma(z) for real z; Lanczos (g = 7, n = 9) with reflection for z < 0.5. */
export function gamma(z: number): number {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  z -= 1;
  let a = LANCZOS[0];
  const t = z + LANCZOS_G + 0.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (z + i);
  const p = Math.pow(t, (z + 0.5) / 2); // t^(z+½) in two halves with e^{−t} between: t^(z+½) alone overflows past x ≈ 142
  return SQRT2PI * p * (p * Math.exp(-t)) * a;
}

export const SERIES_X_MAX = 12;
export const NU_MAX = 11;

/** Power series DLMF 10.2.2. */
export function besselJSeries(nu: number, x: number): { value: number; terms: number } {
  const q = -(x * x) / 4;
  let term = Math.pow(x / 2, nu) / gamma(nu + 1);
  let sum = term;
  let k = 0;
  while (k < 200) {
    k++;
    term *= q / (k * (nu + k));
    sum += term;
    if (Math.abs(term) <= 1e-17 * Math.abs(sum) && k > x / 2) break;
  }
  return { value: sum, terms: k + 1 };
}

/** Hankel large-argument expansion DLMF 10.17.3 (terms until the smallest). */
export function besselJHankel(v: number, x: number): { value: number; terms: number } {
  const mu4 = 4 * v * v;
  let P = 1, Q = 0, a = 1, prev = Infinity, k = 1;
  for (; k < 60; k++) {
    a *= (mu4 - (2 * k - 1) ** 2) / (8 * k * x);
    const mag = Math.abs(a);
    if (mag > prev) break;
    prev = mag;
    if (k % 2 === 0) P += ((k / 2) % 2 === 0 ? 1 : -1) * a;
    else Q += (((k - 1) / 2) % 2 === 0 ? 1 : -1) * a;
    if (mag < 1e-17) break;
  }
  const w = x - (v * Math.PI) / 2 - Math.PI / 4;
  return { value: Math.sqrt(2 / (Math.PI * x)) * (P * Math.cos(w) - Q * Math.sin(w)), terms: k };
}

const fmtOrder = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/\.?0+$/, ''));

/** J_nu(x) with the method used. Domain: 0 <= nu <= 11, x >= 0. */
export function besselJInfo(nu: number, x: number): EvalResult {
  if (!(nu >= 0 && nu <= NU_MAX) || !(x >= 0) || !Number.isFinite(x)) {
    return { value: NaN, method: 'outside domain', detail: `requires 0 ≤ ν ≤ ${NU_MAX}, x ≥ 0` };
  }
  if (x === 0) return { value: nu === 0 ? 1 : 0, method: 'limit', detail: 'DLMF 10.7.3' };
  if (x <= SERIES_X_MAX) {
    const r = besselJSeries(nu, x);
    return { value: r.value, method: 'power series', detail: `DLMF 10.2.2, ${r.terms} terms` };
  }
  const n = Math.floor(nu), mu = nu - n;
  const a = besselJHankel(mu, x);
  if (n === 0) return { value: a.value, method: 'Hankel expansion', detail: `DLMF 10.17.3, ${a.terms} terms` };
  const b = besselJHankel(mu + 1, x);
  let jm1 = a.value, jm = b.value;
  for (let m = 1; m < n; m++) {
    const next = ((2 * (mu + m)) / x) * jm - jm1;
    jm1 = jm; jm = next;
  }
  return {
    value: jm,
    method: 'Hankel + recurrence',
    detail: `J<sub>${fmtOrder(mu)}</sub>, J<sub>${fmtOrder(mu + 1)}</sub> by DLMF 10.17.3; ${n - 1} upward steps of 10.6.1`,
  };
}

export const besselJ = (nu: number, x: number): number => besselJInfo(nu, x).value;

/** dJ_nu/dx = (nu/x) J_nu − J_{nu+1}: sum of the two relations in DLMF 10.6.1; J_0' = −J_1 (10.6.3). */
export function besselJPrime(nu: number, x: number): number {
  if (x === 0) {
    if (nu === 0) return 0;
    if (nu < 1) return Infinity;
    return nu === 1 ? 0.5 : 0;
  }
  if (nu === 0) return -besselJ(1, x);
  return (nu / x) * besselJ(nu, x) - besselJ(nu + 1, x);
}

/** McMahon's expansion for j_{nu,m}, DLMF 10.21.19, first four terms. */
export function mcmahonZero(nu: number, m: number): number {
  const mu = 4 * nu * nu, a = (m + nu / 2 - 0.25) * Math.PI, b = 8 * a;
  return a - (mu - 1) / b - (4 * (mu - 1) * (7 * mu - 31)) / (3 * b ** 3)
    - (32 * (mu - 1) * (83 * mu * mu - 982 * mu + 3779)) / (15 * b ** 5);
}

function refineZero(nu: number, lo: number, hi: number): number {
  let flo = besselJ(nu, lo), x = 0.5 * (lo + hi);
  for (let i = 0; i < 100; i++) {
    const f = besselJ(nu, x);
    if (f === 0) return x;
    if (f > 0 === flo > 0) { lo = x; flo = f; } else hi = x;
    let xn = x - f / besselJPrime(nu, x);
    if (!(xn > lo && xn < hi)) xn = 0.5 * (lo + hi);
    if (Math.abs(xn - x) < 1e-14 * Math.max(1, x)) return xn;
    x = xn;
  }
  return x;
}

/** First `count` positive zeros of J_nu (stops at xMax). */
export function besselJZeros(nu: number, count: number, xMax = Infinity): number[] {
  const zeros: number[] = [];
  const step = 0.25;
  let x = Math.max(nu, 1e-6), f = besselJ(nu, x);
  while (zeros.length < count && x < xMax) {
    const xn = x + step, fn = besselJ(nu, xn);
    if (f === 0) zeros.push(x);
    else if (f < 0 !== fn < 0 && fn !== 0) zeros.push(refineZero(nu, x, xn));
    x = xn; f = fn;
  }
  return zeros.filter((z) => z <= xMax).slice(0, count);
}

/** Many zeros of J_0 quickly: McMahon seed + Newton (f/f' = −J0/J1). */
export function besselJ0Zeros(count: number): Float64Array {
  const out = new Float64Array(count);
  for (let m = 1; m <= count; m++) {
    let x = mcmahonZero(0, m);
    for (let i = 0; i < 8; i++) {
      const dx = besselJ(0, x) / besselJ(1, x);
      x += dx;
      if (Math.abs(dx) < 1e-15 * x) break;
    }
    out[m - 1] = x;
  }
  return out;
}
