import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import {
  besselJ, besselJ0Zeros, besselJHankel, besselJInfo, besselJPrime, besselJSeries, besselJZeros, gamma, mcmahonZero,
} from './special';
import { integrate01 } from './quadrature';

const maxAbs = (rows: number[][], f: (r: number[]) => number) => Math.max(...rows.map((r) => Math.abs(f(r) - r[r.length - 1])));

describe('Gamma (Lanczos)', () => {
  it('matches mpmath to 1e-14 relative', () => {
    for (const [z, g] of ref.gamma) expect(Math.abs(gamma(z) / g - 1)).toBeLessThan(1e-14);
  });
  it('satisfies Γ(z+1) = zΓ(z)', () => {
    for (const z of [0.3, 1.7, 4.2, 8.9]) expect(gamma(z + 1) / (z * gamma(z))).toBeCloseTo(1, 13);
  });
});

describe('Bessel J_ν(x) against mpmath (40 digits)', () => {
  it('values: max abs error < 2e-12 over the fixture grid', () => {
    const err = maxAbs(ref.J as number[][], ([nu, x]) => besselJ(nu, x));
    expect(err).toBeLessThan(2e-12);
  });
  it('derivatives: max abs error < 2e-12', () => {
    // J′_ν needs J_{ν+1}, so the derivative domain is ν ≤ NU_MAX − 1.
    const err = maxAbs((ref.Jp as number[][]).filter(([nu]) => nu <= 10), ([nu, x]) => besselJPrime(nu, x));
    expect(err).toBeLessThan(2e-12);
  });
  it('power-series region (x ≤ 12): max abs error < 7e-13, as the page table says', () => {
    const err = maxAbs((ref.J as number[][]).filter(([, x]) => x <= 12), ([nu, x]) => besselJ(nu, x));
    expect(err).toBeLessThan(7e-13);
  });
  it('reports the algorithm used in each region', () => {
    expect(besselJInfo(2, 0).method).toBe('limit');
    expect(besselJInfo(2, 5).method).toBe('power series');
    expect(besselJInfo(0.5, 20).method).toBe('Hankel expansion');
    expect(besselJInfo(3.5, 20).method).toBe('Hankel + recurrence');
    expect(Number.isNaN(besselJInfo(-1, 2).value)).toBe(true);
  });
});

describe('Bessel identities (independent of the fixtures)', () => {
  it('recurrence J_{ν−1} + J_{ν+1} = (2ν/x) J_ν  (DLMF 10.6.1)', () => {
    for (const nu of [1, 1.5, 3, 7.25]) for (const x of [0.5, 3, 11.9, 12.1, 40]) {
      const r = besselJ(nu - 1, x) + besselJ(nu + 1, x) - ((2 * nu) / x) * besselJ(nu, x);
      expect(Math.abs(r)).toBeLessThan(5e-12);
    }
  });
  it('series and Hankel branches agree where both are accurate', () => {
    for (const nu of [0, 0.3, 1, 1.8]) for (const x of [12, 14, 16]) {
      expect(Math.abs(besselJSeries(nu, x).value - besselJHankel(nu, x).value)).toBeLessThan(1e-10);
    }
  });
  it('|J_ν(x)| ≤ 1 for ν ≥ 0 (DLMF 10.14.1)', () => {
    for (let nu = 0; nu <= 10; nu += 0.5) for (let x = 0; x <= 60; x += 0.13) expect(Math.abs(besselJ(nu, x))).toBeLessThanOrEqual(1 + 1e-14);
  });
  it('small-x limiting form (DLMF 10.7.3)', () => {
    for (const nu of [0, 0.5, 2, 6]) {
      const x = 1e-4;
      expect(besselJ(nu, x) / ((x / 2) ** nu / gamma(nu + 1))).toBeCloseTo(1, 7);
    }
  });
  it('orthogonality ∫ t J_ν(j_ℓ t) J_ν(j_m t) dt = ½ J′_ν(j_ℓ)² δ (DLMF 10.22.37)', () => {
    for (const nu of [0, 1, 2.5]) {
      const z = besselJZeros(nu, 4);
      for (let l = 0; l < 4; l++) for (let m = 0; m < 4; m++) {
        const I = integrate01((t) => t * besselJ(nu, z[l] * t) * besselJ(nu, z[m] * t), 96);
        const want = l === m ? 0.5 * besselJPrime(nu, z[l]) ** 2 : 0;
        expect(Math.abs(I - want)).toBeLessThan(1e-12);
      }
    }
  });
});

describe('Zeros j_{ν,m}', () => {
  it('match mpmath to 1e-12', () => {
    for (const [nu, zs] of ref.zeros as [number, number[]][]) {
      const got = besselJZeros(nu, zs.length);
      zs.forEach((z, i) => expect(Math.abs(got[i] - z)).toBeLessThan(1e-12));
    }
  });
  it('J0 zeros up to m = 2000 to 1e-14 relative', () => {
    const z = besselJ0Zeros(2000);
    for (const [m, v] of ref.j0zeros) expect(Math.abs(z[m - 1] / v - 1)).toBeLessThan(1e-14);
  });
  it('interlace: j_{ν,m} < j_{ν+1,m} < j_{ν,m+1} (DLMF 10.21.2)', () => {
    for (const nu of [0, 1.5, 4]) {
      const a = besselJZeros(nu, 6), b = besselJZeros(nu + 1, 5);
      for (let m = 0; m < 5; m++) { expect(a[m]).toBeLessThan(b[m]); expect(b[m]).toBeLessThan(a[m + 1]); }
    }
  });
  it('McMahon starting values for J₀ zeros are within 0.1 % of the zero Newton then finds, for m = 1 … 200', () => {
    const z = besselJ0Zeros(200);
    for (let m = 1; m <= 200; m++) expect(Math.abs(mcmahonZero(0, m) / z[m - 1] - 1)).toBeLessThan(1e-3);
  });
  it('McMahon error shrinks as m grows (asymptotic in m)', () => {
    const z = besselJZeros(3, 20);
    expect(Math.abs(mcmahonZero(3, 20) - z[19])).toBeLessThan(Math.abs(mcmahonZero(3, 1) - z[0]) / 100);
  });
});
