import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import {
  X_ASYM, X_SWITCH, clothoidSegment, fAsym, fresnel, fresnelAsym, fresnelCF, fresnelSeries, gAsym, minTransition, plainArcTurn, symmetricTurn, turnDynamics,
} from './fresnel';
import { gaussLegendre01 } from './quadrature';

const relErr = (a: number, b: number) => (b === 0 ? Math.abs(a) : Math.abs(a / b - 1));

describe('Fresnel integrals against mpmath (40 digits)', () => {
  it('C and S agree to 1e-15 relative for 0 ≤ x ≤ 10⁶', () => {
    for (const [x, C, S] of ref.fresnel as number[][]) {
      const r = fresnel(x);
      expect(relErr(r.C, C), `C(${x})`).toBeLessThan(1e-15);
      expect(relErr(r.S, S), `S(${x})`).toBeLessThan(1e-15);
    }
  });
  it('auxiliary functions f and g agree to 2e-14 relative', () => {
    for (const [x, , , f, g] of ref.fresnel as number[][]) {
      if (x < 0.1) continue; // f, g → ½ near 0, checked to absolute accuracy below
      const r = fresnel(x);
      expect(relErr(r.f, f), `f(${x})`).toBeLessThan(2e-14);
      expect(relErr(r.g, g), `g(${x})`).toBeLessThan(2e-14);
    }
    expect(fresnel(0).f).toBe(0.5); expect(fresnel(0).g).toBe(0.5);
  });
  it('the series and the continued fraction agree best (below 1e-15) for 1.5 ≤ x ≤ 1.7: why the switch is at 1.5', () => {
    expect(X_SWITCH).toBe(1.5);
    for (let x = 1.5; x <= 1.7; x += 0.002) {
      const a = fresnelSeries(x), b = fresnelCF(x);
      expect(Math.abs(a.C - b.C), `C(${x})`).toBeLessThan(1e-15);
      expect(Math.abs(a.S - b.S), `S(${x})`).toBeLessThan(1e-15);
    }
    // either side the disagreement grows: the series loses digits to cancellation, the fraction converges slowly
    const e4 = Math.max(Math.abs(fresnelSeries(4).C - fresnelCF(4).C), Math.abs(fresnelSeries(4).S - fresnelCF(4).S));
    expect(e4).toBeGreaterThan(1e-9); expect(e4).toBeLessThan(1e-7); // content: about 8 digits lost by x = 4
  });
  it('exact phase reduction matters: rounding x² first would cost about four digits near x = 10⁵ (content claim)', () => {
    const row = (ref.fresnel as number[][]).find((r) => r[0] === 123456.789)!, x = row[0], r = fresnel(x);
    const p = (Math.PI / 2) * x * x, naive = 0.5 + r.f * Math.sin(p) - r.g * Math.cos(p);
    expect(Math.abs(r.C - row[1])).toBeLessThan(2e-16);
    const lost = Math.log10(Math.abs(naive - row[1]) / 1.1e-16);
    expect(lost).toBeGreaterThan(3); expect(lost).toBeLessThan(5);
  });
  it('the continued fraction and the asymptotic series agree from x = 5 (C, S to 1e-15; g to 1e-13 relative)', () => {
    for (let x = 5; x <= 7.5; x += 0.01) {
      const a = fresnelCF(x), b = fresnelAsym(x);
      expect(Math.abs(a.C - b.C), `C(${x})`).toBeLessThan(1e-15);
      expect(Math.abs(a.S - b.S), `S(${x})`).toBeLessThan(1e-15);
      expect(relErr(a.g, b.g), `g(${x})`).toBeLessThan(1e-13);
    }
  });
  it('switch points and term counts: under 70 fraction terms above 1.5, under 45 asymptotic terms from 5 up', () => {
    expect(fresnel(1.4).method).toBe('power series'); expect(fresnel(3).method).toBe('continued fraction'); expect(fresnel(X_ASYM).method).toBe('asymptotic series');
    expect(fresnelCF(X_SWITCH).terms).toBeLessThan(70);
    expect(fresnelAsym(X_ASYM).terms).toBeLessThan(45);
    expect(fresnelAsym(50).terms).toBeLessThan(fresnelAsym(X_ASYM).terms);
  });
});

describe('Fresnel integrals: identities', () => {
  it('match direct quadrature of the definitions (DLMF 7.2.7, 7.2.8)', () => {
    const { x: gx, w: gw } = gaussLegendre01(32);
    for (const X of [0.7, 2.5, 6]) {
      const P = 400; let C = 0, S = 0;
      for (let p = 0; p < P; p++) for (let i = 0; i < gx.length; i++) { const t = ((p + gx[i]) / P) * X, a = (Math.PI / 2) * t * t; C += gw[i] * Math.cos(a); S += gw[i] * Math.sin(a); }
      expect(Math.abs((C * X) / P - fresnel(X).C)).toBeLessThan(1e-13);
      expect(Math.abs((S * X) / P - fresnel(X).S)).toBeLessThan(1e-13);
    }
  });
  it('are odd, vanish at 0 and tend to ½ (DLMF 7.2.9)', () => {
    for (const x of [0.3, 1.5, 4]) { expect(fresnel(-x).C).toBe(-fresnel(x).C); expect(fresnel(-x).S).toBe(-fresnel(x).S); }
    expect(fresnel(0).C).toBe(0); expect(fresnel(0).S).toBe(0);
    expect(Math.abs(fresnel(1e8).C - 0.5)).toBeLessThan(1e-8);
    expect(fresnel(Infinity).C).toBe(0.5);
  });
  it('have derivatives cos(πx²/2) and sin(πx²/2), across both switches too', () => {
    const d = (F: (x: number) => number, x: number, h = 1e-4) => (-F(x + 2 * h) + 8 * F(x + h) - 8 * F(x - h) + F(x - 2 * h)) / (12 * h);
    for (const x of [0.4, 1.3, X_SWITCH, 1.7, 3.2, X_ASYM, 7.9]) {
      expect(d((u) => fresnel(u).C, x)).toBeCloseTo(Math.cos((Math.PI / 2) * x * x), 9);
      expect(d((u) => fresnel(u).S, x)).toBeCloseTo(Math.sin((Math.PI / 2) * x * x), 9);
    }
  });
  it('C = ½ + f sin − g cos and S = ½ − f cos − g sin (DLMF 7.5.3, 7.5.4) hold in the series region too', () => {
    for (const x of [0.2, 0.9, 1.4]) {
      const r = fresnel(x), p = (Math.PI / 2) * x * x;
      expect(0.5 + r.f * Math.sin(p) - r.g * Math.cos(p)).toBeCloseTo(r.C, 15);
      expect(0.5 - r.f * Math.cos(p) - r.g * Math.sin(p)).toBeCloseTo(r.S, 15);
    }
  });
  it('f and g follow DLMF 7.12.2–7.12.3; for real x the error is below the first neglected term and has its sign', () => {
    for (const x of [2, 3, 5, 20]) {
      const r = fresnel(x), u = (Math.PI * x * x) / 2;
      // first neglected terms: f: +(½)_4/u⁴/(πx) = (105/16)/u⁴/(πx); g: −(½)_3/u³/(πx) = −(15/8)/u³/(πx)
      const nf = 105 / 16 / u ** 4 / (Math.PI * x), ng = -(15 / 8) / u ** 3 / (Math.PI * x);
      const ef = r.f - fAsym(x), eg = r.g - gAsym(x);
      expect(Math.abs(ef), `f(${x})`).toBeLessThanOrEqual(Math.abs(nf) * (1 + 1e-6) + 1e-16);
      expect(Math.abs(eg), `g(${x})`).toBeLessThanOrEqual(Math.abs(ng) * (1 + 1e-6) + 1e-16);
      if (Math.abs(nf) > 1e-12) expect(Math.sign(ef)).toBe(Math.sign(nf));
      if (Math.abs(ng) > 1e-12) expect(Math.sign(eg)).toBe(Math.sign(ng));
    }
  });
});

describe('Cornu spiral (content claims)', () => {
  it('(C(t), S(t)) has unit speed and curvature πt, so t is arc length and curvature grows linearly', () => {
    for (const t of [0.3, 1, 2.2, 4]) {
      const h = 1e-4, p = (u: number) => fresnel(u);
      const m2 = p(t - 2 * h), m1 = p(t - h), b = p(t), p1 = p(t + h), p2 = p(t + 2 * h);
      const d1 = (k: 'C' | 'S') => (-p2[k] + 8 * p1[k] - 8 * m1[k] + m2[k]) / (12 * h);
      const d2 = (k: 'C' | 'S') => (-p2[k] + 16 * p1[k] - 30 * b[k] + 16 * m1[k] - m2[k]) / (12 * h * h);
      const vx = d1('C'), vy = d1('S'), ax = d2('C'), ay = d2('S');
      expect(Math.hypot(vx, vy)).toBeCloseTo(1, 9);
      expect((vx * ay - vy * ax) / Math.hypot(vx, vy) ** 3 / (Math.PI * t)).toBeCloseTo(1, 5);
    }
  });
  it('the distance to the eye (½, ½) is √(f² + g²) and close to 1/(πx) for large x', () => {
    for (const x of [1, 3, 10]) {
      const r = fresnel(x);
      expect(Math.hypot(0.5 - r.C, 0.5 - r.S)).toBeCloseTo(Math.hypot(r.f, r.g), 15);
    }
    const r = fresnel(10);
    expect(Math.abs(Math.hypot(r.f, r.g) * Math.PI * 10 - 1)).toBeLessThan(1e-3);
  });
});

/** Brute-force midpoint integration of e^{iθ(s)} (independent of the Fresnel route). */
function brute(theta0: number, k0: number, c: number, L: number, n = 200000) {
  let dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { const s = ((i + 0.5) / n) * L, th = theta0 + k0 * s + 0.5 * c * s * s; dx += Math.cos(th); dy += Math.sin(th); }
  return { dx: (dx * L) / n, dy: (dy * L) / n };
}

describe('clothoid segments', () => {
  it('match brute-force integration in every regime (line, arc, Fresnel form, quadrature)', () => {
    const cases: [number, number, number, number, string][] = [
      [1, 0, 0, 3, 'line/arc'], [0, 2, 0, 1, 'line/arc'], [0, 1e-12, 0, 2, 'line/arc'],
      [0, 0, 1, 2, 'fresnel'], [0.3, 1, -0.5, 1.5, 'fresnel'], [0, 2, 0.1, 5, 'fresnel'], [-1, -0.4, -2, 1.2, 'fresnel'],
      [0, 5, 1e-4, 2, 'quadrature'], [0.5, -3, 0.02, 4, 'quadrature'],
    ];
    for (const [t0, k0, c, L, m] of cases) {
      const e = clothoidSegment(t0, k0, c, L), b = brute(t0, k0, c, L);
      expect(e.method, `${t0},${k0},${c},${L}`).toBe(m);
      expect(Math.hypot(e.dx - b.dx, e.dy - b.dy), `${t0},${k0},${c},${L}`).toBeLessThan(1e-9 * L);
      expect(e.theta).toBeCloseTo(t0 + k0 * L + 0.5 * c * L * L, 14);
    }
  });
});

describe('symmetric turn with clothoid transitions', () => {
  const cases = [{ R: 1, Ls: 0.5, delta: Math.PI / 2 }, { R: 25, Ls: 12, delta: 0.6 }, { R: 0.4, Ls: 0.4 * (2 * Math.PI / 3), delta: 2 * Math.PI / 3 }, { R: 3, Ls: 0, delta: Math.PI }];
  it('leaves on the second straight: heading Δ, on the line through the tangent intersection, symmetric tangent lengths', () => {
    for (const sp of cases) {
      const T = symmetricTurn(sp), last = T.pts[T.pts.length - 1];
      expect(last.theta).toBeCloseTo(sp.delta, 12);
      const ex = T.end[0] - T.PI[0], ey = T.end[1] - T.PI[1];
      if (Math.abs(sp.delta - Math.PI) > 1e-9) {
        expect(Math.abs(ex * Math.sin(sp.delta) - ey * Math.cos(sp.delta))).toBeLessThan(1e-12 * sp.R);
        expect(Math.hypot(ex, ey)).toBeCloseTo(T.Ts, 10);
      }
      expect(T.length).toBeCloseTo(sp.R * sp.delta + sp.Ls, 12);
    }
  });
  it('positions and the curvature profile agree (curvature from three neighbouring points)', () => {
    const T = symmetricTurn({ R: 2, Ls: 1.5, delta: 1.4 }, 3000);
    for (let i = 1; i < T.pts.length - 1; i += 97) {
      const a = T.pts[i - 1], b = T.pts[i], c = T.pts[i + 1];
      const area2 = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      const k = (2 * area2) / (Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y) * Math.hypot(c.x - a.x, c.y - a.y));
      expect(Math.abs(k - b.kappa)).toBeLessThan(2e-3 / 2);
    }
  });
  it('with no transition it is the plain circular arc', () => {
    const T = symmetricTurn({ R: 3, Ls: 0, delta: 1 }), P = plainArcTurn(3, 1, T.PI[0]);
    expect(T.p).toBe(0); expect(T.Ts).toBeCloseTo(3 * Math.tan(0.5), 14);
    expect(Math.hypot(T.end[0] - P[P.length - 1].x, T.end[1] - P[P.length - 1].y)).toBeLessThan(1e-12);
  });
  it('a full-length transition (Ls = RΔ) leaves no circular arc', () => {
    const T = symmetricTurn({ R: 1, Ls: Math.PI / 2, delta: Math.PI / 2 });
    expect(T.arcLength).toBeCloseTo(0, 14);
    expect(T.pts[T.pts.length - 1].theta).toBeCloseTo(Math.PI / 2, 12);
  });
  it('shifts the arc inward by p ≈ Ls²/(24R), with q ≈ Ls/2 (within 1 % for Ls ≤ R)', () => {
    for (const [R, Ls] of [[1, 0.2], [1, 0.5], [10, 10], [50, 20]]) {
      const T = symmetricTurn({ R, Ls, delta: Math.PI / 2 });
      expect(Math.abs(T.p / (Ls * Ls / (24 * R)) - 1)).toBeLessThan(0.01);
      expect(Math.abs(T.q / (Ls / 2) - 1)).toBeLessThan(0.01);
    }
  });
});

describe('ride quantities', () => {
  it('lateral jerk is v³/(R·Ls) during a transition (finite differences of v²κ along the path)', () => {
    const R = 1.5, Ls = 0.8, v = 1.2, T = symmetricTurn({ R, Ls, delta: Math.PI / 2 }, 2000);
    const pts = T.pts.filter((p) => p.s > 0.1 * Ls && p.s < 0.9 * Ls);
    const a = pts.map((p) => v * v * p.kappa), t = pts.map((p) => p.s / v);
    const j = (a[a.length - 1] - a[0]) / (t[t.length - 1] - t[0]);
    expect(j / turnDynamics(R, Ls, v, 0.5).jerk).toBeCloseTo(1, 10);
  });
  it('peak steering rate is v·W/(R·Ls) for a bicycle-model robot (finite difference of atan(Wκ) at the entry)', () => {
    const R = 2, Ls = 1, v = 1.5, W = 0.6, h = 1e-6;
    const delta = (s: number) => Math.atan(W * (s / (R * Ls)));
    expect(((delta(h) - delta(0)) / h) * v / turnDynamics(R, Ls, v, W).steerRate).toBeCloseTo(1, 6);
  });
  it('halving the transition doubles the jerk; the minimum transition for a jerk limit inverts the formula', () => {
    const d1 = turnDynamics(1, 1, 2, 0.5), d2 = turnDynamics(1, 0.5, 2, 0.5);
    expect(d2.jerk / d1.jerk).toBeCloseTo(2, 14);
    expect(turnDynamics(1, minTransition(1, 2, 3), 2, 0.5).jerk).toBeCloseTo(3, 12);
    expect(turnDynamics(1, 0, 2, 0.5).jerk).toBe(Infinity);
    expect(minTransition(5, 4, 0.5) / minTransition(5, 2, 0.5)).toBeCloseTo(8, 14); // content: twice the speed, eight times the transition
  });
});
