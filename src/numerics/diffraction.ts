/* ==========================================================================
   Diffraction at a straight edge, through the Fresnel integrals (DLMF ch. 7).

   With ℱ(ν) = ∫_ν^∞ e^{iπt²/2} dt (DLMF 7.2.6), the field behind a straight
   edge relative to the unobstructed field is
       E/E₀ = ((1 + i)/2) · conj ℱ(ν)            (Fresnel–Kirchhoff, scalar)
   so |E/E₀| = |ℱ(ν)|/√2. ν > 0 means the edge rises above the direct line
   (the receiver is in the geometric shadow).
   ITU-R P.526 writes the loss in dB as
       J(ν) = −20 log₁₀( √[(1 − C(ν) − S(ν))² + (C(ν) − S(ν))²] / 2 ),
   the same thing, since (1 − C − S)² + (C − S)² = 2[(½ − C)² + (½ − S)²].
   For ν > 0 that form subtracts C and S from ½, which loses digits slowly as
   ν grows; with the auxiliary functions (DLMF 7.5.5)  |ℱ(ν)| = √(f(ν)² + g(ν)²)
   there is no subtraction. For ν ≤ 0, ½ − C(ν) = ½ + C(|ν|) and likewise S.

   Radio-link geometry (ITU-R P.526 §4.1): obstacle at distance d₁ from one
   end and d₂ from the other, rising h above the straight line between the
   antennas:  ν = h √(2(d₁ + d₂)/(λ d₁ d₂)) = √2 · h / F₁, with the first
   Fresnel-zone radius F₁ = √(λ d₁ d₂/(d₁ + d₂)) (P.526 eq. 2). The Earth's
   bulge under the path, with the usual effective radius k·a (k = 4/3 for
   standard refraction), lifts the obstacle by d₁d₂/(2ka).
   ========================================================================== */
import { fresnel } from './fresnel';

/** |ℱ(ν)| = |∫_ν^∞ e^{iπt²/2} dt|, without cancellation for large ν. */
export function fresnelTailAbs(nu: number): number {
  if (nu >= 0) { const r = fresnel(nu); return Math.hypot(r.f, r.g); }
  const r = fresnel(-nu); // ½ − C(ν) = ½ + C(|ν|)
  return Math.hypot(0.5 + r.C, 0.5 + r.S);
}

/** Field ratio |E/E₀| behind a knife edge. */
export const knifeEdgeField = (nu: number) => fresnelTailAbs(nu) / Math.SQRT2;
/** Diffraction loss J(ν) in dB (positive = loss), exact. */
export const knifeEdgeLoss = (nu: number) => -20 * Math.log10(knifeEdgeField(nu));
/** ITU-R P.526 approximation, for ν > −0.78. */
export const knifeEdgeLossITU = (nu: number) => 6.9 + 20 * Math.log10(Math.sqrt((nu - 0.1) ** 2 + 1) + nu - 0.1);
/** The ITU form written with C and S directly (for comparison). */
export function knifeEdgeLossCS(nu: number): number {
  const r = fresnel(nu);
  return -20 * Math.log10(Math.sqrt((1 - r.C - r.S) ** 2 + (r.C - r.S) ** 2) / 2);
}

export const fresnelRadius = (n: number, lambda: number, d1: number, d2: number) => Math.sqrt((n * lambda * d1 * d2) / (d1 + d2));
export const nuFromHeight = (h: number, lambda: number, d1: number, d2: number) => h * Math.sqrt((2 * (d1 + d2)) / (lambda * d1 * d2));
export const C_LIGHT = 299792458;
export const EARTH_R = 6371e3;
/** Height of the Earth's bulge above the chord at distance x along a path of length d (effective radius k·a). */
export const earthBulge = (x: number, d: number, kFactor = 4 / 3) => (x * (d - x)) / (2 * kFactor * EARTH_R);
/** Free-space path loss, dB (isotropic antennas). */
export const freeSpaceLoss = (d: number, lambda: number) => 20 * Math.log10((4 * Math.PI * d) / lambda);

export interface Link { f: number; d: number; h1: number; h2: number; d1: number; ho: number; k: number }
export interface LinkResult { lambda: number; d2: number; los: number; top: number; bulge: number; h: number; F1: number; nu: number; J: number; fspl: number; clearance: number }
/** One radio hop over a single knife-edge obstacle. Heights above local ground at each point; f in Hz, distances in m. */
export function linkBudget(L: Link): LinkResult {
  const lambda = C_LIGHT / L.f, d2 = L.d - L.d1;
  const los = L.h1 + ((L.h2 - L.h1) * L.d1) / L.d, bulge = earthBulge(L.d1, L.d, L.k), top = L.ho + bulge;
  const h = top - los, F1 = fresnelRadius(1, lambda, L.d1, d2), nu = nuFromHeight(h, lambda, L.d1, d2);
  return { lambda, d2, los, top, bulge, h, F1, nu, J: knifeEdgeLoss(nu), fspl: freeSpaceLoss(L.d, lambda), clearance: -h / F1 };
}

/** Intensity behind a straight edge lit by a plane wave, I/I₀, at distance x into the lit side (x < 0: shadow), screen at z. */
export function edgeIntensity(x: number, lambda: number, z: number): number {
  const nu = -x * Math.sqrt(2 / (lambda * z));
  return knifeEdgeField(nu) ** 2;
}

/** The brightest fringe on the lit side of a straight edge: at ν = −1.21720 (x = 1.21720 √(λz/2)), I/I₀ = 1.37044 (40-digit mpmath; recomputed in diffraction.test.ts). */
export const EDGE_FIRST_MAX_NU = 1.2171982507443151;
export const EDGE_FIRST_MAX_I = 1.3704429197031104;
