import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import {
  biotEarly, biotFoForCentre, biotMean, biotModes, biotTheta, biotVA, bracket, dimOf, eigenFn, illinois, lumpedTheta, sinMinusLcos, twoLMinusSin2L,
} from './biot';
import { type Geometry, GEOMETRIES, modes } from './conduction';

const rel = (a: number, b: number) => Math.abs(a / b - 1);

/**
 * Independent check: finite-volume Crank–Nicolson with a convective surface,
 *   ∂θ/∂Fo = ρ^{−d} ∂/∂ρ(ρ^d ∂θ/∂ρ), ∂θ/∂ρ(0) = 0, −∂θ/∂ρ(1) = Bi θ(1), θ(ρ, 0) = 1.
 * The last cell exchanges heat with the fluid through half a cell of conduction in series with 1/Bi.
 */
function fvRobin(g: Geometry, Bi: number, FoEnd: number, nr = 300, dt = 1e-5) {
  const d = dimOf(g), h = 1 / nr, rc = new Float64Array(nr), vol = new Float64Array(nr), aw = new Float64Array(nr), ae = new Float64Array(nr);
  for (let i = 0; i < nr; i++) {
    rc[i] = (i + 0.5) * h; const rw = i * h, re = (i + 1) * h;
    vol[i] = (re ** (d + 1) - rw ** (d + 1)) / (d + 1);
    aw[i] = i === 0 ? 0 : rw ** d / h;
    ae[i] = i === nr - 1 ? re ** d / (h / 2 + 1 / Bi) : re ** d / h;
  }
  let th = new Float64Array(nr).fill(1);
  const lo = new Float64Array(nr), di = new Float64Array(nr), up = new Float64Array(nr), rhs = new Float64Array(nr);
  for (let t = 0; t < FoEnd - 1e-15;) {
    const k = Math.min(t < 1e-3 ? dt / 20 : dt, FoEnd - t);
    for (let i = 0; i < nr; i++) {
      const cw = (0.5 * k * aw[i]) / vol[i], ce = (0.5 * k * ae[i]) / vol[i];
      lo[i] = -cw; up[i] = i === nr - 1 ? 0 : -ce; di[i] = 1 + cw + ce;
      rhs[i] = th[i] * (1 - cw - ce) + (i > 0 ? cw * th[i - 1] : 0) + (i < nr - 1 ? ce * th[i + 1] : 0);
    }
    for (let i = 1; i < nr; i++) { const m = lo[i] / di[i - 1]; di[i] -= m * up[i - 1]; rhs[i] -= m * rhs[i - 1]; }
    const nx = new Float64Array(nr); nx[nr - 1] = rhs[nr - 1] / di[nr - 1];
    for (let i = nr - 2; i >= 0; i--) nx[i] = (rhs[i] - up[i] * nx[i + 1]) / di[i];
    th = nx; t += k;
  }
  return { rc, th };
}

describe('eigenvalues of the convective problem', () => {
  it('agree with 40-digit bisection (mpmath) to 1e-14 relative for Bi from 0.01 to 100', () => {
    for (const [g, Bi, roots] of ref.biot_eigen as [Geometry, number, number[]][]) {
      const m = biotModes(g, Bi);
      roots.forEach((r, i) => expect(rel(m.lam[i], r), `${g} Bi=${Bi} λ${i + 1}`).toBeLessThan(1e-14));
    }
  });
  it('match the textbook values at Bi = 1: wall 0.8603/1.1191, cylinder 1.2558/1.2071, sphere 1.5708/1.2732 (λ₁/C₁)', () => {
    const want = { slab: [0.8603, 1.1191], cylinder: [1.2558, 1.2071], sphere: [1.5708, 1.2732] };
    for (const g of GEOMETRIES) { const m = biotModes(g, 1); expect(m.lam[0]).toBeCloseTo(want[g][0], 4); expect(m.C[0]).toBeCloseTo(want[g][1], 4); }
  });
  it('one root per bracket, increasing, each solving its equation, for all 200 modes', () => {
    for (const g of GEOMETRIES) for (const Bi of [0.05, 3, 400]) {
      const m = biotModes(g, Bi), f = eigenFn(g, Bi);
      for (let n = 0; n < m.lam.length; n++) {
        const [a, b] = bracket(g, n + 1);
        expect(m.lam[n]).toBeGreaterThan(a); expect(m.lam[n]).toBeLessThan(b);
        if (n) expect(m.lam[n]).toBeGreaterThan(m.lam[n - 1]);
        expect(Math.abs(f(m.lam[n]))).toBeLessThan(1e-11 * Math.max(1, m.lam[n], Bi));
      }
    }
  });
  it('limits: large Bi gives the fixed-surface modes; small Bi gives λ₁² ≈ (d+1)Bi and C₁ → 1', () => {
    for (const g of GEOMETRIES) {
      const big = biotModes(g, 1e8), D = modes(g);
      for (let n = 0; n < 5; n++) { expect(rel(big.lam[n], D.lam[n])).toBeLessThan(1e-7); expect(Math.abs(big.C[n] - D.c[n])).toBeLessThan(1e-6); }
      const small = biotModes(g, 1e-6);
      expect(rel(small.lam[0] ** 2, (dimOf(g) + 1) * 1e-6)).toBeLessThan(1e-6);
      expect(small.C[0]).toBeCloseTo(1, 6); expect(small.meanW[0]).toBeCloseTo(1, 12);
    }
  });
  it('small-λ series for the sphere coefficients match the direct forms where both are accurate', () => {
    for (const l of [0.05, 0.1]) { expect(rel(sinMinusLcos(l), Math.sin(l) - l * Math.cos(l))).toBeLessThan(1e-12); expect(rel(twoLMinusSin2L(l), 2 * l - Math.sin(2 * l))).toBeLessThan(1e-12); }
  });
  it('Illinois stays inside its bracket and converges on a hard case', () => {
    const r = illinois((x) => x ** 9 - 1e-9, 0, 1);
    expect(r).toBeCloseTo(0.1, 14);
  });
});

describe('temperature series', () => {
  it('start at θ = 1 inside the body', () => {
    for (const g of GEOMETRIES) for (const rho of [0, 0.5, 0.8]) expect(biotTheta(g, 5, rho, 1e-4)).toBeCloseTo(1, 9);
  });
  it('satisfy the surface condition −∂θ/∂ρ = Bi θ at ρ = 1', () => {
    for (const g of GEOMETRIES) for (const [Bi, Fo] of [[0.3, 0.1], [4, 0.05], [30, 0.4]]) {
      const h = 1e-5, dth = (biotTheta(g, Bi, 1, Fo) - biotTheta(g, Bi, 1 - h, Fo)) / h;
      expect(rel(-dth, Bi * biotTheta(g, Bi, 1, Fo)), `${g} Bi=${Bi}`).toBeLessThan(1e-4);
    }
  });
  it('energy: the mean falls at the rate heat leaves the surface, dθ̄/dFo = −(d+1) Bi θ_s', () => {
    for (const g of GEOMETRIES) for (const [Bi, Fo] of [[0.5, 0.2], [8, 0.1]]) {
      const h = 1e-6, dm = (biotMean(g, Bi, Fo + h) - biotMean(g, Bi, Fo - h)) / (2 * h);
      expect(rel(dm, -(dimOf(g) + 1) * Bi * biotTheta(g, Bi, 1, Fo)), `${g}`).toBeLessThan(1e-6);
    }
  });
  for (const g of GEOMETRIES) {
    it(`${g}: agrees with an independent finite-volume solver to 5e-4 (Bi = 0.5 and 5, Fo = 0.05 and 0.3)`, () => {
      for (const Bi of [0.5, 5]) for (const Fo of [0.05, 0.3]) {
        const { rc, th } = fvRobin(g, Bi, Fo);
        let err = 0; for (let i = 0; i < rc.length; i += 10) err = Math.max(err, Math.abs(th[i] - biotTheta(g, Bi, rc[i], Fo)));
        expect(err, `Bi=${Bi} Fo=${Fo}`).toBeLessThan(5e-4);
      }
    });
  }
});

describe('lumped capacitance against the full solution (content claims)', () => {
  const at = (g: Geometry, Bic: number) => Bic * (dimOf(g) + 1); // Bi on L (or R) from Bi on V/A
  it('Bi on V/A is Bi/(d+1): L for a wall, R/2 for a cylinder, R/3 for a sphere', () => {
    expect(biotVA('slab', 0.3)).toBeCloseTo(0.3, 15); expect(biotVA('cylinder', 0.3)).toBeCloseTo(0.15, 15); expect(biotVA('sphere', 0.3)).toBeCloseTo(0.1, 15);
  });
  it('at Bi = 0.1 (on V/A) the lumped mean is within 2.2 % of the initial difference at all times', () => {
    for (const g of GEOMETRIES) {
      let e = 0; for (let Fo = 1e-4; Fo < 300; Fo *= 1.05) e = Math.max(e, Math.abs(biotMean(g, at(g, 0.1), Fo) - lumpedTheta(g, at(g, 0.1), Fo)));
      expect(e, g).toBeLessThan(0.022);
    }
  });
  it('…but centre and surface differ by up to about 5 % (wall), 9 % (cylinder), 12 % (sphere) of the initial difference', () => {
    const want = { slab: 0.046, cylinder: 0.086, sphere: 0.123 };
    for (const g of GEOMETRIES) {
      let e = 0; for (let Fo = 1e-3; Fo < 50; Fo *= 1.03) e = Math.max(e, biotTheta(g, at(g, 0.1), 0, Fo) - biotTheta(g, at(g, 0.1), 1, Fo));
      expect(Math.abs(e - want[g]), g).toBeLessThan(0.002);
    }
  });
  it('the lumped time to cool 95 % of the way is short by about 3 % / 5 % / 6 % at Bi = 0.1, and 9 % / 13 % / 16 % at Bi = 0.3', () => {
    const want: Record<Geometry, [number, number]> = { slab: [0.03, 0.09], cylinder: [0.05, 0.13], sphere: [0.06, 0.16] };
    for (const g of GEOMETRIES) [0.1, 0.3].forEach((Bic, k) => {
      const Bi = at(g, Bic);
      let lo = 1e-6, hi = 1e6; for (let i = 0; i < 200; i++) { const mid = Math.sqrt(lo * hi); if (biotMean(g, Bi, mid) > 0.05) lo = mid; else hi = mid; }
      const short = 1 - Math.log(20) / ((dimOf(g) + 1) * Bi) / lo;
      expect(short, `${g} Bi=${Bic}`).toBeGreaterThan(0); // always optimistic
      expect(Math.abs(short - want[g][k]), `${g} Bi=${Bic}`).toBeLessThan(0.006);
    });
  });
  it('a 1 mm steel ball in still air (h ≈ 60 W/m²K: conduction alone gives Nu = 2, h ≥ 2k_air/D ≈ 52): Bi ≈ 2e-4 and τ = ρcD/(6h) ≈ 10.4 s', () => {
    const k = 45, rho = 7850, c = 475, D = 1e-3, h = 60, R = D / 2;
    expect((2 * 0.026) / D).toBeCloseTo(52, 0);
    const Bi = (h * R) / k, tau = (rho * c * D) / (6 * h);
    expect(biotVA('sphere', Bi)).toBeLessThan(2.3e-4);
    expect(tau).toBeCloseTo(10.36, 2);
    // full solution's mean after one τ is e^{−1} to 1e-4
    const Fo = ((k / (rho * c)) * tau) / (R * R);
    expect(Math.abs(biotMean('sphere', Bi, Fo) - Math.exp(-1))).toBeLessThan(1e-4);
  });
  it('a 50 mm steel bar quenched in water (h = 5000): Bi on V/A ≈ 1.4, far outside the lumped range', () => {
    expect(biotVA('cylinder', (5000 * 0.025) / 45)).toBeCloseTo(1.39, 2);
    // after 5 s: surface has made ~60 % of its drop, centre ~5 %
    const Bi = (5000 * 0.025) / 45, Fo = ((45 / (7850 * 475)) * 5) / 0.025 ** 2;
    expect(1 - biotTheta('cylinder', Bi, 1, Fo)).toBeCloseTo(0.587, 2);
    expect(1 - biotTheta('cylinder', Bi, 0, Fo)).toBeCloseTo(0.046, 2);
  });
});

describe('time to reach a centre temperature', () => {
  it('tends to the fixed-surface answer as Bi grows, and is longer for smaller Bi', () => {
    for (const g of GEOMETRIES) {
      const a = biotFoForCentre(g, 1e6, 0.2), b = biotFoForCentre(g, 10, 0.2), c = biotFoForCentre(g, 1, 0.2);
      expect(a).toBeLessThan(b); expect(b).toBeLessThan(c);
      expect(biotTheta(g, 1, 0, c)).toBeCloseTo(0.2, 10);
    }
  });
});

describe('how large Bi must be before a held surface temperature is a fair model (audit)', () => {
  it('λ₁² is 17–18 % below the held-surface value at Bi = 10 (slab 0.827, cylinder 0.821) and about 2 % below at Bi = 100', () => {
    const slab = (Bi: number) => biotModes('slab', Bi, 1).lam[0] ** 2 / (Math.PI / 2) ** 2;
    const cyl = (Bi: number) => biotModes('cylinder', Bi, 1).lam[0] ** 2 / 2.404825557695773 ** 2;
    expect(slab(10)).toBeCloseTo(0.827, 3); expect(cyl(10)).toBeCloseTo(0.821, 3);
    expect(slab(100)).toBeGreaterThan(0.975); expect(slab(100)).toBeLessThan(0.985);
    expect(cyl(100)).toBeGreaterThan(0.975); expect(cyl(100)).toBeLessThan(0.985);
  });
});

describe('sphere example with a real h (audit)', () => {
  it('25 mm-radius steel ball, 600 °C into 20 °C water with h = 5000: centre at 100 °C after about 25 s', () => {
    const k = 45, a = k / (7850 * 475), R = 0.025, Bi = (5000 * R) / k, target = (100 - 20) / (600 - 20);
    let lo = 0, hi = 200;
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (biotTheta('sphere', Bi, 0, (a * m) / R ** 2) > target) lo = m; else hi = m; }
    expect(lo).toBeGreaterThan(24); expect(lo).toBeLessThan(26);
  });
});

describe('the first instants (Fo < 1e-4), where the kept modes no longer converge', () => {
  it('the thin-skin form meets the full series at Fo = 1e-4', () => {
    for (const g of GEOMETRIES) for (const Bi of [0.5, 1, 10, 1000]) for (const rho of [0.9, 0.97, 0.99, 1])
      expect(Math.abs(biotEarly(g, Bi, rho, 1e-4) - biotTheta(g, Bi, rho, 1e-4, 200)), `${g} ${Bi} ${rho}`).toBeLessThan(g === 'cylinder' ? 1e-5 : 1e-9);
  });
  it('the mean joins the series smoothly and heat only ever leaves', () => {
    for (const g of GEOMETRIES) for (const Bi of [0.5, 10, 1000]) {
      expect(Math.abs(biotMean(g, Bi, 0.99999e-4) - biotMean(g, Bi, 1e-4))).toBeLessThan(1e-5 * (1 - biotMean(g, Bi, 1e-4)) + 1e-7);
      let last = 1; for (const Fo of [1e-10, 1e-8, 1e-6, 1e-5, 9e-5]) { const m = biotMean(g, Bi, Fo); expect(m).toBeLessThan(last); expect(m).toBeGreaterThan(0.9); last = m; }
    }
  });
});
