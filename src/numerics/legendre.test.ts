import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { gaussIntegrate, gaussLegendre, legendreAll, legendreCoefficients, legendreP, legendrePd, legendreSum, logGammaN, simpson, trapezoid } from './legendre';
import * as O from './orbit';

const L = (ref as unknown as { legendre: { P: number[][]; dP: number[][]; gauss: Record<string, number[][]> } }).legendre;
const deg = (r: number) => (r * 180) / Math.PI;

describe('Legendre polynomials against 50-digit mpmath', () => {
  it('P_n(x) within 20 n units in the last place absolute (|P_n| ≤ 1 on [−1, 1]) for n up to 1000, including x = ±1 and points near them', () => {
    let worst = 0;
    for (const [n, x, v] of L.P) { const e = Math.abs(legendreP(n, x) - v) / (1.1e-16 * Math.max(1, n)); worst = Math.max(worst, e); expect(e, `n=${n} x=${x}`).toBeLessThan(20); }
    expect(worst).toBeGreaterThan(0.5); // the bound is not slack beyond reason
  });
  it('P_n′(x) within 2e-15 n relative to its scale n(n+1)/2, with exact end values', () => {
    for (const [n, x, v] of L.dP) if (n > 0) expect(Math.abs(legendrePd(n, x) - v) / ((n * (n + 1)) / 2), `n=${n} x=${x}`).toBeLessThan(2e-15 * Math.max(1, n));
    expect(legendrePd(4, 1)).toBe(10); expect(legendrePd(4, -1)).toBe(-10); expect(legendrePd(3, -1)).toBe(6);
  });
  it('the familiar closed forms: P₂ = (3x² − 1)/2, P₃ = (5x³ − 3x)/2 (Rodrigues, DLMF 18.5.5), and the generating function 18.12.11', () => {
    for (const x of [-0.8, 0.1, 0.6]) {
      expect(legendreP(2, x)).toBeCloseTo((3 * x * x - 1) / 2, 15); expect(legendreP(3, x)).toBeCloseTo((5 * x ** 3 - 3 * x) / 2, 15);
      for (const z of [0.3, 0.7]) { const P = legendreAll(200, x); let s = 0; for (let n = 0; n <= 200; n++) s += P[n] * z ** n; expect(s).toBeCloseTo(1 / Math.sqrt(1 - 2 * x * z + z * z), 13); }
    }
  });
  it('orthogonality ∫P_m P_n = 2/(2n+1) δ_mn (Table 18.3.1), by a 64-point rule exact for these degrees', () => {
    for (const [m, n] of [[0, 0], [3, 3], [10, 10], [3, 5], [7, 20], [30, 31]]) {
      const v = gaussIntegrate((x) => legendreP(m, x) * legendreP(n, x), -1, 1, 64);
      expect(v).toBeCloseTo(m === n ? 2 / (2 * n + 1) : 0, 14);
    }
  });
});

describe('Gauss–Legendre quadrature', () => {
  it('nodes and weights match 50-digit roots of P_n (n = 2, 3, 5, 10, 20, 64) to 2e-16, and weights to 2e-15 plus 10⁻¹⁵/(1 − x²) (the sensitivity of w to the rounding of its node); Newton needs at most 4 steps from Tricomi’s start', () => {
    for (const [ns, rows] of Object.entries(L.gauss)) {
      const n = +ns, g = gaussLegendre(n);
      rows.forEach(([x, w], k) => {
        expect(Math.abs(g.x[n - 1 - k] - x), `n=${n} k=${k}`).toBeLessThan(2e-16);
        expect(Math.abs(g.w[n - 1 - k] / w - 1), `n=${n} k=${k}`).toBeLessThan(2e-15 + (5e-16 * 2) / (1 - x * x)); // d ln w/dx = −2x/(1 − x²): near the ends w inherits the rounding of the node
      });
      expect(g.steps).toBeLessThanOrEqual(4);
    }
  });
  it('DLMF Table 3.5.1 (n = 5): ±0.90617 98459 38664 with weight 0.23692 68850 56189; 0 with 0.56888 88888 88889', () => {
    const g = gaussLegendre(5);
    expect(g.x[4]).toBeCloseTo(0.906179845938664, 15); expect(g.w[4]).toBeCloseTo(0.236926885056189, 15);
    expect(g.x[2]).toBe(0); expect(g.w[2]).toBeCloseTo(0.568888888888889, 15);
  });
  it('weights sum to 2 and the rule is exact for degree 2n − 1 but not 2n (DLMF 3.5.20_1)', () => {
    for (const n of [1, 2, 5, 17, 100, 1000]) {
      const g = gaussLegendre(n); expect(g.w.reduce((s, v) => s + v, 0)).toBeCloseTo(2, 12);
      if (n <= 17) {
        const d = 2 * n - 1, ex = d % 2 ? 0 : 2 / (d + 1);
        expect(gaussIntegrate((x) => x ** d + x ** (d - 1), -1, 1, n)).toBeCloseTo(ex + ((d - 1) % 2 ? 0 : 2 / d), 12);
        // for x^{2n} the error is exactly γ_n (f^{(2n)} = (2n)! everywhere): not zero, so degree 2n is not exact
        expect((2 / (2 * n + 1) - gaussIntegrate((x) => x ** (2 * n), -1, 1, n)) / Math.exp(logGammaN(n))).toBeCloseTo(1, 4);
      }
    }
  });
  it('the error term γ_n f^{(2n)}/(2n)! (3.5.19, 3.5.21) predicts the error for f = eˣ to within the ξ uncertainty', () => {
    const exact = Math.E - 1 / Math.E;
    for (const n of [2, 3, 4, 5, 6]) {
      const err = exact - gaussIntegrate(Math.exp, -1, 1, n);
      let lf = 0; for (let k = 2; k <= 2 * n; k++) lf += Math.log(k);
      const bound = Math.exp(logGammaN(n) - lf); // f^{(2n)} = eˣ lies in (1/e, e)
      expect(err / bound).toBeGreaterThan(1 / Math.E); expect(err / bound).toBeLessThan(Math.E);
    }
  });
  it('race on ∫ eˣ cos 4x over [−1, 1] with 11 evaluations: Gauss 2e-14, Simpson 6e-4, trapezium 4e-2 (relative, against the closed form); |x| gives 7.5e-3 at n = 10 and 5e-4 at n = 40', () => {
    const f = (x: number) => Math.exp(x) * Math.cos(4 * x), F = (x: number) => (Math.exp(x) * (Math.cos(4 * x) + 4 * Math.sin(4 * x))) / 17;
    const ex = F(1) - F(-1), rel = (v: number) => Math.abs(v / ex - 1);
    expect(rel(gaussIntegrate(f, -1, 1, 11))).toBeLessThan(2e-14);
    expect(rel(simpson(f, -1, 1, 10))).toBeCloseTo(6.2e-4, 5);
    expect(rel(trapezoid(f, -1, 1, 10))).toBeCloseTo(4.08e-2, 3);
    expect(Math.abs(gaussIntegrate(Math.abs, -1, 1, 10) - 1)).toBeCloseTo(7.52e-3, 4);
    expect(Math.abs(gaussIntegrate(Math.abs, -1, 1, 40) - 1)).toBeCloseTo(5.02e-4, 5);
    expect(Math.abs(gaussIntegrate(Math.abs, -1, 1, 41) - 1)).toBeGreaterThan(Math.abs(gaussIntegrate(Math.abs, -1, 1, 40) - 1)); // a node on the kink does not help
  });
  it('Runge’s function 1/(1 + 25x²): Gauss converges geometrically, about ρ^{−2n} with ρ = 1/5 + √(1 + 1/25) = 1.22 (poles at ±i/5): 2.4e-9 at n = 50; |x| and √(1 − x²) only algebraically', () => {
    const ex = (2 / 5) * Math.atan(5), eR = (n: number) => Math.abs(gaussIntegrate((x) => 1 / (1 + 25 * x * x), -1, 1, n) - ex);
    expect(eR(50)).toBeGreaterThan(1e-9); expect(eR(50)).toBeLessThan(5e-9);
    const rho = 0.2 + Math.sqrt(1.04);
    expect(Math.log(eR(40) / eR(60)) / Math.log(rho ** 40)).toBeCloseTo(1, 1); // ρ^{−2n}: twenty more points, ρ^{40}
    const eAbs = (n: number) => Math.abs(gaussIntegrate(Math.abs, -1, 1, n) - 1);
    expect(eAbs(40) / eAbs(80)).toBeGreaterThan(3); expect(eAbs(40) / eAbs(80)).toBeLessThan(5); // ~n⁻² for even n
    const eS = (n: number) => Math.abs(gaussIntegrate((x) => Math.sqrt(1 - x * x), -1, 1, n) - Math.PI / 2);
    expect(eS(20) / eS(40)).toBeGreaterThan(6); expect(eS(20) / eS(40)).toBeLessThan(10); // ~n⁻³
  });
  it('large n: 1000-point weights sum to 2 and the nodes interlace with the 999-point nodes', () => {
    const a = gaussLegendre(1000), b = gaussLegendre(999);
    for (let k = 0; k < 999; k++) { expect(a.x[k]).toBeLessThan(b.x[k]); expect(b.x[k]).toBeLessThan(a.x[k + 1]); }
  });
});

describe('Legendre series', () => {
  it('a step (−1 on the left, +1 on the right) has only odd terms with c₁ = 3/2, c₃ = −7/8, c₅ = 11/16', () => {
    const c = legendreCoefficients((x) => (x < 0 ? -1 : 1), 7, [-1, 0, 1]);
    expect(c[0]).toBeCloseTo(0, 14); expect(c[2]).toBeCloseTo(0, 14);
    expect(c[1]).toBeCloseTo(1.5, 14); expect(c[3]).toBeCloseTo(-7 / 8, 14); expect(c[5]).toBeCloseTo(11 / 16, 14);
    expect(legendreSum(c, 0.5, 7)).toBeGreaterThan(0.8);
  });
});

describe('orbits: the J₂ drift', () => {
  it('Sun-synchronous inclinations: 98.21° at 705 km (Landsat 8 flies at 98.2°), 97.40° at 500 km, 99.48° at 1000 km; impossible above 5974 km', () => {
    expect(deg(O.sunSyncInclination(O.RE + 705))).toBeCloseTo(98.208, 3);
    expect(deg(O.sunSyncInclination(O.RE + 500))).toBeCloseTo(97.402, 3);
    expect(deg(O.sunSyncInclination(O.RE + 1000))).toBeCloseTo(99.479, 3);
    expect(deg(O.sunSyncInclination(O.RE + 786))).toBeCloseTo(98.544, 3); // Sentinel-2A's published mean elements: 98.56° at 785–787 km (ESA's nominal 98.62°)
    expect(O.sunSyncMaxA() - O.RE).toBeCloseTo(5974.4, 1);
    expect(O.sunSyncInclination(O.RE + 7000)).toBeNaN();
    expect(deg(O.SUN_RATE) * O.DAY).toBeCloseTo(0.98565, 5);
  });
  it('node drift: −3.68°/day at 800 km and 56° (Wikipedia’s example gives −3.683°), about −4.95°/day for the ISS (420 km, 51.64°); critical inclination 63.435°', () => {
    expect(deg(O.nodalRate(O.RE + 800, 0, (56 * Math.PI) / 180)) * O.DAY).toBeCloseTo(-3.6845, 3);
    expect(deg(O.nodalRate(O.RE + 420, 0, (51.64 * Math.PI) / 180)) * O.DAY).toBeCloseTo(-4.947, 3);
    expect(deg(O.CRITICAL_INCLINATION)).toBeCloseTo(63.43495, 5);
    expect(O.apsidalRate(O.RE + 1000, 0.7, O.CRITICAL_INCLINATION)).toBeCloseTo(0, 18);
    expect(O.period(O.RE + 705) / 60).toBeCloseTo(98.88, 2);
  });
  it('independent check: direct RK4 integration of the motion in the J₂ field reproduces the secular node drift within 0.5 % (the formula is first order in J₂ and uses mean elements)', () => {
    for (const [h, idg] of [[705, 98.2], [800, 56], [420, 51.64]]) {
      const a = O.RE + h, inc = (idg * Math.PI) / 180, r = O.propagateNode(a, inc, 15, 300);
      const want = O.nodalRate(a, 0, inc) * r.t;
      expect(Math.abs(r.dOmega / want - 1), `h=${h}`).toBeLessThan(5e-3);
    }
  }, 30000);
  it('the J₂ acceleration is minus the gradient of the P₂ potential (central differences)', () => {
    const U = (x: number, y: number, z: number) => { const r = Math.hypot(x, y, z), s = z / r; return -(O.MU / r) * (1 - O.J2 * (O.RE / r) ** 2 * ((3 * s * s - 1) / 2)); };
    const p = [5000, -3000, 4200], h = 1e-3, g = O.accelJ2(p[0], p[1], p[2]);
    for (let k = 0; k < 3; k++) {
      const pp = [...p], pm = [...p]; pp[k] += h; pm[k] -= h;
      expect(-(U(pp[0], pp[1], pp[2]) - U(pm[0], pm[1], pm[2])) / (2 * h) / g[k]).toBeCloseTo(1, 7);
    }
  });
});
