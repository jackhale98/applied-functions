import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import * as LW from './lambertw';
import { branchOffset, lambertW0, lambertWFromOffset, lambertWm1, residual, wrightOmega } from './lambertw';
import { e1, e1Info, e1Scaled, ein, EULER_GAMMA, lentzTerms, lineSource, theis } from './expint';

const L = (ref as unknown as { lambertExpint: Record<string, number[][]> }).lambertExpint;
const rel = (a: number, b: number) => (b === 0 ? Math.abs(a) : Math.abs(a / b - 1));

describe('Lambert W against 50-digit mpmath', () => {
  // near the branch point W is ill-conditioned: a relative change ε in x changes W by ε/|1 + W| relative (DLMF 4.13.4)
  const tol = (w: number) => 2.5e-16 * (1 + 1 / Math.abs(1 + w));
  it('W₀ within a few rounding errors (scaled by the conditioning 1/|1 + W| near −1/e) from −1/e to 1.7 × 10³⁰⁸', () => {
    for (const [x, w] of L.w0) expect(rel(lambertW0(x), w), `x=${x}`).toBeLessThan(tol(w));
  });
  it('W₋₁ within a few rounding errors (scaled the same way) from −1/e to x = −10⁻³⁰⁰', () => {
    for (const [x, w] of L.wm1) expect(rel(lambertWm1(x), w), `x=${x}`).toBeLessThan(tol(w));
  });
  it('right at the branch point the offset e x + 1 is formed to full precision (the plain e·x + 1 is 0.4 % out at x = −0.36787944117144)', () => {
    const x = -0.36787944117144, exact = 6.3038031988292102369e-15; // mpmath, 40 digits
    expect(Math.abs(branchOffset(x) / exact - 1)).toBeLessThan(1e-15);
    expect(Math.abs((Math.E * x + 1) / exact - 1)).toBeGreaterThan(1e-3);
  });
  it('given the offset t = e x + 1 directly, both branches are accurate to 1e-15 even at t = 10⁻³⁰', () => {
    for (const [t, w] of L.offset0) expect(rel(lambertWFromOffset(t, 0), w), `t=${t}`).toBeLessThan(1e-15);
    for (const [t, w] of L.offsetm1) expect(rel(lambertWFromOffset(t, -1), w), `t=${t}`).toBeLessThan(1e-15);
  });
  it('the branch series and Halley agree where they hand over (t = 10⁻³)', () => {
    for (const b of [0, -1] as const) expect(rel(lambertWFromOffset(9.999e-4, b), lambertWFromOffset(1.0001e-3, b))).toBeLessThan(1e-4);
  });
  it('Wright ω(z) = W₀(eᶻ) to 4e-16 for z from −800 to 10³⁰⁰, without forming eᶻ', () => {
    for (const [z, w] of L.omega) expect(rel(wrightOmega(z), w), `z=${z}`).toBeLessThan(4e-16);
  });
});

describe('W + 1 near the branch point', () => {
  it('lambertWp1FromOffset gives W + 1 to 1e-15 relative (100-digit mpmath values; 40 digits is not enough at t = 10⁻³⁰), where W itself only holds it to 2e-16 absolute', () => {
    const cases: [number, number, number][] = [
      [1e-30, 1.41421356237309438e-15, -1.41421356237309572e-15],
      [1e-16, 1.41421355570642843e-8, -1.41421356903976176e-8],
      [1e-8, 0.0001414146900027318, -0.000141428023336128837],
      [1e-4, 0.0140758979176580106, -0.0142092376217775005],
      [9e-4, 0.0418378221026675046, -0.0430383384059552716],
    ];
    for (const [t, a0, am] of cases) {
      expect(Math.abs(LW.lambertWp1FromOffset(t, 0) / a0 - 1), `t=${t}`).toBeLessThan(1e-15);
      expect(Math.abs(LW.lambertWp1FromOffset(t, -1) / am - 1), `t=${t}`).toBeLessThan(1e-15);
    }
    expect(Math.abs(LW.lambertWFromOffset(1e-30, 0) + 1 - 1.41421356237309438e-15) / 1.4e-15).toBeGreaterThan(1e-3); // forming W first loses it
  });
});

describe('Lambert W identities (DLMF 4.13)', () => {
  it('special values 4.13.2: W₀(−1/e) = W₋₁(−1/e) = −1, W₀(0) = 0, W₀(e) = 1; and Ω = W₀(1) = 0.567143…', () => {
    expect(lambertW0(-1 / Math.E)).toBeCloseTo(-1, 7);
    expect(lambertWm1(-1 / Math.E)).toBeCloseTo(-1, 7);
    expect(lambertW0(0)).toBe(0);
    expect(lambertW0(Math.E)).toBeCloseTo(1, 15);
    expect(lambertW0(1)).toBeCloseTo(0.5671432904097838, 15);
  });
  it('w eʷ = x (4.13.1) on both branches, residual below 1e-15', () => {
    for (let x = -0.36; x < 50; x += 0.37) expect(residual(x, lambertW0(x))).toBeLessThan(1e-15);
    for (let x = -0.36; x < 0; x += 0.017) expect(residual(x, lambertWm1(x))).toBeLessThan(1e-15);
  });
  it('W₀(x eˣ) = x for x ≥ −1 and W₋₁(x eˣ) = x for x ≤ −1 (4.13.3)', () => {
    for (const x of [-1, -0.5, 0, 0.3, 2, 40]) expect(lambertW0(x * Math.exp(x))).toBeCloseTo(x, 12);
    for (const x of [-1.5, -3, -10, -100]) expect(rel(lambertWm1(x * Math.exp(x)), x)).toBeLessThan(1e-12);
  });
  it('dW/dx = W/(x(1 + W)) (4.13.4), checked by finite differences', () => {
    for (const x of [-0.3, 0.1, 1, 10]) { const h = 1e-6, w = lambertW0(x); expect(((lambertW0(x + h) - lambertW0(x - h)) / (2 * h)) / (w / (x * (1 + w)))).toBeCloseTo(1, 6); }
  });
  it('Maclaurin series 4.13.5 for |x| < 1/e', () => {
    const series = (x: number) => { let s = 0; for (let n = 1; n < 60; n++) { let f = 1; for (let k = 2; k <= n; k++) f *= k; s += ((-n) ** (n - 1) / f) * x ** n; } return s; };
    for (const x of [-0.1, 0.05, 0.2]) expect(lambertW0(x)).toBeCloseTo(series(x), 13);
  });
  it('large-x behaviour 4.13.10: W₀ ≈ ln x − ln ln x, improving as x grows', () => {
    const e = (x: number) => Math.abs(lambertW0(x) - (Math.log(x) - Math.log(Math.log(x)))) / lambertW0(x);
    expect(e(1e100)).toBeLessThan(e(1e10));
    expect(e(1e300)).toBeLessThan(0.01);
  });
  it('ω + ln ω = z (4.13.1_2), and ω(z) = W₀(eᶻ) where both can be formed', () => {
    for (const z of [-30, -1, 0, 3, 50, 700]) { const w = wrightOmega(z); expect(Math.abs(w + Math.log(w) - z) / Math.max(1, Math.abs(z))).toBeLessThan(1e-15); }
    for (const z of [-3, 0.2, 20]) expect(rel(wrightOmega(z), lambertW0(Math.exp(z)))).toBeLessThan(1e-15);
  });
  it("Wien's displacement law: x = 5 + W₀(−5e⁻⁵) = 4.965114231744276 solves x = 5(1 − e⁻ˣ), and hc/(k_B x) = 2.897771955 × 10⁻³ m·K", () => {
    const x = 5 + lambertW0(-5 * Math.exp(-5));
    expect(x).toBeCloseTo(4.965114231744276, 14);
    expect(x - 5 * (1 - Math.exp(-x))).toBeCloseTo(0, 14);
    expect((6.62607015e-34 * 299792458) / (1.380649e-23 * x)).toBeCloseTo(2.897771955e-3, 12);
  });
  it('outside the real domain: NaN below −1/e, −∞ for W₋₁(0⁻)', () => {
    expect(lambertW0(-0.4)).toBeNaN();
    expect(lambertWm1(-0.4)).toBeNaN();
    expect(lambertWm1(0)).toBe(-Infinity);
  });
});

describe('exponential integral E₁ against 50-digit mpmath', () => {
  it('E₁ to 3e-15 relative and eˣE₁ to 3e-15 for 10⁻³⁰⁰ ≤ x ≤ 10⁵ (E₁ itself while it is a normal double, to x ≈ 702), densely just above x = 1', () => {
    for (const [x, v, sc] of L.e1) {
      if (v > 0) expect(rel(e1(x), v), `x=${x}`).toBeLessThan(3e-15);
      expect(rel(e1Scaled(x), sc), `x=${x}`).toBeLessThan(3e-15);
    }
  });
  it('Ein(x) = E₁ + ln x + γ (DLMF 6.2.4): from its own series for x ≤ 1 where the subtraction would cancel, from E₁ above where the series would', () => {
    for (const [x, , , en] of L.e1) expect(rel(ein(x), en), `x=${x}`).toBeLessThan(x <= 1 ? 2e-15 : 3e-15);
    expect(Number.isFinite(ein(750))).toBe(true); // the plain alternating series gives NaN here
  });
  it('the continued fraction: Lentz decides the number of terms (90–120 just above x = 1, 15 at x = 10, 7 at x = 100); summed bottom-up it stays within a few ulp', () => {
    expect(lentzTerms(1 + 1e-7)).toBeGreaterThanOrEqual(85); expect(lentzTerms(1.0018)).toBeLessThanOrEqual(120); expect(lentzTerms(1.0018)).toBeGreaterThan(110);
    expect(lentzTerms(10)).toBe(15); expect(lentzTerms(100)).toBe(7);
    for (const [x, , sc] of L.e1) if (x > 1 && x < 2) expect(rel(e1Scaled(x), sc), `x=${x}`).toBeLessThan(1e-15);
  });
  it('the series and continued fraction agree at the switch (x = 1)', () => {
    expect(e1Info(1).method).toContain('series');
    expect(e1Info(1.0000001).method).toContain('continued');
    expect(rel(e1(1), e1(1 + 1e-12))).toBeLessThan(1e-11);
  });
  it('bounds 6.8.1–6.8.3 hold', () => {
    for (const x of [0.01, 0.3, 1, 2.5, 10, 100]) {
      const s = e1Scaled(x);
      expect(s).toBeGreaterThan(0.5 * Math.log(1 + 2 / x)); expect(s).toBeLessThan(Math.log(1 + 1 / x));
      expect(x * s).toBeGreaterThan(x / (x + 1)); expect(x * s).toBeLessThan((x + 1) / (x + 2));
      expect(x * s).toBeGreaterThan((x * (x + 3)) / (x * x + 4 * x + 2)); expect(x * s).toBeLessThan((x * x + 5 * x + 2) / (x * x + 6 * x + 6));
    }
  });
  it('asymptotic expansion 6.12.1: x eˣ E₁(x) ≈ 1 − 1/x + 2/x² − 6/x³, within the first omitted term', () => {
    for (const x of [20, 50, 200]) expect(Math.abs(x * e1Scaled(x) - (1 - 1 / x + 2 / x ** 2 - 6 / x ** 3))).toBeLessThan(24 / x ** 4);
  });
  it('E₁(x) + ln x + γ → 0 as x → 0 (6.6.2), so E₁ ≈ −γ − ln x for small x', () => {
    expect(Math.abs(e1(1e-10) - (-EULER_GAMMA - Math.log(1e-10)))).toBeLessThan(2e-10);
  });
});

describe('the well function and the line source', () => {
  it('well ↔ needle analogy: Theis drawdown equals the line-source temperature under Q↔q, T↔k, T/S↔α', () => {
    for (const [Q, T, S, r, t] of [[0.02, 5.8e-3, 1e-4, 100, 86400], [1e-3, 1e-4, 5e-4, 30, 3e5]]) {
      expect(rel(theis(Q, T, S, r, t).s, lineSource(Q, T, T / S, r, t).dT)).toBeLessThan(1e-15);
    }
  });
  it('the slope of the response against ln t is exactly (q/4πk) e^{−u}: a fit made where u is not small overestimates k', () => {
    const q = 5, k = 1.5, a = 1.5 / 2.5e6, r = 6e-4;
    for (const t of [0.2, 2, 20, 200]) {
      const h = 1e-5, s = (lineSource(q, k, a, r, t * Math.exp(h)).dT - lineSource(q, k, a, r, t * Math.exp(-h)).dT) / (2 * h), u = (r * r) / (4 * a * t);
      expect(s / ((q / (4 * Math.PI * k)) * Math.exp(-u))).toBeCloseTo(1, 7);
    }
  });
  it('needle-probe examples: least squares over 20–60 s gives k 0.45 % high in moist sand and 1.2 % high in dry soil; over 0.2–2 s, 30 % high', () => {
    const fit = (q: number, k: number, rc: number, r: number, t1: number, t2: number) => {
      const al = k / rc, ts = Array.from({ length: 60 }, (_, i) => t1 * (t2 / t1) ** (i / 59)), xs = ts.map(Math.log), ys = ts.map((t) => lineSource(q, k, al, r, t).dT);
      const mx = xs.reduce((s, v) => s + v, 0) / 60, my = ys.reduce((s, v) => s + v, 0) / 60, sl = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0) / xs.reduce((s, v) => s + (v - mx) ** 2, 0);
      return q / (4 * Math.PI * sl) / k - 1;
    };
    expect(fit(5, 1.5, 2.5e6, 6e-4, 20, 60) * 100).toBeCloseTo(0.45, 2);
    expect(fit(2, 0.3, 1.3e6, 6e-4, 20, 60) * 100).toBeCloseTo(1.17, 2);
    expect(fit(5, 1.5, 2.5e6, 6e-4, 0.2, 2) * 100).toBeCloseTo(29.9, 1);
    // the page's rule of thumb: bias ≈ e^u − 1 with u at the log-middle of the window (35 s; 0.63 s)
    const uMid = (k: number, rc: number, r: number, t1: number, t2: number) => lineSource(1, k, k / rc, r, Math.sqrt(t1 * t2)).u;
    expect(uMid(1.5, 2.5e6, 6e-4, 20, 60)).toBeCloseTo(0.0043, 4); expect(uMid(0.3, 1.3e6, 6e-4, 20, 60)).toBeCloseTo(0.011, 3);
    expect(uMid(1.5, 2.5e6, 6e-4, 0.2, 2)).toBeCloseTo(0.24, 2);
    expect((Math.exp(uMid(1.5, 2.5e6, 6e-4, 0.2, 2)) - 1) * 100).toBeCloseTo(27, 0);
  });
  it('Theis examples: town well 1.93 m at 100 m after a day (u = 5e-4, line within 0.01 %), 0.58 m after 10 min (line 3.3 % low); rock well 3.4 m; 0.63 m per log cycle', () => {
    const town = (t: number) => theis(0.02, 500 / 86400, 1e-4, 100, t);
    expect(town(86400).s).toBeCloseTo(1.93, 2); expect(Math.abs(town(86400).jacobError)).toBeLessThan(1e-4);
    expect(town(600).s).toBeCloseTo(0.58, 2); expect(town(600).jacobError * 100).toBeCloseTo(-3.3, 1);
    expect(theis(0.001, 10 / 86400, 5e-4, 30, 3 * 86400).s).toBeCloseTo(3.45, 2);
    expect((2.303 * 0.02) / (4 * Math.PI * (500 / 86400))).toBeCloseTo(0.633, 3);
  });
  it('Theis drawdown = Q W(u)/(4πT); the Cooper–Jacob straight line −γ − ln u is within 1 % of W(u) for u < 0.030, 0.25 % at u = 0.01 and 0.1 % for u < 0.0048', () => {
    const err = (u: number) => Math.abs(-EULER_GAMMA - Math.log(u) - e1(u)) / e1(u);
    expect(err(0.0298)).toBeLessThan(0.01); expect(err(0.0300)).toBeGreaterThan(0.01);
    expect(err(0.0047)).toBeLessThan(0.001); expect(err(0.0049)).toBeGreaterThan(0.001);
    expect(err(0.01) * 100).toBeCloseTo(0.25, 2);
    const r = theis(0.01, 1e-3, 1e-4, 50, 86400);
    expect(r.s).toBeCloseTo((0.01 / (4 * Math.PI * 1e-3)) * e1((50 * 50 * 1e-4) / (4 * 1e-3 * 86400)), 14);
  });
  it('line source: the temperature rise grows by q/(4πk) per e-fold of time once u is small, which is how k is measured', () => {
    const q = 5, k = 1.5, a = 5e-7, r = 1e-3, s = (t: number) => lineSource(q, k, a, r, t).dT;
    expect((s(1e4) - s(1e4 / Math.E)) / (q / (4 * Math.PI * k))).toBeCloseTo(1, 3);
  });
});
