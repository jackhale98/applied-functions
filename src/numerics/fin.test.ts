import { describe, expect, it } from 'vitest';
import { finGeometry, heatRatio, lengthForFraction, profile, profileNaive, solveFin, type Fin } from './fin';
import { gaussLegendre01 } from './quadrature';

const rel = (a: number, b: number) => Math.abs(a / b - 1);
const pin = (o: Partial<Fin> = {}): Fin => ({ k: 170, h: 15, L: 0.03, shape: { kind: 'pin', D: 0.003 }, tip: 'convective', ...o });

/** Independent check: second-order finite differences on N (even) intervals, convective or insulated tip. Returns base heat per kelvin. */
function fdFin(f: Fin, N: number): { q: number; theta: Float64Array } {
  const { P, Ac } = finGeometry(f.shape), m2 = (f.h * P) / (f.k * Ac), d = f.L / N, bi = f.tip === 'convective' ? (2 * d * f.h) / f.k : 0;
  // tridiagonal for θ_1 … θ_N (θ_0 = 1)
  const a = new Float64Array(N + 1), b = new Float64Array(N + 1), c = new Float64Array(N + 1), r = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) { a[i] = 1; b[i] = -(2 + m2 * d * d); c[i] = 1; }
  r[1] = -1; a[N] = 2; b[N] -= bi; // ghost node at the tip
  for (let i = 2; i <= N; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; r[i] -= w * r[i - 1]; }
  const t = new Float64Array(N + 1); t[0] = 1; t[N] = r[N] / b[N];
  for (let i = N - 1; i >= 1; i--) t[i] = (r[i] - c[i] * t[i + 1]) / b[i];
  // base heat from the energy balance (Simpson's rule over the sides, plus the tip), which avoids differencing nearly equal θ values
  let side = t[0] + t[N]; for (let i = 1; i < N; i++) side += (i % 2 ? 4 : 2) * t[i];
  return { q: (f.h * P * side * d) / 3 + (f.tip === 'convective' ? f.h * Ac * t[N] : 0), theta: t };
}

describe('straight fin', () => {
  it('agrees with an independent finite-difference solution (4000 and 8000 intervals, Richardson-extrapolated) to 1e-8, both tip conditions', () => {
    for (const h of [5, 50, 500]) for (const k of [0.17, 15, 170, 400]) for (const tip of ['convective', 'insulated'] as const) {
      const f = pin({ h, k, tip }), fd1 = fdFin(f, 4000), fd = fdFin(f, 8000), r = solveFin(f);
      expect(rel(r.q, (4 * fd.q - fd1.q) / 3), `h=${h} k=${k} ${tip}`).toBeLessThan(1e-8);
      for (const i of [0, 2000, 5000, 8000]) expect(Math.abs(r.theta((i / 8000) * f.L) - fd.theta[i])).toBeLessThan(1e-5);
    }
  });
  it('profile satisfies θ″ = m²θ, θ(0) = 1 and the convective tip condition −kθ′(L) = hθ(L)', () => {
    const f = pin({ h: 80, k: 45 }), r = solveFin(f), e = 1e-4 * f.L;
    expect(r.theta(0)).toBeCloseTo(1, 14);
    for (const x of [0.2, 0.5, 0.8].map((s) => s * f.L)) {
      const d2 = (r.theta(x + e) - 2 * r.theta(x) + r.theta(x - e)) / (e * e);
      expect(rel(d2, r.m ** 2 * r.theta(x))).toBeLessThan(1e-6);
    }
    const dL = (3 * r.theta(f.L) - 4 * r.theta(f.L - e) + r.theta(f.L - 2 * e)) / (2 * e);
    expect(rel(-f.k * dL, f.h * r.theta(f.L))).toBeLessThan(1e-6);
  });
  it('energy balance: base heat = convection from the sides + the tip, to 1e-12', () => {
    const GL = gaussLegendre01(30);
    for (const h of [5, 50, 2000]) {
      const f = pin({ h }), r = solveFin(f);
      let side = 0; for (let i = 0; i < GL.x.length; i++) side += GL.w[i] * r.theta(GL.x[i] * f.L);
      side *= f.h * r.P * f.L;
      expect(rel(side + f.h * r.Ac * r.tipTheta, r.q), `h=${h}`).toBeLessThan(1e-12);
    }
  });
  it('insulated tip: q = M tanh mL and η = tanh(mL)/(mL); infinite fin: q = M', () => {
    for (const L of [0.001, 0.03, 0.3]) {
      const r = solveFin(pin({ L, tip: 'insulated' }));
      expect(rel(r.q, r.M * Math.tanh(r.mL))).toBeLessThan(1e-14);
      expect(rel(r.eta, Math.tanh(r.mL) / r.mL)).toBeLessThan(1e-14);
    }
    expect(solveFin(pin({ tip: 'infinite' })).q).toBe(solveFin(pin()).M);
  });
  it('stable form agrees with the cosh/sinh form to 1e-13 for mL ≤ 50, and stays finite at mL = 800 where the cosh form gives NaN or 0', () => {
    for (const mL of [0.01, 1, 10, 50]) for (const a of [0, 0.05, 1, 3]) for (const s of [0, 0.3, 0.9, 1]) {
      const v = profile(mL, 1, a, s), n = profileNaive(mL, 1, a, s);
      expect(Math.abs(v - n) / Math.max(v, 1e-300), `mL=${mL} a=${a} ξ=${s}`).toBeLessThan(1e-13);
    }
    expect(profileNaive(800, 1, 0.1, 0.01)).toBeNaN(); expect(profileNaive(800, 1, 0.1, 0.5)).toBe(0);
    expect(profile(800, 1, 0.1, 0.01)).toBeCloseTo(Math.exp(-8), 15); expect(profile(800, 1, 0.1, 0.5)).toBeGreaterThan(0);
    expect(heatRatio(800, 0)).toBe(1);
  });
});

describe('numbers quoted on the page', () => {
  it('aluminium pin, D = 3 mm, L = 30 mm, h = 15: mL = 0.33, η = 96 %, 4.19 mW/K, effectiveness 39.5', () => {
    const r = solveFin(pin());
    expect(r.mL).toBeCloseTo(0.325, 3); expect(r.eta).toBeCloseTo(0.964, 3);
    expect(r.q * 1000).toBeCloseTo(4.19, 2); expect(r.eff).toBeCloseTo(39.5, 1);
  });
  it('same pin in stainless steel: η = 72 %; in ABS: η = 9.5 % and effectiveness 3.9', () => {
    expect(solveFin(pin({ k: 15 })).eta).toBeCloseTo(0.72, 2);
    const abs = solveFin(pin({ k: 0.17 })); expect(abs.eta).toBeCloseTo(0.095, 3); expect(abs.eff).toBeCloseTo(3.9, 1);
  });
  it('tanh mL: 76 % of the infinite fin at mL = 1, 96 % at 2, 99.5 % at 3; 99 % needs mL = 2.65', () => {
    expect(Math.tanh(1)).toBeCloseTo(0.76, 2); expect(Math.tanh(2)).toBeCloseTo(0.96, 2); expect(Math.tanh(3)).toBeCloseTo(0.995, 3);
    expect(lengthForFraction(1, 0.99)).toBeCloseTo(2.65, 2);
  });
  it('doubling a fin with mL = 2 adds 3.7 % more heat', () => { expect(Math.tanh(4) / Math.tanh(2) - 1).toBeCloseTo(0.037, 3); });
  it('the corrected length L + A_c/P is within 0.5 % of the convective-tip result over a grid with Bi ≤ 0.1', () => {
    let mx = 0;
    for (const h of [2, 5, 10, 20, 50, 100, 200, 500, 1000]) for (const k of [0.2, 1, 15, 45, 170, 400]) for (const D of [0.001, 0.003, 0.01]) for (const L of [0.005, 0.01, 0.03, 0.1]) {
      if ((h * D) / 2 / k > 0.1) continue;
      const f = pin({ h, k, L, shape: { kind: 'pin', D } });
      mx = Math.max(mx, rel(solveFin({ ...f, tip: 'corrected' }).q, solveFin(f).q));
    }
    expect(mx).toBeLessThan(0.005);
  });
  it('plate geometry: P = 2(w + t), A_c = wt, and the corrected length is L + wt/(2(w + t)) ≈ L + t/2 for a wide plate', () => {
    const g = finGeometry({ kind: 'plate', t: 0.002, w: 0.05 });
    expect(g.P).toBeCloseTo(0.104, 12); expect(g.Ac).toBeCloseTo(1e-4, 12);
    expect(solveFin({ k: 170, h: 20, L: 0.03, shape: { kind: 'plate', t: 0.002, w: 0.05 }, tip: 'corrected' }).Lc - 0.03).toBeCloseTo(0.000962, 6);
  });
});

/** Independent check for the annular fin: finite volumes for (rθ′)′ = m² r θ on [r1, r2], θ(r1) = 1, θ′(r2) = 0. */
function fdAnnular(m: number, r1: number, r2: number, N: number): Float64Array {
  const d = (r2 - r1) / N, a = new Float64Array(N + 1), b = new Float64Array(N + 1), c = new Float64Array(N + 1), rhs = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) {
    const r = r1 + i * d, rw = r - d / 2, re = r + d / 2;
    if (i < N) { a[i] = rw; c[i] = re; b[i] = -(rw + re) - m * m * r * d * d; }
    else { a[i] = rw; b[i] = -rw - (m * m * r * d * d) / 2; c[i] = 0; } // half cell at the insulated rim
  }
  rhs[1] = -a[1]; // θ_0 = 1 moved to the right
  for (let i = 2; i <= N; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; rhs[i] -= w * rhs[i - 1]; }
  const t = new Float64Array(N + 1); t[0] = 1; t[N] = rhs[N] / b[N];
  for (let i = N - 1; i >= 1; i--) t[i] = (rhs[i] - c[i] * t[i + 1]) / b[i];
  return t;
}

describe('annular fin', () => {
  const base = { k: 170, h: 50, t: 0.001, r1: 0.0125, r2: 0.025 };
  it('temperature agrees with an independent finite-volume solution (Richardson from 2000 and 4000 cells) to 1e-8', async () => {
    const { solveAnnular } = await import('./fin');
    for (const [h, k, r2] of [[50, 170, 0.025], [25, 15, 0.025], [500, 45, 0.04]]) {
      const r = solveAnnular({ ...base, h, k, r2 }), f1 = fdAnnular(r.m, base.r1, r2, 2000), f2 = fdAnnular(r.m, base.r1, r2, 4000);
      for (const j of [500, 1000, 2000]) {
        const ext = (4 * f2[2 * j] - f1[j]) / 3, rr = base.r1 + (j / 2000) * (r2 - base.r1);
        expect(Math.abs(r.theta(rr) - ext), `h=${h} k=${k} r=${rr}`).toBeLessThan(1e-8);
      }
    }
  });
  it('energy balance: base heat = convection from both faces, ∫ 2h θ 2πr dr, to 1e-12', async () => {
    const { solveAnnular } = await import('./fin');
    const GL = gaussLegendre01(40);
    for (const h of [5, 50, 2000]) {
      const r = solveAnnular({ ...base, h }); let s = 0;
      for (let i = 0; i < GL.x.length; i++) { const rr = base.r1 + GL.x[i] * (base.r2 - base.r1); s += GL.w[i] * 2 * h * r.theta(rr) * 2 * Math.PI * rr; }
      expect(rel(s * (base.r2 - base.r1), r.q), `h=${h}`).toBeLessThan(1e-12);
    }
  });
  it('θ(r₁) = 1 and θ′(r₂) = 0', async () => {
    const { solveAnnular } = await import('./fin');
    const r = solveAnnular(base), e = 1e-6;
    expect(r.theta(base.r1)).toBeCloseTo(1, 14);
    expect(Math.abs((3 * r.theta(base.r2) - 4 * r.theta(base.r2 - e) + r.theta(base.r2 - 2 * e)) / (2 * e))).toBeLessThan(1e-6);
  });
  it('on a very large tube (r₁ = 100 m) it becomes the straight fin: η → tanh(mL)/(mL) to 1e-5', async () => {
    const { solveAnnular } = await import('./fin');
    const r = solveAnnular({ ...base, r1: 100, r2: 100.02 });
    expect(rel(r.eta, r.etaStraight)).toBeLessThan(1e-5);
  });
  it('stays finite for m r₂ = 10 000 (scaled Bessel functions), where I₀ alone would overflow', async () => {
    const { solveAnnular } = await import('./fin');
    const r = solveAnnular({ k: 1, h: 5000, t: 1e-4, r1: 0.5, r2: 1 });
    expect(Number.isFinite(r.q) && r.q > 0).toBe(true); expect(r.theta(0.5)).toBeCloseTo(1, 12); expect(r.theta(0.51)).toBeLessThan(1e-40);
    expect(rel(r.q, 2 * Math.PI * 0.5 * Math.sqrt(2 * 5000 * 1 * 1e-4))).toBeLessThan(1e-3); // so short-ranged it acts like an infinitely long fin: q = 2πr₁ · k t m = 2πr₁ √(2hkt)
  });
  it('page numbers: Al fin 1 mm thick on a 25 mm tube, h = 50: to 50 mm diameter η = 95.9 % (straight fin of the same length 97.0 %), 0.141 W/K; to 80 mm diameter η = 79.4 % (straight 87.4 %), 0.360 W/K', async () => {
    const { solveAnnular } = await import('./fin');
    const a = solveAnnular(base), b = solveAnnular({ ...base, r2: 0.04 });
    expect(a.eta).toBeCloseTo(0.959, 3); expect(a.etaStraight).toBeCloseTo(0.970, 3); expect(a.q).toBeCloseTo(0.141, 3);
    expect(b.eta).toBeCloseTo(0.794, 3); expect(b.etaStraight).toBeCloseTo(0.874, 3); expect(b.q).toBeCloseTo(0.360, 3);
  });
});

describe('annular vs straight (page claims)', () => {
  it('an annular fin is less efficient than a straight fin of the same length, and the gap grows as the tube gets smaller relative to the fin', async () => {
    const { solveAnnular } = await import('./fin');
    for (const mL of [0.2, 1, 3]) {
      let prevGap = -1;
      for (const r1 of [1, 0.1, 0.03, 0.01, 0.003]) { // L = 0.02 m fixed, tube shrinking
        const L = 0.02, k = 170, t = 0.001, h = (mL / L) ** 2 * k * t / 2, r = solveAnnular({ k, h, t, r1, r2: r1 + L });
        const gap = r.etaStraight - r.eta;
        expect(gap, `mL=${mL} r1=${r1}`).toBeGreaterThan(0);
        expect(gap).toBeGreaterThan(prevGap); prevGap = gap;
      }
    }
  });
});
