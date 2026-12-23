import { describe, expect, it } from 'vitest';
import { hetenyi, infiniteBeam, solveFoundation, type FoundationProblem } from './foundation';
import { solveBeam, type End } from './beamStatic';
import { feStatic } from './__testutils__/feBeam';

const EI = 6.4e6, k = 4e7, P = 1e5; // a heavy rail on firm track: β ≈ 1.12 /m
const beta = (k / (4 * EI)) ** 0.25;
const prob = (o: Partial<FoundationProblem>): FoundationProblem => ({ L: 20, EI, k, left: 'free', right: 'free', points: [], udls: [], ...o });
const rel = (a: number, b: number) => Math.abs(a / b - 1);

describe('Hetényi solutions', () => {
  it('the auxiliary functions obey A′ = −2B, B′ = C, C′ = −2D, D′ = −A', () => {
    const { A, B, C, D } = hetenyi, h = 1e-6;
    for (const t of [0.1, 0.7, 2, 4.5]) {
      const d = (f: (t: number) => number) => (f(t + h) - f(t - h)) / (2 * h);
      expect(d(A)).toBeCloseTo(-2 * B(t), 8); expect(d(B)).toBeCloseTo(C(t), 8); expect(d(C)).toBeCloseTo(-2 * D(t), 8); expect(d(D)).toBeCloseTo(-A(t), 8);
    }
  });
  it('a long beam with a central load matches the infinite beam: v = Pβ/2k, M = P/4β under the load', () => {
    const s = solveFoundation(prob({ points: [{ a: 10, P }] })), inf = infiniteBeam(P, EI, k);
    expect(rel(s.v(10), inf.v0)).toBeLessThan(1e-9);
    expect(rel(s.M(10), inf.M0)).toBeLessThan(1e-9);
    // deflection first crosses zero (the rail lifts) at 3π/4β; moment at π/4β
    expect(Math.abs(s.v(10 + inf.firstZero))).toBeLessThan(1e-7 * inf.v0); // the ends, 8/β away, leave ~e^{−2β·8}
    expect(Math.abs(s.M(10 + inf.momentZero))).toBeLessThan(1e-7 * inf.M0);
  });
  it('a load at the free end of a long beam: v = 2Pβ/k, largest moment 0.3224 P/β at βx = π/4', () => {
    const s = solveFoundation(prob({ points: [{ a: 0, P }] }));
    expect(rel(s.v(0), (2 * P * beta) / k)).toBeLessThan(1e-9);
    expect(rel(-s.M(Math.PI / (4 * beta)), (P / beta) * Math.exp(-Math.PI / 4) * Math.sin(Math.PI / 4))).toBeLessThan(1e-9);
    expect(Math.exp(-Math.PI / 4) * Math.sin(Math.PI / 4)).toBeCloseTo(0.3224, 4);
  });
  it('a free–free beam under a uniform load settles evenly: v = q/k, no bending', () => {
    for (const L of [0.3, 5, 40]) {
      const s = solveFoundation(prob({ L, udls: [{ c: 0, d: L, q: 2e4 }] }));
      for (const x of [0, L / 3, L]) { expect(rel(s.v(x), 2e4 / k)).toBeLessThan(1e-12); expect(Math.abs(s.M(x))).toBeLessThan(1e-9 * 2e4 * L * L); }
    }
  });
});

describe('consistency', () => {
  const loads = { points: [{ a: 1.5, P: 8e4 }, { a: 3.25, P: 1.2e5 }, { a: 6, P: -2e4 }], udls: [{ c: 0.5, d: 4.5, q: 3e4 }] };
  const ends: [End, End][] = [['free', 'free'], ['pinned', 'pinned'], ['clamped', 'free'], ['clamped', 'clamped'], ['pinned', 'free'], ['free', 'clamped']];
  it('matches an independent finite-element model with a consistent foundation matrix (480 elements, loads on nodes) to 1e-8', () => {
    for (const [l, r] of ends) {
      const L = 6, s = solveFoundation(prob({ L, left: l, right: r, ...loads })), fe = feStatic(480, L, EI, l, r, loads.points, loads.udls, k);
      let w = 0, sc = 0;
      fe.v.forEach((v, i) => { w = Math.max(w, Math.abs(s.v((L * i) / 480) - v)); sc = Math.max(sc, Math.abs(v)); });
      expect(w / sc).toBeLessThan(1e-8);
    }
  });
  it('supports plus foundation carry exactly the applied load', () => {
    const total = loads.points.reduce((a, p) => a + p.P, 0) + loads.udls.reduce((a, u) => a + u.q * (u.d - u.c), 0);
    for (const [l, r] of ends) {
      const R = solveFoundation(prob({ L: 6, left: l, right: r, ...loads })).reactions;
      expect(Math.abs(R.left + R.right + R.foundation - total) / total).toBeLessThan(1e-9);
      if (l === 'free') expect(Math.abs(R.left) / total).toBeLessThan(1e-12);
    }
  });
  it('satisfies EI v⁗ + k v = q between loads (fourth derivative from the shear)', () => {
    const s = solveFoundation(prob({ L: 6, left: 'clamped', right: 'pinned', ...loads }));
    for (const x of [0.25, 1, 2.2, 4, 5.5]) {
      const h = 1e-4, v4 = -(s.V(x + h) - s.V(x - h)) / (2 * h) / EI, q = x > 0.5 && x < 4.5 ? 3e4 : 0;
      expect(Math.abs(EI * v4 + k * s.v(x) - q) / 1e5).toBeLessThan(1e-5);
    }
  });
  it('a soft foundation (βL = 0.01) reduces to the plain beam', () => {
    const L = 2, kk = 4 * EI * (0.01 / L) ** 4;
    for (const [l, r] of [['clamped', 'free'], ['pinned', 'pinned'], ['clamped', 'clamped']] as [End, End][]) {
      const a = solveFoundation({ L, EI, k: kk, left: l, right: r, points: [{ a: 1.3, P }], udls: [] }), b = solveBeam({ L, EI, left: l, right: r, points: [{ a: 1.3, P }], udls: [] });
      expect(rel(a.v(1.3), b.v(1.3))).toBeLessThan(1e-6);
    }
  });
  it('stays finite and decoupled for very long beams (βL = 500: no overflow)', () => {
    const L = 500 / beta, s = solveFoundation(prob({ L, points: [{ a: L / 2, P }] }));
    expect(rel(s.v(L / 2), (P * beta) / (2 * k))).toBeLessThan(1e-12);
    expect(Number.isFinite(s.v(0))).toBe(true);
  });
});

describe('worked numbers on the page', () => {
  const rail = { EI: 6.38e6, k: 3.4e7 }, P0 = 20000 * 9.81 / 2;
  it('UIC 60 on 34 MN/m²: β = 1.074 /m, 1/β = 0.93 m, 1.55 mm and 22.8 kN·m under a 98 kN wheel, lift peaks 0.067 mm at 2.9 m', () => {
    const s = solveFoundation({ L: 30, ...rail, left: 'free', right: 'free', points: [{ a: 15, P: P0 }], udls: [] });
    expect(s.beta).toBeCloseTo(1.074, 3);
    expect(s.v(15) * 1000).toBeCloseTo(1.55, 2);
    expect(s.M(15) / 1000).toBeCloseTo(22.8, 1);
    expect((3 * Math.PI) / (4 * s.beta)).toBeCloseTo(2.19, 2);
    expect(-s.v(15 + Math.PI / s.beta) * 1000).toBeCloseTo(0.067, 3);
    expect(Math.PI / s.beta).toBeCloseTo(2.92, 2);
  });
  it('a second wheel 2.5 m along: 1.50 mm and 20.7 kN·m under each', () => {
    const s = solveFoundation({ L: 30, ...rail, left: 'free', right: 'free', points: [{ a: 13.5, P: P0 }, { a: 16, P: P0 }], udls: [] });
    expect(s.v(13.5) * 1000).toBeCloseTo(1.5, 2);
    expect(s.M(13.5) / 1000).toBeCloseTo(20.7, 1);
  });
  it('dead weight of the rail alone (60 kg/m) settles it 0.017 mm; a float 1.2 m wide has k = ρgb = 11.8 kN/m²; the block preset has βL ≈ 0.64', () => {
    expect((60 * 9.81) / rail.k * 1000).toBeCloseTo(0.017, 3);
    expect(1000 * 9.81 * 1.2 / 1000).toBeCloseTo(11.8, 1);
    expect(((rail.k / (4 * rail.EI)) ** 0.25) * 0.6).toBeCloseTo(0.64, 2);
  });
  it('weightless beam on a bed that cannot pull: contact ends at βx = π/2 and the load point is 9 % worse than Winkler', () => {
    // contact region |x| ≤ c behaves as a free–free beam (no moment or shear passes into the unloaded part beyond); c solves v(±c) = 0
    const run = (c: number) => solveFoundation({ L: 2 * c, EI: 1, k: 4, left: 'free', right: 'free', points: [{ a: c, P: 1 }], udls: [] });
    let lo = 1, hi = 2.3;
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (run(m).v(2 * m) > 0) lo = m; else hi = m; }
    expect(lo).toBeCloseTo(Math.PI / 2, 10);
    const s = run(lo);
    expect(s.v(lo) / (1 / 8)).toBeCloseTo(1.09, 2);
    expect(s.M(lo) / (1 / 4)).toBeCloseTo(1.09, 2);
  });
});

it('reactions balance the load: supports + ∫k v dx = everything applied, for loads over a support too', () => {
  for (const p of [prob({ L: 4, left: 'pinned', right: 'pinned', points: [{ a: 1.3, P }] }), prob({ L: 4, left: 'clamped', right: 'free', udls: [{ c: 0, d: 4, q: 2e4 }] }), prob({ L: 6, points: [{ a: 1, P }, { a: 4, P }] })]) {
    const s = solveFoundation(p), n = 4000, h = p.L / n; let F = 0;
    for (let i = 0; i <= n; i++) F += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * k * s.v(i * h);
    F *= h / 3;
    const load = p.points.reduce((a, q) => a + q.P, 0) + p.udls.reduce((a, u) => a + u.q * (u.d - u.c), 0);
    expect(rel(s.reactions.foundation, F)).toBeLessThan(1e-6);
    expect(rel(s.reactions.left + s.reactions.right + F, load)).toBeLessThan(1e-6);
  }
});
