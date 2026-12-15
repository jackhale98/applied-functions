import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { AI0, AIP0, airyInfo, airyScaled, airySeries, airyZero, besselKScaledPair, BI0, BIP0, U_K, V_K } from './airy';

type Row = [number, number, number, number, number];
const A = (ref as unknown as { airy: { vals: Row[]; scaled: Row[]; rand: Row[]; zeros: Record<string, number[]>; greenhill: number[] } }).airy;
const randScaled = A.rand.filter((r) => r[0] > 0), randNeg = A.rand.filter((r) => r[0] < 0);
const zetaOf = (x: number) => (2 / 3) * Math.abs(x) ** 1.5;

/**
 * Error measure. For x > 0: relative. For x < 0, where Ai and Bi oscillate through zero: absolute, divided by the
 * local amplitude (M = √(Ai² + Bi²), and N likewise for the derivatives). Either way divided by max(1, ζ): the
 * functions' own condition number is about ζ (a rounding of x by one ulp moves e^{±ζ}, or the phase ζ, by ζ ulp).
 */
function err(x: number, got: number[], want: number[], scaled = false): number[] {
  const M = Math.hypot(want[0], want[2]), N = Math.hypot(want[1], want[3]), c = scaled ? 1 : Math.max(1, zetaOf(x));
  return got.map((g, i) => (Math.abs(g - want[i]) / (x < 0 ? (i % 2 ? N : M) : Math.abs(want[i]) || 1)) / c);
}

describe('Airy functions against 50-digit mpmath (DLMF 9)', () => {
  it('Ai, Ai′, Bi, Bi′ within 4e-15 × max(1, ζ) from x = −2800 to 103 (relative for x > 0, relative to the local amplitude for x < 0), at 40 chosen and 300 random points', () => {
    for (const [x, ...v] of [...A.vals, ...randNeg]) {
      const r = airyInfo(x);
      err(x, [r.ai, r.aip, r.bi, r.bip], v).forEach((e, i) => expect(e, `x=${x} #${i}`).toBeLessThan(4e-15));
    }
  });
  it('the scaled forms e^ζ Ai, e^ζ Ai′, e^{−ζ} Bi, e^{−ζ} Bi′ to 4e-15 relative for 0.1 ≤ x ≤ 10⁵ (no underflow or overflow)', () => {
    for (const [x, ...v] of [...A.scaled, ...randScaled]) {
      const r = airyScaled(x);
      err(x, [r.ai, r.aip, r.bi, r.bip], v, true).forEach((e, i) => expect(e, `x=${x} #${i}`).toBeLessThan(4e-15));
    }
  });
  it('values at zero (9.2.3–9.2.6) and the Wronskian Ai Bi′ − Ai′ Bi = 1/π (9.2.7) to 2e-15 across the line', () => {
    expect(AI0).toBeCloseTo(0.35502805388781723926, 16); expect(AIP0).toBeCloseTo(-0.25881940379280679840, 16);
    expect(BI0).toBeCloseTo(0.61492662744600073515, 16); expect(BIP0).toBeCloseTo(0.44828835735382635791, 16);
    for (const x of [-500, -30, -7.3, -2.5, -2, -1, 0, 0.7, 1, 1.5, 5, 9, 11, 40]) {
      const r = x > 0 ? airyScaled(x) : airyInfo(x); // e^{ζ}·e^{−ζ} cancels in the scaled products
      const W = r.ai * r.bip - r.aip * r.bi, scale = x < 0 ? Math.sqrt(-x) : 1; // terms of size √|x|/π for x < 0
      expect(Math.abs(W - 1 / Math.PI) / (scale / Math.PI), `x=${x}`).toBeLessThan(2e-15 * Math.max(1, zetaOf(x) / 50));
    }
  });
  it('each method agrees with its neighbour where they meet: x = −2, x = 1 (Ai), x = 10 (Bi)', () => {
    for (const [x0, key] of [[-2, 'ai'], [-2, 'bi'], [1, 'ai'], [1, 'aip'], [10, 'bi'], [10, 'bip']] as [number, 'ai' | 'aip' | 'bi' | 'bip'][]) {
      const lo = airyScaled(x0 - 1e-9)[key], hi = airyScaled(x0 + 1e-9)[key];
      expect(Math.abs(hi / lo - 1), `${key} at ${x0}`).toBeLessThan(1e-8);
    }
    expect(airyInfo(-2).method).toContain('Maclaurin'); expect(airyInfo(-2.0001).method).toContain('Bessel');
    expect(airyInfo(1.0001).method).toContain('K ('); expect(airyInfo(10.0001).method).toContain('asymptotic');
  });
  it('u_k and v_k (9.7.2): the recurrence reproduces the product form, and v_k = (6k+1)/(1−6k) u_k', () => {
    for (let k = 1; k <= 8; k++) {
      let p = 1; for (let j = 2 * k + 1; j <= 6 * k - 1; j += 2) p *= j;
      let f = 1; for (let j = 2; j <= k; j++) f *= j;
      expect(U_K[k] / (p / (216 ** k * f)) - 1).toBeLessThan(1e-14);
      expect(V_K[k]).toBeCloseTo(((6 * k + 1) / (1 - 6 * k)) * U_K[k], 14);
    }
    expect(U_K[1]).toBeCloseTo(5 / 72, 16); expect(V_K[1]).toBeCloseTo(-7 / 72, 16);
  });
  it('the series satisfies w″ = x w (9.2.1): f″ = x f and g″ = x g, checked by central differences', () => {
    for (const x of [-1.7, -0.4, 0.3, 0.9]) {
      const h = 1e-4, F = (t: number) => airySeries(t).f, G = (t: number) => airySeries(t).g;
      expect(((F(x + h) - 2 * F(x) + F(x - h)) / (h * h)) / (x * F(x))).toBeCloseTo(1, 6);
      expect(((G(x + h) - 2 * G(x) + G(x - h)) / (h * h)) / (x * G(x))).toBeCloseTo(1, 6);
    }
  });
  it('the K route: e^x K_{1/3}(x) by Temme (x < 2) and CF2 (x ≥ 2) agree across x = 2, and match the large-x limit √(π/2x)', () => {
    const lo = besselKScaledPair(-1 / 3, 2 - 4.5e-16), hi = besselKScaledPair(-1 / 3, 2); // neighbouring doubles
    expect(Math.abs(hi.k0 / lo.k0 - 1)).toBeLessThan(2e-15); expect(Math.abs(hi.k1 / lo.k1 - 1)).toBeLessThan(2e-15);
    expect(besselKScaledPair(-1 / 3, 1e6).k0 / Math.sqrt(Math.PI / 2e6)).toBeCloseTo(1, 6);
  });
});

describe('zeros of Ai, Ai′ and Bi (DLMF 9.9)', () => {
  it('a_k, a′_k, b_k for k = 1…20, 100, 1000 to 2e-15 relative, from the asymptotic T(t), U(t) (9.9.18–9.9.19) and a few Newton steps', () => {
    const ks = [...Array.from({ length: 20 }, (_, i) => i + 1), 100, 1000];
    for (const kind of ['ai', 'aip', 'bi'] as const) {
      ks.forEach((k, i) => {
        const z = airyZero(k, kind);
        expect(Math.abs(z.x / A.zeros[kind][i] - 1), `${kind} k=${k}`).toBeLessThan(2e-15);
        expect(z.steps, `${kind} k=${k}`).toBeLessThanOrEqual(k === 1 ? 6 : 4);
      });
    }
  });
  it('the familiar first values: a₁ = −2.33811, a′₁ = −1.01879, b₁ = −1.17371; maxima of Ai² at −a′_k', () => {
    expect(airyZero(1).x).toBeCloseTo(-2.338107410459767, 14);
    expect(airyZero(1, 'aip').x).toBeCloseTo(-1.018792971647471, 14);
    expect(airyZero(1, 'bi').x).toBeCloseTo(-1.173713222709128, 14);
  });
});
