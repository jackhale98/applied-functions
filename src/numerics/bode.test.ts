import { describe, expect, it } from 'vitest';
import * as B from './bode';

describe('Bode: servo loop margins', () => {
  const base = { tm: 0.1, te: 0.01 };
  it('phase is exactly −180° at ω_pc = 1/√(τₘτₑ) and |L| there is 1/GM; |L(ω_gc)| = 1', () => {
    for (const K of [2, 5, 10, 20, 100]) {
      const sv = { K, ...base }, m = B.servoMargins(sv);
      expect(B.servoL(sv, m.wpc).phase).toBeCloseTo(-180, 10);
      expect(B.servoL(sv, m.wpc).mag * m.gm).toBeCloseTo(1, 12);
      expect(B.servoL(sv, m.wgc).mag).toBeCloseTo(1, 10);
    }
  });
  it('the closed loop is stable exactly while the gain margin exceeds 1 (Routh–Hurwitz), K < 110 1/s here', () => {
    expect(B.servoStable({ K: 109.9, ...base })).toBe(true); expect(B.servoStable({ K: 110.1, ...base })).toBe(false);
    expect(B.servoMargins({ K: 110, ...base }).gm).toBeCloseTo(1, 12);
    const r = B.servoStep({ K: 120, ...base }, 5, 20000); expect(Math.max(...r.y.map(Math.abs))).toBeGreaterThan(5);
  });
  it('the step response matches the closed loop: settles to 1 (type-1 loop, no steady error)', () => {
    const r = B.servoStep({ K: 10, ...base }, 5, 20000);
    expect(r.y[r.y.length - 1]).toBeCloseTo(1, 6);
  });
  it('page numbers: K = 5, 10, 20 give phase margins 62.9°, 47.4°, 31.7° and overshoots 5.85 %, 20.6 %, 39.4 %; gain margins 26.8, 20.8, 14.8 dB', () => {
    const rows: [number, number, number, number][] = [[5, 62.95, 0.0585, 26.85], [10, 47.40, 0.2060, 20.83], [20, 31.71, 0.3942, 14.81]];
    for (const [K, pm, os, gm] of rows) {
      const sv = { K, ...base }, m = B.servoMargins(sv), r = B.servoStep(sv, 5, 50000);
      expect(m.pm).toBeCloseTo(pm, 1); expect(m.gmDb).toBeCloseTo(gm, 1); expect(Math.max(...r.y) - 1).toBeCloseTo(os, 3);
    }
  });
  it('the asymptotes meet the exact curve within 3.02 dB at each corner (two equal-weight errors: 3.01 dB and 0.04 dB here)', () => {
    const sv = { K: 10, ...base };
    const err = (w: number) => B.servoAsymptoteDb(sv, w) - 20 * Math.log10(B.servoL(sv, w).mag);
    expect(err(10)).toBeCloseTo(10 * Math.log10(2) + 10 * Math.log10(1.01), 10);
  });
});

describe('Bode: second-order resonance', () => {
  it('peak M_r = 1/(2ζ√(1−ζ²)) at ω_r = ω_n√(1 − 2ζ²), found again by a fine search; no peak for ζ ≥ 1/√2', () => {
    for (const z of [0.02, 0.05, 0.3, 0.6]) {
      const pk = B.resonancePeak(1, z)!;
      let best = 0, wb = 0; for (let i = 0; i <= 200000; i++) { const w = 0.5 + i / 200000; const m = B.resonance(1, z, w).mag; if (m > best) { best = m; wb = w; } }
      expect(pk.Mr / best).toBeCloseTo(1, 8); expect(pk.wr).toBeCloseTo(wb, 4);
    }
    expect(B.resonancePeak(1, 0.71)).toBeNull();
    expect(B.resonance(3, 0.2, 3).phase).toBeCloseTo(-90, 12);
  });
  it('page numbers: ζ = 0.05 peaks at 10.01× (20.0 dB) just below ω_n; ζ = 0.3 at 1.747×', () => {
    expect(B.resonancePeak(1, 0.05)!.Mr).toBeCloseTo(10.0125, 4);
    expect(B.resonancePeak(1, 0.3)!.Mr).toBeCloseTo(1.7471, 4);
  });
});

describe('stiff servo', () => {
  it('a fast electrical pole does not blow the simulation up: K = 0.5, τm = 0.1 s, τe = 0.5 ms settles at 1 without overshoot', () => {
    const y = B.servoStep({ K: 0.5, tm: 0.1, te: 0.0005 }, 20, 4000).y;
    expect(Math.max(...y)).toBeLessThan(1.0001); expect(y[4000]).toBeGreaterThan(0.9999);
  });
  it('an unstable loop stays finite', () => {
    const y = B.servoStep({ K: 5000, tm: 0.1, te: 0.01 }, 60, 1000).y;
    expect(y.every(Number.isFinite)).toBe(true); expect(Math.max(...y.map(Math.abs))).toBeGreaterThan(5);
  });
});
