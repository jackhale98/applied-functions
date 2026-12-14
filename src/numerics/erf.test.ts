import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import {
  FO_THICK, SQRTPI, X_SWITCH, alphaOf, cfTail, contactTemperature, effusivity, erf, erfAll, erfSeries, erfc, erfcInv, erfcx, heatIn, ierfc,
  penetrationDepth, surfaceFlux, temperatureSI, type Body, type Surface,
} from './erf';
import { theta, termsForTolerance } from './conduction';
import { gaussLegendre01 } from './quadrature';

const rel = (a: number, b: number) => (b === 0 ? Math.abs(a) : Math.abs(a / b - 1));
const rows = ref.erf as number[][];

describe('error functions against mpmath (60 digits)', () => {
  it('erf to 1e-15 relative; erfc and erfcx to 2e-15 relative for −6 ≤ x ≤ 26', () => {
    for (const [x, e, ec, ecx] of rows) {
      const r = erfAll(x);
      expect(rel(r.erf, e), `erf(${x})`).toBeLessThan(1e-15);
      if (ec > 1e-300) expect(rel(r.erfc, ec), `erfc(${x})`).toBeLessThan(2e-15);
      else expect(r.erfc).toBeLessThan(1e-300); // erfc(27) is subnormal; the scaled form keeps the digits
      expect(rel(r.erfcx, ecx), `erfcx(${x})`).toBeLessThan(2e-15);
    }
  });
  it('ierfc to 6e-15 relative for x ≥ 0 (and to 1e-15 absolute for x < 0)', () => {
    for (const [x, , , , ie] of rows) {
      if (x >= 0 && ie > 1e-300) expect(rel(ierfc(x), ie), `ierfc(${x})`).toBeLessThan(6e-15);
      if (x < 0) expect(Math.abs(ierfc(x) - ie) / Math.max(1, Math.abs(ie)), `ierfc(${x})`).toBeLessThan(1e-15);
    }
  });
  it('series and continued fraction give the same erfc for 0.9 ≤ x ≤ 1.1, around the switch at 1 (each is within 2e-15 of mpmath, so within 4e-15 of each other)', () => {
    expect(X_SWITCH).toBe(1);
    for (let x = 0.9; x <= 1.1001; x += 0.002) {
      const s = 1 - erfSeries(x).erf, c = (2 * x) / ((2 * x * x + 1 - cfTail(x).K) * SQRTPI) * Math.exp(-x * x);
      expect(rel(s, c), `x=${x}`).toBeLessThan(4e-15);
    }
    expect(cfTail(X_SWITCH).terms).toBeLessThan(100);
    expect(cfTail(0.7).terms).toBeGreaterThan(150); // why the fraction is not used lower down
    // above the switch the series' 1 − erf loses digits fast: 1e-13 relative by x = 2
    expect(rel(1 - erfSeries(2).erf, erfc(2))).toBeGreaterThan(1e-14);
    expect(erfAll(0.99).method).toBe('power series'); expect(erfAll(1.01).method).toBe('continued fraction');
  });
});

describe('content claims (error-function and semi-infinite-heating pages)', () => {
  it('erf(1/√2) is the one-sigma 68.27 %; erfc(6) ≈ 2e-17; erfc underflows near 27 while e^{x²}erfc x does not', () => {
    expect(erf(Math.SQRT1_2)).toBeCloseTo(0.682689492137086, 14);
    expect(erfc(6)).toBeGreaterThan(1.5e-17); expect(erfc(6)).toBeLessThan(2.5e-17);
    expect(erfc(26)).toBeGreaterThan(1e-300); expect(erfc(27.5)).toBe(0); expect(erfcx(27.5) * 27.5 * SQRTPI).toBeCloseTo(1 - 1 / (2 * 27.5 * 27.5), 5);
  });
  it('steel: α ≈ 12 mm²/s and 1 % depth ≈ 13 mm after 1 s; concrete: α ≈ 0.7 mm²/s and ≈ 180 mm after an hour', () => {
    const st: Body = { k: 45, rho: 7850, cp: 475, Ti: 20 }, co: Body = { k: 1.4, rho: 2300, cp: 880, Ti: 20 }, s: Surface = { bc: 'temperature', Ts: 100 };
    expect(alphaOf(st) * 1e6).toBeCloseTo(12, 0); expect(alphaOf(co) * 1e6).toBeCloseTo(0.7, 1);
    expect(penetrationDepth(st, s, 1) * 1000).toBeCloseTo(13, 0);
    expect(Math.abs(penetrationDepth(co, s, 3600) * 1000 - 180)).toBeLessThan(5);
  });
  it('effusivity forms: Q = 2(Ts − Ti)e√t/√π and, for a fixed flux, Ts − Ti = 2q0√t/(√π e)', () => {
    const b: Body = { k: 45, rho: 7850, cp: 475, Ti: 20 }, e = effusivity(b), t = 7;
    expect(rel(heatIn(b, { bc: 'temperature', Ts: 300 }, t), (2 * 280 * e * Math.sqrt(t)) / SQRTPI)).toBeLessThan(1e-14);
    expect(rel(temperatureSI(b, { bc: 'flux', q0: 1e5 }, 0, t) - 20, (2 * 1e5 * Math.sqrt(t)) / (SQRTPI * e))).toBeLessThan(1e-14);
  });
});

describe('error functions: identities', () => {
  it('match quadrature of the definition (DLMF 7.2.1)', () => {
    const { x: gx, w: gw } = gaussLegendre01(30);
    for (const X of [0.3, 1.7, 4]) {
      let s = 0; for (let p = 0; p < 50; p++) for (let i = 0; i < gx.length; i++) { const t = ((p + gx[i]) / 50) * X; s += gw[i] * Math.exp(-t * t); }
      expect(rel(((2 / SQRTPI) * s * X) / 50, erf(X))).toBeLessThan(1e-14);
    }
  });
  it('symmetries and limits: erf odd, erfc(−x) = 2 − erfc x, erf(∞) = 1 (DLMF 7.2.4)', () => {
    for (const x of [0.4, 1.3, 3]) { expect(erf(-x)).toBe(-erf(x)); expect(erfc(-x)).toBeCloseTo(2 - erfc(x), 15); }
    expect(erf(Infinity)).toBe(1); expect(erfc(Infinity)).toBe(0); expect(erfc(0)).toBe(1);
  });
  it('derivatives: erfc′ = −(2/√π)e^{−x²}; ierfc′ = −erfc (DLMF 7.18.3)', () => {
    const d = (F: (x: number) => number, x: number, h = 1e-3) => (-F(x + 2 * h) + 8 * F(x + h) - 8 * F(x - h) + F(x - 2 * h)) / (12 * h);
    for (const x of [-0.7, 0.5, X_SWITCH, 2.4, 4]) {
      expect(rel(d(erfc, x), -(2 / SQRTPI) * Math.exp(-x * x))).toBeLessThan(1e-9);
      expect(rel(d(ierfc, x), -erfc(x))).toBeLessThan(1e-9);
    }
  });
  it('erfcx stays finite and ≈ 1/(x√π) for large x; ierfc(0) = 1/√π', () => {
    expect(rel(erfcx(1e3) * 1e3 * SQRTPI, 1)).toBeLessThan(1e-6);
    expect(erfcx(1e8) * 1e8 * SQRTPI).toBeCloseTo(1, 12);
    expect(ierfc(0)).toBeCloseTo(1 / SQRTPI, 16);
  });
  it('DLMF 7.12.1 for real x: the truncation error is below the first neglected term and has its sign', () => {
    for (const x of [2, 3, 6]) for (const M of [1, 2, 4, 6]) {
      let s = 0, t = 1 / x; // terms (−1)^m (½)_m / x^{2m+1}
      for (let m = 0; m < M; m++) { s += t; t *= (-(0.5 + m)) / (x * x); }
      const err = erfcx(x) * SQRTPI - s; // e^{x²}√π erfc x minus the partial sum
      expect(Math.abs(err), `x=${x} M=${M}`).toBeLessThanOrEqual(Math.abs(t) * (1 + 1e-9));
      if (Math.abs(t) > 1e-12) expect(Math.sign(err)).toBe(Math.sign(t));
    }
  });
  it('erfcInv inverts erfc across (0, 2), deep into the tail', () => {
    for (const y of [1e-300, 1e-20, 1e-5, 0.01, 0.3, 0.5, 1, 1.7, 2 - 1e-9]) expect(rel(erfc(erfcInv(y)), y), `y=${y}`).toBeLessThan(1e-13);
    expect(2 * erfcInv(0.01)).toBeCloseTo(3.643, 3); // content: 1 % depth is 3.64√(αt)
  });
});

/* ---------------- heating of a thick body ---------------- */
const steel: Body = { k: 45, rho: 7850, cp: 475, Ti: 20 };
const cases: [string, Surface][] = [
  ['temperature', { bc: 'temperature', Ts: 300 }],
  ['flux', { bc: 'flux', q0: 2e5 }],
  ['convection', { bc: 'convection', h: 5000, Tf: 300 }],
];

describe('semi-infinite body', () => {
  it('each solution satisfies the heat equation ∂T/∂t = α ∂²T/∂x² (finite differences)', () => {
    const a = alphaOf(steel);
    for (const [name, s] of cases) for (const [x, t] of [[0.002, 5], [0.01, 30], [0.004, 200]]) {
      const ht = t * 1e-4, hx = x * 1e-3, T = (xx: number, tt: number) => temperatureSI(steel, s, xx, tt);
      const Tt = (T(x, t + ht) - T(x, t - ht)) / (2 * ht), Txx = (T(x + hx, t) - 2 * T(x, t) + T(x - hx, t)) / (hx * hx);
      expect(Math.abs(Tt - a * Txx) / Math.abs(Tt), `${name} x=${x} t=${t}`).toBeLessThan(1e-4);
    }
  });
  it('each satisfies its surface condition, and starts at Ti deep inside', () => {
    for (const [name, s] of cases) for (const t of [0.5, 20, 600]) {
      const h = 1e-7, dTdx = (-3 * temperatureSI(steel, s, 0, t) + 4 * temperatureSI(steel, s, h, t) - temperatureSI(steel, s, 2 * h, t)) / (2 * h);
      const qIn = -steel.k * dTdx;
      if (name === 'temperature') expect(temperatureSI(steel, s, 0, t)).toBeCloseTo(300, 12);
      if (name === 'flux') expect(rel(qIn, 2e5)).toBeLessThan(1e-6);
      if (name === 'convection') expect(rel(qIn, 5000 * (300 - temperatureSI(steel, s, 0, t)))).toBeLessThan(1e-6);
      expect(rel(qIn, surfaceFlux(steel, s, t)), `${name} t=${t}`).toBeLessThan(1e-6);
      expect(temperatureSI(steel, s, 1, 1e-3)).toBe(20);
    }
  });
  it('energy balance: heat stored in the body equals the heat taken in through the surface', () => {
    const { x: gx, w: gw } = gaussLegendre01(30);
    for (const [name, s] of cases) {
      const t = 60, L = 40 * Math.sqrt(alphaOf(steel) * t);
      let stored = 0; for (let p = 0; p < 200; p++) for (let i = 0; i < gx.length; i++) { const x = ((p + gx[i]) / 200) * L; stored += gw[i] * (temperatureSI(steel, s, x, t) - steel.Ti); }
      stored *= (steel.rho * steel.cp * L) / 200;
      expect(rel(stored, heatIn(steel, s, t)), name).toBeLessThan(1e-10);
    }
  });
  it('convection: large h gives the fixed-temperature answer; small h gives the fixed-flux answer with q0 = h(Tf − Ti)', () => {
    const hi: Surface = { bc: 'convection', h: 1e9, Tf: 300 }, lo: Surface = { bc: 'convection', h: 1, Tf: 300 };
    for (const x of [0, 0.003]) {
      expect(Math.abs(temperatureSI(steel, hi, x, 10) - temperatureSI(steel, cases[0][1], x, 10))).toBeLessThan(1e-3);
      expect(rel(temperatureSI(steel, lo, x, 10) - 20, temperatureSI(steel, { bc: 'flux', q0: 280 }, x, 10) - 20)).toBeLessThan(1e-3);
    }
  });
  it('1 % penetration depth is 3.64√(αt) for a fixed surface temperature, and grows as √t for every condition', () => {
    const a = alphaOf(steel);
    expect(penetrationDepth(steel, cases[0][1], 100) / Math.sqrt(a * 100)).toBeCloseTo(3.643, 3);
    expect(penetrationDepth(steel, cases[1][1], 400) / penetrationDepth(steel, cases[1][1], 100)).toBeCloseTo(2, 10);
  });
  it('contact temperature: the interface fluxes balance, and Tc is weighted by effusivity √(kρc)', () => {
    const cu: Body = { k: 400, rho: 8930, cp: 385, Ti: 20 }, abs: Body = { k: 0.17, rho: 1050, cp: 1400, Ti: 60 };
    const Tc = contactTemperature(cu, abs);
    for (const t of [0.1, 10]) expect(surfaceFlux(cu, { bc: 'temperature', Ts: Tc }, t) + surfaceFlux(abs, { bc: 'temperature', Ts: Tc }, t)).toBeCloseTo(0, 6);
    const ratio = effusivity(cu) / effusivity(abs);
    expect(ratio).toBeGreaterThan(70); expect(ratio).toBeLessThan(78); // content: about 74 times
  });
});

describe('when is a wall "thick"? (cross-check with the plane-wall series)', () => {
  // wall of thickness L heated on one face (ξ = 1) with the other face (ξ = 0) insulated: the plane-wall page's
  // half-slab with θ = (T − Ts)/(Ti − Ts); the semi-infinite answer is θ = erf((1 − ξ)/(2√Fo)).
  const maxErr = (Fo: number) => {
    const N = termsForTolerance('slab', Fo, 1e-14);
    let m = 0; for (let i = 0; i <= 200; i++) { const xi = i / 200; m = Math.max(m, Math.abs(theta('slab', xi, Fo, N) - erf((1 - xi) / (2 * Math.sqrt(Fo))))); }
    return m;
  };
  it('at Fo = αt/L² = 0.05 the two agree to 0.2 % of the temperature change everywhere, and the error is about erfc(1/(2√Fo))', () => {
    expect(FO_THICK).toBe(0.05);
    const e = maxErr(0.05);
    expect(e).toBeLessThan(2e-3);
    expect(e / erfc(1 / (2 * Math.sqrt(0.05)))).toBeGreaterThan(0.9); expect(e / erfc(1 / (2 * Math.sqrt(0.05)))).toBeLessThan(1.1);
  });
  it('the agreement improves very fast at earlier times (Fo = 0.02: under 1e-6) and fails later (Fo = 0.2: over 10 %)', () => {
    expect(maxErr(0.02)).toBeLessThan(1e-6);
    expect(maxErr(0.2)).toBeGreaterThan(0.1);
  });
});

describe('erfc at non-round x (audit: x with exact squares hid an x² rounding error)', () => {
  it('erfc to 2e-15 and erfcx to 1e-15 relative at 240 random x in [1, 26.5] (erfc subnormal beyond 26.7 is excluded)', () => {
    let we = 0, wx = 0;
    for (const [x, ec, ecx] of (ref as unknown as { erfc_random: number[][] }).erfc_random) {
      const r = erfAll(x);
      we = Math.max(we, Math.abs(r.erfc / ec - 1)); wx = Math.max(wx, Math.abs(r.erfcx / ecx - 1));
    }
    expect(we).toBeLessThan(2e-15); expect(wx).toBeLessThan(1e-15);
  });
});
