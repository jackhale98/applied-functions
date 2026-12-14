import { describe, expect, it } from 'vitest';
import { buckle, criticalStress, eigenvalue, ENDS, kFactor, LAMBDA_FP, modeShape, type Ends } from './buckling';
import { feBuckling, type FeEnd } from './__testutils__/feBeam';
import { sphJZeros } from './spherical';

const rel = (a: number, b: number) => Math.abs(a / b - 1);
const FE: Record<Ends, [FeEnd, FeEnd]> = { 'pinned-pinned': ['pinned', 'pinned'], 'fixed-free': ['clamped', 'free'], 'fixed-pinned': ['clamped', 'pinned'], 'fixed-fixed': ['clamped', 'clamped'] };

describe('Euler buckling', () => {
  it('critical loads agree with an independent finite-element model (40 Hermite elements, geometric stiffness) to 1e-6', () => {
    for (const e of ENDS) expect(rel(feBuckling(40, ...FE[e]), eigenvalue(e) ** 2), e).toBeLessThan(1e-6);
  });
  it('tan λ = λ root is 4.493409457909064, the first zero of the spherical Bessel j₁, so K = 0.6992', () => {
    expect(LAMBDA_FP).toBeCloseTo(4.493409457909064, 14);
    expect(Math.abs(LAMBDA_FP - sphJZeros(1, 1)[0])).toBeLessThan(1e-13);
    expect(kFactor('fixed-pinned')).toBeCloseTo(0.6992, 4);
    expect(kFactor('pinned-pinned')).toBe(1); expect(kFactor('fixed-free')).toBe(2); expect(kFactor('fixed-fixed')).toBe(0.5);
  });
  it('mode shapes satisfy EI w′′′′ + P w″ = 0 and their end conditions', () => {
    for (const e of ENDS) {
      const w = modeShape(e), l = eigenvalue(e), h = 1e-3;
      const d = (f: (x: number) => number, x: number) => (f(x + h) - f(x - h)) / (2 * h);
      const d2 = (x: number) => (w(x + h) - 2 * w(x) + w(x - h)) / (h * h);
      for (const x of [0.3, 0.55, 0.8]) { const d4 = (d2(x + h) - 2 * d2(x) + d2(x - h)) / (h * h); expect(Math.abs(d4 + l * l * d2(x)), `${e} x=${x}`).toBeLessThan(1e-2 * l ** 4); }
      expect(Math.abs(w(0))).toBeLessThan(1e-12);
      if (e !== 'pinned-pinned') expect(Math.abs(d(w, 1e-3))).toBeLessThan(5e-3 * l * l); // slope ~0 at the fixed base
      const top = 1 - h;
      if (e === 'pinned-pinned' || e === 'fixed-pinned') { expect(Math.abs(w(1))).toBeLessThan(1e-12); expect(Math.abs(d2(top))).toBeLessThan(1e-2 * l * l); } // pinned top: w = w″ = 0
      if (e === 'fixed-fixed') { expect(Math.abs(w(1))).toBeLessThan(1e-12); expect(Math.abs(d(w, top))).toBeLessThan(5e-3 * l * l); }
      if (e === 'fixed-free') { expect(Math.abs(d2(top))).toBeLessThan(1e-2 * l * l); const d3 = (d2(top) - d2(top - h)) / h; expect(Math.abs(d3 + l * l * d(w, top))).toBeLessThan(5e-2 * l ** 3); } // free top: no moment; shear EI w‴ + P w′ = 0
    }
  });
});

describe('Johnson parabola and regimes', () => {
  it('is tangent to the Euler curve at KL/r = √(2π²E/σy), where both give σy/2, and gives σy at zero length', () => {
    const E = 200e9, sy = 250e6, t = Math.sqrt((2 * Math.PI ** 2 * E) / sy);
    expect(rel(criticalStress(t, E, sy), sy / 2)).toBeLessThan(1e-12);
    expect(rel(criticalStress(t * (1 - 1e-9), E, sy), (Math.PI ** 2 * E) / t ** 2)).toBeLessThan(1e-8);
    const slope = (s: number) => (criticalStress(s + 1e-3, E, sy) - criticalStress(s - 1e-3, E, sy)) / 2e-3;
    expect(rel(slope(t - 0.01), slope(t + 0.01))).toBeLessThan(1e-3);
    expect(criticalStress(0, E, sy)).toBe(sy);
  });
  it('page numbers: structural steel (E 200 GPa, σy 250 MPa) switches at KL/r = 126; a 1 m pinned steel rod 20 mm across buckles at 15.5 kN (KL/r = 200, Euler)', () => {
    expect(Math.sqrt((2 * Math.PI ** 2 * 200e9) / 250e6)).toBeCloseTo(125.7, 1);
    const r = buckle({ E: 200e9, sy: 250e6, L: 1, section: { kind: 'rod', D: 0.02 }, ends: 'pinned-pinned' });
    expect(r.slender).toBeCloseTo(200, 9); expect(r.regime).toBe('Euler'); expect(r.Pcr / 1000).toBeCloseTo(15.5, 1);
  });
  it('the same rod 300 mm long is in the Johnson range: KL/r = 60, σcr = 222 MPa, 69.6 kN (Euler alone would claim 172 kN)', () => {
    const r = buckle({ E: 200e9, sy: 250e6, L: 0.3, section: { kind: 'rod', D: 0.02 }, ends: 'pinned-pinned' });
    expect(r.slender).toBeCloseTo(60, 9); expect(r.regime).toBe('Johnson');
    expect(r.sigmaCr / 1e6).toBeCloseTo(222, 0); expect(r.Pcr / 1000).toBeCloseTo(69.6, 1); expect(r.euler / 1000).toBeCloseTo(172, 0);
  });
  it('fixing both ends quadruples the Euler load of a pinned column; a flagpole (fixed–free) has a quarter of it', () => {
    const base = { E: 70e9, sy: 270e6, L: 2, section: { kind: 'tube', D: 0.04, t: 0.002 } as const };
    const p = buckle({ ...base, ends: 'pinned-pinned' }).euler;
    expect(buckle({ ...base, ends: 'fixed-fixed' }).euler / p).toBeCloseTo(4, 12);
    expect(buckle({ ...base, ends: 'fixed-free' }).euler / p).toBeCloseTo(0.25, 12);
    expect(buckle({ ...base, ends: 'fixed-pinned' }).euler / p).toBeCloseTo(2.046, 3);
  });
});
