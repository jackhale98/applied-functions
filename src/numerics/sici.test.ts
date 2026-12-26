import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference2.json';
import { auxFG, Ci, Cin, SERIES_MAX, Si, siciInfo } from './sici';
import { dipole, ETA0, match, pattern, resonantLength } from './dipole';
import { gaussIntegrate } from './legendre';

const R = ref as unknown as { sici: number[][]; dipole: number[][]; dipolePattern: number[][] };

describe('sine and cosine integrals against mpmath (50 digits)', () => {
  it('Si and Ci, x from 10⁻⁸ up', () => { for (const [x, s, c] of R.sici) { expect(Math.abs(Si(x) - s) / s).toBeLessThan(1e-14); expect(Math.abs(Ci(x) - c) / Math.max(Math.abs(c), 1 / x)).toBeLessThan(2e-14); } });
  it('odd and even parts, limits: Si(∞) = π/2, the Gibbs maximum Si(π) = 1.8519', () => { expect(Si(-2)).toBe(-Si(2)); expect(Cin(-2)).toBe(Cin(2)); expect(Si(1e8)).toBeCloseTo(Math.PI / 2, 7); expect(Si(Math.PI)).toBeCloseTo(1.8519370519824661, 14); });
  it('series and auxiliary functions meet at x = 4', () => { const a = siciInfo(SERIES_MAX * (1 - 1e-12)), b = siciInfo(SERIES_MAX * (1 + 1e-12)); expect(Math.abs(a.Si - b.Si)).toBeLessThan(1e-11); expect(Math.abs(a.Ci - b.Ci)).toBeLessThan(1e-11); });
  it('auxiliary functions f and g are positive, and f = ∫ sin t/(t + x) dt satisfies f″ + f = 1/x', () => { for (const x of [5, 12]) { const h = 1e-3, f = (u: number) => auxFG(u).f; expect(auxFG(x).g).toBeGreaterThan(0); expect(Math.abs((f(x + h) - 2 * f(x) + f(x - h)) / h ** 2 + f(x) - 1 / x)).toBeLessThan(1e-6); } });
  it('Si is the integral of sin t/t', () => expect(Math.abs(gaussIntegrate((t) => Math.sin(t) / t, 0, 9, 40) - Si(9))).toBeLessThan(1e-14));
});
describe('dipole antenna', () => {
  it('radiation resistance and directivity against the integral of the pattern', () => { for (const [l, Rm, D] of R.dipolePattern) { const d = dipole(l, 1e-9); expect(Math.abs(d.Rm / Rm - 1)).toBeLessThan(1e-12); expect(Math.abs(d.D / D - 1)).toBeLessThan(1e-10); } });
  it('thin wires, a = 10⁻⁵ λ: resistance and reactance against the exact-distance field integral, within 0.01 Ω at ½λ', () => {
    for (const [l, a, Rm, Xm] of R.dipole) if (a === 1e-5) { const d = dipole(l, a); expect(Math.abs(d.Rm - Rm)).toBeLessThan(0.01); expect(Math.abs(d.Xm / Xm - 1), `${l}`).toBeLessThan(0.002); }
  });
  it('half-wave: 73.08 + j42.52 Ω, directivity 1.641 (2.15 dBi)', () => { const d = dipole(0.5, 1e-6); expect(d.R).toBeCloseTo(73.08, 2); expect(d.X).toBeCloseTo(42.51, 1); expect(d.D).toBeCloseTo(1.641, 3); expect(10 * Math.log10(d.D)).toBeCloseTo(2.15, 2); });
  it('short dipole: R → 20π²(ℓ/λ)², directivity 1.5', () => { const d = dipole(0.02, 1e-6), Rs = (ETA0 / 6) * Math.PI * 0.02 ** 2; expect(Math.abs(d.R / Rs - 1)).toBeLessThan(0.002); expect(d.D).toBeCloseTo(1.5, 2); });
  it('resonance a few per cent short of a half wave, thicker wires shorter', () => { const a = resonantLength(1e-5), b = resonantLength(1e-3); expect(a).toBeCloseTo(0.486, 2); expect(b).toBeCloseTo(0.4775, 4); expect(dipole(b, 1e-3).R).toBeCloseTo(64, 0); });
  it('mismatch: 73 + j42.5 Ω on 50 Ω cable gives a standing-wave ratio of 2.18 and 0.64 dB', () => { const m = match(73, 42.5, 50); expect(m.swr).toBeCloseTo(2.18, 2); expect(m.lossDb).toBeCloseTo(0.64, 1); expect(match(50, 0, 50).gamma).toBe(0); expect(pattern(0.5, Math.PI / 2)).toBeCloseTo(1, 14); });
});
