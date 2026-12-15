/* ==========================================================================
   A vertical column buckling under its own weight (Greenhill 1881), with an
   optional load P on its free top. Clamped at the base, free at the top.

   With s measured down from the top, w the weight per length and θ = dy/ds,
   the bending moment of the load and of the column above a section gives
       EI θ'' + (P + w s) θ = 0,   θ'(0) = 0 (no moment at the top),
                                    θ(L) = 0 (clamped base).
   With λ = (w/EI)^{1/3} and c = P/w the substitution z = −λ(s + c) turns this
   into Airy's equation θ_zz = z θ (DLMF 9.2.1), so
       θ = A Ai(−λ(s + c)) + B Bi(−λ(s + c)),
   and the two end conditions leave a nonzero θ only when
       Ai′(−λc) Bi(−λ(L + c)) − Bi′(−λc) Ai(−λ(L + c)) = 0.
   With no top load (c = 0) Ai′(0)/Bi′(0) = −1/√3 reduces this to
       √3 Ai(−y) + Bi(−y) = 0,   y = λL,
   whose first root y₁ = 1.98635 gives Greenhill's height L = y₁ (EI/w)^{1/3},
   i.e. wL³/EI = y₁³ = 7.8373. (Equivalently J_{−1/3}(⅔y^{3/2}) = 0.)
   ========================================================================== */
import { airy } from './airy';

/** First root of √3 Ai(−y) + Bi(−y) = 0, by bisection on the Airy functions. */
export const GREENHILL_Y = (() => {
  const f = (y: number) => { const A = airy(-y); return Math.sqrt(3) * A.ai + A.bi; };
  let lo = 1.5, hi = 2.5;
  for (let i = 0; i < 200; i++) { const m = 0.5 * (lo + hi); if (f(lo) * f(m) <= 0) hi = m; else lo = m; if (hi - lo < 1e-16) break; }
  return 0.5 * (lo + hi);
})();
/** wL³/EI at self-buckling: y₁³ = 7.8373. */
export const GREENHILL_Q = GREENHILL_Y ** 3;

/** Critical height of a uniform clamped–free column under its own weight w (N/m), stiffness EI (N m²). */
export const selfBucklingHeight = (EI: number, w: number) => GREENHILL_Y * Math.cbrt(EI / w);

/** Slope of the interaction at zero weight: P̂ = π²/4 − κ q + O(q²), κ = 2(¼ − 1/π²) (Rayleigh quotient with θ = cos(πs/2L)). */
export const KAPPA = 2 * (0.25 - 1 / (Math.PI * Math.PI));

/** The characteristic function in dimensionless form: q = wL³/EI, P̂ = PL²/EI. */
export function charFn(Ph: number, q: number): number {
  const lam = Math.cbrt(q), c = Ph / q; // λL and c/L
  const u0 = -lam * c, u1 = -lam * (1 + c);
  const A0 = airy(u0), A1 = airy(u1);
  return A0.aip * A1.bi - A0.bip * A1.ai;
}

/**
 * Critical top load P̂ = P L²/EI for a column of weight parameter q = wL³/EI (0 ≤ q ≤ 7.8373); negative once q exceeds
 * Greenhill's value (the column then needs a pull at the top to stay straight). From Euler's π²/4 at q = 0.
 */
export function criticalTopLoad(q: number): number {
  if (q <= 0) return (Math.PI * Math.PI) / 4;
  if (q < 1e-4) return (Math.PI * Math.PI) / 4 - KAPPA * q; // the Airy arguments run past −2800 here; error O(q²) < 10⁻⁸
  const guess = (Math.PI * Math.PI) / 4 - KAPPA * q;
  // bracket the first root below the Euler load, then bisect: the scaling of charFn changes sign behaviour far from it
  let lo = guess - 0.5, hi = Math.min(guess + 0.5, (Math.PI * Math.PI) / 4 + 1e-9);
  if (q > 0 && Math.abs(q - GREENHILL_Q) < 1e-12) return 0;
  let flo = charFn(lo, q), fhi = charFn(hi, q);
  for (let k = 0; flo * fhi > 0 && k < 40; k++) { lo -= 0.5; flo = charFn(lo, q); }
  for (let i = 0; i < 200; i++) {
    const m = 0.5 * (lo + hi), fm = charFn(m, q);
    if (flo * fm <= 0) { hi = m; } else { lo = m; flo = fm; }
    if (hi - lo < 1e-15 * Math.max(1, Math.abs(m))) break;
  }
  return 0.5 * (lo + hi);
}

/**
 * Buckled shape: slope θ(ξ) and deflection y(ξ) (ξ = s/L from the top, y = 0 at the base), normalised to y(top) = 1.
 * Returned as samples from top (ξ = 0) to base (ξ = 1).
 */
export function bucklingMode(q: number, Ph: number, N = 200): { xi: number[]; theta: number[]; y: number[] } {
  const xi = Array.from({ length: N + 1 }, (_, i) => i / N);
  let theta: number[];
  if (q < 1e-4) theta = xi.map((t) => Math.cos(Math.sqrt(Ph) * t));
  else {
    const lam = Math.cbrt(q), c = Ph / q, A0 = airy(-lam * c);
    // θ'(0) = 0: A Ai′ + B Bi′ = 0 → (A, B) = (Bi′, −Ai′)
    theta = xi.map((t) => { const z = airy(-lam * (t + c)); return A0.bip * z.ai - A0.aip * z.bi; });
  }
  // y(ξ) = −∫_ξ^1 θ dξ' (deflection measured from the base), by the trapezium rule
  const y = new Array(N + 1).fill(0);
  for (let i = N - 1; i >= 0; i--) y[i] = y[i + 1] + (0.5 * (theta[i] + theta[i + 1])) / N;
  const s = y[0] || 1;
  return { xi, theta: theta.map((v) => v / s), y: y.map((v) => v / s) };
}

/** Independent check: shooting with RK4 on θ'' = −(P̂ + qξ)θ, θ(0) = 1, θ'(0) = 0, returning θ(1). */
export function shootTheta1(Ph: number, q: number, N = 4000): number {
  let th = 1, dth = 0;
  const h = 1 / N, f = (x: number, t: number) => -(Ph + q * x) * t;
  for (let i = 0; i < N; i++) {
    const x = i * h;
    const k1 = dth, l1 = f(x, th);
    const k2 = dth + 0.5 * h * l1, l2 = f(x + 0.5 * h, th + 0.5 * h * k1);
    const k3 = dth + 0.5 * h * l2, l3 = f(x + 0.5 * h, th + 0.5 * h * k2);
    const k4 = dth + h * l3, l4 = f(x + h, th + h * k3);
    th += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4); dth += (h / 6) * (l1 + 2 * l2 + 2 * l3 + l4);
  }
  return th;
}

/* ---- sections ---- */
export interface Section { EI: number; w: number; label: string }
/** Solid round bar of diameter d (m): I = πd⁴/64, A = πd²/4. */
export const solidRod = (d: number, E: number, rho: number, g = 9.81): Section => ({ EI: (E * Math.PI * d ** 4) / 64, w: rho * g * (Math.PI * d * d) / 4, label: 'solid' });
/** Round tube of outside diameter D and wall t (m). */
export const tube = (D: number, t: number, E: number, rho: number, g = 9.81): Section => {
  const di = D - 2 * t;
  return { EI: (E * Math.PI * (D ** 4 - di ** 4)) / 64, w: rho * g * (Math.PI * (D * D - di * di)) / 4, label: 'tube' };
};
