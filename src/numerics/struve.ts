/* ==========================================================================
   Struve functions H_ν(x), L_ν(x) (DLMF chapter 11) and the baffled piston
   --------------------------------------------------------------------------
   H_ν: the power series 11.2.1 alternates, and for large x its terms grow to
   about e^x before cancelling down to an O(x^{ν−1}) answer. So the series is
   used only while it loses less than the alternative; otherwise H_ν = Y_ν + K_ν (DLMF 11.2.5), with K_ν from the Laplace
   integral 11.5.2 by double-exponential (exp-sinh) quadrature. That integral
   is smooth and positive, so it loses nothing; this is the route DLMF §11.13
   recommends for real arguments. Y_ν comes from ./besselY.
   L_ν: the series 11.2.2 has positive terms, so it is accurate wherever it
   does not overflow.
   ========================================================================== */
import { besselJY } from './besselY';
import { besselJ } from './special';
import { gamma } from './gammafn';

const SQRT_PI = Math.sqrt(Math.PI);
export const NU_MIN = 0, NU_MAX = 10, X_MAX = 1e5; // Y_ν (./besselY) is implemented up to x = 10⁵

export interface StruveInfo { value: number; method: 'series' | 'Y + K' | 'zero' | 'outside domain'; loss: number }

/** Power series 11.2.1 (sign −1) or 11.2.2 (sign +1); returns the sum and its largest term. */
function series(nu: number, x: number, sign: 1 | -1): { s: number; mx: number } {
  const h = x / 2, h2 = h * h;
  let t = Math.pow(h, nu + 1) / (gamma(1.5) * gamma(nu + 1.5)), s = 0, mx = 0;
  for (let k = 0; k < 2000; k++) {
    s += t;
    const a = Math.abs(t); if (a > mx) mx = a;
    if (k > 2 && a <= 1e-17 * Math.abs(s)) break;
    t *= (sign * h2) / ((k + 1.5) * (k + nu + 1.5));
  }
  return { s, mx };
}

// exp-sinh nodes for ∫₀^∞ f(u) du: u = exp(π/2 · sinh τ), step h.
const ES_H = 1 / 32; // 1/16 leaves 10⁻¹¹ errors at high order (ν = 7–10, x ≈ 8–15)
const ES: { u: number; w: number }[] = [];
for (let i = -240; i <= 240; i++) {
  const tau = i * ES_H, a = (Math.PI / 2) * Math.sinh(tau);
  if (a > 7 || a < -700) continue; // e^{−u} below 10⁻⁴⁷⁰ beyond u ≈ 1100; u underflows below e^{−700}
  const u = Math.exp(a);
  ES.push({ u, w: ES_H * u * (Math.PI / 2) * Math.cosh(tau) });
}

/** The plain power series 11.2.1, summed in double precision, with its largest term (for showing the cancellation). */
export const struveHSeries = (nu: number, x: number) => series(nu, x, -1);

/** K_ν(x) = H_ν(x) − Y_ν(x) for x > 0, ν ≥ 0, from DLMF 11.5.2 with u = x t. */
export function struveKfn(nu: number, x: number): number {
  let s = 0;
  const p = nu - 0.5, ix = 1 / x;
  for (const { u, w } of ES) { const r = u * ix; s += w * Math.exp(-u) * Math.pow(1 + r * r, p); }
  return ((2 * Math.pow(x / 2, nu)) / (SQRT_PI * gamma(nu + 0.5))) * s * ix;
}

export function struveHInfo(nu: number, x: number): StruveInfo {
  if (!(nu >= NU_MIN && nu <= NU_MAX) || !(Math.abs(x) <= X_MAX)) return { value: NaN, method: 'outside domain', loss: 0 };
  if (x === 0) return { value: 0, method: 'zero', loss: 0 };
  if (x < 0) {
    // H_n(−x) = (−1)^{n+1} H_n(x) for integer n (DLMF 11.4.16 with m = 1); not real for other orders
    if (!Number.isInteger(nu)) return { value: NaN, method: 'outside domain', loss: 0 };
    const r = struveHInfo(nu, -x); return { ...r, value: (nu % 2 ? 1 : -1) * r.value };
  }
  const yk = () => { const Y = besselJY(nu, x).Y, K = struveKfn(nu, x), v = Y + K; return { v, cancel: Math.max(Math.abs(Y), Math.abs(K)) / Math.abs(v) }; };
  if (x > 50) { const r = yk(); return { value: r.v, method: 'Y + K', loss: r.cancel }; } // the series would lose ~x/2.3 digits (and overflows past x ≈ 1400)
  const { s, mx } = series(nu, x, -1);
  const loss = mx / Math.abs(s);
  if (loss < 30) return { value: s, method: 'series', loss };
  // Y + K cancels when Y and K are both much larger than H (high order, moderate x). Take the
  // branch with the smaller error estimate: the series loses about loss × 10⁻¹⁶, Y + K about
  // (max(|Y|, |K|)/|H|) × 10⁻¹⁵ (Y itself is good to about 10⁻¹⁵ here, 10⁻¹³ at very large x).
  const { v, cancel } = yk();
  return cancel * 10 < loss ? { value: v, method: 'Y + K', loss: cancel } : { value: s, method: 'series', loss };
}
export const struveH = (nu: number, x: number) => struveHInfo(nu, x).value;

export function struveL(nu: number, x: number): number {
  if (!(nu >= NU_MIN && nu <= NU_MAX) || !Number.isFinite(x)) return NaN;
  if (x === 0) return 0;
  if (x < 0) { if (!Number.isInteger(nu)) return NaN; return (nu % 2 ? 1 : -1) * struveL(nu, -x); } // DLMF 11.4.17
  if (x > 705) return Infinity;
  return series(nu, x, 1).s;
}

/* ------------------------- baffled circular piston ------------------------- */

/** Normalised radiation impedance of a rigid piston of radius a in an infinite baffle:
 *  Z = ρcπa² [R₁(2ka) − i X₁(2ka)] (Aarts & Janssen 2003), with
 *  R₁(x) = 1 − 2J₁(x)/x and X₁(x) = 2H₁(x)/x. Returns R₁ and X₁ at x = 2ka. */
export function pistonImpedance(ka: number): { R1: number; X1: number } {
  const x = 2 * ka;
  let R1: number;
  if (x < 4) {
    // 1 − 2J₁(x)/x = Σ_{k≥1} (−1)^{k+1} (x/2)^{2k} / (k!(k+1)!), avoiding the cancellation at small x
    const h2 = (x / 2) ** 2; let t = h2 / 2; R1 = 0;
    for (let k = 1; k < 60; k++) { R1 += t; if (Math.abs(t) < 1e-17 * R1) break; t *= -h2 / ((k + 1) * (k + 2)); }
  } else R1 = 1 - (2 * besselJ(1, x)) / x;
  return { R1, X1: (2 * struveH(1, x)) / x };
}

/** Far-field directivity 2J₁(u)/u with u = ka sin θ (1 on axis). */
export function pistonDirectivity(u: number): number {
  if (Math.abs(u) < 1e-4) return 1 - (u * u) / 8;
  return (2 * besselJ(1, Math.abs(u))) / Math.abs(u);
}

/** u at which 2J₁(u)/u first falls to `level` (0 < level < 1), by bisection on (0, j₁,₁). */
export function directivityRoot(level: number): number {
  let lo = 0, hi = 3.8317059702075125;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (pistonDirectivity(m) > level) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** Half-angle (radians) at which the beam is down to `level` of its on-axis pressure; null if it never gets there (ka too small). */
export function beamHalfAngle(ka: number, level: number): number | null {
  const u = directivityRoot(level);
  return u < ka ? Math.asin(u / ka) : null;
}

export interface PistonOut {
  ka: number; R1: number; X1: number;
  Rrad: number;   // radiation resistance ρcπa²R₁, N·s/m
  mrad: number;   // radiation mass ρcπa²X₁/ω, kg (one side, in the baffle)
  power: number;  // radiated power ½ Rrad v², W
  pAxis1m: number;// far-field on-axis pressure amplitude extrapolated to 1 m, Pa: ρ c k a² v / (2r)
  Q: number;      // directivity factor (ka)²/R₁
  rayleigh: number; // Rayleigh distance πa²/λ, m
}
/** Piston of radius a (m) in a baffle, moving with displacement amplitude xi (m) at f (Hz), in a fluid of density rho and sound speed c. */
export function piston(a: number, f: number, xi: number, rho: number, c: number): PistonOut {
  const w = 2 * Math.PI * f, k = w / c, ka = k * a, S = Math.PI * a * a, v = w * xi;
  const { R1, X1 } = pistonImpedance(ka);
  const Rrad = rho * c * S * R1;
  return { ka, R1, X1, Rrad, mrad: (rho * c * S * X1) / w, power: 0.5 * Rrad * v * v, pAxis1m: (rho * c * k * a * a * v) / 2, Q: (ka * ka) / R1, rayleigh: (S * f) / c };
}
