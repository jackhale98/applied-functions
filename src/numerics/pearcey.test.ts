import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference2.json';
import { cuspEdge, cuspRays, fold, pearcey, pearceyAbs, pearceyGrid } from './pearcey';
import { froude, G0, hullSpeed, kelvinUniform, KELVIN_ANGLE, stationaryPoints, transverseWavelength, wakeGrid, wakeHeight, waveHeightByAngle } from './shipWake';
import { ai } from './airy';

const R = ref as unknown as { pearcey: number[][]; wake: number[][]; patch: number[][] };
describe('Pearcey’s integral', () => {
  it('against mpmath (50 digits), |x| ≤ 16, −10 ≤ y ≤ 10', () => { for (const [x, y, re, im] of R.pearcey) { const p = pearcey(x, y); expect(Math.abs(p[0] - re), `${x} ${y}`).toBeLessThan(1e-12); expect(Math.abs(p[1] - im)).toBeLessThan(1e-12); } });
  it('even in x, and obeys the paraxial wave equation ∂Ψ/∂y = −i ∂²Ψ/∂x²', () => {
    const h = 1e-3, [x, y] = [1.3, -2.1]; expect(pearcey(-x, y)[0]).toBeCloseTo(pearcey(x, y)[0], 13);
    const dy = [0, 1].map((k) => (pearcey(x, y + h)[k] - pearcey(x, y - h)[k]) / (2 * h)), xx = [0, 1].map((k) => (pearcey(x + h, y)[k] - 2 * pearcey(x, y)[k] + pearcey(x - h, y)[k]) / h ** 2);
    expect(dy[0]).toBeCloseTo(xx[1], 5); expect(dy[1]).toBeCloseTo(-xx[0], 5); // t⁴ + yt² + xt: ∂_y brings it², ∂²_x brings −t²
  });
  it('Ψ₂(0, 0) = ½Γ(¼)e^{iπ/8} (DLMF 36.2.15)', () => { const g = 3.625609908221908 / 2, p = pearcey(0, 0); expect(p[0]).toBeCloseTo(g * Math.cos(Math.PI / 8), 13); expect(p[1]).toBeCloseTo(g * Math.sin(Math.PI / 8), 13); });
  it('the grid matches the single evaluation', () => { const g = pearceyGrid([-3, 0, 5], [-6, 1]); expect(g[0]).toBeCloseTo(pearceyAbs(-3, -6), 5); expect(g[5]).toBeCloseTo(pearceyAbs(5, 1), 5); });
  it('three rays inside the cusp 27x² = −8y³, one outside, two merge on it', () => { expect(cuspRays(0, -4)).toHaveLength(3); expect(cuspRays(5, 1)).toHaveLength(1); const y = -3, x = cuspEdge(y); expect(27 * x * x).toBeCloseTo(-8 * y ** 3, 10); expect(cuspRays(x * 0.999, y)).toHaveLength(3); expect(cuspRays(x * 1.001, y)).toHaveLength(1); });
  it('the fold integral is an Airy function (DLMF 36.2.13)', () => expect(fold(-2)).toBeCloseTo((2 * Math.PI) / Math.cbrt(3) * ai(-2 / Math.cbrt(3)), 14));
});
describe('ship wake', () => {
  it('Kelvin angle arcsin ⅓ = 19.47°, where the two wave directions merge at 35.26° from the track', () => { expect((KELVIN_ANGLE * 180) / Math.PI).toBeCloseTo(19.4712, 4); const [a, b] = stationaryPoints(KELVIN_ANGLE * (1 - 1e-10)); expect(a).toBeCloseTo(b, 3); expect((a * 180) / Math.PI).toBeCloseTo(35.264, 2); });
  it('wave height from a moving pressure patch against 50-digit integrals', () => { for (const [X, Y, k, v] of R.patch) expect(Math.abs(wakeHeight(X, Y, k) - v)).toBeLessThan(1e-11); });
  it('the grid matches the single evaluation', () => { const g = wakeGrid([5, 20], [0, 4], 0.3), c = -Math.exp(-0.5 * 0.3 ** 2); expect(c * g[3]).toBeCloseTo(wakeHeight(20, 4, 0.3), 12); expect(c * g[0]).toBeCloseTo(wakeHeight(5, 0, 0.3), 12); });
  it('DLMF 36.13.8, the uniform approximation, against the exact integral: error falls with distance', () => { for (const [rho, phi, v] of R.wake) if (phi <= 19.47) expect(Math.abs(kelvinUniform(rho, (phi * Math.PI) / 180) - v), `${rho} ${phi}`).toBeLessThan(rho >= 30 ? 0.012 : rho >= 10 ? 0.05 : 0.4); });
  it('wavelength 2πV²/g: 10 knots gives 16.96 m; hull speed for 12 m is 4.33 m/s, Froude number 0.399', () => { expect(transverseWavelength(10 * 0.514444)).toBeCloseTo(16.96, 1); expect(hullSpeed(12)).toBeCloseTo(4.328, 3); expect(froude(hullSpeed(12), 12)).toBeCloseTo(1 / Math.sqrt(2 * Math.PI), 12); expect(G0).toBe(9.80665); });
  it('fast hulls: the highest waves leave the Kelvin line for a narrower V', () => { const deg = Array.from({ length: 41 }, (_, i) => (i * 0.5 * Math.PI) / 180), at = (Fr: number) => { const h = waveHeightByAngle(1 / (4 * Fr * Fr), 40 * Math.PI, deg); return h.indexOf(Math.max(...h)) * 0.5; }; expect(at(0.7)).toBeGreaterThan(17); expect(at(2)).toBeLessThan(10); });
});
