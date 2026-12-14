import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import {
  GEOMETRIES, type Geometry, foForCentreTheta, meanTheta, modes, surfaceGradient, temperature, termsForTolerance, theta,
} from './conduction';

const conv = (g: Geometry, rho: number, Fo: number) => theta(g, rho, Fo, termsForTolerance(g, Fo, 1e-12));

/**
 * Independent check: finite-volume Crank–Nicolson for
 *   ∂θ/∂Fo = ρ^{−d} ∂/∂ρ (ρ^d ∂θ/∂ρ),  d = 0 (slab), 1 (cylinder), 2 (sphere),
 *   ∂θ/∂ρ(0) = 0, θ(1) = 0, θ(ρ, 0) = 1. Tridiagonal (Thomas) solve.
 */
function finiteVolume(g: Geometry, FoEnd: number, nr = 400, dt = 2e-6): { rc: Float64Array; th: Float64Array } {
  const d = { slab: 0, cylinder: 1, sphere: 2 }[g];
  const h = 1 / nr, rc = new Float64Array(nr), vol = new Float64Array(nr);
  const aw = new Float64Array(nr), ae = new Float64Array(nr);
  for (let i = 0; i < nr; i++) {
    rc[i] = (i + 0.5) * h;
    const rw = i * h, re = (i + 1) * h;
    vol[i] = (re ** (d + 1) - rw ** (d + 1)) / (d + 1);
    aw[i] = i === 0 ? 0 : rw ** d / h;
    ae[i] = i === nr - 1 ? re ** d / (h / 2) : re ** d / h; // last face: Dirichlet θ = 0 at ρ = 1
  }
  let th = new Float64Array(nr).fill(1);
  const lower = new Float64Array(nr), diag = new Float64Array(nr), upper = new Float64Array(nr), rhs = new Float64Array(nr);
  let t = 0;
  while (t < FoEnd - 1e-15) {
    const k = Math.min(t < 1e-3 ? dt / 20 : dt, FoEnd - t);
    for (let i = 0; i < nr; i++) {
      const cw = (0.5 * k * aw[i]) / vol[i], ce = (0.5 * k * ae[i]) / vol[i];
      lower[i] = -cw; upper[i] = i === nr - 1 ? 0 : -ce; diag[i] = 1 + cw + ce;
      rhs[i] = th[i] * (1 - cw - ce) + (i > 0 ? cw * th[i - 1] : 0) + (i < nr - 1 ? ce * th[i + 1] : 0);
    }
    for (let i = 1; i < nr; i++) { const m = lower[i] / diag[i - 1]; diag[i] -= m * upper[i - 1]; rhs[i] -= m * rhs[i - 1]; }
    const nx = new Float64Array(nr);
    nx[nr - 1] = rhs[nr - 1] / diag[nr - 1];
    for (let i = nr - 2; i >= 0; i--) nx[i] = (rhs[i] - upper[i] * nx[i + 1]) / diag[i];
    th = nx; t += k;
  }
  return { rc, th };
}

describe('Conduction series against mpmath high-precision sums', () => {
  it('agrees to 1e-12 for all three geometries', () => {
    for (const [g, rho, Fo, v] of ref.conduction as [Geometry, number, number, number][]) {
      expect(Math.abs(conv(g, rho, Fo) - v)).toBeLessThan(1e-12);
    }
  });
});

describe('Conduction series against an independent finite-volume solver', () => {
  for (const g of GEOMETRIES) {
    it(`${g}: max difference < 5e-4 at Fo = 0.05 and 0.2`, () => {
      for (const Fo of [0.05, 0.2]) {
        const { rc, th } = finiteVolume(g, Fo, 300, 1e-5);
        let err = 0;
        for (let i = 0; i < rc.length; i += 10) err = Math.max(err, Math.abs(th[i] - conv(g, rc[i], Fo)));
        expect(err).toBeLessThan(5e-4);
      }
    });
  }
});

describe('Conduction: conditions and qualitative behaviour', () => {
  for (const g of GEOMETRIES) {
    it(`${g}: boundary, symmetry, initial state, energy`, () => {
      expect(Math.abs(conv(g, 1, 0.01))).toBeLessThan(1e-12); // θ(1) = 0
      const dr = 1e-5; // ∂θ/∂ρ(0) = 0
      expect(Math.abs((conv(g, dr, 0.1) - conv(g, 0, 0.1)) / dr)).toBeLessThan(1e-4);
      expect(conv(g, 0.5, 1e-4)).toBeCloseTo(1, 8); // interior still at T_i at very small Fo
      const N = termsForTolerance(g, 1e-6, 1e-12);
      expect(meanTheta(g, 1e-6, N)).toBeCloseTo(1, 2); // Σ mean weights = 1
      let prev = 1; // centre temperature falls monotonically
      for (let Fo = 0.01; Fo < 2; Fo *= 1.5) { const v = conv(g, 0, Fo); expect(v).toBeLessThan(prev); prev = v; }
    });
    it(`${g}: mean temperature equals the volume integral of the profile`, () => {
      const d = { slab: 0, cylinder: 1, sphere: 2 }[g], Fo = 0.08, n = 4000;
      let s = 0;
      for (let i = 0; i < n; i++) { const r = (i + 0.5) / n; s += (d + 1) * r ** d * conv(g, r, Fo) / n; }
      expect(Math.abs(s - meanTheta(g, Fo, termsForTolerance(g, Fo, 1e-12)))).toBeLessThan(1e-6);
    });
    it(`${g}: surface gradient matches a finite difference`, () => {
      const Fo = 0.1, h = 1e-6;
      const fd = -(conv(g, 1, Fo) - conv(g, 1 - h, Fo)) / h;
      expect(surfaceGradient(g, Fo, termsForTolerance(g, Fo, 1e-12))).toBeCloseTo(fd, 4);
    });
    it(`${g}: more terms reduce the error`, () => {
      const Fo = 0.02, rho = 0.7, exact = conv(g, rho, Fo);
      const e = [1, 3, 6, 12].map((N) => Math.abs(theta(g, rho, Fo, N) - exact));
      for (let i = 1; i < e.length; i++) expect(e[i]).toBeLessThan(e[i - 1]);
    });
  }
  it('higher surface-to-volume ratio cools faster: sphere < cylinder < slab at the centre', () => {
    for (const Fo of [0.05, 0.2]) {
      expect(conv('sphere', 0, Fo)).toBeLessThan(conv('cylinder', 0, Fo));
      expect(conv('cylinder', 0, Fo)).toBeLessThan(conv('slab', 0, Fo));
    }
  });
  it('first-mode constants match the standard one-term values', () => {
    expect(modes('cylinder').lam[0]).toBeCloseTo(2.404825557695773, 13);
    expect(modes('cylinder').c[0]).toBeCloseTo(1.6019746969280468, 12);
    expect(modes('slab').c[0]).toBeCloseTo(4 / Math.PI, 14);
  });
  it('Fo for a target centre temperature inverts the series', () => {
    for (const g of GEOMETRIES) for (const tgt of [0.9, 0.5, 0.05]) expect(conv(g, 0, foForCentreTheta(g, tgt))).toBeCloseTo(tgt, 9);
  });
  it('dimensional: doubling the size quadruples the time to the same state', () => {
    const p = { geometry: 'cylinder' as const, L: 0.02, k: 45, rho: 7850, cp: 475, Ti: 600, Ts: 20 };
    expect(temperature({ ...p, L: 0.04 }, 0, 40)).toBeCloseTo(temperature(p, 0, 10), 9);
    expect(temperature({ ...p, k: 90 }, 0, 10)).toBeCloseTo(temperature(p, 0, 20), 9); // α doubles → half the time
  });
});

describe('plane-wall truncation claims (audit)', () => {
  const maxErr = (Fo: number, N: number) => { let m = 0; for (let i = 0; i <= 160; i++) { const x = i / 160; m = Math.max(m, Math.abs(theta('slab', x, Fo, N) - theta('slab', x, Fo, 2000))); } return m; };
  it('at Fo = 0.002 about 15 terms are needed for 0.1 %; at Fo = 0.02 five terms are within 0.1 %', () => {
    expect(maxErr(0.002, 10)).toBeGreaterThan(1e-2); expect(maxErr(0.002, 15)).toBeLessThan(1e-3);
    expect(maxErr(0.02, 5)).toBeLessThan(1e-3); expect(maxErr(0.02, 3)).toBeGreaterThan(1e-2);
  });
  it('at Fo = 0 the partial-sum peak is 1.27 (1 term), 1.20 (2), then settles towards 1.1790 = 18 % of T_i − T_s (9 % of the doubled jump)', () => {
    const peak = (N: number) => { let m = 0; for (let i = 0; i <= 20000; i++) m = Math.max(m, theta('slab', i / 20000, 0, N)); return m; };
    expect(peak(1)).toBeCloseTo(1.273, 3); expect(peak(2)).toBeCloseTo(1.200, 3);
    expect(peak(200)).toBeCloseTo(1.179, 3);
  });
});
