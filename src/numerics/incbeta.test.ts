import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference2.json';
import { binomCdf, fCdf, ibeta, ibetaInv, ibetaTails, tCdf, tFactor, tFactor1, tTwoSided } from './incbeta';
import { clopperPearson, cpCoverage, failureUpper, meanFactor, simulateMeans, trialsNeeded, zCoverage, zFactor } from './confidence';

const R = ref as unknown as { ibeta: number[][]; tfactor: number[][]; cp: number[][] };

describe('incomplete beta function against mpmath (50 digits)', () => {
  it('both tails, a and b from 0.5 to 10⁴', () => { for (const [a, b, x, p, q] of R.ibeta) { const r = ibetaTails(a, b, x); if (p > 1e-290) expect(Math.abs(r.p - p) / p, `p ${a} ${b} ${x}`).toBeLessThan(2e-13); if (q > 1e-290) expect(Math.abs(r.q - q) / q, `q ${a} ${b} ${x}`).toBeLessThan(2e-13); } });
  it('symmetry I_x(a, b) = 1 − I_{1−x}(b, a) and closed forms', () => {
    expect(ibeta(1, 1, 0.3)).toBeCloseTo(0.3, 14); expect(ibeta(3, 1, 0.3)).toBeCloseTo(0.027, 14); expect(ibeta(1, 4, 0.3)).toBeCloseTo(1 - 0.7 ** 4, 14);
    expect(ibeta(0.5, 0.5, 0.25)).toBeCloseTo((2 / Math.PI) * Math.asin(0.5), 14); expect(ibeta(2.5, 7, 0.4)).toBeCloseTo(1 - ibeta(7, 2.5, 0.6), 14);
  });
  it('the inverse undoes it, both tails', () => { for (const [a, b] of [[0.5, 0.5], [2, 30], [100, 3], [1, 59]]) for (const p of [1e-9, 0.01, 0.5, 0.99]) { expect(Math.abs(ibeta(a, b, ibetaInv(a, b, p).x) - p) / p).toBeLessThan(1e-11); const v = ibetaInv(a, b, p, true); expect(Math.abs(ibetaTails(a, b, v.x, v.y).q - p) / p).toBeLessThan(1e-11); } });
  it('binomial sums, term by term', () => {
    for (const [n, p] of [[10, 0.1], [59, 0.05], [25, 0.7]]) { let s = 0, c = 1; for (let k = 0; k <= n; k++) { s += c * p ** k * (1 - p) ** (n - k); c = (c * (n - k)) / (k + 1); expect(Math.abs(binomCdf(k, n, p) - Math.min(1, s))).toBeLessThan(1e-13); } }
  });
});
describe('Student’s t and pass/fail confidence limits', () => {
  it('t factors against mpmath', () => { for (const [nu, C, t] of R.tfactor) expect(Math.abs(tFactor(nu, C) - t) / t).toBeLessThan(1e-13); });
  it('table values: t₀.₉₇₅ = 12.71 (ν = 1), 2.571 (5), 2.262 (9); one-sided 2.015 (ν = 5, 95 %)', () => { expect(tFactor(1, 0.95)).toBeCloseTo(12.706, 3); expect(tFactor(5, 0.95)).toBeCloseTo(2.571, 3); expect(tFactor(9, 0.95)).toBeCloseTo(2.262, 3); expect(tFactor1(5, 0.95)).toBeCloseTo(2.015, 3); });
  it('t with ν = 1 is Cauchy; F with (1, ν) is t²', () => { expect(tCdf(1, 2)).toBeCloseTo(0.5 + Math.atan(2) / Math.PI, 14); expect(fCdf(1, 7, 4)).toBeCloseTo(1 - tTwoSided(7, 2), 14); expect(zFactor(0.95)).toBeCloseTo(1.959964, 5); });
  it('Clopper–Pearson limits against mpmath', () => { for (const [k, n, C, lo, hi] of R.cp) { const r = clopperPearson(k, n, C); expect(Math.abs(r.lo - lo)).toBeLessThan(1e-13); expect(Math.abs(r.hi - hi)).toBeLessThan(1e-13); } });
  it('zero-failure tests: 59 trials for 95/95, 22 for 90/90, 299 for 99/95; and 93 for 95/95 with one failure', () => {
    expect(trialsNeeded(0.05, 0.95)).toBe(59); expect(trialsNeeded(0.1, 0.9)).toBe(22); expect(trialsNeeded(0.01, 0.95)).toBe(299); expect(trialsNeeded(0.05, 0.95, 1)).toBe(93);
    expect(failureUpper(0, 59, 0.95)).toBeLessThan(0.05); expect(failureUpper(0, 58, 0.95)).toBeGreaterThan(0.05);
  });
  it('Clopper–Pearson never covers less than it promises', () => { for (const n of [5, 20, 60]) for (let p = 0.005; p < 1; p += 0.0137) expect(cpCoverage(n, p, 0.9)).toBeGreaterThanOrEqual(0.9 - 1e-9); });
  it('1.96 s/√n from three readings covers 81 %, not 95 %; the t factor covers 95 % (checked by simulation)', () => {
    expect(zCoverage(3, 1.959964)).toBeCloseTo(0.811, 3); expect(zCoverage(5, 1.959964)).toBeCloseTo(0.878, 3);
    let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const rows = simulateMeans(3, 40000, rnd), hit = (k: number) => rows.filter((r) => Math.abs(r.mean) <= k * r.s).length / rows.length;
    expect(Math.abs(hit(meanFactor(3, 0.95)) - 0.95)).toBeLessThan(0.005); expect(Math.abs(hit(1.959964 / Math.sqrt(3)) - 0.811)).toBeLessThan(0.008);
  });
});
