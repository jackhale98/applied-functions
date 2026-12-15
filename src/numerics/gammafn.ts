/* ==========================================================================
   Gamma function, its logarithm, the beta function, and the Weibull
   distribution that engineers meet it in.

     Γ(x) = ∫₀^∞ e^{−t} t^{x−1} dt,  Γ(n + 1) = n!                DLMF 5.2.1, 5.4.1
     Γ(x + 1) = xΓ(x),  Γ(x)Γ(1 − x) = π / sin πx                  DLMF 5.5.1, 5.5.3

   Γ itself (src/numerics/special.ts, Lanczos with the reflection formula)
   overflows past x ≈ 171.6, so anything with large arguments, such as a
   ratio of factorials, is computed with ln Γ.

   Weibull life, F(t) = 1 − exp(−(t/η)^β):
     mean = η Γ(1 + 1/β),  variance = η² [Γ(1 + 2/β) − Γ(1 + 1/β)²]
   For large β the variance is a small difference of two numbers close to 1.
   With x = 1/β it is written exactly as
     variance / mean² = expm1(D),  D = ln Γ(1 + 2x) − 2 ln Γ(1 + x)
   and D is summed from DLMF 5.7.3 term by term:
     D = log1p(x²/(1 + 2x)) + Σ_{k≥2} (−1)^k (ζ(k) − 1)(2^k − 2) x^k / k   (x < 1)
   — the linear terms cancel exactly on paper, so nothing cancels in floating
   point.
   ========================================================================== */
import { gamma } from './special';

export { gamma };
const LN_SQRT_2PI = 0.5 * Math.log(2 * Math.PI);
// Lanczos (g = 7, n = 9), the same coefficients as special.ts
const G = 7;
const C = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

/** ln Γ(x) for x > 0 (ln|Γ(x)| for negative non-integer x by reflection). Absolute error about 1e-15 near x = 1 and 2. */
export function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  const z = x - 1, t = z + G + 0.5;
  let a = C[0];
  for (let i = 1; i < 9; i++) a += C[i] / (z + i);
  return LN_SQRT_2PI + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

/** B(a, b) = Γ(a)Γ(b)/Γ(a + b) (DLMF 5.12.1), through ln Γ so it does not overflow. */
export const beta = (a: number, b: number) => Math.exp(lgamma(a) + lgamma(b) - lgamma(a + b));

/** n!/(n − k)! two ways: directly from Γ (overflows for n > 170) and through ln Γ. */
export const fallingNaive = (n: number, k: number) => gamma(n + 1) / gamma(n - k + 1);
export const falling = (n: number, k: number) => Math.exp(lgamma(n + 1) - lgamma(n - k + 1));

/** ζ(k) − 1 for k = 2 … 60 (mpmath, 40 digits). */
export const ZM1 = [0.6449340668482264, 0.2020569031595943, 0.08232323371113819, 0.03692775514336993, 0.01734306198444914, 0.008349277381922827, 0.00407735619794434, 0.0020083928260822143, 0.0009945751278180853, 0.0004941886041194645, 0.0002460865533080483, 0.00012271334757848915, 6.124813505870483e-05, 3.058823630702049e-05, 1.528225940865187e-05, 7.637197637899763e-06, 3.81729326499984e-06, 1.908212716553939e-06, 9.539620338727962e-07, 4.769329867878064e-07, 2.38450502727733e-07, 1.1921992596531106e-07, 5.960818905125948e-08, 2.980350351465228e-08, 1.4901554828365043e-08, 7.45071178983543e-09, 3.725334024788457e-09, 1.862659723513049e-09, 9.313274324196682e-10, 4.656629065033784e-10, 2.3283118336765053e-10, 1.164155017270052e-10, 5.820772087902701e-11, 2.9103850444971e-11, 1.4551921891041985e-11, 7.275959835057482e-12, 3.637979547378651e-12, 1.818989650307066e-12, 9.094947840263888e-13, 4.547473783042154e-13, 2.2737368458246524e-13, 1.136868407680228e-13, 5.684341987627585e-14, 2.842170976889302e-14, 1.4210854828031608e-14, 7.105427395210853e-15, 3.552713691337114e-15, 1.7763568435791204e-15, 8.881784210930816e-16, 4.440892103143813e-16, 2.220446050798042e-16, 1.1102230251410661e-16, 5.551115124845481e-17, 2.775557562136124e-17, 1.3877787809725232e-17, 6.938893904544153e-18, 3.4694469521659225e-18, 1.7347234760475765e-18, 8.673617380119933e-19];

/** D(x) = ln Γ(1 + 2x) − 2 ln Γ(1 + x) by the series above, for 0 ≤ x ≤ 0.5 (β ≥ 2). */
export function lgammaDiff(x: number): number {
  let s = Math.log1p((x * x) / (1 + 2 * x)), xk = x;
  for (let k = 2; k <= 60; k++) {
    xk *= x;
    const t = (k % 2 ? -1 : 1) * ZM1[k - 2] * (2 ** k - 2) * xk / k;
    s += t;
    if (Math.abs(t) < 1e-18 * Math.abs(s)) break;
  }
  return s;
}

export interface WeibullStats { mean: number; sd: number; cv: number; median: number; mode: number; b10: number; b1: number }
/** Weibull with shape β and scale η: life statistics. */
export function weibull(beta: number, eta: number): WeibullStats {
  const x = 1 / beta, g1 = gamma(1 + x);
  const cv2 = beta >= 2 ? Math.expm1(lgammaDiff(x)) : gamma(1 + 2 * x) / (g1 * g1) - 1;
  const mean = eta * g1, cv = Math.sqrt(cv2);
  const q = (p: number) => eta * (-Math.log1p(-p)) ** x; // life by which a fraction p has failed
  return { mean, sd: mean * cv, cv, median: q(0.5), mode: beta > 1 ? eta * (1 - x) ** x : 0, b10: q(0.1), b1: q(0.01) };
}
/** The direct form of the coefficient of variation, kept to show the cancellation. */
export const weibullCvNaive = (beta: number) => { const g1 = gamma(1 + 1 / beta); return Math.sqrt(gamma(1 + 2 / beta) - g1 * g1) / g1; };
/** Survival R(t) = exp(−(t/η)^β) and hazard rate h(t) = (β/η)(t/η)^{β−1}. */
export const weibullSurvival = (t: number, beta: number, eta: number) => Math.exp(-((t / eta) ** beta));
export const weibullHazard = (t: number, beta: number, eta: number) => (beta / eta) * (t / eta) ** (beta - 1);
