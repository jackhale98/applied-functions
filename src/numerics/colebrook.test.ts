import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { colebrook, colebrookIterate, colebrookNaive, haaland, laminar, pressureDrop, regime, swameeJain } from './colebrook';
import { constantDrop, diodeCurrent, diodeCurrentNewton } from './diode';
import { lambertW0 } from './lambertw';

const R = (ref as unknown as { colebrookDiode: { colebrook: number[][]; diode: number[][]; VT: number } }).colebrookDiode;
const rel = (a: number, b: number) => Math.abs(a / b - 1);

describe('Colebrook–White by Lambert W', () => {
  it('matches 40-digit root finding to 3e-15 for Re = 4000 … 10⁹ and ε/D = 0 … 0.05', () => {
    for (const [Re, rr, f] of R.colebrook) expect(rel(colebrook(Re, rr), f), `Re=${Re} ε/D=${rr}`).toBeLessThan(3e-15);
  });
  it('agrees with plain fixed-point iteration, which needs up to about 20 steps (smooth pipes at low Re contract slowest)', () => {
    for (const [Re, rr, f] of R.colebrook) { const it = colebrookIterate(Re, rr); expect(rel(it.f, f)).toBeLessThan(1e-14); expect(it.steps).toBeLessThanOrEqual(25); }
  });
  it('the textbook form x = cW(e^{b/ac}/ac) − b/a loses digits to cancellation, then overflows once b/(ac) − ln(ac) > 709.8 (ε/D = 0.01 above Re ≈ 5.6 × 10⁵, 0.05 above 1.1 × 10⁵)', () => {
    expect(rel(colebrookNaive(1e5, 0.01, lambertW0), colebrook(1e5, 0.01))).toBeGreaterThan(3e-15); // subtracting numbers near 110 to get one near 5
    expect(colebrookNaive(5.6e5, 0.01, lambertW0)).toBeGreaterThan(0); expect(colebrookNaive(5.65e5, 0.01, lambertW0)).toBe(0);
    expect(colebrookNaive(1.12e5, 0.05, lambertW0)).toBeGreaterThan(0); expect(colebrookNaive(1.14e5, 0.05, lambertW0)).toBe(0);
    // just below the edge, b/a is about 160 times the answer x = 1/√f at ε/D = 0.05 (the cancellation the page quotes)
    const x = 1 / Math.sqrt(colebrook(1.12e5, 0.05)), ba = (0.05 / 3.7) / (2.51 / 1.12e5);
    expect(ba / x).toBeGreaterThan(150); expect(ba / x).toBeLessThan(170);
    expect(colebrookNaive(6e5, 0.01, lambertW0)).toBe(0); // e^{b/ac} = ∞, so 1/√f = ∞ − b/a and f comes out as 0
    expect(rel(colebrook(6e5, 0.01), colebrookIterate(6e5, 0.01).f)).toBeLessThan(1e-14); // the ω form has no such limit
  });
  it('Haaland is within 1.5 % and Swamee–Jain within 3 % of Colebrook over Re = 10⁴ … 10⁸, ε/D = 10⁻⁶ … 0.05', () => {
    let h = 0, s = 0;
    for (const Re of [1e4, 3e4, 1e5, 1e6, 1e7, 1e8]) for (const rr of [1e-6, 1e-5, 1e-4, 1e-3, 0.01, 0.05]) {
      const f = colebrook(Re, rr); h = Math.max(h, rel(haaland(Re, rr), f)); s = Math.max(s, rel(swameeJain(Re, rr), f));
    }
    expect(h).toBeLessThan(0.015); expect(s).toBeLessThan(0.03);
  });
  it('fully rough limit: at very high Re, f → (2 log₁₀(3.7 D/ε))⁻² (von Kármán), independent of Re', () => {
    for (const rr of [1e-3, 0.01]) expect(rel(colebrook(1e12, rr), 1 / (2 * Math.log10(3.7 / rr)) ** 2)).toBeLessThan(1e-4);
  });
  it('laminar f = 64/Re; regimes switch at 2300 and 4000; Δp = f (L/D) ρv²/2', () => {
    expect(laminar(1000)).toBe(0.064);
    expect([regime(2000), regime(3000), regime(5000)]).toEqual(['laminar', 'transitional', 'turbulent']);
    expect(pressureDrop(0.02, 10, 0.05, 1000, 2)).toBeCloseTo(8000, 9);
  });
});

describe('diode with a series resistor by Lambert W', () => {
  const VT = R.VT;
  it('matches 220-step bisection at 40 digits to 1e-14 (forward bias) and to 1e-12 of I_s (reverse bias)', () => {
    for (const [V, Rr, Is, n, I] of R.diode) {
      const got = diodeCurrent({ V, R: Rr, Is, n, VT });
      if (V > 0) expect(rel(got, I), `V=${V} R=${Rr}`).toBeLessThan(1e-14);
      else expect(Math.abs(got - I) / Is).toBeLessThan(1e-12);
    }
  });
  it('agrees with Newton iteration on the diode voltage (the independent check)', () => {
    for (const [V, Rr, Is, n, I] of R.diode) if (V > 0) expect(rel(diodeCurrentNewton({ V, R: Rr, Is, n, VT }).I, I)).toBeLessThan(1e-13);
  });
  it('the current satisfies the circuit equation I = I_s(e^{(V − IR)/nV_T} − 1)', () => {
    for (const V of [0.2, 0.7, 3, 24]) {
      const c = { V, R: 330, Is: 2.5e-9, n: 1.75, VT }, I = diodeCurrent(c);
      expect(rel(I, c.Is * Math.expm1((V - I * c.R) / (c.n * VT)))).toBeLessThan(1e-12);
    }
  });
  it('the constant 0.7 V model is 1.2 % low at 5 V through 1 kΩ and badly off at 1 V through 1 kΩ', () => {
    const c = { V: 5, R: 1000, Is: 2.5e-9, n: 1.75, VT };
    expect(constantDrop(c) / diodeCurrent(c) - 1).toBeCloseTo(-0.0115, 3);
    expect(Math.abs(constantDrop({ ...c, V: 1 }) / diodeCurrent({ ...c, V: 1 }) - 1)).toBeGreaterThan(0.2);
  });
  it('the worked examples on the page, at 25 °C (V_T = kT/q = 25.693 mV, as in the widget)', () => {
    const VT25 = (1.380649e-23 * 298.15) / 1.602176634e-19, sig = { Is: 2.5e-9, n: 1.75, VT: VT25 };
    expect(VT25 * 1e3).toBeCloseTo(25.693, 3);
    const a = { V: 5, R: 1000, ...sig }, Ia = diodeCurrent(a);
    expect(Ia * 1e3).toBeCloseTo(4.354, 3); expect(a.V - Ia * a.R).toBeCloseTo(0.646, 3);
    expect(constantDrop(a) / Ia - 1).toBeCloseTo(-0.0124, 3); // "1.2 % low"
    const b = { V: 1, R: 10, ...sig }, Ib = diodeCurrent(b);
    expect(Ib * 1e3).toBeCloseTo(27.16, 2); expect(b.V - Ib * b.R).toBeCloseTo(0.728, 3);
    expect(constantDrop(b) / Ib - 1).toBeCloseTo(0.105, 3); // "10.5 % high"
    const led = { V: 3.3, R: 150, Is: 1e-18, n: 2, VT: VT25 }, Il = diodeCurrent(led);
    expect(Il * 1e3).toBeCloseTo(9.40, 2); expect(led.V - Il * led.R).toBeCloseTo(1.89, 2);
    // e^z for the 5 V example is about 10⁴⁴ — representable; it overflows a double only for z > 709.78, i.e. above about 32 V here
    const nVT = sig.n * VT25, z = (V: number) => Math.log((sig.Is * 1000) / nVT) + (V + sig.Is * 1000) / nVT;
    expect(z(5)).toBeCloseTo(101.4, 1);
    expect(Number.isFinite(Math.exp(z(32)))).toBe(true); expect(Math.exp(z(33))).toBe(Infinity);
    expect(Number.isFinite(diodeCurrent({ ...a, V: 100 }))).toBe(true);
  });
  it('R → 0 reduces to the bare Shockley equation', () => {
    const c = { V: 0.5, R: 1e-9, Is: 1e-12, n: 1, VT };
    expect(rel(diodeCurrent(c), c.Is * Math.expm1(0.5 / VT))).toBeLessThan(1e-6);
  });
});
