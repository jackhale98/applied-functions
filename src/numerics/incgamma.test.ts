import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { chi2cdf, chi2inv, gammaInv, gammaPQ, lgamma1p, poissonCdf } from './incgamma';
import { lgamma } from './gammafn';
import { erfc } from './erf';

const R = (ref as unknown as { incgamma: { PQ: number[][]; inv: number[][] } }).incgamma;
const rel = (a: number, b: number) => Math.abs(a / b - 1);

describe('incomplete gamma P and Q against mpmath (60 digits)', () => {
  it('the smaller of P and Q has relative error under 1e-14 + 4.4e-16·|ln value| for a ≤ 100; under 1e-12 for a up to 10⁵', () => {
    let worst = 0;
    for (const [a, x, P, Q] of R.PQ) {
      const g = gammaPQ(a, x), small = P < Q ? [g.P, P] : [g.Q, Q], e = rel(small[0], small[1]);
      // exp of a large logarithm: the relative error grows like |ln value| × ε, the condition number of the value itself
      expect(e, `a=${a} x=${x}`).toBeLessThan(a <= 100 ? 1e-14 + 4.4e-16 * Math.abs(Math.log(small[1])) : 1e-12);
      expect(Math.abs(g.P + g.Q - 1)).toBeLessThan(1e-15);
      worst = Math.max(worst, e);
    }
    console.log('worst relative error of the smaller tail', worst);
    expect(R.PQ.length).toBeGreaterThan(200);
  });
  it('the corner a < 1, x < 1.5 where Q is small: Q(0.001, 1) = 2.196e-4 to full relative accuracy (1 − P would lose 4 digits)', () => {
    const r = R.PQ.find(([a, x]) => a === 0.001 && x === 1)!;
    expect(r[3]).toBeCloseTo(2.1961e-4, 8);
    expect(rel(gammaPQ(0.001, 1).Q, r[3])).toBeLessThan(1e-14);
  });
  it('special cases: Q(1, x) = e⁻ˣ (8.4.5), Q(½, z²) = erfc z (8.4.6), Q(n + 1, m) = e⁻ᵐ Σ mᵏ/k! (8.4.10)', () => {
    for (const x of [0.01, 0.7, 3, 40]) expect(rel(gammaPQ(1, x).Q, Math.exp(-x))).toBeLessThan(4e-15);
    for (const z of [0.1, 0.8, 2, 5]) expect(rel(gammaPQ(0.5, z * z).Q, erfc(z))).toBeLessThan(5e-15);
    for (const [n, m] of [[0, 2], [3, 2.5], [10, 7], [25, 40]]) {
      let s = 0, t = 1; for (let k = 0; k <= n; k++) { s += t; t *= m / (k + 1); }
      expect(rel(poissonCdf(n, m), Math.exp(-m) * s)).toBeLessThan(1e-13);
    }
  });
  it('ln Γ(1 + a) for small a from DLMF 5.7.3 agrees with ln Γ', () => {
    for (const a of [0.5, 0.2, -0.3]) expect(Math.abs(lgamma1p(a) - lgamma(1 + a))).toBeLessThan(5e-16);
    expect(rel(lgamma1p(1e-8), -0.5772156649015329e-8)).toBeLessThan(1e-7);
  });
});

describe('inverse and the chi-squared distribution', () => {
  it('chi-squared percentage points match mpmath to 1e-13 relative (ν = 1 … 200, upper tail 0.5 … 1e-6)', () => {
    for (const [nu, q, x] of R.inv) expect(rel(chi2inv(nu, q), x), `ν=${nu} q=${q}`).toBeLessThan(1e-13);
  });
  it('table values: χ²(0.10; 2) = 4.605, χ²(0.10; 4) = 7.779, χ²(0.05; 10) = 18.307', () => {
    expect(chi2inv(2, 0.1)).toBeCloseTo(4.60517, 4);
    expect(chi2inv(4, 0.1)).toBeCloseTo(7.77944, 4);
    expect(chi2inv(10, 0.05)).toBeCloseTo(18.3070, 3);
    expect(chi2cdf(10, 18.307038)).toBeCloseTo(0.95, 7);
  });
  it('round trip: P(a, P⁻¹(a, p)) = p for small and large a, both tails', () => {
    for (const a of [0.01, 0.3, 1, 4.5, 30, 500]) for (const p of [1e-12, 1e-4, 0.3, 0.5, 0.9, 1 - 1e-6]) {
      if (Math.log(p) < a * Math.log(1e-300)) { expect(gammaInv(a, p, true)).toBe(0); continue; } // x below 1e-300 underflows to 0
      const x = gammaInv(a, p, true), g = gammaPQ(a, x);
      const err = p < 0.5 ? rel(g.P, p) : rel(g.Q, 1 - p);
      expect(err, `a=${a} p=${p}`).toBeLessThan(1e-11);
    }
  });
});
