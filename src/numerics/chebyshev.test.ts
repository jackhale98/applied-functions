import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { chebCoefficients, chebExtrema, chebT, chebU, chebZeros, clenshaw, equispacedInterpolant, maxError } from './chebyshev';
import * as F from './filters';

const C = (ref as unknown as { chebyshev: { T: number[][]; U: number[][] } }).chebyshev;

describe('Chebyshev polynomials against 50-digit closed forms', () => {
  it('T_n within 4n² × 1.1e-16 absolute on [−1, 1] (n ≤ 1000) and 4e-15 relative outside it', () => {
    for (const [n, x, v] of C.T) {
      const got = chebT(n, x);
      if (Math.abs(x) <= 1) expect(Math.abs(got - v), `n=${n} x=${x}`).toBeLessThan(4 * Math.max(1, n * n) * 1.1e-16);
      else expect(Math.abs(got / v - 1), `n=${n} x=${x}`).toBeLessThan(4e-15 * Math.max(1, n));
    }
  });
  it('U_n within 4n² × 1.1e-16 relative to its size n + 1 on [−1, 1]', () => {
    for (const [n, x, v] of C.U) expect(Math.abs(chebU(n, x) - v) / (n + 1), `n=${n} x=${x}`).toBeLessThan(4 * Math.max(1, n * n) * 1.1e-16);
  });
  it('T_n(cos θ) = cos nθ (DLMF 18.5.1), |T_n| ≤ 1 on [−1, 1], zeros and extrema where stated', () => {
    for (const n of [3, 7, 20]) {
      for (const th of [0.1, 1, 2.5]) expect(chebT(n, Math.cos(th))).toBeCloseTo(Math.cos(n * th), 13);
      for (const z of chebZeros(n)) expect(Math.abs(chebT(n, z))).toBeLessThan(1e-14);
      chebExtrema(n).forEach((x, k) => expect(chebT(n, x)).toBeCloseTo(k % 2 ? -1 : 1, 13));
    }
  });
  it('outside [−1, 1] T_n grows like cosh(n arccosh x): T₅(1.5) = 61.5, T₅(3) = 3363', () => {
    expect(chebT(5, 1.5)).toBeCloseTo(61.5, 12); expect(chebT(5, 3)).toBeCloseTo(3363, 9); expect(chebT(5, -1.5)).toBeCloseTo(-61.5, 12);
    expect(chebT(4, 1.5)).toBeCloseTo(8 * 1.5 ** 4 - 8 * 1.5 ** 2 + 1, 12);
  });
  it('minimax: 2^{1−n}T_n has the smallest maximum (2^{1−n}) of all monic polynomials of degree n on [−1, 1]; xⁿ itself reaches 1', () => {
    for (const n of [3, 6, 10]) {
      const mono = (x: number) => chebT(n, x) / 2 ** (n - 1);
      expect(maxError(mono, () => 0)).toBeCloseTo(2 ** (1 - n), 12);
      // the monic polynomial through the equispaced roots does much worse
      const eq = (x: number) => Array.from({ length: n }, (_, k) => x - (-1 + (2 * k + 1) / n)).reduce((a, b) => a * b, 1);
      expect(maxError(eq, () => 0)).toBeGreaterThan(2 ** (1 - n));
    }
  });
});

describe('Chebyshev interpolation and Clenshaw', () => {
  it('Clenshaw (DLMF 3.11.15) sums Σ′ c_j T_j exactly as the direct sum does', () => {
    const c = [0.8, -0.3, 0.25, 0.1, -0.05];
    for (const x of [-0.9, 0.2, 0.7]) expect(clenshaw(c, x)).toBeCloseTo(c[0] / 2 + c.slice(1).reduce((s, v, j) => s + v * chebT(j + 1, x), 0), 15);
  });
  it('the interpolant at cos(kπ/n) reproduces polynomials of degree ≤ n exactly, and passes through its points', () => {
    const p = (x: number) => 3 * x ** 5 - x ** 3 + 0.5 * x - 2;
    const c = chebCoefficients(p, 5);
    expect(maxError(p, (x) => clenshaw(c, x))).toBeLessThan(1e-13);
    const c7 = chebCoefficients(Math.exp, 7);
    for (const x of chebExtrema(7)) expect(clenshaw(c7, x)).toBeCloseTo(Math.exp(x), 14);
  });
  it('Runge’s function: Chebyshev points converge (1.2e-7 at 81 points, 3.4e-4 at 41, like ρ^{−n}, ρ = 0.2 + √1.04), equispaced points diverge (59.8 at 21 points, 1.92 at 11)', () => {
    const f = (x: number) => 1 / (1 + 25 * x * x);
    const ce = (n: number) => maxError(f, (x) => clenshaw(chebCoefficients(f, n), x));
    expect(ce(80)).toBeGreaterThan(1.0e-7); expect(ce(80)).toBeLessThan(1.4e-7);
    expect(ce(20)).toBeCloseTo(0.0177, 3);
    expect(ce(40)).toBeGreaterThan(3.0e-4); expect(ce(40)).toBeLessThan(3.8e-4);
    expect(maxError(f, equispacedInterpolant(f, 20))).toBeCloseTo(59.8, 0);
    expect(maxError(f, equispacedInterpolant(f, 10))).toBeCloseTo(1.92, 1);
  });
});

describe('Butterworth and Chebyshev low-pass filters', () => {
  it('the poles reproduce the closed-form magnitude: |Π| from the poles = 1/√(1 + ε²T_n²) and 1/√(1 + ω^{2n}), for n = 1 … 9', () => {
    for (const kind of ['butterworth', 'chebyshev'] as const) for (const n of [1, 2, 3, 4, 5, 8, 9]) for (const R of [0.1, 0.5, 1, 3]) {
      const sp = { kind, n, rippleDb: R };
      for (const w of [0, 0.3, 0.8, 1, 1.3, 2, 5]) expect(F.magFromPoles(sp, w) / Math.sqrt(F.magSq(sp, w)), `${kind} n=${n} R=${R} w=${w}`).toBeCloseTo(1, 12);
    }
  });
  it('Chebyshev ripple: the passband swings between 0 and −R dB exactly n times; beyond the edge it falls faster than Butterworth', () => {
    const sp = { kind: 'chebyshev' as const, n: 5, rippleDb: 1 };
    const ws = Array.from({ length: 2001 }, (_, i) => i / 2000), g = ws.map((w) => F.gainDb(sp, w));
    expect(Math.min(...g)).toBeCloseTo(-1, 6); expect(Math.max(...g)).toBeCloseTo(0, 6);
    expect(F.gainDb(sp, 1)).toBeCloseTo(-1, 10);
    expect(F.gainDb(sp, 2)).toBeLessThan(F.gainDb({ kind: 'butterworth', n: 5, rippleDb: 1 }, 2) - 15);
  });
  it('minimum orders: 1 dB to 1 kHz, 40 dB from 3 kHz needs Butterworth 5 (4.81) or Chebyshev 4 (3.39); for a 10 kHz ADC (signal to 1 kHz, 40 dB at 5 kHz) 4 or 3', () => {
    expect(F.minOrder('butterworth', 1, 40, 3)).toBe(5); expect(F.minOrder('chebyshev', 1, 40, 3)).toBe(4);
    expect(F.minOrder('butterworth', 1, 40, 5)).toBe(4); expect(F.minOrder('chebyshev', 1, 40, 5)).toBe(3);
    // and the chosen orders really meet the spec (Butterworth scaled so its 1 dB point is at ω = 1)
    const k = F.butterworth3dB(5, 1);
    expect(F.gainDb({ kind: 'butterworth', n: 5, rippleDb: 1 }, 3 * k)).toBeLessThan(-40);
    expect(F.gainDb({ kind: 'chebyshev', n: 4, rippleDb: 1 }, 3)).toBeLessThan(-40);
  });
  it('stages: Butterworth order 4 has Q = 0.5412 and 1.3066; Chebyshev 1 dB order 4 has Q = 0.7845 and 3.5590 (filter-table values)', () => {
    const qb = F.stages({ kind: 'butterworth', n: 4, rippleDb: 0 }).map((s) => s.Q);
    expect(qb[0]).toBeCloseTo(0.5412, 4); expect(qb[1]).toBeCloseTo(1.3066, 4);
    const qc = F.stages({ kind: 'chebyshev', n: 4, rippleDb: 1 }).map((s) => s.Q);
    expect(qc[0]).toBeCloseTo(0.7845, 4); expect(qc[1]).toBeCloseTo(3.559, 3);
    expect(F.stages({ kind: 'butterworth', n: 5, rippleDb: 0 })[0].Q).toBeNaN(); // the real pole: a first-order section
  });
  it('unity-gain Sallen–Key: TI’s example (10 kΩ, 10 kΩ, 2.2 nF, 1.1 nF) is a 10.23 kHz Butterworth stage, and the design formulas invert the response', () => {
    const r = F.sallenKeyResponse(10e3, 10e3, 2.2e-9, 1.1e-9);
    expect(r.w0 / (2 * Math.PI)).toBeCloseTo(10230.9, 0); expect(r.Q).toBeCloseTo(Math.SQRT1_2, 12);
    const d = F.sallenKey(2 * Math.PI * 1500, 3.559, 10e3), back = F.sallenKeyResponse(10e3, 10e3, d.Cf, d.Cg);
    expect(back.w0 / (2 * Math.PI)).toBeCloseTo(1500, 8); expect(back.Q).toBeCloseTo(3.559, 10);
  });
  it('step response (RK4 on the cascade): a 2nd-order Butterworth overshoots 4.32 % (exact e^{−πζ/√(1−ζ²)}); Chebyshev 1 dB order 4 overshoots more than Butterworth order 4', () => {
    const peak = (sp: F.Spec) => Math.max(...F.stepResponse(sp, 40, 8000).y);
    expect(peak({ kind: 'butterworth', n: 2, rippleDb: 0 }) - 1).toBeCloseTo(0.043214, 5);
    expect(peak({ kind: 'chebyshev', n: 4, rippleDb: 1 }) / F.dcGain({ kind: 'chebyshev', n: 4, rippleDb: 1 })).toBeGreaterThan(peak({ kind: 'butterworth', n: 4, rippleDb: 0 }));
    const y = F.stepResponse({ kind: 'chebyshev', n: 3, rippleDb: 1 }, 60, 6000).y;
    expect(y[y.length - 1]).toBeCloseTo(1, 4); // odd order: DC gain 1
  });
});

describe('numbers quoted on the filter page', () => {
  const g = (k: F.Kind, n: number, w: number) => F.gainDb({ kind: k, n, rippleDb: 1 }, w / (k === 'butterworth' ? F.butterworth3dB(n, 1) : 1));
  const over = (k: F.Kind, n: number) => { const sp = { kind: k, n, rippleDb: 1 }; return Math.max(...F.stepResponse(sp, 60, 12000).y) / F.dcGain(sp) - 1; };
  it('gain at 2× and 5× the passband edge (1 dB at the edge for both types)', () => {
    expect(g('chebyshev', 4, 2)).toBeCloseTo(-33.87, 1);
    expect(g('butterworth', 4, 2)).toBeCloseTo(-18.28, 1);
    expect(g('chebyshev', 3, 5)).toBeCloseTo(-47.85, 1);
    expect(g('butterworth', 3, 5)).toBeCloseTo(-36.07, 1);
    expect(g('butterworth', 4, 5)).toBeCloseTo(-50.05, 1);
    expect(g('butterworth', 4, 1)).toBeCloseTo(-1, 9);
  });
  it('step overshoot agrees with a partial-fraction evaluation: Butterworth 4.32 % (n 2), 10.83 % (n 4); Chebyshev 1 dB 21.86 % (n 4)', () => {
    expect(over('butterworth', 2)).toBeCloseTo(0.043214, 5);
    expect(over('butterworth', 4)).toBeCloseTo(0.108302, 5);
    expect(over('chebyshev', 4)).toBeCloseTo(0.218572, 5);
    expect(over('chebyshev', 3)).toBeCloseTo(0.063642, 5);
  });
  it('anti-aliasing design, Chebyshev 1 dB order 3 at 1 kHz with R = 10 kΩ: pair 997 Hz Q 2.02 (64.4 nF, 3.96 nF); RC 494 Hz, 32.2 nF', () => {
    const st = F.stages({ kind: 'chebyshev', n: 3, rippleDb: 1 }), wp = 2 * Math.PI * 1000;
    const pair = st.find((s) => !Number.isNaN(s.Q))!, rc = st.find((s) => Number.isNaN(s.Q))!;
    expect(pair.w0 * 1000).toBeCloseTo(997.1, 1);
    expect(pair.Q).toBeCloseTo(2.0177, 3);
    const { Cf, Cg } = F.sallenKey(pair.w0 * wp, pair.Q, 1e4);
    expect(Cf * 1e9).toBeCloseTo(64.41, 1);
    expect(Cg * 1e9).toBeCloseTo(3.955, 2);
    expect(rc.w0 * 1000).toBeCloseTo(494.17, 1);
    expect(1e9 / (rc.w0 * wp * 1e4)).toBeCloseTo(32.21, 1);
  });
  it('presets: audio (0.1 dB, 60 dB at 2×) needs Chebyshev 8, Butterworth 13; load cell (1 dB, 40 dB at 3×) Butterworth 5, Chebyshev 4', () => {
    expect(F.minOrder('chebyshev', 0.1, 60, 2)).toBe(8);
    expect(F.minOrder('butterworth', 0.1, 60, 2)).toBe(13);
    expect(F.minOrder('butterworth', 1, 40, 3)).toBe(5);
    expect(F.minOrder('chebyshev', 1, 40, 3)).toBe(4);
  });
});
