/* ==========================================================================
   Static deflection of an Euler–Bernoulli beam, EI v'''' = q(x), with any
   pair of clamped, pinned or free ends and any set of point loads and
   (partial) uniform loads.

   Method: the exact solution is a cubic between load points plus
   Macaulay terms for the loads,
     EI v = C0 + C1 x + C2 x²/2 + C3 x³/6 + Σ P⟨x−a⟩³/6 + Σ q(⟨x−c⟩⁴ − ⟨x−d⟩⁴)/24,
   with ⟨u⟩ = max(u, 0). C0…C3 are EI v, EI v', EI v'', EI v''' just left of
   x = 0 (outside the beam, where no load acts yet). The left end fixes two of
   them directly; the right end, evaluated just right of x = L so that loads
   at the end are included, gives two linear equations for the other two.

   Signs: loads and deflection positive downwards; bending moment
   M = −EI v'' (sagging positive); shear V = −EI v''' (= dM/dx).
   Support reactions (upwards): R_left = −C3, R_right = EI v'''(L⁺).
   ========================================================================== */

export type End = 'clamped' | 'pinned' | 'free';
export interface PointLoad { a: number; P: number }
export interface Udl { c: number; d: number; q: number }
export interface BeamProblem { L: number; EI: number; left: End; right: End; points: PointLoad[]; udls: Udl[] }

export interface BeamSolution {
  /** deflection (m, downwards), slope, bending moment (N·m, sagging positive), shear (N) at x */
  v: (x: number) => number; slope: (x: number) => number; M: (x: number) => number; V: (x: number) => number;
  C: [number, number, number, number];
  reactions: { left: { F: number; M: number }; right: { F: number; M: number } };
}

/** Is this pair of ends able to carry load at all? (free–free, pinned–free and free–pinned are mechanisms) */
export const isStable = (l: End, r: End) => !(l === 'free' && r !== 'clamped') && !(r === 'free' && l !== 'clamped');

/** Sums of the load terms in EI v⁽ᵏ⁾ at x, k = 0…3. `inclusive`: count loads sitting exactly at x (for x = L⁺). */
function loadTerms(p: BeamProblem, x: number, inclusive = false): [number, number, number, number] {
  let t0 = 0, t1 = 0, t2 = 0, t3 = 0;
  for (const { a, P } of p.points) {
    const u = x - a;
    if (u > 0 || (inclusive && u === 0)) { t0 += (P * u ** 3) / 6; t1 += (P * u * u) / 2; t2 += P * u; t3 += P; }
  }
  for (const { c, d, q } of p.udls) {
    const u = Math.max(0, x - c), w = Math.max(0, x - d);
    t0 += (q * (u ** 4 - w ** 4)) / 24; t1 += (q * (u ** 3 - w ** 3)) / 6; t2 += (q * (u * u - w * w)) / 2; t3 += q * (u - w);
  }
  return [t0, t1, t2, t3];
}

export function solveBeam(p: BeamProblem): BeamSolution {
  if (!isStable(p.left, p.right)) throw new Error(`a beam with ${p.left} and ${p.right} ends is a mechanism`);
  const { L } = p;
  // rows of [EI v, EI v', EI v'', EI v'''] at x = L in terms of C0…C3
  const rowsAtL = [[1, L, L * L / 2, L ** 3 / 6], [0, 1, L, L * L / 2], [0, 0, 1, L], [0, 0, 0, 1]];
  const pL = loadTerms(p, L, true);
  const known: Record<End, [number, number]> = { clamped: [0, 1], pinned: [0, 2], free: [2, 3] }; // which C are zero on the left
  const zeroL = known[p.left], unk = [0, 1, 2, 3].filter((i) => !zeroL.includes(i));
  const eqR = known[p.right]; // which derivatives vanish at the right end
  const A = eqR.map((k) => unk.map((j) => rowsAtL[k][j])), b = eqR.map((k) => -pL[k]);
  const det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
  const C: [number, number, number, number] = [0, 0, 0, 0];
  C[unk[0]] = (b[0] * A[1][1] - A[0][1] * b[1]) / det;
  C[unk[1]] = (A[0][0] * b[1] - b[0] * A[1][0]) / det;
  const EI = p.EI;
  const at = (x: number, k: 0 | 1 | 2 | 3) => {
    const t = loadTerms(p, x);
    const h = [C[0] + C[1] * x + (C[2] * x * x) / 2 + (C[3] * x ** 3) / 6, C[1] + C[2] * x + (C[3] * x * x) / 2, C[2] + C[3] * x, C[3]][k];
    return h + t[k];
  };
  const Rl = -C[3], Rr = C[3] + pL[3];
  return {
    v: (x) => at(x, 0) / EI, slope: (x) => at(x, 1) / EI, M: (x) => -at(x, 2), V: (x) => -at(x, 3), C,
    // end moments: the bending moment the support holds (zero unless clamped)
    reactions: { left: { F: Rl, M: -C[2] }, right: { F: Rr, M: -(C[2] + C[3] * L + pL[2]) } },
  };
}

/** Largest |f| on [0, L]: dense samples (with the given extra points) then golden-section refinement. */
export function extreme(f: (x: number) => number, L: number, extra: number[] = [], n = 2000): { x: number; value: number } {
  const xs = [...Array.from({ length: n + 1 }, (_, i) => (L * i) / n), ...extra.filter((a) => a >= 0 && a <= L)].sort((a, b) => a - b);
  let bi = 0, bv = -1;
  xs.forEach((x, i) => { const v = Math.abs(f(x)); if (v > bv) { bv = v; bi = i; } });
  let a = xs[Math.max(0, bi - 1)], b = xs[Math.min(xs.length - 1, bi + 1)];
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a), d = a + g * (b - a), fc = Math.abs(f(c)), fd = Math.abs(f(d));
  for (let k = 0; k < 80 && b - a > 1e-12 * L; k++) {
    if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = Math.abs(f(c)); }
    else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = Math.abs(f(d)); }
  }
  const xm = fc > fd ? c : d, vm = f(xm);
  return Math.abs(vm) >= bv ? { x: xm, value: vm } : { x: xs[bi], value: f(xs[bi]) };
}
