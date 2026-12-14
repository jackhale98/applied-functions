/* ==========================================================================
   Oscillating (pulsatile) laminar flow in a rigid round pipe — Womersley flow.
   Pressure gradient −∂p/∂z = A cos ωt drives u(r, t) along the pipe:
       ∂u/∂t = A/ρ + ν (u'' + u'/r),   u(R) = 0.
   With u = Re{U(r) e^{iωt}} and s = r/R, α = R√(ω/ν) (Womersley number):
       U(s) = (A/(iωρ)) [1 − J0(i^{3/2} α s)/J0(i^{3/2} α)]
            = (A/(iωρ)) [1 − K(α s)/K(α)],  K(x) = ber x + i bei x,
   because i^{3/2} = e^{3πi/4} and ber + i bei = J0(x e^{3πi/4}) (DLMF 10.61.1).

   The twin: w = U − A/(iωρ) satisfies ∇²w = (iω/ν) w, the equation the
   current density in a wire satisfies with ν → 1/(μσ). So the velocity deficit
   profile is the skin-effect current profile with x = α, and the mean flow is
   1 − R_dc/Z. Checked against a finite-difference solve in womersley.test.ts.
   ========================================================================== */
import { kelvinScaled, wireImpedanceRatio } from './kelvin';

export interface C { re: number; im: number }
const cdiv = (a: C, b: C): C => { // Smith's method: no |b|², no overflow
  if (Math.abs(b.re) >= Math.abs(b.im)) { const r = b.im / b.re, d = b.re + b.im * r; return { re: (a.re + a.im * r) / d, im: (a.im - a.re * r) / d }; }
  const r = b.re / b.im, d = b.re * r + b.im; return { re: (a.re * r + a.im) / d, im: (a.im * r - a.re) / d };
};

export const womersleyNumber = (R: number, f: number, nu: number) => R * Math.sqrt((2 * Math.PI * f) / nu);
/** Stokes layer thickness √(2ν/ω): the viscous counterpart of the skin depth. */
export const stokesLayer = (f: number, nu: number) => Math.sqrt((2 * nu) / (2 * Math.PI * f));

/** U(s) / (A/(ωρ)): complex velocity amplitude relative to the frictionless plug amplitude A/(ωρ). */
export function profile(alpha: number, s: number): C {
  if (alpha < 1e-3) return { re: (alpha * alpha * (1 - s * s)) / 4, im: 0 }; // Poiseuille limit, in phase with the drive
  const ks = kelvinScaled(alpha * s), ka = kelvinScaled(alpha), f = Math.exp(((s - 1) * alpha) / Math.SQRT2); // scaled values: no overflow at large α
  const q0 = cdiv({ re: ks.ber, im: ks.bei }, { re: ka.ber, im: ka.bei }), q = { re: q0.re * f, im: q0.im * f };
  // (1/i)(1 − q) = −i(1 − q)
  return { re: -q.im, im: -(1 - q.re) };
}

/** Mean velocity over the section relative to A/(ωρ): −i(1 − R_dc/Z(α)). */
export function meanFlow(alpha: number): C {
  if (alpha < 1e-3) return { re: (alpha * alpha) / 8, im: 0 };
  const z = wireImpedanceRatio(alpha), inv = cdiv({ re: 1, im: 0 }, { re: z.r, im: z.xl });
  return { re: -inv.im, im: -(1 - inv.re) };
}

/** u(s, t) relative to A/(ωρ), with the drive −∂p/∂z = A cos ωt. */
export const velocityAt = (alpha: number, s: number, wt: number) => { const p = profile(alpha, s); return p.re * Math.cos(wt) - p.im * Math.sin(wt); };

/** Flow amplitude relative to the quasi-steady Poiseuille flow at the same pressure-gradient amplitude, and its phase lag (rad, ≥ 0). */
export function flowVsPoiseuille(alpha: number): { ratio: number; lag: number } {
  if (alpha < 1e-3) return { ratio: 1, lag: 0 };
  const m = meanFlow(alpha);
  return { ratio: Math.hypot(m.re, m.im) / ((alpha * alpha) / 8), lag: -Math.atan2(m.im, m.re) };
}

/** Hydraulic impedance of the pipe per length, relative to Poiseuille's 8μ/(πR⁴): (iα²/8) ζ/(ζ − 1), ζ = Z/R_dc of the twin wire at x = α.
 *  The real part is the oscillatory friction relative to steady friction; the imaginary part is the fluid's inertia. */
export function hydraulicImpedance(alpha: number): C {
  if (alpha < 1e-3) return { re: 1, im: alpha * alpha / 6 }; // low-α limit: 1 + i(4/3)(α²/8)
  const z = wireImpedanceRatio(alpha), zeta = { re: z.r, im: z.xl };
  const q = cdiv(zeta, { re: zeta.re - 1, im: zeta.im }), k = (alpha * alpha) / 8;
  return { re: -k * q.im, im: k * q.re };
}
