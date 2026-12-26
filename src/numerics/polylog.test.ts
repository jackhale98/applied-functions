import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference2.json';
import { etaFn, fermiDirac, FD_SERIES_MAX, FD_SOMMERFELD_MIN, polylog, polylogExp, zeta } from './polylog';
import { bandAbove, bandBelow, bandContrast, bandFraction, C1, C2, planck, pyrometerReading, SIGMA, WIEN_B, WIEN_X } from './radiation';
import { gaussIntegrate } from './legendre';

const R = ref as unknown as { zeta: number[][]; polylog: number[][]; fermi: number[][]; band: number[][] };

describe('ζ, Liₛ and Fermi–Dirac integrals against mpmath (50 digits)', () => {
  it('ζ(s), s from −7.5 to 30', () => { for (const [s, v] of R.zeta) expect(Math.abs(zeta(s) - v) / Math.abs(v), `ζ(${s})`).toBeLessThan(1e-14); });
  it('values in closed form: ζ(2) = π²/6, ζ(4) = π⁴/90, ζ(0) = −½, ζ(−1) = −1/12, η(1) = ln 2', () => {
    expect(zeta(2)).toBeCloseTo(Math.PI ** 2 / 6, 14); expect(zeta(4)).toBeCloseTo(Math.PI ** 4 / 90, 14);
    expect(zeta(0)).toBeCloseTo(-0.5, 14); expect(zeta(-1)).toBeCloseTo(-1 / 12, 14); expect(etaFn(1)).toBe(Math.LN2); expect(etaFn(1 + 1e-9)).toBeCloseTo(Math.LN2, 8);
    expect(zeta(1)).toBe(Infinity);
  });
  it('Liₛ(z), z from −10⁶ to 1', () => { for (const [s, z, v] of R.polylog) expect(Math.abs(polylog(s, z) - v) / Math.max(Math.abs(v), 1e-300), `Li_${s}(${z})`).toBeLessThan(2e-14); });
  it('Li₁(z) = −ln(1 − z), and doubling: Liₛ(z) + Liₛ(−z) = 2^{1−s} Liₛ(z²)', () => {
    for (const z of [-0.9, 0.2, 0.7, 0.99]) expect(polylog(1, z)).toBeCloseTo(-Math.log(1 - z), 12);
    for (const s of [1.5, 2, 3.5, 4]) for (const z of [0.1, 0.5, 0.95]) expect(Math.abs(polylog(s, z) + polylog(s, -z) - 2 ** (1 - s) * polylog(s, z * z))).toBeLessThan(3e-15);
    expect(polylogExp(2, 0)).toBeCloseTo(Math.PI ** 2 / 6, 14);
  });
  it('F_j(x), j = −½ to 2, x from −5 to 100', () => { for (const [j, x, v] of R.fermi) expect(Math.abs(fermiDirac(j, x) - v) / v, `F_${j}(${x})`).toBeLessThan(1e-13); });
  it('Fermi–Dirac: no jump where the method changes', () => { for (const x0 of [FD_SERIES_MAX, FD_SOMMERFELD_MIN]) { const e = 1e-9, a = fermiDirac(0.5, x0 - e), b = fermiDirac(0.5, x0 + e); expect(Math.abs(b / a - 1)).toBeLessThan(1e-8); } });
});

describe('thermal radiation in a band', () => {
  it('fractions below and above λT, 300 to 200 000 µm·K', () => { for (const [lt, b, a] of R.band) { expect(Math.abs(bandBelow(lt * 1e-6, 1) - b) / b).toBeLessThan(1e-12); expect(Math.abs(bandAbove(lt * 1e-6, 1) - a) / a).toBeLessThan(1e-12); } });
  it('table values: F(0–2898) = 0.250, F(0–4000) = 0.481, F(0–10 000) = 0.914', () => { expect(bandBelow(2897.77e-6, 1)).toBeCloseTo(0.25005, 4); expect(bandBelow(4000e-6, 1)).toBeCloseTo(0.4809, 4); expect(bandBelow(1e-2, 1)).toBeCloseTo(0.9142, 4); });
  it('the band formula equals the integral of Planck’s law', () => {
    for (const [a, b, T] of [[8, 14, 300], [3, 5, 300], [0.4, 0.7, 5772], [0.4, 0.7, 2700]]) {
      const q = gaussIntegrate((l) => planck(l * 1e-6, T) * 1e-6, a, b, 60);
      expect(Math.abs(bandFraction(a * 1e-6, b * 1e-6, T) * SIGMA * T ** 4 - q) / q).toBeLessThan(1e-11);
    }
  });
  it('constants: σ, Wien’s x = 4.96511 and b = 2897.77 µm·K, and the peak of Planck’s law is there', () => {
    expect(SIGMA).toBeCloseTo(5.670374419e-8, 16); expect(WIEN_X).toBeCloseTo(4.965114231744276, 13); expect(WIEN_B).toBeCloseTo(2.897771955e-3, 11);
    expect(C1).toBeCloseTo(3.741771852e-16, 24); expect(C2).toBeCloseTo(1.438776877e-2, 10);
    const l = WIEN_B / 300; expect(planck(l, 300)).toBeGreaterThan(planck(l * 1.001, 300)); expect(planck(l, 300)).toBeGreaterThan(planck(l * 0.999, 300));
  });
  it('band contrast is the log-derivative of the band exitance', () => {
    for (const [a, b] of [[8e-6, 14e-6], [3e-6, 5e-6]]) { const m = (T: number) => Math.log(bandFraction(a, b, T) * T ** 4), h = 0.01; expect(Math.abs(bandContrast(a, b, 300) - (m(300 + h) - m(300 - h)) / (2 * h))).toBeLessThan(1e-9); }
  });
  it('a pyrometer with the right emissivity reads the true temperature; set too high it reads low', () => { expect(pyrometerReading(1e-6, 1200, 0.3, 0.3)).toBeCloseTo(1200, 9); expect(pyrometerReading(1e-6, 1200, 0.3, 0.9)).toBeLessThan(1200); });
});
