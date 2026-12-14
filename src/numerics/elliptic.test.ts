import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { MU0, coilField, ellipticKE, loopField, pendulumPeriod, simulatePendulum, smallAnglePeriod } from './elliptic';

describe('complete elliptic integrals K, E (AGM) against mpmath', () => {
  it('agree to 1e-14 relative, including k → 1', () => {
    for (const [k, K, E] of ref.elliptic as number[][]) {
      const r = ellipticKE(k);
      expect(Math.abs(r.K / K - 1), `K(${k})`).toBeLessThan(1e-14);
      expect(Math.abs(r.E / E - 1), `E(${k})`).toBeLessThan(1e-14);
    }
  });
  it('K(0) = E(0) = π/2', () => {
    const r = ellipticKE(0);
    expect(r.K).toBeCloseTo(Math.PI / 2, 15); expect(r.E).toBeCloseTo(Math.PI / 2, 15);
  });
  it('agree with direct quadrature of the defining integrals (DLMF 19.2.4–19.2.8)', () => {
    for (const k of [0.2, 0.6, 0.95]) {
      const n = 4000; let K = 0, E = 0;
      for (let i = 0; i < n; i++) { const th = ((i + 0.5) / n) * (Math.PI / 2), s = Math.sqrt(1 - k * k * Math.sin(th) ** 2); K += 1 / s; E += s; }
      expect(ellipticKE(k).K / ((K * Math.PI) / 2 / n)).toBeCloseTo(1, 9);
      expect(ellipticKE(k).E / ((E * Math.PI) / 2 / n)).toBeCloseTo(1, 9);
    }
  });
  it('converges quadratically: digits roughly double per step, within 6 steps for k ≤ 0.99', () => {
    const { steps } = ellipticKE(0.99);
    expect(steps.length).toBeLessThanOrEqual(7);
    const d = steps.slice(1, 4).map((s) => -Math.log10(Math.abs(s.c) / s.a));
    expect(d[2]).toBeGreaterThan(1.7 * d[1]);
  });
});

/** Direct Biot–Savart integration around the loop (independent check). */
function biotSavart(a: number, I: number, rho: number, z: number, n = 2000) {
  let Bx = 0, Bz = 0;
  for (let i = 0; i < n; i++) {
    const p = (2 * Math.PI * i) / n, dl = (2 * Math.PI * a) / n;
    const lx = -Math.sin(p) * dl, ly = Math.cos(p) * dl;            // current direction
    const rx = rho - a * Math.cos(p), ry = -a * Math.sin(p), rz = z; // source → field point (field point on the x axis)
    const r3 = (rx * rx + ry * ry + rz * rz) ** 1.5;
    Bx += (ly * rz) / r3;                   // (dl × r)_x = ly rz − lz ry, lz = 0
    Bz += (lx * ry - ly * rx) / r3;         // (dl × r)_z
  }
  const c = (MU0 * I) / (4 * Math.PI);
  return { Br: c * Bx, Bz: c * Bz };
}

describe('current-loop field', () => {
  it('matches direct Biot–Savart integration off the axis', () => {
    const a = 0.03, I = 2;
    for (const [rho, z] of [[0.01, 0.005], [0.02, -0.01], [0.045, 0.02], [0.08, 0.06], [0.029, 0.001]]) {
      const e = loopField(a, I, rho, z), b = biotSavart(a, I, rho, z);
      expect(Math.abs(e.Bz - b.Bz) / Math.hypot(b.Bz, b.Br)).toBeLessThan(1e-9);
      expect(Math.abs(e.Br - b.Br) / Math.hypot(b.Bz, b.Br)).toBeLessThan(1e-9);
    }
  });
  it('reduces to μ0 I a²/(2(a²+z²)^{3/2}) on the axis, continuously', () => {
    const a = 0.05, I = 1, z = 0.02, onAxis = (MU0 * I * a * a) / (2 * (a * a + z * z) ** 1.5);
    expect(loopField(a, I, 0, z).Bz).toBeCloseTo(onAxis, 15);
    expect(loopField(a, I, 1e-7, z).Bz / onAxis).toBeCloseTo(1, 9);
  });
  it('Helmholtz pair (spacing = radius): centre field (4/5)^{3/2} μ0 I / a and flat to second order', () => {
    const a = 0.1, I = 1, zs = [-a / 2, a / 2], B0 = coilField(a, I, zs, 0, 0).Bz;
    expect(B0 / ((4 / 5) ** 1.5 * MU0 * I / a)).toBeCloseTo(1, 12);
    const h = 0.02 * a, d2 = (coilField(a, I, zs, 0, h).Bz - 2 * B0 + coilField(a, I, zs, 0, -h).Bz) / (h * h);
    const single = (loopField(a, I, 0, h).Bz - 2 * loopField(a, I, 0, 0).Bz + loopField(a, I, 0, -h).Bz) / (h * h);
    expect(Math.abs(d2)).toBeLessThan(1e-3 * Math.abs(single));
  });
  it('Helmholtz pair on the axis: deviation from the centre value −0.011 %, −0.18 %, −0.84 % at z = 0.1a, 0.2a, 0.3a (falls as z⁴)', () => {
    const a = 0.1, zs = [-a / 2, a / 2], B0 = coilField(a, 1, zs, 0, 0).Bz, d = (z: number) => 100 * (coilField(a, 1, zs, 0, z * a).Bz / B0 - 1);
    expect(d(0.1)).toBeCloseTo(-0.011, 3); expect(d(0.2)).toBeCloseTo(-0.18, 2); expect(d(0.3)).toBeCloseTo(-0.84, 2);
  });
  it('spacing: closer than a radius gives a hump at the centre, farther gives a dip (B(0.1a)/B(0) − 1 = −0.81 % at 0.6a, +0.64 % at 1.4a)', () => {
    const a = 0.1, r = (s: number) => 100 * (coilField(a, 1, [-s * a / 2, s * a / 2], 0, 0.1 * a).Bz / coilField(a, 1, [-s * a / 2, s * a / 2], 0, 0).Bz - 1);
    expect(r(0.6)).toBeCloseTo(-0.81, 2); expect(r(1.4)).toBeCloseTo(0.64, 2);
  });
  it('divergence-free: ∂B_z/∂z + (1/ρ)∂(ρB_ρ)/∂ρ = 0', () => {
    const a = 0.03, I = 1, rho = 0.02, z = 0.01, h = 1e-6;
    const dBz = (loopField(a, I, rho, z + h).Bz - loopField(a, I, rho, z - h).Bz) / (2 * h);
    const dRBr = ((rho + h) * loopField(a, I, rho + h, z).Br - (rho - h) * loopField(a, I, rho - h, z).Br) / (2 * h) / rho;
    expect(Math.abs(dBz + dRBr) / Math.abs(dBz)).toBeLessThan(1e-6);
  });
});

describe('pendulum', () => {
  it('period from K matches RK4 integration of the full equation', () => {
    for (const deg of [10, 90, 170]) {
      const th0 = (deg * Math.PI) / 180, L = 1, g = 9.81, T = pendulumPeriod(th0, L, g), n = 200000;
      const s = simulatePendulum(th0, L, g, 1.2 * T, n);
      let tc = NaN; // first time θ returns to its maximum: ω changes sign from + to −
      for (let i = 2; i <= n; i++) if (s.omega[i - 1] > 0 && s.omega[i] <= 0) { tc = s.t[i - 1] + (s.t[i] - s.t[i - 1]) * (s.omega[i - 1] / (s.omega[i - 1] - s.omega[i])); break; }
      expect(tc / T).toBeCloseTo(1, 6);
    }
  });
  it('small-angle limit and series T/T0 ≈ 1 + θ0²/16 + 11θ0⁴/3072', () => {
    const L = 2, g = 9.81;
    expect(pendulumPeriod(1e-4, L, g) / smallAnglePeriod(L, g) - (1 + 1e-8 / 16)).toBeCloseTo(0, 12); // true excess is θ0²/16
    const th = 0.3, ratio = pendulumPeriod(th, L, g) / smallAnglePeriod(L, g);
    expect(Math.abs(ratio - (1 + th ** 2 / 16 + (11 * th ** 4) / 3072))).toBeLessThan(1e-5);
  });
  it('AGM stops at full precision in a handful of steps', () => {
    for (const k of [0.1, 0.5, 0.8, 0.99, 0.999999]) expect(ellipticKE(k).steps.length).toBeLessThanOrEqual(8);
  });
  it('the small-angle formula is about 1 % short at 23° (content claim)', () => {
    const r = pendulumPeriod(23 * Math.PI / 180, 1, 9.81) / smallAnglePeriod(1, 9.81);
    expect((1 - 1 / r) * 100).toBeCloseTo(1, 1);
  });
  it('at 90° the small-angle formula is 15 % short (1 − T0/T = 0.153) because the true period is 18 % longer', () => {
    const r = pendulumPeriod(Math.PI / 2, 1, 9.81) / smallAnglePeriod(1, 9.81);
    expect(1 - 1 / r).toBeCloseTo(0.153, 3);
  });
  it('at 90° amplitude the period is about 18 % longer than the small-angle value', () => {
    const r = pendulumPeriod(Math.PI / 2, 1, 9.81) / smallAnglePeriod(1, 9.81);
    expect(r).toBeGreaterThan(1.17); expect(r).toBeLessThan(1.19);
  });
});
