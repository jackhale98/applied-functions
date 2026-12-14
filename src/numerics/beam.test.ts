import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { cantileverFrequencies, cantileverRoots, freqEq, freqEqRaw, modeShape, modeShapeNaive, rayleighLambda, sectionProps } from './beam';
import { solve } from './roots';
import { feBeam } from './__testutils__/feBeam';
import { gaussLegendre01 } from './quadrature';

const rel = (a: number, b: number) => Math.abs(a / b - 1);
const R = ref.cantilever as Record<string, number[]>;

const feCantilever = (ne: number, mu: number) => feBeam(ne, 'clamped', 'free', mu);

describe('cantilever frequency equation', () => {
  it('roots agree with 60-digit bisection of the raw equation (mpmath) to 1e-14, with and without a tip mass', () => {
    for (const [mu, roots] of Object.entries(R)) {
      const r = cantileverRoots(roots.length, +mu);
      roots.forEach((v, i) => expect(rel(r[i], v), `μ=${mu} n=${i + 1}`).toBeLessThan(1e-14));
    }
  });
  it('agree with an independent finite-element model (40 Hermite elements) to 1e-6 for the first three modes', () => {
    for (const mu of [0, 1, 5]) {
      const fe = feCantilever(40, mu), r = cantileverRoots(3, mu);
      for (let i = 0; i < 3; i++) expect(rel(fe[i], r[i]), `μ=${mu} n=${i + 1}`).toBeLessThan(1e-6);
    }
  });
  it('classic values and frequency ratios: 1.8751, 4.6941, 7.8548; f₂/f₁ ≈ 6.27, f₃/f₁ ≈ 17.55', () => {
    const r = cantileverRoots(3);
    expect(r[0]).toBeCloseTo(1.8751, 4); expect(r[1]).toBeCloseTo(4.6941, 4); expect(r[2]).toBeCloseTo(7.8548, 4);
    expect((r[1] / r[0]) ** 2).toBeCloseTo(6.27, 2); expect((r[2] / r[0]) ** 2).toBeCloseTo(17.55, 2);
  });
  it('roots tend to (2n − 1)π/2: within 1e-3 from the 3rd mode, within 1e-14 from the 16th', () => {
    const r = cantileverRoots(16);
    expect(Math.abs(r[2] - 2.5 * Math.PI)).toBeLessThan(1e-3);
    expect(Math.abs(r[15] - 15.5 * Math.PI)).toBeLessThan(1e-14);
  });
  it('raw form: at the 14th root its value is rounding noise in the thousands (scaled form: 1e-14), yet its sign change is in the right place', () => {
    const r = cantileverRoots(14)[13];
    expect(Math.abs(freqEqRaw(r))).toBeGreaterThan(1000);
    expect(Math.abs(freqEq(r))).toBeLessThan(1e-14);
    const rawRoot = solve('bisection', { f: (x) => freqEqRaw(x), a: 13 * Math.PI, b: 14 * Math.PI, x0: 42 }, 1e-16).x;
    expect(Math.abs(rawRoot - r)).toBeLessThan(1e-13);
  });
  it('raw form overflows past λ ≈ 710 (mode 227 on); the scaled form keeps working', () => {
    const n = 230, guess = ((2 * n - 1) * Math.PI) / 2;
    expect(Number.isFinite(freqEqRaw(guess, 1))).toBe(false);
    expect(Math.abs(cantileverRoots(n)[n - 1] - guess)).toBeLessThan(1e-12);
    expect(Math.cosh(709)).toBeLessThan(Infinity); expect(Math.cosh(711)).toBe(Infinity);
    let n0 = 1; while (Number.isFinite(Math.cosh(((2 * n0 - 1) * Math.PI) / 2))) n0++;
    expect(n0).toBe(227); // first mode whose root is past the overflow of cosh
  });
  it('one root per bracket ((n−1)π, nπ) for any tip mass (dense sign scan)', () => {
    for (const mu of [0, 0.3, 2, 50]) for (let n = 1; n <= 6; n++) {
      let changes = 0, prev = freqEq((n - 1) * Math.PI + 1e-9, mu);
      for (let i = 1; i <= 4000; i++) { const v = freqEq((n - 1) * Math.PI + (i / 4000) * Math.PI - 1e-9, mu); if (v * prev < 0) changes++; prev = v; }
      expect(changes, `μ=${mu} n=${n}`).toBe(1);
    }
  });
});

describe('mode shapes', () => {
  const { x: gx, w: gw } = gaussLegendre01(20);
  const integrate = (f: (x: number) => number, panels = 200) => { let s = 0; for (let p = 0; p < panels; p++) for (let i = 0; i < gx.length; i++) s += gw[i] * f((p + gx[i]) / panels); return s / panels; };
  it('satisfy the clamped and free-end conditions and φ⁗ = λ⁴φ', () => {
    const r = cantileverRoots(3), h = 1e-3;
    for (const l of r) {
      const f = (x: number) => modeShape(l, x);
      expect(Math.abs(f(0))).toBeLessThan(1e-15);
      expect(Math.abs((-3 * f(0) + 4 * f(h) - f(2 * h)) / (2 * h))).toBeLessThan(1e-4 * l ** 3); // slope zero at the clamp (second-order difference)
      const d2 = (f(1) - 2 * f(1 - h) + f(1 - 2 * h)) / (h * h);
      expect(Math.abs(d2) / l ** 2).toBeLessThan(5e-2); // moment zero at the tip (one-sided difference)
      const x = 0.4, d4 = (f(x + 2 * h) - 4 * f(x + h) + 6 * f(x) - 4 * f(x - h) + f(x - 2 * h)) / h ** 4;
      expect(rel(d4, l ** 4 * f(x))).toBeLessThan(1e-3); // O(h²) difference
    }
  });
  it('are orthogonal, ∫φₘφₙ dξ + μ φₘ(1)φₙ(1) = 0, also with a tip mass; normalised so ∫φ² = 1 without one', () => {
    for (const mu of [0, 0.5]) {
      const r = cantileverRoots(4, mu);
      for (let m = 0; m < 4; m++) for (let n = m; n < 4; n++) {
        const v = integrate((x) => modeShape(r[m], x) * modeShape(r[n], x)) + mu * modeShape(r[m], 1) * modeShape(r[n], 1);
        if (m !== n) expect(Math.abs(v), `μ=${mu} ${m},${n}`).toBeLessThan(1e-10);
        else if (mu === 0) expect(v).toBeCloseTo(1, 10);
      }
    }
  });
  it('the textbook formula loses everything by mode 14 (tip value 0 instead of −2); the stable form keeps it', () => {
    const r = cantileverRoots(14);
    expect(Math.abs(modeShape(r[13], 1) + 2)).toBeLessThan(1e-13);
    expect(Math.abs(modeShapeNaive(r[13], 1) + 2)).toBeGreaterThan(1);
    expect(Math.abs(modeShapeNaive(r[3], 1) - modeShape(r[3], 1))).toBeLessThan(1e-10); // fine for low modes
  });
  it('tip-mass shear balance: φ‴(1) = −μλ⁴φ(1)', () => {
    const mu = 0.7, l = cantileverRoots(2, mu)[1], h = 1e-3, f = (x: number) => modeShape(l, x);
    const d3 = (5 * f(1) - 18 * f(1 - h) + 24 * f(1 - 2 * h) - 14 * f(1 - 3 * h) + 3 * f(1 - 4 * h)) / (2 * h ** 3);
    expect(rel(d3, -mu * l ** 4 * f(1))).toBeLessThan(1e-3);
  });
});

describe('payload and design numbers (content claims)', () => {
  it("Rayleigh's estimate f ≈ √(k/(M + 33m/140))/2π is high by at most 1.5 % (no payload) and improves as the payload grows", () => {
    let prev = Infinity;
    for (const mu of [0, 0.1, 0.25, 1, 5, 50]) {
      const err = (rayleighLambda(mu) / cantileverRoots(1, mu)[0]) ** 2 - 1;
      expect(err).toBeGreaterThan(0); expect(err).toBeLessThan(0.015); expect(err).toBeLessThan(prev); prev = err;
    }
  });
  it('a payload equal to the beam mass lowers the first frequency by 56 %', () => {
    expect(1 - (cantileverRoots(1, 1)[0] / cantileverRoots(1, 0)[0]) ** 2).toBeCloseTo(0.557, 3);
  });
  it('an aluminium tube 1 m long, 40 mm × 2 mm wall (0.64 kg): first mode 38.1 Hz; with a 1 kg payload 14.0 Hz, Rayleigh within 0.03 %', () => {
    const c = { E: 69e9, rho: 2700, L: 1, section: { kind: 'tube', D: 0.04, t: 0.002 } as const, tipMass: 0 };
    const a = cantileverFrequencies(c), b = cantileverFrequencies({ ...c, tipMass: 1 });
    expect(a.beamMass).toBeCloseTo(0.645, 3);
    expect(a.f[0]).toBeCloseTo(38.1, 1); expect(b.f[0]).toBeCloseTo(14.0, 1);
    expect(rel(b.rayleigh, b.f[0])).toBeLessThan(3e-4);
  });
  it('the naive mode-shape formula: tip value exactly 0 (should be ±2) from mode 13, and only about 10 correct digits left at modes 5–6', () => {
    const r = cantileverRoots(14);
    expect(modeShapeNaive(r[12], 1)).toBe(0); expect(modeShapeNaive(r[13], 1)).toBe(0);
    for (const i of [4, 5]) { const e = Math.abs(modeShapeNaive(r[i], 1) - modeShape(r[i], 1)); expect(e).toBeGreaterThan(1e-11); expect(e).toBeLessThan(1e-8); }
  });
  it('damping: ω√(1 − ζ²) is about 0.5 % below ω at ζ = 0.1 and less for lighter damping (content: assumptions)', () => {
    expect(1 - Math.sqrt(1 - 0.1 ** 2)).toBeCloseTo(0.005, 4);
    expect(1 - Math.sqrt(1 - 0.05 ** 2)).toBeLessThan(0.0013);
  });
  it('section properties: tube A = π(D² − d²)/4, I = π(D⁴ − d⁴)/64; rectangle I = bh³/12', () => {
    const t = sectionProps({ kind: 'tube', D: 0.04, t: 0.002 });
    expect(t.A).toBeCloseTo((Math.PI * (0.04 ** 2 - 0.036 ** 2)) / 4, 15);
    expect(sectionProps({ kind: 'rect', b: 0.02, h: 0.005 }).I).toBeCloseTo((0.02 * 0.005 ** 3) / 12, 18);
  });
});
