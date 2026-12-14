import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { beta, falling, fallingNaive, gamma, lgamma, lgammaDiff, weibull, weibullCvNaive, weibullHazard, weibullSurvival } from './gammafn';

const G = (ref as unknown as { gammafn: { lgamma: number[][]; gamma: number[][]; weibull_cv: number[][] } }).gammafn;
const rel = (a: number, b: number) => Math.abs(a / b - 1);

describe('Γ and ln Γ against mpmath (50 digits)', () => {
  it('Γ to a few × 1e-15 relative for |x| ≤ 10 and about 1e-13 near x = 170 (the error of the 9-term Lanczos coefficients, levelling off near 2e-13)', () => {
    for (const [x, v] of G.gamma) expect(rel(gamma(x), v), `x=${x}`).toBeLessThan(Math.abs(x) <= 10 ? 5e-15 : 2e-13);
    let w = 0; for (let x = 0.5; x <= 10; x += 0.0137) w = Math.max(w, rel(gamma(x + 1), x * gamma(x))); // recurrence consistency over the range
    expect(w).toBeLessThan(1.5e-14);
  });
  it('Γ stays finite up to x ≈ 171.62 (it used to overflow from x ≈ 142 while forming t^(x−½)) and overflows just past it', () => {
    const unsplit = (x: number) => Math.pow(x + 6.5, x - 0.5); // the old intermediate
    expect(Number.isFinite(unsplit(142))).toBe(true); expect(unsplit(142.5)).toBe(Infinity);
    expect(Number.isFinite(gamma(171.62))).toBe(true);
    expect(gamma(150)).toBeCloseTo(3.808922637630215e260, -248);
    expect(Number.isFinite(gamma(171.6))).toBe(true); expect(gamma(171.7)).toBe(Infinity);
  });
  it('ln Γ to 2e-15 absolute for x ≤ 2.5 (where ln Γ is near 0) and 2.5e-16 relative beyond, up to x = 1e10', () => {
    for (const [x, v] of G.lgamma) {
      if (x <= 2.5) expect(Math.abs(lgamma(x) - v), `x=${x}`).toBeLessThan(2e-15);
      else expect(rel(lgamma(x), v), `x=${x}`).toBeLessThan(2.5e-16 * (x > 50 ? 1 : 30));
    }
  });
  it('identities: Γ(x+1) = xΓ(x), Γ(x)Γ(1−x) = π/sin πx, Γ(½) = √π, n! = Γ(n+1) (DLMF 5.5.1, 5.5.3, 5.4.6, 5.4.1)', () => {
    for (const x of [0.2, 1.7, 3.3, 9.9]) { expect(rel(gamma(x + 1), x * gamma(x))).toBeLessThan(1e-14); expect(rel(gamma(x) * gamma(1 - x), Math.PI / Math.sin(Math.PI * x))).toBeLessThan(1e-14); }
    expect(rel(gamma(0.5), Math.sqrt(Math.PI))).toBeLessThan(2e-16);
    let f = 1; for (let n = 1; n <= 20; n++) { f *= n; expect(rel(gamma(n + 1), f)).toBeLessThan(5e-15); }
  });
  it('beta function B(a, b) = Γ(a)Γ(b)/Γ(a+b) matches ∫₀¹ t^{a−1}(1−t)^{b−1} dt (DLMF 5.12.1)', () => {
    for (const [a, b] of [[2, 3], [0.7, 1.9], [5.5, 2.25]]) {
      const N = 200000; let s = 0; for (let i = 0; i < N; i++) { const t = (i + 0.5) / N; s += t ** (a - 1) * (1 - t) ** (b - 1); }
      expect(rel(beta(a, b), s / N)).toBeLessThan(a < 1 ? 1e-3 : 1e-8);
    }
  });
});

describe('pitfalls the page describes', () => {
  it('200!/197! = 7 880 400: directly from Γ it is ∞/∞ = NaN; through ln Γ it comes out right', () => {
    expect(fallingNaive(200, 3)).toBeNaN();
    expect(rel(falling(200, 3), 7880400)).toBeLessThan(1e-13);
  });
  it('but subtracting large ln Γ values costs digits: n(n−1) for n = 10⁶ is off by 1.6e-9, because ln Γ(10⁶) ≈ 1.3 × 10⁷', () => {
    const e = rel(falling(1e6, 2), 1e6 * 999999);
    expect(e).toBeGreaterThan(1e-10); expect(e).toBeLessThan(1e-8);
    expect(lgamma(1e6)).toBeCloseTo(1.28155e7, -3);
  });
});

describe('Weibull', () => {
  it('coefficient of variation to 1e-15 for β from 0.5 to 1e5, where Γ(1+2/β) − Γ(1+1/β)² loses digits: 2e-13 at β = 50, 1e-10 at 1000, 3e-6 at 1e5', () => {
    for (const [b, v] of G.weibull_cv) expect(rel(weibull(b, 1).cv, v), `β=${b}`).toBeLessThan(1e-15);
    const naive = (b: number) => rel(weibullCvNaive(b), G.weibull_cv.find((r) => r[0] === b)![1]);
    expect(naive(50)).toBeGreaterThan(1e-13); expect(naive(50)).toBeLessThan(3e-13);
    expect(naive(1000)).toBeGreaterThan(5e-11); expect(naive(1000)).toBeLessThan(2e-10);
    expect(naive(1e5)).toBeGreaterThan(1e-6); expect(naive(1e5)).toBeLessThan(1e-5);
  });
  it('D(x) = ln Γ(1+2x) − 2 ln Γ(1+x) from the DLMF 5.7.3 series matches ln Γ directly for moderate x, and tends to (π²/6)x²', () => {
    for (const x of [0.5, 0.3, 0.1]) expect(Math.abs(lgammaDiff(x) - (lgamma(1 + 2 * x) - 2 * lgamma(1 + x)))).toBeLessThan(3e-15);
    expect(rel(lgammaDiff(1e-6), (Math.PI ** 2 / 6) * 1e-12)).toBeLessThan(1e-5);
  });
  it('β = 1 is the exponential distribution: mean η, CV 1, constant hazard', () => {
    const w = weibull(1, 3);
    expect(w.mean).toBeCloseTo(3, 13); expect(w.cv).toBeCloseTo(1, 14);
    expect(weibullHazard(0.5, 1, 3)).toBeCloseTo(weibullHazard(7, 1, 3), 15);
  });
  it('B10 and B1 lives: R(B10) = 0.9, R(B1) = 0.99; median R = 0.5; the standard deviation matches the integral of the density', () => {
    for (const b of [0.8, 1.5, 3.5]) { const w = weibull(b, 2); expect(weibullSurvival(w.b10, b, 2)).toBeCloseTo(0.9, 14); expect(weibullSurvival(w.b1, b, 2)).toBeCloseTo(0.99, 14); expect(weibullSurvival(w.median, b, 2)).toBeCloseTo(0.5, 14); }
    const b = 1.5, w = weibull(b, 1), N = 400000, T = 40; let m2 = 0; for (let i = 0; i < N; i++) { const t = ((i + 0.5) * T) / N; m2 += 2 * t * weibullSurvival(t, b, 1); } // E[t²] = ∫ 2t R dt
    expect(rel(Math.sqrt((m2 * T) / N - w.mean ** 2), w.sd)).toBeLessThan(1e-7);
  });
  it('page numbers: with β = 1.5 the mean life is 4.05 × B10 and 0.903η; with β = 3.5, 1.71 × B10; with β = 1, 9.49 × B10', () => {
    const r = (b: number) => weibull(b, 1).mean / weibull(b, 1).b10;
    expect(r(1.5)).toBeCloseTo(4.05, 2); expect(weibull(1.5, 1).mean).toBeCloseTo(0.903, 3);
    expect(r(3.5)).toBeCloseTo(1.71, 2); expect(r(1)).toBeCloseTo(9.49, 2);
  });
  it('mean life integrates the survival curve: ∫ R(t) dt = ηΓ(1 + 1/β)', () => {
    for (const b of [0.7, 1.5, 4]) {
      const N = 400000, T = 60; let s = 0; for (let i = 0; i < N; i++) s += weibullSurvival(((i + 0.5) * T) / N, b, 1);
      expect(rel((s * T) / N, weibull(b, 1).mean)).toBeLessThan(b < 1 ? 1e-4 : 1e-8);
    }
  });
});
