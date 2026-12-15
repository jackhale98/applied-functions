import { describe, expect, it } from 'vitest';
import { type BeamProblem, type End, extreme, isStable, solveBeam } from './beamStatic';
import { feStatic } from './__testutils__/feBeam';

const L = 2, EI = 3e4, P = 500, q = 800;
const base = (left: End, right: End, o: Partial<BeamProblem> = {}): BeamProblem => ({ L, EI, left, right, points: [], udls: [], ...o });
const rel = (a: number, b: number) => Math.abs(a / b - 1);

describe('textbook cases (Gere & Goodno, Mechanics of Materials, Appendix tables; Roark)', () => {
  it('cantilever, tip load: δ = PL³/3EI, θ = PL²/2EI, fixed-end moment PL', () => {
    const s = solveBeam(base('clamped', 'free', { points: [{ a: L, P }] }));
    expect(rel(s.v(L), (P * L ** 3) / (3 * EI))).toBeLessThan(1e-14);
    expect(rel(s.slope(L), (P * L * L) / (2 * EI))).toBeLessThan(1e-14);
    expect(rel(s.M(0), -P * L)).toBeLessThan(1e-14);
    expect(rel(s.reactions.left.F, P)).toBeLessThan(1e-14);
  });
  it('cantilever, uniform load: δ = qL⁴/8EI', () => {
    const s = solveBeam(base('clamped', 'free', { udls: [{ c: 0, d: L, q }] }));
    expect(rel(s.v(L), (q * L ** 4) / (8 * EI))).toBeLessThan(1e-14);
    expect(rel(s.M(0), -(q * L * L) / 2)).toBeLessThan(1e-14);
  });
  it('simply supported, central load: δ = PL³/48EI, M = PL/4', () => {
    const s = solveBeam(base('pinned', 'pinned', { points: [{ a: L / 2, P }] }));
    expect(rel(s.v(L / 2), (P * L ** 3) / (48 * EI))).toBeLessThan(1e-14);
    expect(rel(s.M(L / 2), (P * L) / 4)).toBeLessThan(1e-14);
  });
  it('simply supported, uniform load: δ = 5qL⁴/384EI, M = qL²/8', () => {
    const s = solveBeam(base('pinned', 'pinned', { udls: [{ c: 0, d: L, q }] }));
    expect(rel(s.v(L / 2), (5 * q * L ** 4) / (384 * EI))).toBeLessThan(1e-14);
    expect(rel(s.M(L / 2), (q * L * L) / 8)).toBeLessThan(1e-14);
  });
  it('simply supported, off-centre load at a = 3L/4 (b = L − a ≤ a): δ_max = Pb(L² − b²)^{3/2}/(9√3 L EI) at x = √((L² − b²)/3)', () => {
    const a = (3 * L) / 4, b = L - a, s = solveBeam(base('pinned', 'pinned', { points: [{ a, P }] }));
    const e = extreme(s.v, L, [a]);
    expect(rel(e.value, (P * b * (L * L - b * b) ** 1.5) / (9 * Math.sqrt(3) * L * EI))).toBeLessThan(1e-12);
    expect(Math.abs(e.x - Math.sqrt((L * L - b * b) / 3))).toBeLessThan(1e-6 * L);
  });
  it('fixed–fixed, uniform load: δ = qL⁴/384EI, end moments −qL²/12, mid-span qL²/24', () => {
    const s = solveBeam(base('clamped', 'clamped', { udls: [{ c: 0, d: L, q }] }));
    expect(rel(s.v(L / 2), (q * L ** 4) / (384 * EI))).toBeLessThan(1e-13);
    expect(rel(s.M(0), -(q * L * L) / 12)).toBeLessThan(1e-13);
    expect(rel(s.M(L), -(q * L * L) / 12)).toBeLessThan(1e-13);
    expect(rel(s.M(L / 2), (q * L * L) / 24)).toBeLessThan(1e-13);
  });
  it('fixed–fixed, central load: δ = PL³/192EI, end and mid moments ∓PL/8', () => {
    const s = solveBeam(base('clamped', 'clamped', { points: [{ a: L / 2, P }] }));
    expect(rel(s.v(L / 2), (P * L ** 3) / (192 * EI))).toBeLessThan(1e-13);
    expect(rel(s.M(0), (-P * L) / 8)).toBeLessThan(1e-13);
    expect(rel(s.M(L / 2), (P * L) / 8)).toBeLessThan(1e-13);
  });
  it('propped cantilever, uniform load: prop reaction 3qL/8, fixed-end moment −qL²/8, δ_max = qL⁴/(185EI) at x = 0.5785L from the clamp', () => {
    const s = solveBeam(base('clamped', 'pinned', { udls: [{ c: 0, d: L, q }] }));
    expect(rel(s.reactions.right.F, (3 * q * L) / 8)).toBeLessThan(1e-13);
    expect(rel(s.M(0), -(q * L * L) / 8)).toBeLessThan(1e-13);
    const e = extreme(s.v, L);
    // exact: x = (15 − √33)L/16 = 0.578 46 L from the clamp, δ = qL⁴/184.6 EI
    expect(Math.abs(e.x / L - (15 - Math.sqrt(33)) / 16)).toBeLessThan(1e-7);
    expect(Math.abs((q * L ** 4) / (EI * e.value) - 184.6)).toBeLessThan(0.05);
  });
});

describe('consistency', () => {
  const cases: [End, End][] = [['clamped', 'free'], ['free', 'clamped'], ['pinned', 'pinned'], ['clamped', 'pinned'], ['pinned', 'clamped'], ['clamped', 'clamped']];
  const loads = { points: [{ a: 0.5, P: 300 }, { a: 1.25, P: -120 }, { a: L, P: 50 }], udls: [{ c: 0.25, d: 1.5, q: 400 }, { c: 0, d: L, q: 90 }] };
  it('matches an independent finite-element model (80 Hermite elements, exact at nodes) to 1e-10', () => {
    for (const [l, r] of cases) {
      const s = solveBeam(base(l, r, loads)), fe = feStatic(80, L, EI, l, r, loads.points, loads.udls);
      let w = 0, sc = 0;
      fe.v.forEach((v, i) => { const x = (L * i) / 80; w = Math.max(w, Math.abs(s.v(x) - v), Math.abs(s.slope(x) - fe.th[i]) * L); sc = Math.max(sc, Math.abs(v)); });
      expect(w / sc).toBeLessThan(1e-10);
    }
  });
  it('the ends satisfy their conditions and the reactions balance the loads (forces and moments)', () => {
    const total = loads.points.reduce((a, p) => a + p.P, 0) + loads.udls.reduce((a, u) => a + u.q * (u.d - u.c), 0);
    const momentAbout0 = loads.points.reduce((a, p) => a + p.P * p.a, 0) + loads.udls.reduce((a, u) => a + (u.q * (u.d * u.d - u.c * u.c)) / 2, 0);
    for (const [l, r] of cases) {
      const s = solveBeam(base(l, r, loads)), R = s.reactions;
      expect(Math.abs(R.left.F + R.right.F - total) / total).toBeLessThan(1e-12);
      // moments about x = 0 (clockwise positive): loads − right reaction × L + support moments (hogging reaction moments)
      expect(Math.abs(momentAbout0 - R.right.F * L + R.left.M - R.right.M) / momentAbout0).toBeLessThan(1e-12);
      const chk = (end: End, x: number) => {
        const tiny = 1e-9;
        if (end !== 'free') expect(Math.abs(s.v(x))).toBeLessThan(tiny);
        if (end === 'clamped') expect(Math.abs(s.slope(x))).toBeLessThan(tiny);
        if (end !== 'clamped') expect(Math.abs(s.M(x))).toBeLessThan(1e-9 * total * L);
      };
      chk(l, 0); chk(r, L);
    }
  });
  it('shear is the slope of the bending moment (V = dM/dx) away from point loads', () => {
    const s = solveBeam(base('clamped', 'pinned', loads));
    for (const x of [0.1, 0.4, 0.9, 1.6, 1.9]) { const h = 1e-5; expect((s.M(x + h) - s.M(x - h)) / (2 * h)).toBeCloseTo(s.V(x), 4); }
  });
  it('a point load makes the shear jump by P', () => {
    const s = solveBeam(base('pinned', 'pinned', { points: [{ a: 0.7, P }] }));
    expect(s.V(0.7 - 1e-9) - s.V(0.7 + 1e-9)).toBeCloseTo(P, 6);
  });
  it('superposition: two load sets solved together equal the sum of each', () => {
    const a = solveBeam(base('clamped', 'pinned', { points: loads.points })), b = solveBeam(base('clamped', 'pinned', { udls: loads.udls })), c = solveBeam(base('clamped', 'pinned', loads));
    for (const x of [0.3, 1, 1.7]) expect(c.v(x)).toBeCloseTo(a.v(x) + b.v(x), 15);
  });
  it('mechanisms are refused: free–free, pinned–free, free–pinned', () => {
    expect(isStable('free', 'free')).toBe(false);
    expect(isStable('pinned', 'free')).toBe(false);
    expect(isStable('free', 'pinned')).toBe(false);
    expect(() => solveBeam(base('pinned', 'free'))).toThrow();
    for (const [l, r] of cases) expect(isStable(l, r)).toBe(true);
  });
  it('a load at the free end of a cantilever is counted (the end condition is applied just outside the beam)', () => {
    const s = solveBeam(base('clamped', 'free', { points: [{ a: L, P }] }));
    expect(s.v(L)).toBeGreaterThan(0);
    expect(s.reactions.right.F).toBeCloseTo(0, 12);
  });
});

describe('worked examples on the page', () => {
  const g = 9.81, tube = (D: number, t: number) => ({ A: (Math.PI / 4) * (D * D - (D - 2 * t) ** 2), I: (Math.PI / 64) * (D ** 4 - (D - 2 * t) ** 4) });
  it('robot link: 40 × 2 aluminium tube, 1 m, 49 N at the tip plus self-weight → 5.48 + 0.27 = 5.74 mm, 24.1 MPa', () => {
    const { A, I } = tube(0.04, 0.002), EI = 69e9 * I, qs = 2700 * A * g;
    expect(I * 1e12).toBeCloseTo(43216, 0);
    const pl = solveBeam({ L: 1, EI, left: 'clamped', right: 'free', points: [{ a: 1, P: 49 }], udls: [] }), all = solveBeam({ L: 1, EI, left: 'clamped', right: 'free', points: [{ a: 1, P: 49 }], udls: [{ c: 0, d: 1, q: qs }] });
    expect(pl.v(1) * 1000).toBeCloseTo(5.48, 2);
    expect(all.v(1) * 1000).toBeCloseTo(5.74, 2);
    expect((Math.abs(all.M(0)) * 0.02) / I / 1e6).toBeCloseTo(24.1, 1);
  });
  it('gantry: 20 × 60 aluminium bar, 1.5 m pinned, 300 N mid-span plus self-weight → 0.93 mm, L/1600', () => {
    const I = (0.02 * 0.06 ** 3) / 12, qs = 2700 * 0.02 * 0.06 * g;
    const s = solveBeam({ L: 1.5, EI: 69e9 * I, left: 'pinned', right: 'pinned', points: [{ a: 0.75, P: 300 }], udls: [{ c: 0, d: 1.5, q: qs }] });
    expect(s.v(0.75) * 1000).toBeCloseTo(0.93, 2);
    expect(Math.round(1.5 / s.v(0.75) / 100) * 100).toBe(1600);
  });
  it('welded pipe: DN 50 (60.3 × 3.9) steel, 3 m, 250 N/m plus self-weight → 1.16 mm, 227 N·m at the welds, twice mid-span', () => {
    const { A, I } = tube(0.0603, 0.0039), q = 250 + 7850 * A * g;
    const s = solveBeam({ L: 3, EI: 200e9 * I, left: 'clamped', right: 'clamped', points: [], udls: [{ c: 0, d: 3, q }] });
    expect(s.v(1.5) * 1000).toBeCloseTo(1.16, 2);
    expect(-s.M(0)).toBeCloseTo(227, 0);
    expect(-s.M(0) / s.M(1.5)).toBeCloseTo(2, 10);
  });
  it('shear-deformation estimate (E/κG)(h/L)² for steel (ν = 0.3, κ = 5/6): 3.1 % at L/h = 10, 0.78 % at 20', () => {
    const r = (Lh: number) => (2 * 1.3) / (5 / 6) / Lh ** 2;
    expect(r(10) * 100).toBeCloseTo(3.12, 2);
    expect(r(20) * 100).toBeCloseTo(0.78, 2);
  });
});
