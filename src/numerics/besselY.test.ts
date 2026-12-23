import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { besselJY, besselY, crossProduct, crossZeroAsymptotic, crossZeros, temmeGammas } from './besselY';
import { besselJ, gamma } from './special';

type Row = [number, number, number | null, number | null, number | null, number | null];
const rows = (ref as unknown as { besselY: { values: Row[] } }).besselY.values;
const Ycross = (ref as unknown as { besselY: { cross: [number, number, number[]][]; crossSlope: [number, number, number[]][] } }).besselY;

/** Error measured against the modulus M = √(J² + Y²) (DLMF 10.18.6): near a zero of Y a relative error means nothing. */
function worst(pick: (r: ReturnType<typeof besselJY>) => number, col: 2 | 3 | 4 | 5, filter: (nu: number, x: number) => boolean) {
  let w = 0;
  for (const r of rows) {
    const [nu, x] = r, v = r[col];
    if (!filter(nu, x) || v === null || r[2] === null) continue; // skip where Y overflows (ν = 50, x = 10⁻⁶)
    const [a, b] = col === 2 || col === 4 ? [r[4], r[2]] : [r[5], r[3]];
    const scale = a !== null && b !== null ? Math.hypot(a, b) : Math.abs(v);
    w = Math.max(w, Math.abs(pick(besselJY(nu, x)) - v) / scale);
  }
  return w;
}

describe('Bessel Y_ν against 50-digit mpmath', () => {
  it('Y, Y′, J, J′ to 2e-14 of the modulus for x ≤ 100, 0 ≤ ν ≤ 50', () => {
    const f = (_nu: number, x: number) => x <= 100;
    expect(worst((r) => r.Y, 2, f)).toBeLessThan(2e-14);
    expect(worst((r) => r.Yp, 3, f)).toBeLessThan(2e-14);
    expect(worst((r) => r.J, 4, f)).toBeLessThan(2e-14);
    expect(worst((r) => r.Jp, 5, f)).toBeLessThan(2e-14);
  });
  it('relative error under 1e-14 where Y is large (x ≤ 2, including ν = 50 where Y ≈ −10⁶⁰ and beyond)', () => {
    let w = 0;
    for (const [nu, x, y, yp] of rows) {
      if (x > 2.01 || y === null || yp === null) continue;
      const r = besselJY(nu, x);
      w = Math.max(w, Math.abs(r.Y / y - 1), Math.abs(r.Yp / yp - 1));
    }
    expect(w).toBeLessThan(1e-14);
  });
  it('for x = 10³ … 10⁵ the error is the conditioning of the phase, about x times the rounding unit', () => {
    for (const [nu, x, y, , j] of rows) {
      if (x < 1000 || y === null || j === null) continue;
      const r = besselJY(nu, x), M = Math.hypot(j, y);
      expect(Math.abs(r.Y - y) / M).toBeLessThan(4e-16 * x);
      expect(Math.abs(r.J - j) / M).toBeLessThan(4e-16 * x);
    }
  });
  it('J from the new routine agrees with the library J to within the library J’s own error (its series loses digits near x = 12)', () => {
    for (const nu of [0, 0.5, 1, 2.7, 5, 10, 11]) for (let x = 0.05; x < 80; x += 0.37) {
      const r = besselJY(nu, x);
      expect(Math.abs(r.J - besselJ(nu, x)) / Math.hypot(r.J, r.Y)).toBeLessThan(4e-12); // the library J (tested to 2e-12 absolute in special.test.ts) is the less accurate of the two
    }
  });
  it('no jump where the method changes (x = 2 and x = 25)', () => {
    for (const nu of [0, 0.3, 1, 4.5, 12]) for (const x0 of [2, 25]) {
      const xa = x0 * (1 - 1e-13), xb = x0 * (1 + 1e-13), a = besselJY(nu, xa), b = besselJY(nu, xb);
      expect(a.method).not.toBe(b.method);
      // the two sides differ only by the slope times the step
      expect(Math.abs(b.Y - a.Y - a.Yp * (xb - xa))).toBeLessThan(5e-14 * Math.hypot(a.J, a.Y));
    }
  });
});

describe('identities', () => {
  it('Wronskian J_{ν+1}Y_ν − J_ν Y_{ν+1} = 2/(πx) (DLMF 10.5.2)', () => {
    for (const nu of [0, 0.25, 1, 3.5, 10, 30]) for (const x of [0.01, 0.7, 1.9, 2.1, 6, 20, 24.99, 25.01, 60, 400]) {
      const a = besselJY(nu, x), b = besselJY(nu + 1, x);
      expect((b.J * a.Y - a.J * b.Y) * (Math.PI * x) / 2).toBeCloseTo(1, 12);
    }
  });
  it('recurrence Y_{ν−1} + Y_{ν+1} = (2ν/x) Y_ν and derivative Y′_ν = Y_{ν−1} − (ν/x)Y_ν (DLMF 10.6.1, 10.6.2)', () => {
    for (const nu of [1, 1.5, 4, 9.25]) for (const x of [0.5, 3, 17, 40]) {
      const m = besselY(nu - 1, x), p = besselY(nu + 1, x), c = besselJY(nu, x), s = Math.abs(m) + Math.abs(p);
      expect(Math.abs(m + p - ((2 * nu) / x) * c.Y) / s).toBeLessThan(2e-14);
      expect(Math.abs(c.Yp - (m - (nu / x) * c.Y)) / s).toBeLessThan(2e-14);
    }
  });
  it('Y′₀ = −Y₁ (DLMF 10.6.3)', () => {
    for (const x of [0.2, 1.5, 3, 30]) expect(besselJY(0, x).Yp).toBeCloseTo(-besselY(1, x), 14);
  });
  it('half order: Y_{1/2}(x) = −√(2/(πx)) cos x (DLMF 10.16.1)', () => {
    for (const x of [1e-3, 0.4, 1.99, 2.01, 9, 24, 26, 300]) { const s = Math.sqrt(2 / (Math.PI * x)); expect(Math.abs(besselY(0.5, x) + s * Math.cos(x)) / s).toBeLessThan(2e-14 + 4e-16 * x); } // the phase of cos x carries an error of about x times the rounding unit
  });
  it('Bessel\'s equation x²Y″ + xY′ + (x² − ν²)Y = 0 (DLMF 10.2.1), by differentiating Y′ numerically', () => {
    for (const nu of [0, 0.5, 2.2]) for (const x of [0.8, 3, 12, 40]) {
      const h = 1e-5 * x, r = besselJY(nu, x), ypp = (besselJY(nu, x + h).Yp - besselJY(nu, x - h).Yp) / (2 * h);
      expect(Math.abs(x * x * ypp + x * r.Yp + (x * x - nu * nu) * r.Y) / (Math.abs(x * r.Yp) + Math.abs(x * x * r.Y) + Math.abs(nu * nu * r.Y))).toBeLessThan(1e-7); // the limit is the finite difference, not Y
    }
  });
  it('limiting forms as x → 0: Y₀ ~ (2/π)(ln(x/2) + γ) (DLMF 10.8.2) and Y_ν ~ −Γ(ν)(x/2)^{−ν}/π (DLMF 10.7.4)', () => {
    const EG = 0.5772156649015329;
    expect(besselY(0, 1e-8) / ((2 / Math.PI) * (Math.log(5e-9) + EG))).toBeCloseTo(1, 12);
    for (const nu of [0.5, 1, 2.5, 7]) expect(besselY(nu, 1e-6) / ((-gamma(nu) * (5e-7) ** -nu) / Math.PI)).toBeCloseTo(1, 9);
  });
  it('integer order is reached continuously: Y at ν = 10⁻⁹ matches Y₀ (no 0/0 from 10.2.3)', () => {
    for (const x of [0.1, 1, 1.99, 5, 20]) expect(Math.abs(besselY(1e-9, x) - besselY(0, x))).toBeLessThan(1e-8);
  });
  it('reports −∞ (not NaN) where Y overflows: Y₅₀(10⁻⁶) ≈ −2.2 × 10³⁷⁷', () => {
    const r = besselJY(50, 1e-6);
    expect(r.Y).toBe(-Infinity);
    expect(r.method).toContain('overflows');
  });
  it('Temme’s γ₁(0) is minus Euler’s constant and γ₂(0) = 1', () => {
    const t = temmeGammas(0);
    expect(t.g1).toBeCloseTo(-0.5772156649015329, 15);
    expect(t.g2).toBe(1);
    const u = temmeGammas(0.3);
    expect(u.gp * gamma(1.3)).toBeCloseTo(1, 14);
    expect(u.gm * gamma(0.7)).toBeCloseTo(1, 14);
  });
});

describe('annulus cross products (DLMF 10.21(x))', () => {
  it('zeros of J_n(x)Y_n(cx) − Y_n(x)J_n(cx) match mpmath to 1e-13', () => {
    for (const [n, c, zs] of Ycross.cross) {
      const z = crossZeros(n, c, zs.length);
      expect(z.length).toBe(zs.length);
      z.forEach((v, i) => expect(Math.abs(v / zs[i] - 1)).toBeLessThan(1e-13));
    }
  });
  it("zeros of J′_n(x)Y′_n(cx) − Y′_n(x)J′_n(cx) match mpmath to 1e-13, including the small first zero for n ≥ 1", () => {
    for (const [n, c, zs] of Ycross.crossSlope) {
      const z = crossZeros(n, c, zs.length, 'slope');
      expect(z.length).toBe(zs.length);
      z.forEach((v, i) => expect(Math.abs(v / zs[i] - 1)).toBeLessThan(1e-13));
    }
  });
  it('McMahon-type expansion 10.21.50–51 is close for thin walls and improves with m', () => {
    for (const [n, c, zs] of Ycross.cross) {
      const e1 = Math.abs(crossZeroAsymptotic(n, c, 1) / zs[0] - 1), e6 = Math.abs(crossZeroAsymptotic(n, c, 6) / zs[5] - 1);
      expect(e6).toBeLessThanOrEqual(e1 + 1e-15);
      if (c <= 2) expect(e1).toBeLessThan(2e-4);
    }
  });
  it('zero-slope expansion 10.21.52 is indexed from x = 0 for n = 0 and from the small first zero for n ≥ 1', () => {
    for (const [n, c, zs] of Ycross.crossSlope) {
      if (c > 2) continue;
      zs.forEach((z, i) => {
        if (n > 0 && i === 0) return; // m = 1 has α = 0: the expansion does not apply
        const m = n === 0 ? i + 2 : i + 1;
        expect(Math.abs(crossZeroAsymptotic(n, c, m, 'slope') / z - 1)).toBeLessThan(2e-3);
      });
    }
  });
  it('for a thin wall the zeros approach mπ/(c − 1): the wall behaves like a flat slab', () => {
    const z = crossZeros(0, 1.01, 3);
    z.forEach((v, i) => expect(v * 0.01 / ((i + 1) * Math.PI)).toBeCloseTo(1, 4));
  });
  it('TE₁₁ cut-off of a coaxial line: the usual estimate k_c ≈ 2/(a + b) is within 2.1 % for b/a ≤ 2.3 and within 3 % up to b/a = 10', () => {
    for (const [n, c, zs] of Ycross.crossSlope) {
      if (n !== 1) continue;
      const e = Math.abs(1 - (2 / (1 + c)) / zs[0]);
      expect(e).toBeLessThan(c <= 2.31 ? 0.021 : 0.03);
    }
  });
  it('the cross product changes sign at each zero (they are simple)', () => {
    const z = crossZeros(1, 2, 4);
    for (const v of z) expect(Math.sign(crossProduct(1, 2, v * (1 - 1e-6)))).toBe(-Math.sign(crossProduct(1, 2, v * (1 + 1e-6))));
  });
});

it('no gap between the edges (b/a = 1) gives no modes, instead of searching for ever', () => {
  expect(crossZeros(0, 1, 3)).toEqual([]);
});
