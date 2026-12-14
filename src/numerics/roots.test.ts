import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { METHODS, convergenceOrder, solve } from './roots';
import { freqEq } from './beam';

const root1 = (ref.cantilever as Record<string, number[]>)['0'][0];
const cant = { f: (x: number) => freqEq(x), a: 0, b: Math.PI, x0: 1 };

describe('root finders on the cantilever equation sech λ + cos λ = 0 (first root 1.8751…)', () => {
  it('every method finds the root to 1e-14 from a reasonable start', () => {
    for (const m of METHODS) { const r = solve(m, cant); expect(r.converged, m).toBe(true); expect(Math.abs(r.x - root1), m).toBeLessThan(1e-14); }
  });
  it('step counts (content): bisection about 48, Newton 6, secant 8, Illinois 8, safeguarded Newton 5', () => {
    const n = Object.fromEntries(METHODS.map((m) => [m, solve(m, cant).steps.length]));
    expect(n.bisection).toBeGreaterThanOrEqual(46); expect(n.bisection).toBeLessThanOrEqual(50);
    expect(n.newton).toBeLessThanOrEqual(7); expect(n.secant).toBeLessThanOrEqual(9); expect(n.illinois).toBeLessThanOrEqual(10); expect(n.safeguarded).toBeLessThanOrEqual(6);
  });
  it('orders of convergence: Newton 2 (digits double), secant about 1.6', () => {
    expect(convergenceOrder(solve('newton', cant).steps, root1)).toBeCloseTo(2, 1);
    // secant from farther away, to have enough steps in the asymptotic range
    const o = convergenceOrder(solve('secant', { ...cant, x0: 0.6 }).steps, root1);
    expect(o).toBeGreaterThan(1.4); expect(o).toBeLessThan(1.85);
  });
});

describe('what can go wrong', () => {
  it('Newton from a poor start lands on a different root: from 0.2 the second mode (4.694), from 3 a negative root with no meaning', () => {
    const a = solve('newton', { ...cant, x0: 0.2 }), b = solve('newton', { ...cant, x0: 3 });
    expect(Math.abs(a.x - (ref.cantilever as Record<string, number[]>)['0'][1])).toBeLessThan(1e-12); // 4.6941…
    expect(Math.abs(b.x + root1)).toBeLessThan(1e-12); // −1.8751…
  });
  it('the bracketing methods cannot leave [0, π], whatever the start', () => {
    for (const m of ['bisection', 'illinois', 'safeguarded'] as const) {
      const r = solve(m, { ...cant, x0: 0.2 });
      expect(Math.abs(r.x - root1), m).toBeLessThan(1e-14);
      for (const s of r.steps) { expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThanOrEqual(Math.PI); }
    }
  });
  it('a bracket without a sign change is reported, not guessed', () => {
    const r = solve('bisection', { ...cant, a: 2.5, b: 3 });
    expect(r.converged).toBe(false); expect(r.note).toMatch(/no sign change/);
  });
  it('Newton stalls at a zero derivative instead of dividing by zero', () => {
    const r = solve('newton', { f: (x) => x * x - 4, df: (x) => 2 * x, a: 0, b: 3, x0: 0 });
    expect(r.converged).toBe(false); expect(r.note).toBe('zero derivative');
  });
  it('plain regula falsi would stall on a convex function; Illinois still converges quickly', () => {
    const r = solve('illinois', { f: (x) => x ** 10 - 0.5, a: 0, b: 1.5, x0: 1 });
    expect(r.converged).toBe(true); expect(Math.abs(r.x - 0.5 ** 0.1)).toBeLessThan(1e-14);
    expect(r.steps.length).toBeLessThan(40);
  });
});
