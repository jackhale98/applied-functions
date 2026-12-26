/* ==========================================================================
   Blackbody radiation in a wavelength band

   Planck:  E_bλ = c₁/(λ⁵(e^{c₂/λT} − 1)),  c₁ = 2πhc², c₂ = hc/k
   Fraction of σT⁴ emitted at wavelengths shorter than λ, with x = c₂/(λT):
     F(λT) = (15/π⁴) ∫ₓ^∞ t³/(eᵗ − 1) dt
           = (15/π⁴)[x³Li₁ + 3x²Li₂ + 6x Li₃ + 6 Li₄](e^{−x})
   (term by term integration of t³ Σ e^{−nt}). For x < 1 the complement is
   summed from the Maclaurin series of t³/(eᵗ − 1) (DLMF 24.2.1), so both F
   and 1 − F keep their relative accuracy.
   Constants: SI 2019 exact values of h, c and k.
   ========================================================================== */
import { polylogExp } from './polylog';
import { lambertW0 } from './lambertw';

export const PLANCK = 6.62607015e-34, LIGHT = 299792458, BOLTZMANN = 1.380649e-23;
export const C1 = 2 * Math.PI * PLANCK * LIGHT * LIGHT; // W·m²
export const C2 = (PLANCK * LIGHT) / BOLTZMANN; // m·K
export const SIGMA = (2 * Math.PI ** 5 * BOLTZMANN ** 4) / (15 * PLANCK ** 3 * LIGHT ** 2); // W/(m²·K⁴)
const P4 = 15 / Math.PI ** 4;

/** Spectral exitance, W/m² per metre of wavelength. */
export const planck = (lam: number, T: number) => C1 / (lam ** 5 * Math.expm1(C2 / (lam * T)));

/** Maclaurin series of 1 − F in x: (15/π⁴) ∫₀ˣ t³/(eᵗ − 1) dt. */
function lowX(x: number): number {
  const B = [1 / 6, -1 / 30, 1 / 42, -1 / 30, 5 / 66, -691 / 2730, 7 / 6, -3617 / 510, 43867 / 798, -174611 / 330];
  let s = 1 / 3 - x / 8, f = 1, p = 1;
  for (let k = 1; k <= B.length; k++) { f *= (2 * k - 1) * (2 * k); p *= x * x; s += (B[k - 1] * p) / (f * (2 * k + 3)); }
  return P4 * x ** 3 * s;
}
const highX = (x: number) => { const u = -x; return P4 * (x ** 3 * polylogExp(1, u) + 3 * x * x * polylogExp(2, u) + 6 * x * polylogExp(3, u) + 6 * polylogExp(4, u)); };

/** Fraction emitted below λ (m) at T (K). */
export function bandBelow(lam: number, T: number): number {
  const x = C2 / (lam * T);
  return !(x < Infinity) ? 0 : x < 1 ? 1 - lowX(x) : highX(x);
}
/** Fraction emitted above λ. */
export function bandAbove(lam: number, T: number): number {
  const x = C2 / (lam * T);
  return x < 1 ? lowX(x) : 1 - highX(x);
}
/** Fraction emitted between two wavelengths. */
export function bandFraction(l1: number, l2: number, T: number): number {
  const a = Math.min(l1, l2), b = Math.max(l1, l2);
  return C2 / (a * T) < 1 ? bandAbove(a, T) - bandAbove(b, T) : bandBelow(b, T) - bandBelow(a, T);
}
/** Wien's displacement constant λ_max T from x = 5 + W₀(−5e^{−5}). */
export const WIEN_X = 5 + lambertW0(-5 * Math.exp(-5));
export const WIEN_B = C2 / WIEN_X; // m·K

/** d(ln band exitance)/dT: fractional change of the signal per kelvin. */
export function bandContrast(l1: number, l2: number, T: number): number {
  // M = σT⁴F; dF/dT = −(15/π⁴) [x³/(eˣ−1) dx/dT] between the limits, dx/dT = −x/T
  const g = (l: number) => { const x = C2 / (l * T); return x > 700 ? 0 : (P4 * x ** 4) / Math.expm1(x) / T; };
  const a = Math.min(l1, l2), b = Math.max(l1, l2), F = bandFraction(a, b, T);
  return 4 / T + (g(b) - g(a)) / F;
}
/** Temperature a single-wavelength pyrometer reads when its emissivity setting is wrong: exact inversion of Planck's law. */
export function pyrometerReading(lam: number, T: number, epsTrue: number, epsSet: number): number {
  const x = C2 / (lam * T), y = (epsSet / epsTrue) * Math.expm1(x);
  return C2 / (lam * Math.log1p(y));
}

/** Exitance between two wavelengths, W/m². */
export const bandExitance = (l1: number, l2: number, T: number) => SIGMA * T ** 4 * bandFraction(l1, l2, T);
/**
 * Temperature shown by a camera or pyrometer with a flat response from l1 to l2 when the emissivity is set to epsSet.
 * The surface emits epsTrue of the black-body value and reflects 1 − epsTrue of the surroundings at Tamb; the
 * instrument subtracts the reflection it expects for its own setting.
 */
export function bandReading(l1: number, l2: number, T: number, epsTrue: number, epsSet: number, Tamb: number): number {
  if (epsTrue === epsSet) return T;
  const E = (t: number) => bandExitance(l1, l2, t), amb = E(Tamb), want = (epsTrue * (E(T) - amb)) / epsSet + amb;
  if (!(want > 0)) return NaN;
  let lo = Math.log(20), hi = Math.log(20000);
  for (let i = 0; i < 100 && hi - lo > 1e-14; i++) { const m = (lo + hi) / 2; if (E(Math.exp(m)) < want) lo = m; else hi = m; }
  return Math.exp((lo + hi) / 2);
}
