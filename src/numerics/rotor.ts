/* ==========================================================================
   Critical speed of a rotating shaft: the Jeffcott (Laval) rotor.
   A disc of mass m at the middle of a simply supported shaft (length L,
   diameter d, modulus E) is a mass on a spring of stiffness k = 48EI/L³,
   I = πd⁴/64. Its centre of mass sits e from the shaft axis (unbalance).
   Spinning at Ω, the shaft whirls in a circle of radius
       r = e (Ω/ωₙ)² / √[(1 − (Ω/ωₙ)²)² + (2ζΩ/ωₙ)²],   ωₙ = √(k/m),
   with the heavy spot leading the deflection by
       φ = atan2(2ζΩ/ωₙ, 1 − (Ω/ωₙ)²)      (0° slow, 90° at ωₙ, → 180° fast).
   Well above ωₙ the disc spins about its own centre of mass: r → e
   (self-centring). The shaft's own mass is added by Dunkerley's rule
       1/ω² ≈ 1/ωₙ² + 1/ω_s²,  ω_s = π²√(EI/(ρA L⁴)) (uniform shaft, first mode),
   which is never above the true first critical speed.
   Balance quality (ISO 21940-11): grade G means e·Ω ≤ G mm/s, so the
   permissible eccentricity at the service speed is e = G/Ω.
   ========================================================================== */

export interface Rotor { L: number; d: number; E: number; rho: number; m: number; zeta: number }

export const shaftI = (d: number) => (Math.PI * d ** 4) / 64;
export const shaftK = (r: Rotor) => (48 * r.E * shaftI(r.d)) / r.L ** 3;
export const discOmega = (r: Rotor) => Math.sqrt(shaftK(r) / r.m);
export const shaftOmega = (r: Rotor) => Math.PI ** 2 * Math.sqrt((r.E * shaftI(r.d)) / (r.rho * ((Math.PI * r.d * r.d) / 4) * r.L ** 4));
/** First critical speed with the shaft's own mass included by Dunkerley's rule (a lower bound). */
export const dunkerley = (r: Rotor) => 1 / Math.sqrt(1 / discOmega(r) ** 2 + 1 / shaftOmega(r) ** 2);

/** Whirl radius ÷ eccentricity and the phase lag of the deflection behind the heavy spot (rad). */
export function whirl(ratio: number, zeta: number): { amp: number; phase: number } {
  return { amp: (ratio * ratio) / Math.hypot(1 - ratio * ratio, 2 * zeta * ratio), phase: Math.atan2(2 * zeta * ratio, 1 - ratio * ratio) };
}
/** Force passed to the two bearings together, ÷ (k e): spring plus damper, k·r·√(1 + (2ζΩ/ωₙ)²). */
export const bearingForce = (ratio: number, zeta: number) => whirl(ratio, zeta).amp * Math.hypot(1, 2 * zeta * ratio);
/** Permissible eccentricity (m) for balance grade G (mm/s) at Ω (rad/s). */
export const isoEccentricity = (G: number, omega: number) => G / 1000 / omega;
export const rpm = (w: number) => (w * 60) / (2 * Math.PI);
