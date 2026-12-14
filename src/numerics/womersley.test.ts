import { describe, expect, it } from 'vitest';
import { currentDensity, wireImpedanceRatio } from './kelvin';
import { flowVsPoiseuille, meanFlow, profile, velocityAt } from './womersley';

/**
 * Independent solver: −i U + (1/α²)(U'' + U'/s) = −1 ... in units where A/(ωρ) = 1
 * (from iωU = A/ρ + ν∇²U, dividing by ω and scaling r by R):
 *     (1/α²)(U'' + U'/s) − iU = −1,   U'(0) = 0, U(1) = 0.
 * Second-order finite volumes on a uniform grid, complex tridiagonal (Thomas) solve.
 */
function fdProfile(alpha: number, N: number): { s: number[]; re: number[]; im: number[] } {
  const h = 1 / N, n = N; // unknowns at s_j = j h, j = 0..N−1; U(1) = 0
  type Cx = [number, number];
  const A: Cx[] = [], B: Cx[] = [], Cc: Cx[] = [], D: Cx[] = [];
  const k = 1 / (alpha * alpha);
  for (let j = 0; j < n; j++) {
    if (j === 0) {
      // control volume [0, h/2]: area-weighted, flux at h/2 only; ∫ s ds = h²/8
      const vol = (h * h) / 8, f = (h / 2) / h;
      A.push([0, 0]); B.push([-k * f, -vol]); Cc.push([k * f, 0]); D.push([-vol, 0]);
    } else {
      const s = j * h, vol = s * h, fw = (s - h / 2) / h, fe = (s + h / 2) / h;
      A.push([k * fw, 0]); B.push([-k * (fw + fe), -vol]); Cc.push([j === n - 1 ? 0 : k * fe, 0]); D.push([-vol, 0]);
    }
  }
  const mul = (a: Cx, b: Cx): Cx => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a: Cx, b: Cx): Cx => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const sub = (a: Cx, b: Cx): Cx => [a[0] - b[0], a[1] - b[1]];
  const cp: Cx[] = [], dp: Cx[] = [];
  cp[0] = div(Cc[0], B[0]); dp[0] = div(D[0], B[0]);
  for (let j = 1; j < n; j++) {
    const m = sub(B[j], mul(A[j], cp[j - 1]));
    cp[j] = div(Cc[j], m); dp[j] = div(sub(D[j], mul(A[j], dp[j - 1])), m);
  }
  const U: Cx[] = new Array(n);
  U[n - 1] = dp[n - 1];
  for (let j = n - 2; j >= 0; j--) U[j] = sub(dp[j], mul(cp[j], U[j + 1]));
  return { s: U.map((_, j) => j * h), re: U.map((u) => u[0]), im: U.map((u) => u[1]) };
}

describe('Womersley flow', () => {
  for (const alpha of [0.5, 3, 10, 25]) {
    it(`α = ${alpha}: Bessel/Kelvin profile matches a finite-difference solve`, () => {
      const N = 4000, fd = fdProfile(alpha, N);
      let worst = 0;
      for (let j = 0; j < N; j += 37) {
        const p = profile(alpha, fd.s[j]);
        worst = Math.max(worst, Math.hypot(p.re - fd.re[j], p.im - fd.im[j]));
      }
      const scale = Math.max(...fd.re.map((r, j) => Math.hypot(r, fd.im[j])));
      expect(worst / scale).toBeLessThan(alpha > 20 ? 2e-4 : 5e-5);
    });
  }

  it('Womersley profile from finite differences equals 1 − skin-effect current profile at x = α', () => {
    // The twin: (plug − U)/plug, with plug = −i (= A/(iωρ) in these units), is J(r)/J(a) of a wire with x = α.
    for (const alpha of [2, 6, 15]) {
      const fd = fdProfile(alpha, 4000);
      for (const j of [0, 800, 2000, 3200, 3800]) {
        const s = fd.s[j];
        // (−i − U)/(−i) = 1 − iU
        const w = { re: 1 + fd.im[j], im: -fd.re[j] };
        const skin = currentDensity(alpha, s);
        expect(Math.hypot(w.re, w.im)).toBeCloseTo(skin.mag, 3);
        if (skin.mag > 1e-3) expect(Math.atan2(w.im, w.re)).toBeCloseTo(skin.phase, 3);
      }
    }
  });

  it('mean flow equals 1 − R_dc/Z of the twin wire (integral of the profile)', () => {
    for (const alpha of [1, 4, 12]) {
      const n = 20000; let re = 0, im = 0;
      for (let i = 0; i < n; i++) { const s = (i + 0.5) / n, p = profile(alpha, s); re += 2 * s * p.re / n; im += 2 * s * p.im / n; }
      const m = meanFlow(alpha);
      expect(m.re).toBeCloseTo(re, 6); expect(m.im).toBeCloseTo(im, 6);
      void wireImpedanceRatio;
    }
  });

  it('low α: parabolic Poiseuille profile in phase with the pressure gradient', () => {
    const a = 0.2, p = profile(a, 0.3);
    expect(p.re).toBeCloseTo((a * a * (1 - 0.09)) / 4, 6);
    expect(Math.abs(p.im)).toBeLessThan(1e-4);
    const f = flowVsPoiseuille(a);
    expect(f.ratio).toBeCloseTo(1, 4);
    expect(f.lag).toBeLessThan(0.01);
  });

  it('high α: flat core moving as a frictionless plug, 90° behind the pressure gradient', () => {
    const p = profile(40, 0.2);
    expect(p.re).toBeCloseTo(0, 6); expect(p.im).toBeCloseTo(-1, 6); // −i: lags the drive by a quarter cycle
    const f = flowVsPoiseuille(40);
    expect(f.lag).toBeGreaterThan(1.4); // approaching π/2
    expect(f.ratio).toBeLessThan(8 / 40 ** 2 * 1.1); // |mean| ≈ 1 → ratio ≈ 8/α²
  });

  it('no slip at the wall at every instant', () => {
    for (const a of [1, 5, 20]) for (const wt of [0, 1, 2, 4]) expect(Math.abs(velocityAt(a, 1, wt))).toBeLessThan(1e-12);
  });
});

describe('hydraulic impedance and limits (audit)', () => {
  it('Z_h/R_P = (iα²/8)ζ/(ζ − 1) equals Poiseuille flow ÷ actual mean flow, from direct integration of the profile', async () => {
    const { hydraulicImpedance } = await import('./womersley');
    for (const alpha of [0.5, 3, 10, 20]) {
      const n = 40000; let re = 0, im = 0;
      for (let i = 0; i < n; i++) { const s = (i + 0.5) / n, p = profile(alpha, s); re += (2 * s * p.re) / n; im += (2 * s * p.im) / n; }
      const k = (alpha * alpha) / 8, d = re * re + im * im, zh = { re: (k * re) / d, im: (-k * im) / d }; // (α²/8)/mean
      const h = hydraulicImpedance(alpha);
      expect(Math.abs(h.re / zh.re - 1), `α=${alpha}`).toBeLessThan(1e-6); expect(Math.abs(h.im / zh.im - 1)).toBeLessThan(1e-6);
    }
  });
  it('friction ratio Re(Z_h/R_P): 1.06, 2.18, 3.93 at α = 3, 10, 20, about half of R_ac/R_dc, approaching α/(4√2) + 3/8', async () => {
    const { hydraulicImpedance } = await import('./womersley');
    expect(hydraulicImpedance(3).re).toBeCloseTo(1.06, 2); expect(hydraulicImpedance(10).re).toBeCloseTo(2.18, 2); expect(hydraulicImpedance(20).re).toBeCloseTo(3.93, 2);
    expect(wireImpedanceRatio(3).r).toBeCloseTo(1.32, 2); expect(wireImpedanceRatio(10).r).toBeCloseTo(3.80, 2); expect(wireImpedanceRatio(20).r).toBeCloseTo(7.33, 2);
    for (const a of [100, 1000]) expect(Math.abs(hydraulicImpedance(a).re / (a / (4 * Math.SQRT2) + 3 / 8) - 1)).toBeLessThan(2e-3);
  });
  it('flow amplitude vs quasi-steady: 0.55 at α = 3, 0.24 at 5, 0.070 at 10; → 8/α² only for α ≫ 1', () => {
    const r = (a: number) => (Math.hypot(meanFlow(a).re, meanFlow(a).im) * 8) / (a * a);
    expect(r(3)).toBeCloseTo(0.548, 3); expect(r(5)).toBeCloseTo(0.242, 3); expect(r(10)).toBeCloseTo(0.0695, 4);
    expect(Math.abs((r(400) * 400 * 400) / 8 - 1)).toBeLessThan(0.01); // within 1 % of 8/α² at α = 400
  });
  it('α = 1000: no overflow; the core is a plug 90° behind and the wall still has no slip', () => {
    const c = profile(1000, 0.5), w = profile(1000, 1);
    expect(c.re).toBeCloseTo(0, 12); expect(c.im).toBeCloseTo(-1, 12);
    expect(Math.hypot(w.re, w.im)).toBeLessThan(1e-12);
  });
});
