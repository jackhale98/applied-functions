import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import * as H from './hertz';
import * as RL from './reliability';
import { chi2inv } from './incgamma';
import * as IG from './incgamma';

const R = (ref as unknown as { hertz: { shape: number[][]; axis: number[][] } }).hertz;
const rel = (a: number, b: number) => Math.abs(a / b - 1);
const steel = { E: 208e9, nu: 0.3 };

describe('Hertz contact: the elliptical shape (complete elliptic integrals against mpmath)', () => {
  it('K, (K − E)/e² and the curvature ratio B/A agree with mpmath to 1e-14 for b/a from 0.999 down to 0.001', () => {
    for (const [kp, ratio, G1, K] of R.shape) {
      const s = H.shapeIntegrals(kp);
      expect(rel(s.K, K), `kp=${kp}`).toBeLessThan(1e-14);
      expect(rel(s.G1, G1), `kp=${kp}`).toBeLessThan(2e-14);
      expect(rel(s.G2 / s.G1, ratio), `kp=${kp}`).toBeLessThan(5e-14);
    }
  });
  it('inverting the ratio recovers b/a to 1e-12', () => {
    for (const [kp, ratio] of R.shape) expect(rel(H.aspectFromRatio(ratio), kp), `kp=${kp}`).toBeLessThan(1e-12);
  });
  it('near-circular contacts: the series keeps (K − E)/e² → π/4 and B/A → 1 smooth (no 0/0)', () => {
    const s = H.shapeIntegrals(1 - 1e-12);
    expect(s.G1).toBeCloseTo(Math.PI / 4, 10);
    expect(s.G2 / s.G1).toBeCloseTo(1, 10);
  });
  it('nearly circular contacts follow a/b ≈ (B/A)^⅔', () => {
    for (const r of [1.001, 1.01]) expect(rel(1 / H.aspectFromRatio(r), r ** (2 / 3)), `B/A=${r}`).toBeLessThan(5 * (r - 1) ** 2);
  });
});

describe('Hertz contact: sizes and pressures', () => {
  it('sphere on a flat reduces to a = (3PR/4E*)^⅓, p₀ = 3P/(2πa²), δ = a²/R', () => {
    const c = H.pointContact({ Rx: 0.005, Ry: 0.005, ...steel }, { Rx: Infinity, Ry: Infinity, ...steel }, 1000);
    const a = Math.cbrt((3 * 1000 * 0.005) / (4 * c.Estar));
    expect(rel(c.a, a)).toBeLessThan(1e-13); expect(c.b).toBeCloseTo(c.a, 15);
    expect(rel(c.p0, (3 * 1000) / (2 * Math.PI * a * a))).toBeLessThan(1e-13);
    expect(rel(c.delta, (a * a) / 0.005)).toBeLessThan(1e-13);
  });
  it('page numbers: 10 mm steel ball on a flat, 1 kN: contact 0.640 mm across, p₀ = 4.66 GPa, approach 20.5 µm', () => {
    const c = H.pointContact({ Rx: 0.005, Ry: 0.005, ...steel }, { Rx: Infinity, Ry: Infinity, ...steel }, 1000);
    expect(2 * c.a * 1e3).toBeCloseTo(0.640, 3);
    expect(c.p0 / 1e6).toBeCloseTo(4659, 0);
    expect(c.delta * 1e6).toBeCloseTo(20.5, 1);
  });
  it('page numbers: 6205 inner race, 2.8 kN: ellipse 3.71 × 0.396 mm, p₀ = 3.64 GPa, largest shear 1146 MPa at 0.152 mm; 4.36 kN (5 × 7.85 kN/9) gives 4218 MPa; a silicon nitride ball 4076 MPa', () => {
    const ball = { Rx: 3.969e-3, Ry: 3.969e-3, ...steel }, race = { Rx: 15.28e-3, Ry: -4.128e-3, ...steel };
    const c = H.pointContact(ball, race, 2800);
    expect(2 * c.a * 1e3).toBeCloseTo(3.71, 2); expect(2 * c.b * 1e3).toBeCloseTo(0.396, 3);
    expect(c.p0 / 1e6).toBeCloseTo(3639, 0);
    const mx = H.maxBelow((z) => H.axisStressEllipse(c.a, c.b, c.p0, 0.3, z, 64), c.b);
    expect(mx.tau / 1e6).toBeCloseTo(1146, 0); expect(mx.zTau * 1e3).toBeCloseTo(0.152, 3);
    expect(H.pointContact(ball, race, (5 * 7850) / 9).p0 / 1e6).toBeCloseTo(4218, 0);
    expect(H.pointContact({ ...ball, E: 310e9, nu: 0.26 }, race, 2800).p0 / 1e6).toBeCloseTo(4076, 0);
  });
  it('page numbers: wheel on rail (R 460 mm × flat on flat × 300 mm, 110 kN): ellipse 14.8 × 11.2 mm, 130 mm², p₀ = 1269 MPa, largest shear 404 MPa at 3.06 mm', () => {
    const c = H.pointContact({ Rx: 0.46, Ry: Infinity, ...steel }, { Rx: Infinity, Ry: 0.3, ...steel }, 110000);
    expect(2 * c.a * 1e3).toBeCloseTo(14.8, 1); expect(2 * c.b * 1e3).toBeCloseTo(11.2, 1);
    expect(c.area * 1e6).toBeCloseTo(130, 0);
    expect(c.p0 / 1e6).toBeCloseTo(1269, 0);
    const mx = H.maxBelow((z) => H.axisStressEllipse(c.a, c.b, c.p0, 0.3, z, 64), c.b);
    expect(mx.tau / 1e6).toBeCloseTo(404, 0); expect(mx.zTau * 1e3).toBeCloseTo(3.06, 2);
  });
  it('page numbers: gear teeth at the pitch point, 118.2 N/mm on 10.26 and 20.52 mm: R = 6.84 mm, 2b = 0.190 mm, p₀ = 793 MPa', () => {
    const c = H.lineContact(10.26e-3, 20.52e-3, 208e9, 0.3, 208e9, 0.3, 118.2e3);
    expect(c.R * 1e3).toBeCloseTo(6.84, 2);
    expect(2 * c.b * 1e3).toBeCloseTo(0.190, 3);
    expect(c.p0 / 1e6).toBeCloseTo(793, 0);
  });
});

describe('Hertz contact: stresses below the centre', () => {
  it('the quadrature reproduces the closed form for a circle to 1e-12 (ν = 0.3, z/a from 0.05 to 3)', () => {
    for (const z of [0.05, 0.2, 0.48, 1, 3]) {
      const n = H.axisStressEllipse(1, 1, 1, 0.3, z), c = H.axisStressCircle(1, 1, 0.3, z);
      expect(Math.abs(n.sx - c.sx) + Math.abs(n.sy - c.sy) + Math.abs(n.sz - c.sz), `z=${z}`).toBeLessThan(1e-12);
    }
  });
  it('an ellipse with b/a = 0.3 matches a 30-digit mpmath quadrature (z/a = 0.05 … 0.6) to 1e-10 with 96 × 96 points', () => {
    for (const [a, b, nu, z, sx, sy, sz] of R.axis) {
      const n = H.axisStressEllipse(a, b, 1, nu, z, 96);
      expect(Math.abs(n.sx - sx) + Math.abs(n.sy - sy) + Math.abs(n.sz - sz), `z=${z}`).toBeLessThan(1e-10);
    }
  });
  it('close to the surface the quadrature joins the surface values smoothly (b/a = 0.107, z = 10⁻³ b) and stays smooth in depth', () => {
    const a = 1, b = 0.107, s0 = H.axisStressEllipse(a, b, 1, 0.3, 0), s1 = H.axisStressEllipse(a, b, 1, 0.3, 1e-3 * b, 64);
    expect(Math.abs(s1.sx - s0.sx) + Math.abs(s1.sy - s0.sy) + Math.abs(s1.sz - s0.sz)).toBeLessThan(5e-3);
    // second differences of each stress over a fine depth grid: no wiggles from under-resolved quadrature
    // (τ itself may have genuine kinks where two principal stresses cross)
    const zs = Array.from({ length: 41 }, (_, i) => (0.6 * b * i) / 40 + 1e-4), t = zs.map((z) => H.axisStressEllipse(a, b, 1, 0.3, z, 64));
    for (const k of ['sx', 'sy', 'sz'] as const) for (let i = 1; i < 40; i++) expect(Math.abs(t[i + 1][k] - 2 * t[i][k] + t[i - 1][k]), `${k} z=${zs[i]}`).toBeLessThan(2e-3);
  });
  it('a very long ellipse (b/a = 1/200) approaches the line-contact closed form (within 0.3 %)', () => {
    for (const z of [0.2, 0.78, 1.5]) {
      const n = H.axisStressEllipse(200, 1, 1, 0.3, z, 400), l = H.axisStressLine(1, 1, 0.3, z);
      expect(Math.abs(n.sy - l.sx), `z=${z}`).toBeLessThan(3e-3); expect(Math.abs(n.sz - l.sz)).toBeLessThan(3e-3); expect(Math.abs(n.sx - l.sy)).toBeLessThan(3e-3);
    }
  });
  it('textbook maxima: circle τ_max = 0.310 p₀ at z = 0.481a (ν = 0.3); line τ_max = 0.300 p₀ at z = 0.786b', () => {
    const c = H.maxBelow((z) => H.axisStressCircle(1, 1, 0.3, z), 1), l = H.maxBelow((z) => H.axisStressLine(1, 1, 0.3, z), 1);
    expect(c.tau).toBeCloseTo(0.310, 3); expect(c.zTau).toBeCloseTo(0.481, 3);
    expect(l.tau).toBeCloseTo(0.300, 3); expect(l.zTau).toBeCloseTo(0.786, 3);
  });
});

describe('reliability demonstration and spares', () => {
  it('NIST test-length factors ½χ²(1 − C; 2r + 2) to the table’s 3 figures', () => {
    const tab: [number, number, number][] = [[0, 0.5, 0.693], [0, 0.8, 1.61], [1, 0.8, 2.99], [1, 0.9, 3.89], [2, 0.95, 6.30], [10, 0.95, 16.96], [20, 0.5, 20.68], [20, 0.95, 29.06]];
    for (const [c, C, f] of tab) expect(RL.testFactor(C, c), `c=${c} C=${C}`).toBeCloseTo(f, f < 10 ? 2 : 1);
    expect(RL.testFactor(0.9, 3)).toBeCloseTo(chi2inv(8, 0.1) / 2, 12);
  });
  it('NIST example: 400 h MTBF at 80 % with one failure needs 1198 h; that test with one failure gives a lower bound of 400.8 h', () => {
    expect(400 * RL.testFactor(0.8, 1)).toBeCloseTo(1197.7, 1);
    expect(RL.mtbfLower(1200, 1, 0.8)).toBeCloseTo(400.76, 2);
  });
  it('the page’s plans: 10 000 h MTBF at 90 %, 20 units, no failures: 1151 h each; gearbox B10 1000 h, β 1.5, 10 units: 1684 h each', () => {
    expect(RL.plan(Math.exp(-1), 10000, 1, 0.9, 20, 0).t).toBeCloseTo(1151.3, 1);
    expect(RL.plan(0.9, 1000, 1.5, 0.9, 10, 0).t).toBeCloseTo(1684.1, 1);
  });
  it('operating characteristic: a plan passes a design that only just meets the requirement with probability 1 − C; with no failures allowed a design twice as good passes only 31.6 % (√0.1)', () => {
    for (const c of [0, 1, 3, 10]) { const T = RL.testFactor(0.9, c); expect(RL.passProb(c, T)).toBeCloseTo(0.1, 12); }
    expect(RL.passProb(0, RL.testFactor(0.9, 0) / 2)).toBeCloseTo(Math.sqrt(0.1), 12);
    expect(RL.passProb(5, RL.testFactor(0.9, 5) / 2)).toBeCloseTo(0.679, 3);
  });
  it('a Weibull plan with any β passes with probability 1 − C at the required life; the bench simulation (minimal repair) agrees with the Poisson pass probability', () => {
    for (const [beta, c, n] of [[1.5, 1, 10], [3, 5, 10], [3, 5, 3], [0.7, 2, 4]]) {
      const p = RL.plan(0.9, 1000, beta, 0.9, n, c);
      expect(RL.planPass(p, n, beta, c, p.etaReq)).toBeCloseTo(0.1, 12);
      for (const k of [1, 2]) {
        const rnd = RL.mulberry32(42 + beta * 10 + c); let pass = 0; const N = 6000;
        for (let i = 0; i < N; i++) if (RL.simulateTest(n, p.t, beta, k * p.etaReq, rnd).reduce((s, f) => s + f.length, 0) <= c) pass++;
        const exact = RL.planPass(p, n, beta, c, k * p.etaReq);
        // 4 standard errors of a binomial proportion
        expect(Math.abs(pass / N - exact), `β=${beta} c=${c} n=${n} k=${k}`).toBeLessThan(4 * Math.sqrt((exact * (1 - exact)) / N) + 1e-3);
      }
    }
  });
  it('spares: mean 40 failures needs 51 for 95 % and 55 for 99 %; stocking the mean (40) runs out 45.8 % of the time', () => {
    expect(RL.spares(40, 0.95).s).toBe(51); expect(RL.spares(40, 0.99).s).toBe(55);
    expect(RL.spares(0.5, 0.95).s).toBe(2);
    expect(IG.poissonSf(40, 40)).toBeCloseTo(0.458, 3);
    // remote station: 12 × 8760 h × ½ year / 50 000 h = 1.05 expected; 4 spares for 99 % (stock-out 0.45 %); ship: 1.75 expected, 4 for 95 %
    expect(RL.spares(1.0512, 0.99).s).toBe(4); expect(IG.poissonSf(4, 1.0512)).toBeCloseTo(0.0045, 4);
    expect(RL.spares(1.752, 0.95).s).toBe(4);
  });
  it('more page numbers: 10 000 h at 90 %: 23 026, 38 897, 53 223 unit-hours for 0, 1, 2 failures; 20 units need 48.0 days; at 3× the requirement zero-failure plans pass 46.4 %, five-failure plans 90.7 %; gearbox plan with β = 1 needs 2185 h, with β = 3 1298 h', () => {
    expect(10000 * RL.testFactor(0.9, 0)).toBeCloseTo(23026, 0);
    expect(10000 * RL.testFactor(0.9, 1)).toBeCloseTo(38897, 0);
    expect(10000 * RL.testFactor(0.9, 2)).toBeCloseTo(53223, 0);
    expect(RL.plan(Math.exp(-1), 10000, 1, 0.9, 20, 0).t / 24).toBeCloseTo(47.97, 2);
    expect(RL.passProb(0, RL.testFactor(0.9, 0) / 3)).toBeCloseTo(0.464, 3);
    expect(RL.passProb(5, RL.testFactor(0.9, 5) / 3)).toBeCloseTo(0.907, 3);
    expect(RL.plan(0.9, 1000, 1, 0.9, 10, 0).t).toBeCloseTo(2185.4, 1);
    expect(RL.plan(0.9, 1000, 3, 0.9, 10, 0).t).toBeCloseTo(1297.7, 1);
  });
});

describe('spares for large fleets', () => {
  it('found for any demand: about m + 1.645√m for 95 % (normal limit), and the smallest that will do', () => {
    for (const m of [1e3, 1e4, 1e6, 8.76e6]) {
      const { s } = RL.spares(m, 0.95);
      expect(Math.abs((s - m) / Math.sqrt(m) - 1.645)).toBeLessThan(0.05);
      expect(IG.poissonSf(s, m)).toBeLessThanOrEqual(0.05); expect(IG.poissonSf(s - 1, m)).toBeGreaterThan(0.05);
    }
  });
});
