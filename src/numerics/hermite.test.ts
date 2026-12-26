import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference2.json';
import { hermiteH, hermitePsi } from './hermite';
import { beamRadius, focus, intensity, lineProfile, peakIntensity, rayleigh, throughHole } from './laserBeam';
import { gaussIntegrate } from './legendre';

const R = ref as unknown as { hermite: number[][] };
describe('Hermite polynomials and functions', () => {
  it('ψₙ(x) against mpmath (50 digits), n up to 200', () => { for (const [n, x, v] of R.hermite) expect(Math.abs(hermitePsi(n, x) - v) / Math.max(Math.abs(v), 1e-3), `${n} ${x}`).toBeLessThan(2e-14); });
  it('H₀…H₄ as listed in tables', () => { const x = 1.3; expect(hermiteH(1, x)).toBeCloseTo(2 * x, 14); expect(hermiteH(2, x)).toBeCloseTo(4 * x * x - 2, 13); expect(hermiteH(3, x)).toBeCloseTo(8 * x ** 3 - 12 * x, 12); expect(hermiteH(4, x)).toBeCloseTo(16 * x ** 4 - 48 * x * x + 12, 12); });
  it('orthonormal: ∫ψₘψₙ = δ', () => { for (const [m, n] of [[0, 0], [2, 4], [7, 7], [3, 5]]) { const s = gaussIntegrate((x) => hermitePsi(m, x) * hermitePsi(n, x), -9, 9, 100); expect(Math.abs(s - (m === n ? 1 : 0))).toBeLessThan(1e-12); } });
  it('mean square of ψₙ is n + ½, the source of M² = 2n + 1', () => { for (const n of [0, 1, 5]) expect(gaussIntegrate((x) => (x * hermitePsi(n, x)) ** 2, -10, 10, 120)).toBeCloseTo(n + 0.5, 11); });
});
describe('laser beam', () => {
  it('each mode has unit power, and second-moment radius w√(2m + 1)', () => { for (const m of [0, 1, 4]) { expect(gaussIntegrate((x) => lineProfile(m, x, 1.7), -12, 12, 140)).toBeCloseTo(1, 11); expect(4 * gaussIntegrate((x) => x * x * lineProfile(m, x, 1.7), -12, 12, 140)).toBeCloseTo(1.7 ** 2 * (2 * m + 1), 9); } });
  it('fundamental: peak 2P/(πw²); a hole of radius w passes 86.5 %, 1.5w 98.9 %', () => { expect(peakIntensity(0, 0, 2, 3)).toBeCloseTo(6 / (4 * Math.PI), 12); expect(intensity(0, 0, 0, 0, 2, 3)).toBeCloseTo(6 / (4 * Math.PI), 12); expect(throughHole(0, 0, 1, 1)).toBeCloseTo(1 - Math.exp(-2), 14); expect(throughHole(0, 0, 1.5, 1)).toBeCloseTo(0.9889, 4); });
  it('higher modes: the quadrature reproduces the fundamental’s closed form and tends to 1', () => { expect(throughHole(1, 0, 40, 1)).toBeCloseTo(1, 10); /* TEM₁₀ in a circle: 1 − (1 + 2a²)e^{−2a²} */ expect(throughHole(1, 0, 1.2, 1)).toBeCloseTo(1 - (1 + 2 * 1.44) * Math.exp(-2.88), 11); });
  it('HeNe pointer, w₀ = 0.4 mm: Rayleigh length 0.794 m, and 5.05 mm radius at 10 m', () => { const z = rayleigh(0.4e-3, 632.8e-9); expect(z).toBeCloseTo(0.7943, 4); expect(beamRadius(10, 0.4e-3, z)).toBeCloseTo(5.05e-3, 5); });
  it('focus: the waist is λf/(πw) reduced by the Rayleigh factor, and sits just inside the focal length', () => { const f = focus(5e-3, 0.1, 1.064e-6); expect(f.w0).toBeCloseTo((1.064e-6 * 0.1) / (Math.PI * 5e-3), 9); expect(f.dist).toBeLessThan(0.1); });
});
