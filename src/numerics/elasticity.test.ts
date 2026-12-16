import { describe, expect, it } from 'vitest';
import * as E from './elasticity';

describe('Kirsch: a hole in a plate', () => {
  it('traction-free hole edge, the remote field far away, and equilibrium (finite differences) everywhere', () => {
    for (const [sx, sy] of [[1, 0], [0.3, -0.7], [2, 1]]) {
      for (const th of [0, 0.4, 1.3, 2.9]) { const e = E.kirsch(sx, sy, 1, 1, th); expect(e.rr).toBeCloseTo(0, 14); expect(e.rt).toBeCloseTo(0, 14); }
      const far = E.toCartesian(E.kirsch(sx, sy, 1, 1e5, 0.7), 0.7);
      expect(far.xx).toBeCloseTo(sx, 8); expect(far.yy).toBeCloseTo(sy, 8); expect(far.xy).toBeCloseTo(0, 8);
      // ∂σrr/∂r + (1/r)∂τ/∂θ + (σrr − σθθ)/r = 0 and ∂τ/∂r + (1/r)∂σθθ/∂θ + 2τ/r = 0
      const h = 1e-5;
      for (const [r, t] of [[1.3, 0.5], [2.2, 2.1], [4, -0.8]]) {
        const f = (rr: number, tt: number) => E.kirsch(sx, sy, 1, rr, tt), c = f(r, t);
        const e1 = (f(r + h, t).rr - f(r - h, t).rr) / (2 * h) + (f(r, t + h).rt - f(r, t - h).rt) / (2 * h * r) + (c.rr - c.tt) / r;
        const e2 = (f(r + h, t).rt - f(r - h, t).rt) / (2 * h) + (f(r, t + h).tt - f(r, t - h).tt) / (2 * h * r) + (2 * c.rt) / r;
        expect(Math.abs(e1) + Math.abs(e2)).toBeLessThan(1e-8);
      }
    }
  });
  it('K_t = 3 (uniaxial), 2 (equal biaxial), 4 (pure shear); 2:1 vessel shell gives 2.5 × the hoop stress; compression −σ at 90° from the load', () => {
    expect(E.edgePeak(1, 0).max).toBeCloseTo(3, 14); expect(E.edgePeak(1, 0).min).toBeCloseTo(-1, 14);
    expect(E.edgePeak(1, 1).max).toBeCloseTo(2, 14);
    expect(E.edgePeak(1, -1).max).toBeCloseTo(4, 14);
    expect(E.edgePeak(50, 100).max / 100).toBeCloseTo(2.5, 14);
  });
  it('the ligament: σx = 1 + a²/(2r²) + 3a⁴/(2r⁴) along θ = 90°; 1.22 σ at r = 2a, within 8 % of σ by r = 3a', () => {
    for (const r of [1, 1.5, 2, 3]) expect(E.toCartesian(E.kirsch(1, 0, 1, r, Math.PI / 2), Math.PI / 2).xx).toBeCloseTo(1 + 1 / (2 * r * r) + 3 / (2 * r ** 4), 13);
    expect(E.toCartesian(E.kirsch(1, 0, 1, 2, Math.PI / 2), Math.PI / 2).xx).toBeCloseTo(1.21875, 13);
    expect(E.toCartesian(E.kirsch(1, 0, 1, 3, Math.PI / 2), Math.PI / 2).xx).toBeCloseTo(1.0741, 4);
  });
  it('finite width: Heywood and Peterson’s polynomial agree within 1.5 % for d/W ≤ 0.5; at d/W = 0.2 the gross K_t is 3.14', () => {
    for (let dw = 0; dw <= 0.5; dw += 0.05) expect(Math.abs(E.heywood(dw).net / E.petersonNet(dw) - 1), `d/W=${dw}`).toBeLessThan(0.015);
    expect(E.heywood(0).net).toBe(3);
    expect(E.heywood(0.2).gross).toBeCloseTo(3.14, 2);
  });
});

describe('Lamé: thick cylinders and press fits', () => {
  it('boundary pressures, equilibrium dσr/dr = (σθ − σr)/r, and the thin-wall limit', () => {
    const L = E.lame(25, 35, 21, 3);
    expect(L.sr(25)).toBeCloseTo(-21, 12); expect(L.sr(35)).toBeCloseTo(-3, 12);
    for (const r of [26, 30, 34]) expect((L.sr(r + 1e-5) - L.sr(r - 1e-5)) / 2e-5).toBeCloseTo((L.st(r) - L.sr(r)) / r, 6);
    const thin = E.lame(1000, 1001, 1, 0); expect(thin.st(1000) / 1000).toBeCloseTo(1, 2);
  });
  it('press fit: the contact pressure makes the hub-bore and shaft-surface displacements differ by exactly δ (with a hollow shaft too)', () => {
    for (const ri of [0, 10]) {
      const f = E.pressFit(20, 40, ri, 0.015, 207e3, 0.3, 207e3, 0.3, 40, 0.15);
      const uh = E.lameU(f.hub, 20, 207e3, 0.3), us = E.lameU(f.shaft, 20, 207e3, 0.3);
      expect(uh - us).toBeCloseTo(0.015, 12);
      expect(f.hub.sr(20)).toBeCloseTo(-f.p, 10); expect(f.shaft.sr(20)).toBeCloseTo(-f.p, 10);
    }
  });
  it('page numbers: hydraulic cylinder 64.75 MPa at the bore (thin-wall 52.5); 400 MPa tube 500 MPa; gear hub 58.2 MPa, 97.0 MPa hoop, 878 N·m; hollow shaft 46.6 MPa', () => {
    expect(E.lame(25, 35, 21, 0).st(25)).toBeCloseTo(64.75, 10);
    expect(E.lame(10, 30, 400, 0).st(10)).toBeCloseTo(500, 10);
    const f = E.pressFit(20, 40, 0, 0.015, 207e3, 0.3, 207e3, 0.3, 40, 0.15);
    expect(f.p).toBeCloseTo(58.22, 2); expect(f.hubBore).toBeCloseTo(97.03, 2); expect(f.torque / 1000).toBeCloseTo(877.9, 1);
    const h = E.pressFit(20, 40, 10, 0.015, 207e3, 0.3, 207e3, 0.3, 40, 0.15);
    expect(h.p).toBeCloseTo(46.58, 2);
  });
});
