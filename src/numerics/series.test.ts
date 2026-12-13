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
