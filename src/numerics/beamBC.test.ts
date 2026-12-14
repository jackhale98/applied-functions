import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { asymptote, beamMode, beamRoots, bcMatrix, ENDS, freqFn, modeCoeffs, rigidModes, type End } from './beamBC';
import { cantileverRoots, modeShape } from './beam';
import { feBeam } from './__testutils__/feBeam';
import { gaussLegendre01 } from './quadrature';

const rel = (a: number, b: number) => Math.abs(a / b - 1);
const BC = ref.beam_bc as Record<string, number[]>;
const PAIRS: [End, End][] = [];
for (const L of ENDS) for (const R of ENDS) if (ENDS.indexOf(R) >= ENDS.indexOf(L)) PAIRS.push([L, R]);

describe('beam frequencies for every pair of end conditions', () => {
  it('match 60-digit bisection of the classical equations (mpmath) to 1e-14: CC and FF share cos λ cosh λ = 1; CP and PF share tan λ = tanh λ', () => {
    const cases: [End, End, string][] = [['clamped', 'clamped', 'clamped-clamped'], ['free', 'free', 'clamped-clamped'], ['clamped', 'pinned', 'clamped-pinned'], ['pinned', 'free', 'clamped-pinned']];
    for (const [l, r, key] of cases) {
      const got = beamRoots(l, r, BC[key].length);
      BC[key].forEach((v, i) => expect(rel(got[i], v), `${l}-${r} n=${i + 1}`).toBeLessThan(1e-14));
    }
  });
  it('pinned–pinned roots are nπ to 1e-15', () => {
    beamRoots('pinned', 'pinned', 40).forEach((v, i) => expect(rel(v, (i + 1) * Math.PI)).toBeLessThan(1e-15));
  });
  it('clamped–free agrees with the cantilever solver to 1e-14 for 60 modes, mode shapes too', () => {
    const a = beamRoots('clamped', 'free', 60), b = cantileverRoots(60);
    for (let i = 0; i < 60; i++) expect(rel(a[i], b[i])).toBeLessThan(1e-14);
    for (const n of [1, 5, 30]) {
      const m = beamMode('clamped', 'free', a[n - 1]), sgn = Math.sign(m(1) * modeShape(b[n - 1], 1));
      for (let xi = 0; xi <= 1.0001; xi += 0.05) expect(Math.abs(m(xi) - sgn * modeShape(b[n - 1], xi)), `n=${n} ξ=${xi}`).toBeLessThan(1e-11);
    }
  });
  it('agree with an independent finite-element model (60 Hermite elements) to 1e-6 for the first three elastic modes, all six pairs', () => {
    for (const [l, r] of PAIRS) {
      const fe = feBeam(60, l, r), got = beamRoots(l, r, 3);
      for (let i = 0; i < 3; i++) expect(rel(fe[i], got[i]), `${l}-${r} n=${i + 1}`).toBeLessThan(1e-6);
    }
  });
  it('exactly one root in each bracket around the asymptotes (asymptote ± π/2), checked by a dense scan', () => {
    for (const [l, r] of PAIRS) {
      const f = freqFn(l, r), roots = beamRoots(l, r, 12);
      for (let n = 1; n <= 12; n++) {
        const g = asymptote(l, r, n), N = 4000; let changes = 0, prev = f(g - Math.PI / 2 + 1e-9);
        for (let k = 1; k <= N; k++) { const v = f(g - Math.PI / 2 + 1e-9 + (k * (Math.PI - 2e-9)) / N); if (v * prev < 0) changes++; prev = v; }
        expect(changes, `${l}-${r} n=${n}`).toBe(1);
        expect(Math.abs(roots[n - 1] - g)).toBeLessThan(Math.PI / 2);
      }
    }
  });
  it('approach the asymptotes exponentially: the gap is below 1e-12 by mode 12', () => {
    for (const [l, r] of PAIRS) { const x = beamRoots(l, r, 12); expect(Math.abs(x[11] - asymptote(l, r, 12)), `${l}-${r}`).toBeLessThan(1e-12); }
  });
  it('the boundary matrix stays O(1) for mode 300 (no overflow), and its determinant changes sign at the root', () => {
    const l = beamRoots('clamped', 'clamped', 300)[299];
    for (const row of bcMatrix('clamped', 'clamped', l)) for (const v of row) expect(Math.abs(v)).toBeLessThanOrEqual(1);
    const f = freqFn('clamped', 'clamped');
    expect(f(l - 1e-9) * f(l + 1e-9)).toBeLessThan(0);
  });
  it('rigid-body modes: free–free has two, pinned–free one, others none', () => {
    expect(rigidModes('free', 'free')).toBe(2); expect(rigidModes('pinned', 'free')).toBe(1); expect(rigidModes('free', 'pinned')).toBe(1);
    expect(rigidModes('clamped', 'free')).toBe(0); expect(rigidModes('clamped', 'clamped')).toBe(0);
  });
});

describe('frequency ratios quoted on the page', () => {
  const cf = beamRoots('clamped', 'free', 1)[0] ** 2;
  it('first-mode frequency relative to a cantilever: SS 2.81, CP 4.39, CC 6.36', () => {
    expect(beamRoots('pinned', 'pinned', 1)[0] ** 2 / cf).toBeCloseTo(2.81, 2);
    expect(beamRoots('clamped', 'pinned', 1)[0] ** 2 / cf).toBeCloseTo(4.39, 2);
    expect(beamRoots('clamped', 'clamped', 1)[0] ** 2 / cf).toBeCloseTo(6.36, 2);
  });
  it('higher modes: SS f₂/f₁ = 4 exactly; CC f₂/f₁ ≈ 2.76', () => {
    const ss = beamRoots('pinned', 'pinned', 2), cc = beamRoots('clamped', 'clamped', 2);
    expect((ss[1] / ss[0]) ** 2).toBeCloseTo(4, 12);
    expect((cc[1] / cc[0]) ** 2).toBeCloseTo(2.76, 2);
  });
});

describe('mode shapes', () => {
  const GL = gaussLegendre01(20);
  const integ = (f: (x: number) => number) => { let s = 0; const P = 200; for (let p = 0; p < P; p++) for (let i = 0; i < GL.x.length; i++) s += GL.w[i] * f((p + GL.x[i]) / P); return s / P; };
  it('satisfy the end conditions (residual below 1e-12 relative to the largest coefficient)', () => {
    for (const [l, r] of PAIRS) for (const n of [1, 4, 25]) {
      const lam = beamRoots(l, r, n)[n - 1], v = modeCoeffs(l, r, lam), m = bcMatrix(l, r, lam);
      for (const row of m) expect(Math.abs(row.reduce((s, a, j) => s + a * v[j], 0)), `${l}-${r} n=${n}`).toBeLessThan(1e-12);
    }
  });
  it('are orthonormal: ∫φₘφₙ dξ = δₘₙ to 1e-10', () => {
    for (const [l, r] of PAIRS) {
      const x = beamRoots(l, r, 5), m = Array.from(x, (lam) => beamMode(l, r, lam));
      for (let i = 0; i < 5; i++) for (let j = i; j < 5; j++) expect(Math.abs(integ((t) => m[i](t) * m[j](t)) - (i === j ? 1 : 0)), `${l}-${r} ${i}${j}`).toBeLessThan(1e-10);
    }
  });
  it('pinned–pinned shapes are √2 sin nπξ', () => {
    const x = beamRoots('pinned', 'pinned', 6);
    for (let n = 1; n <= 6; n++) { const m = beamMode('pinned', 'pinned', x[n - 1]); for (let xi = 0; xi <= 1; xi += 0.1) expect(Math.abs(Math.abs(m(xi)) - Math.SQRT2 * Math.abs(Math.sin(n * Math.PI * xi)))).toBeLessThan(1e-12); }
  });
  it('mode n has n − 1 interior nodes (pinned–pinned, clamped–clamped, clamped–free)', () => {
    for (const [l, r] of [['pinned', 'pinned'], ['clamped', 'clamped'], ['clamped', 'free']] as [End, End][]) {
      const x = beamRoots(l, r, 8);
      for (let n = 1; n <= 8; n++) {
        const m = beamMode(l, r, x[n - 1]); let c = 0, prev = m(0.002);
        for (let k = 2; k <= 499; k++) { const v = m(k / 500); if (v * prev < 0) c++; prev = v; }
        expect(c, `${l}-${r} n=${n}`).toBe(n - 1);
      }
    }
  });
  it('free–free elastic modes have zero net momentum and moment: ∫φ dξ = ∫ξφ dξ = 0 (orthogonal to the rigid-body modes)', () => {
    const x = beamRoots('free', 'free', 4);
    for (const lam of x) { const m = beamMode('free', 'free', lam); expect(Math.abs(integ(m))).toBeLessThan(1e-10); expect(Math.abs(integ((t) => t * m(t)))).toBeLessThan(1e-10); }
  });
});

describe('audit corrections', () => {
  const nodes = (l: End, r: End, n: number) => {
    const lam = beamRoots(l, r, n)[n - 1], m = beamMode(l, r, lam), o = 0.000377; let c = 0, prev = m(0.001 + o);
    for (let k = 2; k <= 998; k++) { const v = m(k / 1000 + o); /* offset: no sample lands exactly on a symmetric node */ if (v * prev < 0) c++; prev = v; }
    return c;
  };
  it('elastic mode n has n − 1 interior nodes with no rigid-body mode, n for pinned–free and n + 1 for free–free', () => {
    for (let n = 1; n <= 4; n++) {
      expect(nodes('clamped', 'pinned', n)).toBe(n - 1);
      expect(nodes('pinned', 'free', n), `PF n=${n}`).toBe(n);
      expect(nodes('free', 'free', n), `FF n=${n}`).toBe(n + 1);
    }
  });
  it('as λ → 0, det M → 0 for every pair except clamped–free, where it tends to 8', () => {
    for (const [l, r] of PAIRS) {
      const v = freqFn(l, r)(1e-6);
      if (l === 'clamped' && r === 'free') expect(Math.abs(v)).toBeCloseTo(8, 4); else expect(Math.abs(v)).toBeLessThan(1e-4);
    }
  });
  it('the gap to the asymptote shrinks like e^{−λ} (2e^{−λ} for CF, CC) but like e^{−2λ} for clamped–pinned', () => {
    const cp = beamRoots('clamped', 'pinned', 3), cc = beamRoots('clamped', 'clamped', 3);
    for (let n = 1; n <= 3; n++) {
      expect(Math.abs(cp[n - 1] - asymptote('clamped', 'pinned', n)) / Math.exp(-2 * cp[n - 1])).toBeGreaterThan(0.5);
      expect(Math.abs(cp[n - 1] - asymptote('clamped', 'pinned', n)) / Math.exp(-2 * cp[n - 1])).toBeLessThan(2);
      expect(Math.abs(cc[n - 1] - asymptote('clamped', 'clamped', n)) / (2 * Math.exp(-cc[n - 1]))).toBeGreaterThan(0.5);
      expect(Math.abs(cc[n - 1] - asymptote('clamped', 'clamped', n)) / (2 * Math.exp(-cc[n - 1]))).toBeLessThan(2);
    }
  });
});
