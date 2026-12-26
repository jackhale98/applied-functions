import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference2.json';
import { kummerInfo, kummerM, kummerMPrime, kummerSeries } from './kummer';
import { graetzModes, graetzR, LEVEQUE, nuLocal, nuMean, thetaMean, thetaProfile, X_SERIES } from './graetz';
import { gammaP } from './incgamma';

const R = ref as unknown as { kummer: number[][]; graetz: number[][] };

describe('Kummer’s M(a, b, x) against mpmath (50 digits)', () => {
  it('a from −250 to 100, b from 0.5 to 4, |x| ≤ 400: relative error below 1e-11', () => {
    let n = 0;
    for (const [a, b, x, v] of R.kummer) if (Math.abs(v) < 1e300) { const m = kummerM(a, b, x); if (v === 0) expect(Math.abs(m)).toBeLessThan(1e-14); else expect(Math.abs(m - v) / Math.abs(v), `M(${a}, ${b}, ${x}) = ${m}`).toBeLessThan(1e-11); n++; }
    expect(n).toBeGreaterThan(450);
  });
  it('special cases: eˣ, a polynomial, the error function and the incomplete gamma function', () => {
    expect(kummerM(1.7, 1.7, 2)).toBeCloseTo(Math.exp(2), 13); expect(kummerM(-2, 1, 3)).toBeCloseTo(1 - 6 + 9 / 2, 14); expect(kummerInfo(-2, 1, 3).method).toBe('recurrence');
    // DLMF 13.6.5: a^{-1} x^a M(a, a+1, −x) = γ(a, x)
    for (const [a, x] of [[2, 1.5], [3, 7]]) expect(Math.abs((x ** a / a) * kummerM(a, a + 1, -x) / (a === 2 ? 1 : 2) - gammaP(a, x))).toBeLessThan(1e-13);
  });
  it('the differential equation x w″ + (b − x) w′ − a w = 0', () => { for (const [a, b, x] of [[-3.7, 1, 12], [0.5, 1.5, 4], [-20.2, 2, 30]]) { const w = kummerM(a, b, x), w1 = kummerMPrime(a, b, x), w2 = ((a * (a + 1)) / (b * (b + 1))) * kummerM(a + 2, b + 2, x), sc = Math.abs(a * w) + Math.abs(x * w2); expect(Math.abs(x * w2 + (b - x) * w1 - a * w) / sc).toBeLessThan(1e-11); } });
  it('the plain series loses every digit at a = −20.5, b = 1, x = 40; the method used here does not', () => { const s = kummerSeries(-20.5, 1, 40), v = kummerM(-20.5, 1, 40); expect(s.loss).toBeGreaterThan(1e6); expect(Math.abs(v)).toBeLessThan(1e10); });
});
describe('Graetz problem', () => {
  it('eigenvalues, coefficients and wall-flux constants against mpmath', () => { const m = graetzModes(); for (const [n, l, C, G] of R.graetz) { expect(Math.abs(m.lam[n] / l - 1)).toBeLessThan(1e-14); expect(Math.abs(m.C[n] / C - 1)).toBeLessThan(1e-12); expect(Math.abs(m.G[n] / G - 1)).toBeLessThan(1e-12); } });
  it('fully developed: Nu = λ₀²/2 = 3.6568; Σ 8Gₙ/λₙ² = 1 at the inlet to the terms kept', () => { const m = graetzModes(); expect(nuLocal(1)).toBeCloseTo(3.6568, 4); let s = 0; m.lam.forEach((l, n) => { s += (8 * m.G[n]) / l ** 2; }); expect(s).toBeGreaterThan(0.99); expect(s).toBeLessThan(1); });
  it('local 12.82 at x* = 0.0005 and mean 4.16 at 0.1, as in published tables', () => { expect(nuLocal(0.0005)).toBeCloseTo(12.82, 1); expect(nuMean(0.1)).toBeCloseTo(4.156, 1); });
  it('series and Lévêque expansion meet at x* = 2 × 10⁻⁴', () => { const a = X_SERIES * (1 - 1e-9), b = X_SERIES * (1 + 1e-9); expect(Math.abs(nuLocal(a) / nuLocal(b) - 1)).toBeLessThan(1e-4); expect(Math.abs((1 - thetaMean(a)) / (1 - thetaMean(b)) - 1)).toBeLessThan(1e-4); expect(LEVEQUE).toBeCloseTo(1.0767, 4); });
  it('the mean of the profile weighted by velocity is the mixing-cup temperature', () => { for (const x of [0.003, 0.03]) { let s = 0; const N = 2000; for (let i = 0; i < N; i++) { const r = (i + 0.5) / N; s += (4 * r * (1 - r * r) * thetaProfile(x, r)) / N; } expect(Math.abs(s - thetaMean(x))).toBeLessThan(1e-5); } });
  it('each mode satisfies (r R′)′ + λ²(1 − r²) r R = 0', () => { const l = graetzModes().lam[2], h = 1e-3; for (const r of [0.3, 0.7]) { const f = (q: number) => graetzR(l, q), r2 = (f(r + h) - 2 * f(r) + f(r - h)) / (h * h), r1 = (f(r + h) - f(r - h)) / (2 * h); expect(Math.abs(r2 + r1 / r + l * l * (1 - r * r) * f(r))).toBeLessThan(0.01); } });
});
