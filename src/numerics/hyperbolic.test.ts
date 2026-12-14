import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { COSH_OVERFLOW, coshMinusSinh, coshMinusSinhNaive, pythagorasNaive, sech, sechNaive, sinhNaive } from './hyperbolic';

const rows = ref.hyperbolic as (number | null)[][];
const rel = (a: number, b: number) => Math.abs(a / b - 1);

describe('built-in hyperbolic functions against mpmath', () => {
  it('Math.sinh, Math.cosh, Math.tanh agree to 4e-16 relative wherever the value is finite', () => {
    for (const [x, s, c, t] of rows as number[][]) {
      if (Number.isFinite(Math.cosh(x))) { expect(rel(Math.sinh(x), s), `sinh ${x}`).toBeLessThan(4e-16); expect(rel(Math.cosh(x), c), `cosh ${x}`).toBeLessThan(4e-16); }
      expect(rel(Math.tanh(x), t), `tanh ${x}`).toBeLessThan(4e-16);
    }
  });
  it('cosh overflows just past x = 710.475 (and 710 in the table is still finite)', () => {
    expect(COSH_OVERFLOW).toBeCloseTo(710.4758600739439, 10);
    expect(Number.isFinite(Math.cosh(710))).toBe(true);
    expect(Math.cosh(710.48)).toBe(Infinity);
  });
});

describe('the pitfalls the page describes', () => {
  it('(eˣ − e⁻ˣ)/2 loses digits near 0: relative error ≈ 8e-8 at x = 1e-10, while Math.sinh is exact to rounding', () => {
    const x = 1e-10, exact = (rows as number[][]).find((r) => r[0] === x)![1];
    const e = rel(sinhNaive(x), exact);
    expect(e).toBeGreaterThan(1e-8); expect(e).toBeLessThan(1e-6);
    expect(rel(Math.sinh(x), exact)).toBeLessThan(2.3e-16);
  });
  it('cosh x − sinh x: 3e-8 relative error at x = 10, 1e-4 at 15, first exactly 0 at x ≈ 18.7 and always 0 past 22; e⁻ˣ (DLMF 4.28.3) has none of this', () => {
    expect(rel(coshMinusSinhNaive(10), Math.exp(-10))).toBeGreaterThan(1e-9);
    expect(coshMinusSinhNaive(20)).toBe(0);
    expect(coshMinusSinh(20)).toBe(Math.exp(-20));
    let first = 0, last = 0; for (let x = 0; x < 60; x += 0.001) { const v = coshMinusSinhNaive(x); if (v === 0 && !first) first = x; if (v !== 0) last = x; }
    expect(first).toBeGreaterThan(18.6); expect(first).toBeLessThan(18.8);
    expect(last).toBeLessThan(22);
    expect(rel(coshMinusSinhNaive(10), Math.exp(-10))).toBeLessThan(1e-7);
    expect(rel(coshMinusSinhNaive(15), Math.exp(-15))).toBeGreaterThan(5e-5);
  });
  it('cosh² − sinh² = 1 (DLMF 4.35.11) fails in floating point: off by 3e-8 at x = 10, 0 at x = 20, NaN from x = 356 once cosh² overflows', () => {
    expect(pythagorasNaive(1)).toBeCloseTo(1, 14);
    expect(Math.abs(pythagorasNaive(10) - 1)).toBeGreaterThan(1e-8);
    expect(pythagorasNaive(20)).toBe(0);
    expect(pythagorasNaive(355)).toBe(0);
    expect(pythagorasNaive(356)).toBeNaN();
  });
  it('1/cosh x underflows to 0 past x ≈ 710.5; the e⁻ˣ form of sech stays finite and agrees to 2e-16 below that', () => {
    expect(sechNaive(711)).toBe(0); expect(sech(711)).toBeGreaterThan(0);
    for (const x of [0, 0.3, 1, 5, 30, 300, 700]) expect(rel(sech(x), 1 / Math.cosh(x)), `x=${x}`).toBeLessThan(2.3e-16);
    expect(sech(-3)).toBe(sech(3));
  });
});

describe('audit corrections', () => {
  it('cosh² x and sinh² x overflow past x ≈ 355.58, where cosh² − sinh² becomes NaN', () => {
    expect(pythagorasNaive(355.58)).toBe(0); expect(pythagorasNaive(355.59)).toBeNaN();
  });
  it('the e⁻ˣ form of sech stays nonzero until x ≈ 745 (subnormal, with fewer digits, from about 709.1); it agrees with 1/cosh to 9e-16 relative where both are nonzero', () => {
    expect(sech(745)).toBeGreaterThan(0); expect(sech(745.2)).toBe(0);
    expect(sech(709)).toBeGreaterThan(2.2250738585072014e-308); expect(sech(709.2)).toBeLessThan(2.2250738585072014e-308);
    let worst = 0; for (let x = 0; x < 710; x += 0.37) worst = Math.max(worst, rel(sech(x), 1 / Math.cosh(x)));
    expect(worst).toBeLessThan(9e-16);
  });
});
