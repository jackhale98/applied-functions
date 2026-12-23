import { describe, expect, it } from 'vitest';
import { amplitude, amplitudeFast, designLowpass, kaiserBeta, kaiserOrder, kaiserWindow, measure } from './kaiser';
import { besselI } from './modbessel';

const GRID: [number, number, number][] = [];
for (const A of [25, 30, 40, 50, 60, 70, 80, 90, 100, 120]) for (const dwf of [0.02, 0.05, 0.1, 0.2]) for (const wpf of [0.1, 0.3, 0.5]) {
  const wp = wpf * Math.PI, ws = wp + dwf * Math.PI; if (ws < Math.PI) GRID.push([A, wp, ws]);
}

describe('Kaiser window', () => {
  it('w[n] = I₀(β√(1 − ((n − α)/α)²))/I₀(β): symmetric, 1 in the middle, 1/I₀(β) at the ends; β = 0 is the rectangular window', () => {
    for (const [M, b] of [[20, 0], [21, 5], [154, 10.06], [40, 30]] as [number, number][]) {
      const w = kaiserWindow(M, b);
      for (let n = 0; n <= M; n++) expect(Math.abs(w[n] - w[M - n])).toBeLessThan(1e-15);
      if (M % 2 === 0) expect(w[M / 2]).toBeCloseTo(1, 15);
      expect(w[0] / (1 / besselI(0, b))).toBeCloseTo(1, 13);
      const a = M / 2, n = Math.floor(M / 3), s = Math.sqrt(1 - ((n - a) / a) ** 2);
      expect(w[n] / (besselI(0, b * s) / besselI(0, b))).toBeCloseTo(1, 13);
    }
    expect(Array.from(kaiserWindow(10, 0)).every((v) => v === 1)).toBe(true);
  });
  it("Kaiser's β formula: 0 below 21 dB, 0.1102(A − 8.7) above 50 dB; the two branches meet within 0.02 at 50 dB", () => {
    expect(kaiserBeta(20)).toBe(0); expect(kaiserBeta(21)).toBe(0);
    expect(kaiserBeta(60)).toBeCloseTo(5.653, 3); expect(kaiserBeta(100)).toBeCloseTo(10.061, 3);
    expect(Math.abs(kaiserBeta(50) - 0.1102 * (50 - 8.7))).toBeLessThan(0.02);
    expect(kaiserOrder(60, 0.1 * Math.PI)).toBe(Math.ceil(52 / (2.285 * 0.1 * Math.PI)));
  });
});

describe('designed filters', () => {
  it('impulse response is symmetric (linear phase) and |A(ω)| equals |Σ h[n] e^{−iωn}| computed directly', () => {
    const d = designLowpass(0.3 * Math.PI, 0.4 * Math.PI, 60);
    for (let n = 0; n <= d.M; n++) expect(Math.abs(d.h[n] - d.h[d.M - n])).toBeLessThan(1e-16);
    for (const om of [0, 0.5, 1.2, 2.9]) {
      let re = 0, im = 0; for (let n = 0; n <= d.M; n++) { re += d.h[n] * Math.cos(om * n); im -= d.h[n] * Math.sin(om * n); }
      expect(Math.abs(Math.abs(amplitude(d.h, om)) - Math.hypot(re, im))).toBeLessThan(1e-14);
    }
  });
  it('the fast response used for plots agrees with the direct sum, for odd and even orders up to 2000', () => {
    for (const M of [1, 2, 7, 74, 501, 2000]) {
      const d = designLowpass(0.2, 0.21, 120, { M }), f = amplitudeFast(d.h);
      for (const om of [0, 1e-3, 0.1, 0.2, 0.21, 0.5, 1, 2, 3, Math.PI]) expect(Math.abs(f(om) - amplitude(d.h, om))).toBeLessThan(om && om < Math.PI ? 1e-11 : 1e-9);
    }
  });

  it('measurement agrees with a brute-force scan of 200 000 frequencies to 0.01 dB', () => {
    const d = designLowpass(0.2 * Math.PI, 0.3 * Math.PI, 70), m = measure(d);
    let peak = 0; for (let i = 0; i <= 200000; i++) { const om = d.ws + ((Math.PI - d.ws) * i) / 200000; peak = Math.max(peak, Math.abs(amplitude(d.h, om))); }
    expect(Math.abs(-20 * Math.log10(peak) - m.attenuation)).toBeLessThan(0.01);
  });
  it("Kaiser's formulas are fits: over 120 designs (A 25–120 dB, transition 0.02π–0.2π) 76 fall short of A, all within −1.5 to +3.6 dB", () => {
    let short = 0, lo = 99, hi = -99;
    for (const [A, wp, ws] of GRID) { const a = measure(designLowpass(wp, ws, A)).attenuation - A; if (a < 0) short++; lo = Math.min(lo, a); hi = Math.max(hi, a); }
    expect(GRID.length).toBe(120); expect(short).toBe(76);
    expect(lo).toBeGreaterThan(-1.5); expect(hi).toBeLessThan(3.6);
  });
  it('designing for A + 2 dB meets A in all 120, with pass-band ripple within 8 % of δ = 10^(−A/20), for about 6 more taps on average', () => {
    let extra = 0;
    for (const [A, wp, ws] of GRID) {
      const dw = ws - wp, d = designLowpass(wp, ws, A, { beta: kaiserBeta(A + 2), M: kaiserOrder(A + 2, dw) }), m = measure(d);
      expect(m.attenuation, `A=${A}`).toBeGreaterThanOrEqual(A);
      expect(m.passRipple / 10 ** (-A / 20)).toBeLessThan(1.08);
      extra += d.M - kaiserOrder(A, dw);
    }
    expect(extra / GRID.length).toBeGreaterThan(5.5); expect(extra / GRID.length).toBeLessThan(6.1);
  });
  it('page examples: 96 kHz audio, pass 20 kHz, stop 24 kHz, 100 dB → β = 10.06, 155 taps, 100.2 dB; 2 kHz vibration sensor, 200/300 Hz, 60 dB → 74 taps, 59.8 dB', () => {
    const au = designLowpass((2 * Math.PI * 20000) / 96000, (2 * Math.PI * 24000) / 96000, 100), ma = measure(au);
    expect(au.beta).toBeCloseTo(10.06, 2); expect(au.M + 1).toBe(155); expect(ma.attenuation).toBeCloseTo(100.2, 1);
    const vb = designLowpass((2 * Math.PI * 200) / 2000, (2 * Math.PI * 300) / 2000, 60), mv = measure(vb);
    expect(vb.M + 1).toBe(74); expect(mv.attenuation).toBeCloseTo(59.8, 1);
  });
  it('the window method gives nearly equal ripple in both bands: pass-band ripple / stop-band peak between 0.6 and 1.7 over the grid', () => {
    for (const [A, wp, ws] of GRID) { const m = measure(designLowpass(wp, ws, A)); const r = m.passRipple / m.stopPeak; expect(r).toBeGreaterThan(0.6); expect(r).toBeLessThan(1.7); }
  });
});

describe('without a taper', () => {
  it('β = 0 (a plain cut): the Gibbs overshoot next to the band edge stays about 9 % however many taps', () => {
    for (const M of [100, 400, 1600]) {
      const d = designLowpass(0.3 * Math.PI, 0.32 * Math.PI, 30, { beta: 0, M });
      let over = 0; for (let i = 0; i <= 20000; i++) over = Math.max(over, amplitude(d.h, (d.wc * i) / 20000) - 1);
      expect(over, `M=${M}`).toBeGreaterThan(0.085); expect(over).toBeLessThan(0.095);
    }
  });
});

describe('outside the test grid (review)', () => {
  it('A = 51 dB, transition 0.2π, pass edge 0.4π: 31 taps give 48.9 dB, 2.1 dB short; asked for at A = 49 + 2 dB margin it is the same design and still misses 49 dB', () => {
    const d = designLowpass(0.4 * Math.PI, 0.6 * Math.PI, 51), m = measure(d);
    expect(d.M + 1).toBe(31); expect(m.attenuation).toBeCloseTo(48.9, 1);
    expect(m.attenuation).toBeLessThan(49);
  });
});
