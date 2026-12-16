import { describe, expect, it } from 'vitest';
import { GIBBS_LIMIT, squareWavePartial, squareWavePeak } from './series';
import { integrate01 } from './quadrature';
import { theta } from './conduction';

describe('Fourier series claims used in content', () => {
  it('(2/π) Si(π) = 1.1789797… (Gibbs constant), computed by quadrature', () => {
    const si = Math.PI * integrate01((u) => (u === 0 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u)), 64);
    expect((2 / Math.PI) * si).toBeCloseTo(GIBBS_LIMIT, 12);
  });
  it('square-wave partial-sum peak approaches the Gibbs limit, near x = π/(2n)', () => {
    for (const n of [50, 200]) {
      const p = squareWavePeak(n);
      expect(p.value).toBeGreaterThan(1.17);
      expect(Math.abs(p.value - GIBBS_LIMIT)).toBeLessThan(2e-3);
      expect(p.x / (Math.PI / (2 * n))).toBeCloseTo(1, 1);
    }
  });
  it('partial sums converge to the midpoint at the jump and to ±1 away from it', () => {
    expect(squareWavePartial(0, 100)).toBe(0);
    expect(squareWavePartial(1, 2000)).toBeCloseTo(1, 3);
  });
  it('plane-wall series at t = 0 overshoots to about 1.18 near the surface (content claim)', () => {
    const N = 300;
    let peak = 0;
    for (let i = 0; i <= 4000; i++) peak = Math.max(peak, theta('slab', 0.95 + (0.05 * i) / 4000, 0, N));
    expect(Math.abs(peak - GIBBS_LIMIT)).toBeLessThan(3e-3);
  });
});

// ---- claims on the Fourier series, heat equation and separation of variables pages ----
import { gaussIntegrate } from './legendre';
import { modes, shape } from './conduction';
import { besselJ } from './special';

/** ∫_a^b f by composite Gauss–Legendre (pieces × 20 points). */
const quad = (f: (x: number) => number, a: number, b: number, pieces = 200) => {
  let s = 0; const h = (b - a) / pieces;
  for (let i = 0; i < pieces; i++) s += gaussIntegrate(f, a + i * h, a + (i + 1) * h, 20);
  return s;
};

describe('Fourier series page: coefficients, Parseval, decay', () => {
  it('coefficients of f = x on (−π, π) by quadrature of DLMF 1.8.2: b_n = 2(−1)^{n+1}/n, a_n = 0', () => {
    for (const n of [1, 2, 5, 17]) {
      expect(quad((x) => x * Math.sin(n * x), -Math.PI, Math.PI) / Math.PI).toBeCloseTo((2 * (n % 2 ? 1 : -1)) / n, 12);
      expect(quad((x) => x * Math.cos(n * x), -Math.PI, Math.PI) / Math.PI).toBeCloseTo(0, 12);
    }
  });
  it('Parseval (DLMF 1.8.5) for f = x: (1/π)∫x² = 2π²/3 equals Σ b_n² = Σ 4/n²', () => {
    let s = 0; for (let n = 1; n <= 2e6; n++) s += 4 / (n * n);
    expect(quad((x) => x * x, -Math.PI, Math.PI) / Math.PI).toBeCloseTo((2 * Math.PI * Math.PI) / 3, 12);
    expect(s).toBeCloseTo((2 * Math.PI * Math.PI) / 3, 5); // tail ≈ 4/N = 2e-6
  });
  it('decay: a jump (square wave) gives |b_n| ∝ 1/n; a corner (triangle wave) gives |a_n| ∝ 1/n²', () => {
    const sq = (n: number) => Math.abs(quad((x) => Math.sign(x) * Math.sin(n * x), -Math.PI, Math.PI) / Math.PI);
    const tri = (n: number) => Math.abs(quad((x) => Math.abs(x) * Math.cos(n * x), -Math.PI, Math.PI) / Math.PI);
    expect(sq(41) * 41).toBeCloseTo(4 / Math.PI, 10); expect(sq(401) * 401).toBeCloseTo(4 / Math.PI, 7);
    expect(tri(41) * 41 * 41).toBeCloseTo(4 / Math.PI, 9); expect(tri(401) * 401 * 401).toBeCloseTo(4 / Math.PI, 5);
  });
});

describe('separation of variables page: the plane-wall and cylinder worked examples', () => {
  it('plane wall: λ_n = (n − ½)π satisfy cos λ = 0; the modes are orthogonal on [0, 1]; projecting θ = 1 gives c_n = 2(−1)^{n+1}/λ_n', () => {
    const m = modes('slab');
    for (let i = 0; i < 6; i++) {
      const l = m.lam[i];
      expect(Math.cos(l)).toBeCloseTo(0, 14);
      const proj = quad((x) => Math.cos(l * x), 0, 1, 20) / quad((x) => Math.cos(l * x) ** 2, 0, 1, 20);
      expect(proj).toBeCloseTo(m.c[i], 13);
      for (let j = 0; j < i; j++) expect(quad((x) => Math.cos(l * x) * Math.cos(m.lam[j] * x), 0, 1, 20)).toBeCloseTo(0, 13);
    }
  });
  it('cylinder: the J₀ modes are orthogonal with weight r, and the projection of 1 is 2/(λ J₁(λ))', () => {
    const m = modes('cylinder');
    for (let i = 0; i < 5; i++) {
      const l = m.lam[i];
      const proj = quad((r) => r * shape('cylinder', l * r), 0, 1, 40) / quad((r) => r * shape('cylinder', l * r) ** 2, 0, 1, 40);
      expect(proj).toBeCloseTo(m.c[i], 11);
      expect(proj).toBeCloseTo(2 / (l * besselJ(1, l)), 11);
      for (let j = 0; j < i; j++) expect(quad((r) => r * shape('cylinder', l * r) * shape('cylinder', m.lam[j] * r), 0, 1, 40)).toBeCloseTo(0, 12);
    }
  });
});
