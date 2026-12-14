import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { KELVIN_SERIES_MAX, currentDensity, kelvin, skinDepth, wireImpedanceRatio, xForRatio, xParam } from './kelvin';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(1, Math.abs(b));

describe('Kelvin functions against mpmath (40 digits)', () => {
  // ber and bei are the real and imaginary parts of one growing oscillation, so errors are
  // measured relative to its modulus |ber + i bei| (each part alone passes through zero).
  it('ber, bei, ber′, bei′ to 1e-12 of the modulus', () => {
    for (const [x, ber, bei, dber, dbei] of ref.kelvin.ber) {
      const k = kelvin(x), m = Math.max(1, Math.hypot(ber, bei)), md = Math.max(1, Math.hypot(dber, dbei));
      expect(Math.abs(k.ber - ber) / m, `ber ${x}`).toBeLessThan(1e-12);
      expect(Math.abs(k.bei - bei) / m, `bei ${x}`).toBeLessThan(1e-12);
      expect(Math.abs(k.dber - dber) / md, `ber' ${x}`).toBeLessThan(1e-10); // mpmath derivative is numerical
      expect(Math.abs(k.dbei - dbei) / md, `bei' ${x}`).toBeLessThan(1e-10);
    }
  });
  it('series and Hankel branches agree across the switch', () => {
    const a = kelvin(KELVIN_SERIES_MAX), b = kelvin(KELVIN_SERIES_MAX + 1e-12), m = Math.hypot(a.ber, a.bei), md = Math.hypot(a.dber, a.dbei);
    expect(Math.abs(a.ber - b.ber) / m).toBeLessThan(1e-11);
    expect(Math.abs(a.dbei - b.dbei) / md).toBeLessThan(1e-11);
  });
  it('series DLMF 10.65.2 leading terms: ber ≈ 1 − x⁴/64, bei ≈ x²/4', () => {
    const x = 0.05, k = kelvin(x);
    expect(k.ber).toBeCloseTo(1 - x ** 4 / 64, 14);
    expect(k.bei).toBeCloseTo(x * x / 4 - x ** 6 / 2304, 14);
  });
  it('large-x growth e^{x/√2}/√(2πx) (DLMF 10.67.3 leading term)', () => {
    const x = 60, k = kelvin(x), amp = Math.exp(x / Math.SQRT2) / Math.sqrt(2 * Math.PI * x);
    expect(Math.hypot(k.ber, k.bei) / amp).toBeCloseTo(1, 2);
  });
});

describe('skin effect in a round wire', () => {
  it('impedance ratio matches an independent complex-Bessel evaluation', () => {
    for (const [x, r, xl] of ref.kelvin.imp) {
      const z = wireImpedanceRatio(x);
      expect(rel(z.r, r), `R ${x}`).toBeLessThan(1e-10);
      expect(rel(z.xl, xl), `X ${x}`).toBeLessThan(1e-10);
    }
  });
  it('low frequency: R/R_dc → 1 + x⁴/192 and ωL_i/R_dc → x²/8 (L_i → μ/8π)', () => {
    const x = 0.2, z = wireImpedanceRatio(x);
    expect((z.r - 1) / (x ** 4 / 192)).toBeCloseTo(1, 3);
    expect(z.xl / (x * x / 8)).toBeCloseTo(1, 4);
  });
  it('high frequency: R/R_dc approaches a/(2δ) + 1/4', () => {
    const e = [20, 50, 120].map((x) => Math.abs(wireImpedanceRatio(x).r - (x / (2 * Math.SQRT2) + 0.25)));
    expect(e[2]).toBeLessThan(e[0]);
    expect(e[2]).toBeLessThan(2e-3);
  });
  it('R/R_dc increases monotonically with frequency', () => {
    let prev = 1;
    for (let x = 0.01; x < 100; x *= 1.1) { const r = wireImpedanceRatio(x).r; expect(r).toBeGreaterThanOrEqual(prev - 1e-12); prev = r; }
  });
  it('copper at 50 Hz: skin depth about 9.3 mm (σ = 5.8e7 S/m)', () => {
    expect(skinDepth(50, 5.8e7) * 1000).toBeCloseTo(9.35, 1);
  });
  it('x = √2 a/δ', () => {
    const a = 1e-3, f = 1e5, s = 5.8e7;
    expect(xParam(a, f, s)).toBeCloseTo((Math.SQRT2 * a) / skinDepth(f, s), 12);
  });
  it('current density is largest at the surface and lags inside', () => {
    const x = 8, c0 = currentDensity(x, 0), c1 = currentDensity(x, 1);
    expect(c1.mag).toBeCloseTo(1, 12);
    expect(c0.mag).toBeLessThan(0.1);
  });
  it('largest x for a 5 % AC penalty inverts the ratio', () => {
    const x = xForRatio(1.05);
    expect(wireImpedanceRatio(x).r).toBeCloseTo(1.05, 9);
  });
});

describe('scaled Kelvin functions (audit: thick wires overflowed)', () => {
  it('kelvinScaled = e^{−x/√2} × kelvin wherever kelvin is finite, both branches', async () => {
    const { kelvinScaled } = await import('./kelvin');
    for (const x of [0, 0.5, 5, 20, 26, 27, 60, 200, 500, 900]) {
      const a = kelvin(x), b = kelvinScaled(x), e = Math.exp(-x / Math.SQRT2), m = Math.hypot(a.ber, a.bei) * e, md = Math.hypot(a.dber, a.dbei) * e;
      expect(Math.abs(b.ber - a.ber * e) / Math.max(m, 1e-300), `ber ${x}`).toBeLessThan(1e-13);
      expect(Math.abs(b.dbei - a.dbei * e) / Math.max(md, 1e-300), `bei' ${x}`).toBeLessThan(1e-13);
    }
  });
  it('impedance and current density stay finite for thick wires: x = 1000 and 1e5 follow a/(2δ) + 1/4 and e^{−(1−ρ)x/√2}', () => {
    for (const x of [600, 1000, 1e5]) {
      const z = wireImpedanceRatio(x);
      expect(Number.isFinite(z.r) && Number.isFinite(z.xl)).toBe(true);
      expect(Math.abs(z.r - (x / (2 * Math.SQRT2) + 0.25)) / z.r, `x=${x}`).toBeLessThan(1e-3);
      const j = currentDensity(x, 0.99);
      expect(Math.abs(j.mag / Math.exp((-0.01 * x) / Math.SQRT2) - 1), `x=${x}`).toBeLessThan(0.02);
    }
  });
  it('solid copper (σ = 5.8e7) at 50 Hz: R/R_dc = 1.03, 1.12, 1.33 for 20, 30, 40 mm diameter (the readout used to show "—" for thick wires)', () => {
    expect(wireImpedanceRatio(xParam(0.010, 50, 5.8e7)).r).toBeCloseTo(1.03, 2);
    expect(wireImpedanceRatio(xParam(0.015, 50, 5.8e7)).r).toBeCloseTo(1.12, 2);
    expect(wireImpedanceRatio(xParam(0.020, 50, 5.8e7)).r).toBeCloseTo(1.33, 2);
  });
});
