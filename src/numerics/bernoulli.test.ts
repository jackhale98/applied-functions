import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference2.json';
import { bernoulliB, bernoulliFraction, bernoulliPoly, currentIntegral, currentSquared, eulerMaclaurinCorrection, romberg, trapezoidN } from './bernoulli';
import { zeta } from './polylog';

const R = ref as unknown as { bernpoly: number[][] };
const fr = (n: number) => { const f = bernoulliFraction(n); return `${f.p}/${f.q}`; };
const QUARTER = [[40, 0.25, 17550.136673803506597], [48, 0.25, 429403233.76315490314], [60, 0.25, 18561497180610610.932], [41, 0.75, 125916985468308781.59]]; // mpmath
describe('Bernoulli numbers and polynomials', () => {
  it('exact fractions', () => { expect([0, 1, 2, 4, 6, 8, 10, 12, 20].map(fr)).toEqual(['1/1', '-1/2', '1/6', '-1/30', '1/42', '-1/30', '5/66', '-691/2730', '-174611/330']); expect(fr(7)).toBe('0/1'); });
  it('von Staudt and Clausen: the denominator of B₂ₙ is the product of the primes p with p − 1 dividing 2n', () => {
    const prime = (p: number) => { for (let d = 2; d * d <= p; d++) if (p % d === 0) return false; return p > 1; };
    for (let n = 2; n <= 40; n += 2) { let d = 1n; for (let p = 2; p <= n + 1; p++) if (prime(p) && n % (p - 1) === 0) d *= BigInt(p); expect(bernoulliFraction(n).q).toBe(d); }
  });
  it('B₂ₙ = (−1)^{n+1} 2(2n)! ζ(2n)/(2π)^{2n}', () => { let f = 1; for (let k = 1; k <= 30; k++) { f *= k; if (k % 2 === 0) { const v = ((k / 2) % 2 ? 1 : -1) * ((2 * f * zeta(k)) / (2 * Math.PI) ** k); expect(Math.abs(bernoulliB(k) / v - 1)).toBeLessThan(1e-13); } } });
  it('Bₙ(x) against mpmath, n up to 41, x inside and outside [0, 1]', () => { for (const [n, x, v] of R.bernpoly) expect(Math.abs(bernoulliPoly(n, x) - v) / Math.max(Math.abs(v), Math.abs(bernoulliB(n)), 1e-3), `B_${n}(${x})`).toBeLessThan(1e-12); });
  it('at x = ¼ and ¾ the first term of the Fourier series is exactly zero, and the small rest keeps its digits', () => { for (const [n, x, v] of QUARTER) expect(bernoulliPoly(n, x) / v, `B_${n}(${x})`).toBeCloseTo(1, 11); });
  it('Bₙ(x + 1) − Bₙ(x) = n xⁿ⁻¹', () => { for (const n of [1, 5, 14, 23]) for (const x of [0.2, 0.7]) expect(Math.abs(bernoulliPoly(n, x + 1) - bernoulliPoly(n, x) - n * x ** (n - 1))).toBeLessThan(1e-12 * Math.max(1, Math.abs(bernoulliPoly(n, x)))); });
});
describe('trapezoid rule', () => {
  it('Euler–Maclaurin: each correction of ∫₀¹eˣ with 10 steps removes about three digits', () => {
    const e = Math.E - 1, T = trapezoidN(Math.exp, 0, 1, 10) - e;
    expect(T).toBeCloseTo(1.4317e-3, 6); expect(T - eulerMaclaurinCorrection([e], 0.1)).toBeCloseTo(-2.386e-7, 9); expect(Math.abs(T - eulerMaclaurinCorrection([e, e], 0.1))).toBeLessThan(6e-11);
  });
  it('a periodic function: 16 points give the mean of exp(cos θ) to rounding, I₀(1) = 1.2660658777520084', () => expect(Math.abs(trapezoidN((t) => Math.exp(Math.cos(t)), 0, 2 * Math.PI, 16) / (2 * Math.PI) - 1.2660658777520084)).toBeLessThan(1e-14));
  it('Romberg’s table reaches 1e-13 with 32 intervals', () => { const r = romberg(Math.exp, 0, 1, 6); expect(r[5].N).toBe(32); expect(Math.abs(r[5].value - (Math.E - 1))).toBeLessThan(1e-13); });
  it('harmonic current: closed-form integral, and mean square ½Σaₘ² = 0.73 over whole periods from 15 samples a period, however the window starts', () => {
    const { integral } = currentIntegral(0.4, 5.1); expect(Math.abs(integral - trapezoidN(currentSquared, 0.4, 5.1, 200000))).toBeLessThan(1e-8);
    for (const t0 of [0, 0.7]) expect(trapezoidN(currentSquared, t0, t0 + 2 * Math.PI, 15) / (2 * Math.PI)).toBeCloseTo(0.73, 13);
    expect(Math.abs(trapezoidN(currentSquared, 0.7, 0.7 + 2 * Math.PI, 14) / (2 * Math.PI) - 0.73)).toBeGreaterThan(1e-4);
  });
  it('the same current over 1.1 periods: the corrections use the end derivatives, and the average is no longer the mean square', () => {
    const a = 0, b = 2.2 * Math.PI, N = 200, { integral, ends } = currentIntegral(a, b), h = (b - a) / N, T = trapezoidN(currentSquared, a, b, N) - integral;
    expect(Math.abs(T - eulerMaclaurinCorrection(ends.slice(0, 1), h))).toBeLessThan(Math.abs(T) / 50); expect(Math.abs(T - eulerMaclaurinCorrection(ends.slice(0, 2), h))).toBeLessThan(Math.abs(T) / 2000);
    expect(Math.abs(integral / (b - a) / 0.73 - 1)).toBeGreaterThan(0.005);
  });
});
