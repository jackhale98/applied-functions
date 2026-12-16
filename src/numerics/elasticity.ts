/* ==========================================================================
   Two classical plane-elasticity solutions.

   Kirsch (1898): an infinite plate with a circular hole of radius a under
   remote stresses σx (along x) and σy. For σx alone, in polar (r, θ from x):
     σ_rr = σ/2 (1 − a²/r²) + σ/2 (1 − 4a²/r² + 3a⁴/r⁴) cos 2θ
     σ_θθ = σ/2 (1 + a²/r²) − σ/2 (1 + 3a⁴/r⁴) cos 2θ
     τ_rθ = −σ/2 (1 + 2a²/r² − 3a⁴/r⁴) sin 2θ
   and σy is the same rotated by 90°. At the edge σ_θθ = σx(1 − 2cos 2θ) + σy(1 + 2cos 2θ).
   A plate of finite width W: Heywood's fit on the net-section stress
     K_t,net = 2 + (1 − d/W)³  (on the remote stress: divide by 1 − d/W).

   Lamé (1852): a thick cylinder, inner radius a, outer b, pressures p_i, p_o:
     σ_r = A − B/r²,  σ_θ = A + B/r²,
     A = (p_i a² − p_o b²)/(b² − a²),  B = (p_i − p_o) a² b²/(b² − a²).
   Radial displacement (plane stress, no axial stress): u = r(σ_θ − ν σ_r)/E.
   Press fit of a hub (bore R, outside r_o) on a shaft (outside R, bore r_i),
   radial interference δ: the contact pressure from u_hub − u_shaft = δ,
     p = δ / [ (R/E_o)((r_o² + R²)/(r_o² − R²) + ν_o) + (R/E_i)((R² + r_i²)/(R² − r_i²) − ν_i) ],
   and the torque it can carry by friction μ over a length L: T = 2π μ p R² L.
   ========================================================================== */

export interface Polar { rr: number; tt: number; rt: number }

/** Kirsch stresses at (r, θ) for remote σx and σy, hole radius a. */
export function kirsch(sx: number, sy: number, a: number, r: number, th: number): Polar {
  const one = (s: number, t: number): Polar => {
    const q = (a * a) / (r * r), q2 = q * q, c = Math.cos(2 * t), sn = Math.sin(2 * t);
    return { rr: (s / 2) * (1 - q) + (s / 2) * (1 - 4 * q + 3 * q2) * c, tt: (s / 2) * (1 + q) - (s / 2) * (1 + 3 * q2) * c, rt: -(s / 2) * (1 + 2 * q - 3 * q2) * sn };
  };
  const A = one(sx, th), B = one(sy, th - Math.PI / 2);
  return { rr: A.rr + B.rr, tt: A.tt + B.tt, rt: A.rt + B.rt };
}
/** Cartesian stresses from polar ones. */
export function toCartesian(p: Polar, th: number): { xx: number; yy: number; xy: number } {
  const c = Math.cos(th), s = Math.sin(th);
  return { xx: p.rr * c * c + p.tt * s * s - 2 * p.rt * s * c, yy: p.rr * s * s + p.tt * c * c + 2 * p.rt * s * c, xy: (p.rr - p.tt) * s * c + p.rt * (c * c - s * s) };
}
/** Largest hoop stress at the hole edge, and where (θ from x). */
export function edgePeak(sx: number, sy: number): { max: number; min: number; thMax: number } {
  // σ_θθ(a, θ) = (σx + σy) − 2(σx − σy) cos 2θ
  const at = (t: number) => sx + sy - 2 * (sx - sy) * Math.cos(2 * t);
  const a0 = at(0), a90 = at(Math.PI / 2);
  return a90 >= a0 ? { max: a90, min: a0, thMax: Math.PI / 2 } : { max: a0, min: a90, thMax: 0 };
}
/** Heywood's finite-width factor: peak ÷ net-section stress, and peak ÷ remote (gross) stress. */
export const heywood = (dW: number) => { const net = 2 + (1 - dW) ** 3; return { net, gross: net / (1 - dW) }; };
/** Peterson's polynomial fit for the same case (net-section basis), as tabulated by Pilkey. */
export const petersonNet = (dW: number) => 3 - 3.14 * dW + 3.667 * dW * dW - 1.527 * dW ** 3;

export interface LameResult { A: number; B: number; sr: (r: number) => number; st: (r: number) => number }
export function lame(a: number, b: number, pi: number, po: number): LameResult {
  const A = (pi * a * a - po * b * b) / (b * b - a * a), B = ((pi - po) * a * a * b * b) / (b * b - a * a);
  return { A, B, sr: (r) => A - B / (r * r), st: (r) => A + B / (r * r) };
}
/** Radial displacement at r (plane stress). */
export const lameU = (L: LameResult, r: number, E: number, nu: number) => (r * (L.st(r) - nu * L.sr(r))) / E;

export interface FitResult { p: number; hubBore: number; shaftSurface: number; torque: number; hub: LameResult; shaft: LameResult }
/** Press fit: hub bore R and outside ro; shaft outside R and bore ri (0 = solid); δ radial interference; length L, friction μ. */
export function pressFit(R: number, ro: number, ri: number, delta: number, Eo: number, nuo: number, Ei: number, nui: number, L: number, mu: number): FitResult {
  const hubTerm = (R / Eo) * ((ro * ro + R * R) / (ro * ro - R * R) + nuo);
  const shaftTerm = (R / Ei) * ((R * R + ri * ri) / (R * R - ri * ri) - nui);
  const p = delta / (hubTerm + shaftTerm);
  const hub = lame(R, ro, p, 0), shaft = lame(Math.max(ri, 1e-12 * R), R, 0, p);
  return { p, hubBore: hub.st(R), shaftSurface: shaft.st(R), torque: 2 * Math.PI * mu * p * R * R * L, hub, shaft };
}
