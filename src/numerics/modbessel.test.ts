import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { besselI, besselIScaled, besselIScaledInfo, besselK, besselKScaled, besselKScaledInfo, millerStart } from './modbessel';

const rows = (ref as unknown as { modbessel: [number, number, number | null, number | null][] }).modbessel;
const rel = (a: number, b: number) => Math.abs(a / b - 1);

describe('modified Bessel I_n, K_n against mpmath (50 digits)', () => {
  it('e^{−x} I_n(x) to 2e-15 and eˣ K_n(x) to 4e-15 relative, n = 0 … 100, x = 1e-6 … 3e4 (189 points)', () => {
    let wi = 0, wk = 0;
    for (const [n, x, i, k] of rows) {
      if (i !== null && i > 1e-290) wi = Math.max(wi, rel(besselIScaled(n, x), i));
      if (k !== null) wk = Math.max(wk, rel(besselKScaled(n, x), k));
    }
    expect(wi).toBeLessThan(2e-15); expect(wk).toBeLessThan(4e-15);
  });
  it('where I_n underflows in double precision, the computed value is 0 or below 1e-290 too', () => {
    for (const [n, x, i] of rows) if (i !== null && i <= 1e-290) expect(besselIScaled(n, x)).toBeLessThan(1e-280);
  });
  it('methods: series for x ≤ 1 or n ≥ x²/4 + 1, Miller otherwise; K series for x ≤ 2, integral above', () => {
    expect(besselIScaledInfo(0, 0.9).method).toBe('series'); expect(besselIScaledInfo(0, 5).method).toBe('Miller');
    expect(besselIScaledInfo(30, 5).method).toBe('series'); expect(besselIScaledInfo(0, 0).method).toBe('zero');
    expect(besselKScaledInfo(1, 2).method).toBe('series'); expect(besselKScaledInfo(1, 2.01).method).toBe('integral');
  });
});

describe('identities', () => {
  it('Wronskian I_n K_{n+1} + I_{n+1} K_n = 1/x (DLMF 10.28.2), to 1e-14, in scaled form', () => {
    for (const n of [0, 1, 4, 20]) for (const x of [1e-3, 0.5, 1.9, 2.1, 7, 50, 900, 2e4]) {
      const w = besselIScaled(n, x) * besselKScaled(n + 1, x) + besselIScaled(n + 1, x) * besselKScaled(n, x);
      expect(rel(w * x, 1), `n=${n} x=${x}`).toBeLessThan(1e-14);
    }
  });
  it('sum rules (DLMF 10.35.4–10.35.5): 1 = I₀ − 2I₂ + 2I₄ − … and e⁻ˣ = I₀ − 2I₁ + 2I₂ − … for small x', () => {
    for (const x of [0.3, 1.5, 4]) {
      let a = besselIScaled(0, x), b = besselIScaled(0, x);
      for (let k = 1; k < 60; k++) { b += 2 * (k % 2 ? -1 : 1) * besselIScaled(k, x); if (k % 2 === 0) a += 2 * ((k / 2) % 2 ? -1 : 1) * besselIScaled(k, x); }
      expect(Math.abs(a - Math.exp(-x))).toBeLessThan(1e-15); // 1 × e^{−x} in scaled form
      expect(Math.abs(b - Math.exp(-2 * x))).toBeLessThan(1e-15);
    }
  });
  it("derivatives I₀′ = I₁ and K₀′ = −K₁ (DLMF 10.29.3), and recurrence I_{n−1} − I_{n+1} = (2n/x) I_n (DLMF 10.29.1)", () => {
    for (const x of [0.4, 1.7, 3, 12]) {
      const h = 1e-5 * x;
      expect(rel((besselI(0, x + h) - besselI(0, x - h)) / (2 * h), besselI(1, x))).toBeLessThan(1e-8);
      expect(rel((besselK(0, x + h) - besselK(0, x - h)) / (2 * h), -besselK(1, x))).toBeLessThan(1e-8);
      for (const n of [1, 3, 8]) expect(rel(besselIScaled(n - 1, x) - besselIScaled(n + 1, x), ((2 * n) / x) * besselIScaled(n, x))).toBeLessThan(1e-13);
    }
  });
  it('satisfies x²w″ + xw′ − (x² + n²)w = 0 (DLMF 10.25.1) for I and K', () => {
    for (const n of [0, 2, 5]) for (const x of [0.8, 2.5, 6]) for (const f of [(t: number) => besselI(n, t), (t: number) => besselK(n, t)]) {
      const h = 1e-3 * x, d1 = (f(x + h) - f(x - h)) / (2 * h), d2 = (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
      expect(Math.abs(x * x * d2 + x * d1 - (x * x + n * n) * f(x)) / ((x * x + n * n) * Math.abs(f(x)))).toBeLessThan(1e-5);
    }
  });
  it('limits: I_n ~ (x/2)ⁿ/n!, K₀ ~ −ln x, K_n ~ ½(n−1)!(x/2)⁻ⁿ as x → 0 (DLMF 10.30.1–10.30.3); ~ eˣ/√(2πx), √(π/2x)e⁻ˣ as x → ∞ (DLMF 10.30.4, 10.25.3)', () => {
    expect(rel(besselI(3, 1e-4), (5e-5) ** 3 / 6)).toBeLessThan(1e-8);
    expect(rel(besselK(0, 1e-12), -Math.log(1e-12))).toBeLessThan(0.03); // slow: K₀ = −ln(x/2) − γ + …
    expect(rel(besselK(2, 1e-6), 0.5 * 1 * (5e-7) ** -2)).toBeLessThan(1e-9);
    expect(rel(besselIScaled(0, 1e6) * Math.sqrt(2 * Math.PI * 1e6), 1)).toBeLessThan(1e-6);
    expect(rel(besselKScaled(1, 1e6) / Math.sqrt(Math.PI / 2e6), 1)).toBeLessThan(1e-6);
  });
  it('unscaled values overflow or underflow where they must: I₀ past x ≈ 714 (finite at 712, beyond where eˣ alone overflows), K₀ below the smallest normal number past x ≈ 705; the scaled forms do not', () => {
    expect(besselI(0, 700)).toBeLessThan(Infinity); expect(besselI(0, 712)).toBeLessThan(Infinity); expect(besselI(0, 714.1)).toBe(Infinity);
    expect(besselK(0, 705)).toBeGreaterThan(2.2250738585072014e-308); expect(besselK(0, 706)).toBeLessThan(2.2250738585072014e-308);
    expect(besselK(0, 700)).toBeGreaterThan(0); expect(besselK(0, 750)).toBe(0);
    expect(besselIScaled(0, 720)).toBeGreaterThan(0.01); expect(besselKScaled(0, 750)).toBeGreaterThan(0.04);
  });
  it('odd and even: I_n(−x) = (−1)ⁿ I_n(x)', () => {
    expect(besselI(3, -2)).toBeCloseTo(-besselI(3, 2), 14); expect(besselI(2, -2)).toBeCloseTo(besselI(2, 2), 14);
  });
});

describe('numerical claims on the page', () => {
  it('the K integral: computing cosh t − 1 directly instead of 2 sinh²(t/2) costs about two digits at x = 5000', () => {
    const naive = (x: number) => { const h = Math.min(0.1, 0.6 / Math.sqrt(x)); let s = 0.5; for (let j = 1; j < 2000; j++) { const e = Math.exp(-x * (Math.cosh(j * h) - 1)); s += e; if (e < 1e-18) break; } return s * h; };
    const exact = rows.find(([n, x]) => n === 0 && x === 5000)![3]!;
    expect(rel(naive(5000), exact)).toBeGreaterThan(2e-14);
    expect(rel(besselKScaled(0, 5000), exact)).toBeLessThan(4e-15);
  });
  it("Miller's start index grows like √x: about 100 terms at x = 50, 330 at x = 1000", () => {
    expect(millerStart(0, 50)).toBe(98); expect(millerStart(0, 1000)).toBe(330);
  });
});

describe('uses quoted on the page', () => {
  it('von Mises normalisation: ∫ e^{κ cos θ} dθ over a full turn = 2π I₀(κ) (from DLMF 10.32.1)', () => {
    for (const kappa of [0.5, 2, 10]) {
      const N = 4000; let s = 0; for (let i = 0; i < N; i++) s += Math.exp(kappa * Math.cos((2 * Math.PI * i) / N));
      expect(rel((s * 2 * Math.PI) / N, 2 * Math.PI * besselI(0, kappa))).toBeLessThan(1e-13);
    }
  });
});
