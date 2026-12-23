import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { airy, airyInfo } from './airy';
import { besselJY } from './besselY';
import * as H from './heavyColumn';
import * as Q from './quantumWell';
import * as R from './rainbow';

const G = (ref as unknown as { airy: { greenhill: number[] } }).airy.greenhill;
const deg = (r: number) => (r * 180) / Math.PI;

describe('rainbow (Airy theory)', () => {
  it('water relative to air: 1.3330 at 589.3 nm (Daimon & Masumura absolute index ÷ Ciddor air index 1.000277)', () => {
    expect(R.airIndex(0.5893)).toBeCloseTo(1.000277, 6);
    expect(R.waterIndexVacuum(0.5893)).toBeCloseTo(1.33335, 5);
    expect(R.waterIndex(0.5893)).toBeCloseTo(1.3330, 4);
    expect(R.waterIndex(0.4)).toBeGreaterThan(R.waterIndex(0.7)); // normal dispersion: violet bends more
  });
  it('Descartes: for n = 1.3330 the primary bow is 42.08° from the antisolar point and the secondary 50.89° (50-digit check); red outside violet', () => {
    expect(deg(R.rainbowRay(1.333).radius)).toBeCloseTo(42.0781074, 6);
    expect(deg(R.rainbowRay(1.333, 2).radius)).toBeCloseTo(50.8907578, 6);
    const red = deg(R.rainbowRay(R.waterIndex(0.7)).radius), violet = deg(R.rainbowRay(R.waterIndex(0.4)).radius);
    expect(red).toBeGreaterThan(violet); expect(red - violet).toBeGreaterThan(1.7); expect(red - violet).toBeLessThan(2.0);
  });
  it("D″ at the rainbow ray (analytic) matches 50-digit numerical differentiation: 9.79839 for n = 1.3330", () => {
    expect(R.rainbowRay(1.333).D2).toBeCloseTo(9.7983879167, 9);
    const b = R.rainbowRay(1.333).b, h = 1e-4, D = (x: number) => R.deviation(x, 1.333).D;
    expect(((D(b + h) - 2 * D(b) + D(b - h)) / (h * h)) / R.rainbowRay(1.333).D2).toBeCloseTo(1, 6);
    expect(Math.abs(R.deviation(b, 1.333).D1)).toBeLessThan(1e-12); // minimum of the deviation
  });
  it('D″ has the closed form (9/2)√(4 − n²)/(n² − 1)^{3/2}; the geometric bow spans 1.15° from 650 to 450 nm; 20 µm droplets move the peak in by 2.65°; 0.15 mm drops space the arcs 2.85 sun diameters apart', () => {
    for (const n of [1.31, 1.333, 1.345]) expect(R.rainbowRay(n).D2 / ((4.5 * Math.sqrt(4 - n * n)) / (n * n - 1) ** 1.5)).toBeCloseTo(1, 12);
    expect(deg(R.rainbowRay(R.waterIndex(0.65)).radius - R.rainbowRay(R.waterIndex(0.45)).radius)).toBeCloseTo(1.146, 3);
    const n = R.waterIndex(0.55), b20 = R.bowAngles(20, 0.55, n), b150 = R.bowAngles(150, 0.55, n);
    expect(deg(b20.maxima[0] - b20.geometric)).toBeCloseTo(2.646, 3);
    expect(deg(b150.spacing) / 0.53).toBeCloseTo(2.85, 2);
    expect(deg(R.bowAngles(500, 0.55, n).spacing) / 0.53).toBeCloseTo(1.28, 2);
    expect((2 * Math.PI * 500) / 0.55).toBeCloseTo(5712, 0);
  });
  it('maxima of Ai²(−x) at x = 1.0188, 3.2482, 4.8201 (= −a′_k); intensity normalised to 1 there', () => {
    const m = R.intensityMaxima(3);
    expect(m[0]).toBeCloseTo(1.018792971647471, 13); expect(m[1]).toBeCloseTo(3.248197582179837, 13); expect(m[2]).toBeCloseTo(4.820099211178736, 13);
    expect(R.airyIntensity(R.rainbowRay(1.333).D + m[0] / R.airyScale(500, 0.55, 1.333), 500, 0.55, 1.333)).toBeCloseTo(1, 12);
  });
  it('the cubic (Airy) phase agrees with brute-force integration of the full phase ka∫(D − θ)db: maxima converge to −a′_k as ka grows', () => {
    const n = 1.333, Rr = R.rainbowRay(n);
    for (const [ka, tol] of [[5e4, 0.02], [5e5, 0.01]] as [number, number][]) {
      const s = Math.cbrt((2 * ka * ka) / Rr.D2), dx = 0.005 / s;
      const ths = Array.from({ length: 1400 }, (_, i) => Rr.D - 1 / s + i * dx);
      const I = R.phaseIntegralIntensity(ths, ka, n, 0.12, 60000);
      const mx: number[] = [];
      for (let i = 1; i < I.length - 1; i++) if (I[i] > I[i - 1] && I[i] > I[i + 1]) mx.push((ths[i] - Rr.D) * s);
      R.intensityMaxima(3).forEach((x, k) => expect(Math.abs(mx[k] - x), `ka=${ka} max ${k + 1}`).toBeLessThan(tol));
    }
  }, 60000);
  it('worked numbers at 550 nm (n = 1.3343): a 0.5 mm drop puts the bright peak 0.31° inside the geometric bow, the first supernumerary 0.68° further in; 0.1 mm: 0.90° and 1.98°; 25 µm (fog): 2.3° and 5.0°', () => {
    const n = R.waterIndex(0.55);
    expect(n).toBeCloseTo(1.3343, 4);
    const b500 = R.bowAngles(500, 0.55, n), b100 = R.bowAngles(100, 0.55, n), b25 = R.bowAngles(25, 0.55, n);
    expect(deg(b500.maxima[0] - b500.geometric)).toBeCloseTo(0.309, 3); expect(deg(b500.spacing)).toBeCloseTo(0.677, 3);
    expect(deg(b100.maxima[0] - b100.geometric)).toBeCloseTo(0.905, 3); expect(deg(b100.spacing)).toBeCloseTo(1.980, 3);
    expect(deg(b25.maxima[0] - b25.geometric)).toBeCloseTo(2.28, 2); expect(deg(b25.spacing)).toBeCloseTo(4.99, 2);
    expect(b100.spacing / b500.spacing).toBeCloseTo(5 ** (2 / 3), 10); // spacing ∝ a^{−2/3}
  });
  it('colour: the CIE fit gives the expected peaks (ȳ max near 555 nm), and D65-white-ish input maps to near-equal sRGB', () => {
    const ys = Array.from({ length: 400 }, (_, i) => 380 + i);
    const peak = ys.reduce((b, l) => (R.cieXYZ(l)[1] > R.cieXYZ(b)[1] ? l : b), 380);
    expect(peak).toBeGreaterThanOrEqual(550); expect(peak).toBeLessThanOrEqual(565);
    const rgb = R.xyzToLinearRGB([0.9505, 1, 1.089]);
    rgb.forEach((c) => expect(c).toBeCloseTo(1, 2));
  });
});

describe('self-buckling column (Greenhill)', () => {
  it('√3 Ai(−y) + Bi(−y) = 0 at y₁ = 1.98635 (40-digit J_{−1/3} root), so wL³/EI = 7.8373', () => {
    expect(H.GREENHILL_Y).toBeCloseTo(G[1], 14);
    expect(H.GREENHILL_Q).toBeCloseTo(7.837347438943484, 12);
    expect(G[0]).toBeCloseTo(1.86635, 5); // first zero of J_{−1/3}: (2/3) y₁^{3/2}
  });
  it('independent check: RK4 shooting on θ″ = −(P̂ + qξ)θ hits θ(1) = 0 at the Airy roots, from q = 0 to Greenhill', () => {
    expect(Math.abs(H.shootTheta1(0, H.GREENHILL_Q))).toBeLessThan(1e-9);
    for (const q of [1e-3, 0.5, 2, 4, 6, 7.5]) {
      const P = H.criticalTopLoad(q);
      expect(Math.abs(H.shootTheta1(P, q)), `q=${q}`).toBeLessThan(1e-9);
      expect(Math.abs(H.shootTheta1(P * 1.01, q)), `q=${q}`).toBeGreaterThan(1e-4); // and it is a genuine root
    }
  });
  it("the interaction runs from Euler's π²/4 (q = 0) to 0 at q = 7.8373, with slope −2(¼ − 1/π²) = −0.297 at the start; Timoshenko's P + 0.3wL ≈ π²EI/4L² is within 5 %", () => {
    expect(H.criticalTopLoad(0)).toBe((Math.PI * Math.PI) / 4);
    expect(Math.abs(H.criticalTopLoad(H.GREENHILL_Q - 1e-9))).toBeLessThan(1e-6);
    const q = 1e-3; expect((Math.PI ** 2 / 4 - H.criticalTopLoad(q)) / q).toBeCloseTo(H.KAPPA, 3);
    expect(H.KAPPA).toBeCloseTo(0.29736, 5);
    for (const q2 of [1, 3, 5, 7]) expect(Math.abs((H.criticalTopLoad(q2) + 0.3 * q2) / (Math.PI ** 2 / 4) - 1), `q=${q2}`).toBeLessThan(0.05);
    expect(H.criticalTopLoad(1e-4 * 1.0001)).toBeCloseTo(Math.PI ** 2 / 4 - H.KAPPA * 1e-4, 8); // the two branches meet
  });
  it('the antenna-mast preset (60 × 3 mm steel tube, 12 m): weight 496 N, critical top load 600 N against Euler’s 750 N; √3 Ai(−y) + Bi(−y) = 2√(y/3) J_{−1/3}(⅔y^{3/2})', () => {
    const t = H.tube(0.06, 0.003, 200e9, 7850), L = 12, q = (t.w * L ** 3) / t.EI;
    expect(t.w * L).toBeCloseTo(496.4, 1);
    expect((H.criticalTopLoad(q) * t.EI) / (L * L)).toBeCloseTo(600.4, 1);
    expect((Math.PI ** 2 * t.EI) / (4 * L * L)).toBeCloseTo(749.7, 1);
    for (const y of [0.7, 1.3, 1.98635, 3.1]) {
      const z = (2 / 3) * y ** 1.5, a = airy(-y), jy = besselJY(1 / 3, z), Jm = 0.5 * jy.J - (Math.sqrt(3) / 2) * jy.Y; // J_{−1/3} = J cos(π/3) − Y sin(π/3)
      expect(Math.sqrt(3) * a.ai + a.bi).toBeCloseTo(2 * Math.sqrt(y / 3) * Jm, 13);
    }
  });
  it("Timoshenko's rule: P + 0.3wL stays within 5 % of Euler's load, but the top load it predicts is high from q ≈ 1.2: +5 % near q = 5.1, +32 % at q = 7, and still positive at Greenhill's height", () => {
    const rule = (q: number) => Math.PI ** 2 / 4 - 0.3 * q;
    let cross = 0; for (let q = 0.05; q < 3; q += 0.01) if (rule(q) > H.criticalTopLoad(q)) { cross = q; break; }
    expect(cross).toBeGreaterThan(1.1); expect(cross).toBeLessThan(1.3);
    expect(rule(5.1) / H.criticalTopLoad(5.1) - 1).toBeCloseTo(0.05, 2);
    expect(rule(7) / H.criticalTopLoad(7) - 1).toBeCloseTo(0.325, 2);
    expect(rule(H.GREENHILL_Q)).toBeGreaterThan(0.1);
  });
  it('the MOSFET page: 1 MV/cm level gaps 120–131 meV; 0.1 MV/cm gaps about kT; equivalent oxide ≈ 0.4 nm', () => {
    const s = Q.siliconLevels(1e8, 2), t = Q.siliconLevels(1e7, 2), meV = (j: number) => (j / Q.QE) * 1e3;
    expect(meV(s.unprimed[1].E - s.unprimed[0].E)).toBeCloseTo(131, 0); expect(meV(s.primed[0].E - s.unprimed[0].E)).toBeCloseTo(120, 0);
    expect(meV(t.primed[0].E - t.unprimed[0].E)).toBeCloseTo(25.9, 1); expect(meV(t.unprimed[1].E - t.unprimed[0].E)).toBeCloseTo(28.1, 1);
    expect(((s.unprimed[0].zMean * 1e9 * 3.9) / 11.7)).toBeCloseTo(0.39, 2);
    expect(Q.levels(Q.MN, Q.MN * Q.G0, 12)[11].zTurn * 1e6).toBeGreaterThan(60); // the widget counts 12 levels, enough for its 60 µm absorber range
  });
  it('worked numbers: a 100 mm solid timber pole (E = 10 GPa, 500 kg/m³) stands up to 21.5 m; a 60 × 3 mm steel tube to 20.2 m; a 20 mm steel rod to 8.0 m (E d²/16ρg under the cube root)', () => {
    const p = H.solidRod(0.1, 10e9, 500);
    expect(H.selfBucklingHeight(p.EI, p.w)).toBeCloseTo(21.53, 2);
    const t = H.tube(0.06, 0.003, 200e9, 7850);
    expect(H.selfBucklingHeight(t.EI, t.w)).toBeCloseTo(20.24, 2);
    const r = H.solidRod(0.02, 200e9, 7850);
    expect(H.selfBucklingHeight(r.EI, r.w)).toBeCloseTo(1.98635 * Math.cbrt((200e9 * 0.02 ** 2) / (16 * 7850 * 9.81)), 4); expect(H.selfBucklingHeight(r.EI, r.w)).toBeCloseTo(7.98, 2);
    // height grows only as d^{2/3} for a solid rod: doubling the diameter gives 2^{2/3} = 1.59 times the height
    const p2 = H.solidRod(0.2, 10e9, 500);
    expect(H.selfBucklingHeight(p2.EI, p2.w) / H.selfBucklingHeight(p.EI, p.w)).toBeCloseTo(2 ** (2 / 3), 12);
  });
  it('the buckled shape has zero slope at the base, zero curvature at the free top, and is normalised to 1 at the top', () => {
    const m = H.bucklingMode(3, H.criticalTopLoad(3), 400);
    expect(Math.abs(m.theta[400])).toBeLessThan(1e-9); expect(m.y[0]).toBeCloseTo(1, 12); expect(m.y[400]).toBe(0);
    expect(Math.abs((m.theta[1] - m.theta[0]) * 400)).toBeLessThan(0.02); // θ′(0) ≈ 0 (one-sided difference)
  });
});

describe('particle on a floor in a uniform force (triangular well)', () => {
  it('neutron above a mirror: l = 5.8686 µm, E₁ = 1.4067 peV, turning heights 13.72, 23.99, 32.40 µm (40-digit check; Nesvizhevsky et al. quote 13.7 and 24.0 µm, 1.4 peV)', () => {
    const lv = Q.levels(Q.MN, Q.MN * Q.G0, 3), { l } = Q.neutronScales();
    expect(l * 1e6).toBeCloseTo(5.8686275, 6);
    expect((lv[0].E / Q.QE) * 1e12).toBeCloseTo(1.4067188, 6);
    expect(lv.map((v) => v.zTurn * 1e6)).toEqual([expect.closeTo(13.721481, 5), expect.closeTo(23.990652, 5), expect.closeTo(32.398109, 5)]);
  });
  it('silicon (100) inversion layer at 1 MV/cm: lowest unprimed level 174.53 meV (m_z = 0.916), primed 294.84 meV (0.190), mean depth 1.16 nm', () => {
    const s = Q.siliconLevels(1e8, 1);
    expect((s.unprimed[0].E / Q.QE) * 1e3).toBeCloseTo(174.53142, 4);
    expect((s.primed[0].E / Q.QE) * 1e3).toBeCloseTo(294.84079, 4);
    expect(s.unprimed[0].zMean * 1e9).toBeCloseTo(1.16354, 4);
    const t = Q.siliconLevels(1e7, 1);
    expect((t.unprimed[0].E / Q.QE) * 1e3).toBeCloseTo(37.601654, 4); // energies scale as F^{2/3}
    expect((t.primed[0].E / Q.QE) * 1e3).toBeCloseTo(63.521523, 4);
    expect(t.unprimed[0].zMean * 1e9).toBeCloseTo(2.50678, 4); expect(t.primed[0].zMean * 1e9).toBeCloseTo(4.23477, 4);
    expect((Q.neutronScales().E0 / Q.QE) * 1e12).toBeCloseTo(0.6016, 4);
  });
  it('independent check: finite differences (6000 points, Sturm bisection) give the same dimensionless levels −a_k to 2e-5', () => {
    const fd = Q.fdEigen(4);
    [1, 2, 3, 4].forEach((k, i) => expect(Math.abs(fd[i] / -Q.levels(1, 1, 4)[i].a - 1), `k=${k}`).toBeLessThan(2e-5));
  });
  it('ψ_k is normalised (∫ψ² = 1, from ∫Ai² = Ai′(a_k)², DLMF 9.11.5), vanishes at the floor, and has ⟨z⟩ = (2/3) z_k', () => {
    const m = 1, F = 1, l = Q.scales(m, F).l;
    for (const lv of Q.levels(m, F, 3)) {
      const N = 20000, Z = 30 * l, h = Z / N;
      let s0 = 0, s1 = 0;
      for (let i = 0; i <= N; i++) { const z = i * h, p = Q.psi(lv, l, z) ** 2, w = i === 0 || i === N ? 0.5 : 1; s0 += w * p * h; s1 += w * z * p * h; }
      expect(s0, `k=${lv.k}`).toBeCloseTo(1, 8);
      expect(s1 / lv.zMean, `k=${lv.k}`).toBeCloseTo(1, 6);
      expect(Math.abs(Q.psi(lv, l, 0)) * Math.sqrt(l)).toBeLessThan(1e-14); // ψ is in units of l^{−1/2}
    }
    expect(airyInfo(Q.levels(1, 1, 1)[0].a).ai).toBeCloseTo(0, 14);
    expect(airy(0).ai).toBeCloseTo(0.355028, 6);
  });
});
