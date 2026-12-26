/* ==========================================================================
   Thin centre-fed dipole antenna with a sinusoidal current

   Total length ℓ, wire radius a, wavelength λ, k = 2π/λ, η = 376.73 Ω.
   Referred to the current maximum (induced-EMF method; L = kℓ):
     R_m = (η/2π) { Cin(L) + ½ sin L [Si(2L) − 2Si(L)]
                    + ½ cos L [γ + ln(L/2) + Ci(2L) − 2Ci(L)] }
     X_m = (η/4π) { 2Si(L) + cos L [2Si(L) − Si(2L)]
                    − sin L [2Ci(L) − Ci(2L) − Ci(2ka²/ℓ)] }
   At the feed the current is I_m sin(kℓ/2), so Z_in = Z_m / sin²(kℓ/2).
   This model is good up to ℓ ≈ 0.6 λ for thin wires, and fails near a full
   wavelength, where it puts no current at the feed.
   ========================================================================== */
import { Cin, siciInfo } from './sici';
import { EULER_GAMMA } from './expint';
import { illinois } from './biot';

export const ETA0 = 376.730313668;
export interface Dipole { Rm: number; Xm: number; R: number; X: number; D: number }

/** Lengths in wavelengths. */
export function dipole(len: number, radius: number): Dipole {
  const L = 2 * Math.PI * len, A = siciInfo(L), B = siciInfo(2 * L), s = Math.sin(L), c = Math.cos(L);
  const Q = Cin(L) + 0.5 * s * (B.Si - 2 * A.Si) + 0.5 * c * (EULER_GAMMA + Math.log(L / 2) + B.Ci - 2 * A.Ci);
  const Rm = (ETA0 / (2 * Math.PI)) * Q;
  const Xm = (ETA0 / (4 * Math.PI)) * (2 * A.Si + c * (2 * A.Si - B.Si) - s * (2 * A.Ci - B.Ci - siciInfo((4 * Math.PI * radius * radius) / len).Ci));
  const f2 = Math.sin(L / 2) ** 2;
  // directivity 2F_max/Q, F = pattern² (Q is its integral over sin θ dθ); the maximum is searched for, as it leaves broadside beyond ℓ = 1.44 λ
  let F = 0;
  for (let i = 1; i <= 360; i++) F = Math.max(F, pattern(len, (i / 720) * Math.PI) ** 2);
  return { Rm, Xm, R: Rm / f2, X: Xm / f2, D: (2 * F) / Q };
}
/** Far-field pattern against the angle θ from the wire: [cos(½kℓ cos θ) − cos(½kℓ)]/sin θ. */
export function pattern(len: number, th: number): number {
  const s = Math.sin(th);
  return Math.abs(s) < 1e-9 ? 0 : (Math.cos(Math.PI * len * Math.cos(th)) - Math.cos(Math.PI * len)) / s;
}
/** Length (in wavelengths) near ½ at which the reactance is zero, for a wire of the given radius. */
export function resonantLength(radius: number): number {
  return illinois((l) => dipole(l, radius).X, 0.35, 0.5);
}
/** Reflection on a line of impedance Z0. */
export function match(R: number, X: number, Z0: number): { gamma: number; swr: number; lossDb: number } {
  const g = Math.sqrt(((R - Z0) ** 2 + X * X) / ((R + Z0) ** 2 + X * X));
  return { gamma: g, swr: (1 + g) / (1 - g), lossDb: -10 * Math.log10(1 - g * g) };
}
