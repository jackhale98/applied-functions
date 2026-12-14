/* ==========================================================================
   Root finding for one real equation f(x) = 0, with the iteration history
   kept so methods can be compared.

     bisection          halve the bracket; one bit per step, never fails
     Newton             x − f/f′; doubles the correct digits near a simple root,
                        but can jump anywhere from a poor start
     secant             Newton with f′ replaced by a difference quotient
     Illinois           regula falsi that halves the stale end's value: stays in
                        the bracket, converges superlinearly
     safeguarded Newton Newton steps, bisection whenever a step leaves the bracket

   Each solver stops when |x_{k+1} − x_k| ≤ tol·max(1, |x|) or f(x) = 0, or after
   maxIter steps. Function evaluations are counted (a derivative counts as one).
   ========================================================================== */

export type Method = 'bisection' | 'newton' | 'secant' | 'illinois' | 'safeguarded';
export const METHODS: Method[] = ['bisection', 'newton', 'secant', 'illinois', 'safeguarded'];
export interface Step { x: number; fx: number }
export interface RootResult { method: Method; x: number; converged: boolean; steps: Step[]; evals: number; note?: string }
export interface Problem { f: (x: number) => number; df?: (x: number) => number; a: number; b: number; x0: number }

const done = (x0: number, x1: number, tol: number) => Math.abs(x1 - x0) <= tol * Math.max(1, Math.abs(x1));

export function solve(method: Method, p: Problem, tol = 1e-14, maxIter = 100): RootResult {
  let evals = 0;
  const f = (x: number) => { evals++; return p.f(x); };
  const df = (x: number) => { evals += p.df ? 1 : 2; return p.df ? p.df(x) : (p.f(x * (1 + 1e-7) + 1e-7) - p.f(x * (1 - 1e-7) - 1e-7)) / (2 * (x * 1e-7 + 1e-7)); };
  const steps: Step[] = [];
  const out = (x: number, converged: boolean, note?: string): RootResult => ({ method, x, converged, steps, evals, note });

  if (method === 'newton') {
    let x = p.x0, fx = f(x); steps.push({ x, fx });
    for (let i = 0; i < maxIter; i++) {
      if (fx === 0) return out(x, true);
      const d = df(x);
      if (!Number.isFinite(d) || d === 0) return out(x, false, 'zero derivative');
      const xn = x - fx / d; fx = f(xn); steps.push({ x: xn, fx });
      if (!Number.isFinite(xn) || !Number.isFinite(fx)) return out(xn, false, 'diverged');
      if (done(x, xn, tol)) return out(xn, true);
      x = xn;
    }
    return out(x, false, 'no convergence');
  }
  if (method === 'secant') {
    let x0 = p.x0, x1 = p.x0 + 1e-3 * Math.max(1, Math.abs(p.x0)), f0 = f(x0), f1 = f(x1);
    steps.push({ x: x0, fx: f0 }, { x: x1, fx: f1 });
    for (let i = 0; i < maxIter; i++) {
      if (f1 === 0) return out(x1, true);
      if (f1 === f0) return out(x1, false, 'flat secant');
      const x2 = x1 - (f1 * (x1 - x0)) / (f1 - f0), f2 = f(x2); steps.push({ x: x2, fx: f2 });
      if (!Number.isFinite(x2) || !Number.isFinite(f2)) return out(x2, false, 'diverged');
      if (done(x1, x2, tol)) return out(x2, true);
      x0 = x1; f0 = f1; x1 = x2; f1 = f2;
    }
    return out(x1, false, 'no convergence');
  }
  // bracketing methods
  let a = p.a, b = p.b, fa = f(a), fb = f(b);
  if (fa === 0) { steps.push({ x: a, fx: 0 }); return out(a, true); }
  if (fb === 0) { steps.push({ x: b, fx: 0 }); return out(b, true); }
  if (fa * fb > 0) return out(NaN, false, 'no sign change in the bracket');
  if (method === 'bisection') {
    let prev = a;
    for (let i = 0; i < maxIter; i++) {
      const m = 0.5 * (a + b), fm = f(m); steps.push({ x: m, fx: fm });
      if (fm === 0 || done(prev, m, tol)) return out(m, true);
      if (fm * fa < 0) { b = m; fb = fm; } else { a = m; fa = fm; }
      prev = m;
    }
    return out(0.5 * (a + b), false, 'no convergence');
  }
  if (method === 'illinois') {
    let side = 0, prev = NaN;
    for (let i = 0; i < maxIter; i++) {
      const c = (a * fb - b * fa) / (fb - fa), fc = f(c); steps.push({ x: c, fx: fc });
      if (fc === 0 || done(prev, c, tol) || Math.abs(b - a) <= tol * Math.max(1, Math.abs(c))) return out(c, true);
      if (fc * fb > 0) { b = c; fb = fc; if (side === -1) fa /= 2; side = -1; }
      else { a = c; fa = fc; if (side === 1) fb /= 2; side = 1; }
      prev = c;
    }
    return out(prev, false, 'no convergence');
  }
  // safeguarded Newton: start mid-bracket (or at x0 if inside), keep the bracket, bisect when Newton would leave it
  let x = p.x0 > Math.min(a, b) && p.x0 < Math.max(a, b) ? p.x0 : 0.5 * (a + b), fx = f(x); steps.push({ x, fx });
  for (let i = 0; i < maxIter; i++) {
    if (fx === 0) return out(x, true);
    if (fx * fa < 0) { b = x; fb = fx; } else { a = x; fa = fx; }
    const d = df(x), step = fx / d;
    // converged: test before the safeguard, or a rounding-sized step just outside the bracket would trigger a bisection
    if (Number.isFinite(step) && Math.abs(step) <= tol * Math.max(1, Math.abs(x))) return out(x - step, true);
    let xn = x - step;
    if (!(xn > Math.min(a, b) && xn < Math.max(a, b)) || !Number.isFinite(xn)) xn = 0.5 * (a + b);
    const fn = f(xn); steps.push({ x: xn, fx: fn });
    if (done(x, xn, tol)) return out(xn, true);
    x = xn; fx = fn;
  }
  return out(x, false, 'no convergence');
}

/** Estimated order of convergence from the last few errors e_k = |x_k − root|: log(e_{k+1}/e_k) / log(e_k/e_{k−1}). */
export function convergenceOrder(steps: Step[], root: number): number {
  const e = steps.map((s) => Math.abs(s.x - root)).filter((v) => v > 1e-13 && v < 1e-1);
  if (e.length < 3) return NaN;
  const k = e.length - 2;
  return Math.log(e[k + 1] / e[k]) / Math.log(e[k] / e[k - 1]);
}
