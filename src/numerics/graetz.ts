/* ==========================================================================
   Heat transfer to laminar flow in a round pipe with its wall held at one
   temperature (the Graetz problem)

   Fully developed parabolic velocity u = 2U(1 − r²), no axial conduction.
   With θ = (T − T_wall)/(T_in − T_wall), r in radii and x* = (x/D)/(Re Pr):
     (1 − r²) ∂θ/∂(2x*) = (1/r) ∂/∂r (r ∂θ/∂r),   θ(1) = 0
   Separation gives  R″ + R′/r + λ²(1 − r²)R = 0, solved by
     R(r) = e^{−λr²/2} M(½ − λ/4, 1, λr²)
   with λₙ from M(½ − λ/4, 1, λ) = 0:  2.7044, 6.6790, 10.6734, … ≈ 4n + 8⁄3.
     θ = Σ Cₙ Rₙ(r) e^{−2λₙ²x*},   θ_mean = 8 Σ (Gₙ/λₙ²) e^{−2λₙ²x*},
     Nu(x*) = Σ Gₙ e^{…} / (2 Σ (Gₙ/λₙ²) e^{…}) → λ₀²/2 = 3.6568
   with Gₙ = −CₙRₙ′(1)/2. Close to the inlet hundreds of terms would be needed.
   There the thermal layer is thin and the velocity nearly linear across it
   (Lévêque); with Newman's two correction terms the wall flux, made
   dimensionless with the inlet temperature difference, is
     N(x*) = (2/(9^{1/3} Γ(4/3))) x*^{−1/3} − 6/5 − 0.37409 x*^{1/3},
   whose first coefficient is 1.0767. It meets the series to 1 part in 10⁴
   at the switch, x* = 2 × 10⁻⁴.
   ========================================================================== */
import { illinois } from './biot';
import { gaussLegendre } from './legendre';
import { kummerM } from './kummer';
import { gammaP } from './incgamma';

export const graetzR = (lam: number, r: number): number => Math.exp((-lam * r * r) / 2) * kummerM(0.5 - lam / 4, 1, lam * r * r);

export interface GraetzModes { lam: Float64Array; C: Float64Array; G: Float64Array }
let cached: GraetzModes | null = null;
/** Modes kept: enough for x* ≥ X_SERIES. */
export const N_GRAETZ = 40;
export const X_SERIES = 2e-4;
export function graetzModes(): GraetzModes {
  if (cached) return cached;
  const N = N_GRAETZ, lam = new Float64Array(N), C = new Float64Array(N), G = new Float64Array(N);
  const f = (l: number) => kummerM(0.5 - l / 4, 1, l) * Math.exp(-l / 2);
  const q = gaussLegendre(120);
  for (let n = 0; n < N; n++) {
    const l = (lam[n] = illinois(f, 4 * n + 8 / 3 - 0.6, 4 * n + 8 / 3 + 0.6));
    let a = 0, b = 0;
    for (let i = 0; i < 120; i++) { const r = (q.x[i] + 1) / 2, R = graetzR(l, r), w = q.w[i] * (1 - r * r) * r; a += w * R; b += w * R * R; }
    C[n] = a / b;
    // integrating the equation once: −R′(1) = λ² ∫(1 − r²) r R dr; the ½ is the Jacobian of r = (x + 1)/2
    G[n] = (C[n] * l * l * (a / 2)) / 2;
  }
  return (cached = { lam, C, G });
}
const G43 = 0.8929795115692493; // Γ(4/3)
/** Lévêque's coefficient: Nu → 1.0767 x*^{−1/3} at the inlet, and 1.5 times that for the average from the inlet. */
export const LEVEQUE = 2 / (9 ** (1 / 3) * G43);
/** Wall flux × D/(k(T_in − T_wall)) averaged over the first x*: extended Lévêque series (Newman 1969). */
const fluxMean = (x: number) => 1.5 * LEVEQUE * x ** (-1 / 3) - 1.2 - 0.28057 * x ** (1 / 3);
const fluxLocal = (x: number) => LEVEQUE * x ** (-1 / 3) - 1.2 - 0.28057 * (4 / 3) * x ** (1 / 3);

const sums = (x: number) => {
  const m = graetzModes();
  let g = 0, h = 0;
  for (let n = 0; n < m.lam.length; n++) { const l2 = m.lam[n] ** 2, e = Math.exp(-2 * l2 * x); if (e < 1e-18) break; g += m.G[n] * e; h += (m.G[n] / l2) * e; }
  return { g, h };
};
/** Mean (mixing-cup) temperature, 1 at the inlet and 0 at the wall temperature. */
export function thetaMean(x: number): number {
  if (x <= 0) return 1;
  if (x < X_SERIES) return 1 - 4 * x * fluxMean(x);
  return 8 * sums(x).h;
}
/** Local Nusselt number hD/k. */
export function nuLocal(x: number): number {
  if (x < X_SERIES) return fluxLocal(x) / thetaMean(x);
  if (x > 1) return graetzModes().lam[0] ** 2 / 2;
  const s = sums(x);
  return s.g / (2 * s.h);
}
/** Nusselt number averaged over the length, so that θ_mean = exp(−4 x* Nu_mean). */
export function nuMean(x: number): number {
  const m = x > 1 ? graetzModes() : null; // one mode is left; written out so that a very long pipe does not underflow
  return m ? m.lam[0] ** 2 / 2 - Math.log((8 * m.G[0]) / m.lam[0] ** 2) / (4 * x) : -Math.log(thetaMean(x)) / (4 * x);
}
/** Temperature profile across the pipe, r in radii. */
export function thetaProfile(x: number, r: number): number {
  if (x <= 0) return r >= 1 ? 0 : 1;
  if (x < X_SERIES) {
    // Lévêque's thin layer, y = 1 − r, η = y/(9x*)^⅓: F = P(⅓, η³), then the first effect of the curved profile and the round
    // wall, F − y[0.6(1 − F) + 0.1ηF′]. Its slope at the wall gives the −1.2 of the Nusselt series.
    const y = 1 - r, eta = y / Math.cbrt(9 * x), F = gammaP(1 / 3, eta ** 3);
    return F - y * (0.6 * (1 - F) + (0.1 * eta * Math.exp(-(eta ** 3))) / G43);
  }
  const m = graetzModes();
  let s = 0;
  for (let n = 0; n < m.lam.length; n++) { const e = Math.exp(-2 * m.lam[n] ** 2 * x); if (e < 1e-16) break; s += m.C[n] * graetzR(m.lam[n], r) * e; }
  return s;
}
