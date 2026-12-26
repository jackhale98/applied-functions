/* ==========================================================================
   What a small sample can and cannot show: confidence intervals for a mean
   and for a pass rate. Numerics: incbeta.ts
   ========================================================================== */
import { binomCdf, ibetaInv, tFactor, tTwoSided } from './incbeta';

/** Half-width factor of a confidence interval for the mean: x̄ ± k·s, k = t*(n−1)/√n. */
export const meanFactor = (n: number, C: number) => tFactor(n - 1, C) / Math.sqrt(n);
/** How often x̄ ± z·s/√n really covers the mean when s comes from the same n readings. */
export const zCoverage = (n: number, z: number) => 1 - tTwoSided(n - 1, z);
/** Two-sided normal factor z with Pr(|Z| ≤ z) = C (limit of t for many readings). */
export function zFactor(C: number): number { return tFactor(1e7, C); }

/** Exact (Clopper–Pearson) limits on the failure probability after k failures in n trials, two-sided confidence C. */
export function clopperPearson(k: number, n: number, C: number): { lo: number; hi: number } {
  const t = (1 - C) / 2;
  return { lo: k === 0 ? 0 : ibetaInv(k, n - k + 1, t).x, hi: k === n ? 1 : ibetaInv(k + 1, n - k, t, true).x };
}
/** One-sided upper limit on the failure probability with confidence C: the p at which k or fewer failures would have chance 1 − C. */
export const failureUpper = (k: number, n: number, C: number): number => (k >= n ? 1 : ibetaInv(k + 1, n - k, 1 - C, true).x);
/** Trials needed so that at most k failures demonstrates a failure probability no more than p, confidence C. */
export function trialsNeeded(p: number, C: number, k = 0): number {
  if (k === 0) return Math.ceil(Math.log(1 - C) / Math.log1p(-p) - 1e-9);
  let lo = k, hi = k + 1; // binomCdf falls as n grows
  while (binomCdf(k, hi, p) > 1 - C) { lo = hi; hi *= 2; if (hi > 1e8) return Infinity; }
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (binomCdf(k, m, p) > 1 - C) lo = m; else hi = m; }
  return hi;
}
/** Actual coverage of the Clopper–Pearson interval when the true failure probability is p. */
export function cpCoverage(n: number, p: number, C: number): number {
  let s = 0;
  for (let k = 0; k <= n; k++) { const { lo, hi } = clopperPearson(k, n, C); if (p >= lo && p <= hi) s += binomCdf(k, n, p) - binomCdf(k - 1, n, p); }
  return s;
}
/** Two standard normal deviates from a uniform generator (Box–Muller). */
export function normalPair(rnd: () => number): [number, number] {
  const r = Math.sqrt(-2 * Math.log(1 - rnd())), a = 2 * Math.PI * rnd();
  return [r * Math.cos(a), r * Math.sin(a)];
}
export interface SampleRow { mean: number; s: number }
/** `rows` samples of n readings each from a normal population (mean 0, sd 1). */
export function simulateMeans(n: number, rows: number, rnd: () => number): SampleRow[] {
  return Array.from({ length: rows }, () => {
    const x: number[] = [];
    while (x.length < n) x.push(...normalPair(rnd));
    x.length = n;
    const mean = x.reduce((a, b) => a + b, 0) / n;
    return { mean, s: Math.sqrt(x.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) };
  });
}
