/* ==========================================================================
   Beam on an elastic (Winkler) foundation: EI v'''' + k v = q(x), with
   β = (k / 4EI)^{1/4}. Loads and deflection downwards positive; k is the
   foundation modulus (N/m per metre of beam, i.e. N/m²).

   Method (Hetényi, Beams on Elastic Foundation, 1946):
     particular part   the infinite-beam response to each load, built from
                       A(t) = e^{−t}(cos t + sin t), B(t) = e^{−t} sin t,
                       C(t) = e^{−t}(cos t − sin t), D(t) = e^{−t} cos t;
     end corrections   four homogeneous solutions that decay away from the
                       ends, e^{−βx}cos βx, e^{−βx}sin βx and the same in
                       L − x, fixed by the two conditions at each end.
   Decaying exponentials never overflow, and for a long beam the two ends
   decouple, so the 4 × 4 system is well conditioned for βL from ~0.05 up.
   Bending moment M = −EI v'' (sagging positive), shear V = −EI v'''.
   ========================================================================== */
import type { End } from './beamStatic';

export interface FoundationProblem {
  L: number; EI: number; k: number; left: End; right: End;
  points: { a: number; P: number }[]; udls: { c: number; d: number; q: number }[];
}
export interface FoundationSolution {
  beta: number;
  v: (x: number) => number; slope: (x: number) => number; M: (x: number) => number; V: (x: number) => number;
  /** support reactions (upwards) and the total carried by the foundation */
  reactions: { left: number; right: number; foundation: number };
}

const Af = (t: number) => Math.exp(-t) * (Math.cos(t) + Math.sin(t));
const Bf = (t: number) => Math.exp(-t) * Math.sin(t);
const Cf = (t: number) => Math.exp(-t) * (Math.cos(t) - Math.sin(t));
const Df = (t: number) => Math.exp(-t) * Math.cos(t);
export const hetenyi = { A: Af, B: Bf, C: Cf, D: Df };

export function solveFoundation(p: FoundationProblem): FoundationSolution {
  const { L, EI, k } = p, beta = (k / (4 * EI)) ** 0.25, b2 = beta * beta, b3 = b2 * beta;
  /**
   * Infinite-beam response (value and first three derivatives) at x to all loads. `side` decides odd derivatives
   * exactly at a point load: −1 = just left of it, +1 = just right.
   */
  const part = (x: number, side: number): [number, number, number, number] => {
    let r0 = 0, r1 = 0, r2 = 0, r3 = 0;
    for (const { a, P } of p.points) {
      const u = x - a, t = beta * Math.abs(u), s = u > 0 ? 1 : u < 0 ? -1 : side;
      r0 += P * (beta / (2 * k)) * Af(t);
      r1 -= P * s * (b2 / k) * Bf(t);
      r2 -= P * (b3 / k) * Cf(t);
      r3 += (P * s * Df(t)) / (2 * EI);
    }
    for (const { c, d, q } of p.udls) {
      // F(u) = ∫_{−∞}^{u} g: the response to a load q on (−∞, x − u]; the patch c…d is F(x − c) − F(x − d)
      const F = (u: number): [number, number, number, number] => {
        const t = beta * Math.abs(u), s = u >= 0 ? 1 : -1;
        return [u >= 0 ? (2 - Df(t)) / (2 * k) : Df(t) / (2 * k), (beta / (2 * k)) * Af(t), -s * (b2 / k) * Bf(t), -(b3 / k) * Cf(t)];
      };
      const f1 = F(x - c), f2 = F(x - d);
      r0 += q * (f1[0] - f2[0]); r1 += q * (f1[1] - f2[1]); r2 += q * (f1[2] - f2[2]); r3 += q * (f1[3] - f2[3]);
    }
    return [r0, r1, r2, r3];
  };
  // homogeneous basis and derivatives: φ1 = D(βx), φ2 = B(βx), φ3 = D(β(L−x)), φ4 = B(β(L−x))
  const hom = (x: number): number[][] => {
    const t = beta * x, s = beta * (L - x);
    return [
      [Df(t), -beta * Af(t), 2 * b2 * Bf(t), 2 * b3 * Cf(t)],
      [Bf(t), beta * Cf(t), -2 * b2 * Df(t), 2 * b3 * Af(t)],
      [Df(s), beta * Af(s), 2 * b2 * Bf(s), -2 * b3 * Cf(s)],
      [Bf(s), -beta * Cf(s), -2 * b2 * Df(s), -2 * b3 * Af(s)],
    ];
  };
  const conds: Record<End, [number, number]> = { clamped: [0, 1], pinned: [0, 2], free: [2, 3] };
  const rows: number[][] = [], rhs: number[] = [];
  for (const [x, end, side] of [[0, p.left, -1], [L, p.right, 1]] as [number, End, number][]) {
    const h = hom(x), pp = part(x, side);
    for (const d of conds[end]) { rows.push(h.map((phi) => phi[d])); rhs.push(-pp[d]); }
  }
  const coef = solve4(rows, rhs);
  const at = (x: number, d: number, side = 1) => { const h = hom(x); return part(x, side)[d] + h.reduce((s, phi, i) => s + coef[i] * phi[d], 0); };
  const v = (x: number) => at(x, 0);
  // reactions: shear just outside each end (zero at a free end), as for the plain beam
  const left = -EI * at(0, 3, -1), right = EI * at(L, 3, 1);
  // the foundation carries what the end supports do not (equilibrium; checked against ∫ k v dx in the tests)
  const applied = p.points.reduce((s, q) => s + q.P, 0) + p.udls.reduce((s, q) => s + q.q * (q.d - q.c), 0);
  return {
    beta, v, slope: (x) => at(x, 1), M: (x) => -EI * at(x, 2), V: (x) => -EI * at(x, 3),
    reactions: { left, right, foundation: applied - left - right },
  };
}

/** Gaussian elimination with partial pivoting for the 4 × 4 end-condition system. */
function solve4(A0: number[][], b0: number[]): number[] {
  const n = b0.length, A = A0.map((r, i) => [...r, b0[i]]);
  for (let c = 0; c < n; c++) {
    let pr = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[pr][c])) pr = r;
    [A[c], A[pr]] = [A[pr], A[c]];
    for (let r = c + 1; r < n; r++) { const m = A[r][c] / A[c][c]; for (let j = c; j <= n; j++) A[r][j] -= m * A[c][j]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = A[r][n]; for (let j = r + 1; j < n; j++) s -= A[r][j] * x[j]; x[r] = s / A[r][r]; }
  return x;
}

/** Infinite beam under a single load P: deflection and moment under the load, and the characteristic lengths. */
export function infiniteBeam(P: number, EI: number, k: number) {
  const beta = (k / (4 * EI)) ** 0.25;
  return { beta, v0: (P * beta) / (2 * k), M0: P / (4 * beta), firstZero: (3 * Math.PI) / (4 * beta), momentZero: Math.PI / (4 * beta) };
}
