/* ==========================================================================
   Buckling of a straight column under an axial load P.

     EI w'''' + P w'' = 0,  k² = P/EI,  λ = kL
     w = A + Bx + C cos kx + D sin kx

   The four end conditions give an eigenvalue problem; the lowest root gives
   Euler's critical load P_cr = λ² EI / L² = π² EI / (KL)², K = π/λ:
     pinned–pinned   sin λ = 0          λ = π     K = 1
     fixed–free      cos λ = 0          λ = π/2   K = 2
     fixed–pinned    tan λ = λ          λ = 4.4934…  K = 0.699
     fixed–fixed     λ sin λ = 2(1 − cos λ) λ = 2π K = 0.5
   tan λ = λ is solved as sin λ − λ cos λ = 0 (no poles), bracketed in
   (π, 3π/2) — the same function whose roots are the zeros of the spherical
   Bessel function j₁.

   Short, stocky columns yield before they buckle. The Johnson parabola
     σ_cr = σ_y − (σ_y / 2π)² (KL/r)² / E
   replaces Euler's hyperbola below the slenderness where the two touch,
   (KL/r)_t = √(2π²E/σ_y), at which σ_cr = σ_y / 2.
   ========================================================================== */
import { illinois } from './biot';
import { sectionProps, type Section } from './beam';

export type Ends = 'pinned-pinned' | 'fixed-free' | 'fixed-pinned' | 'fixed-fixed';
export const ENDS: Ends[] = ['pinned-pinned', 'fixed-free', 'fixed-pinned', 'fixed-fixed'];

/** First root of tan λ = λ, i.e. of sin λ − λ cos λ, in (π, 3π/2). */
export const LAMBDA_FP = illinois((l) => Math.sin(l) - l * Math.cos(l), Math.PI + 1e-9, 1.5 * Math.PI - 1e-9);

export function eigenvalue(e: Ends): number {
  return e === 'pinned-pinned' ? Math.PI : e === 'fixed-free' ? Math.PI / 2 : e === 'fixed-fixed' ? 2 * Math.PI : LAMBDA_FP;
}
export const kFactor = (e: Ends) => Math.PI / eigenvalue(e);

/** Buckled shape along ξ = x/L, scaled to a largest deflection of 1. Fixed ends are at ξ = 0 (and ξ = 1 for fixed–fixed). */
export function modeShape(e: Ends): (xi: number) => number {
  const l = eigenvalue(e);
  const raw = e === 'pinned-pinned' ? (x: number) => Math.sin(Math.PI * x)
    : e === 'fixed-free' ? (x: number) => 1 - Math.cos((Math.PI / 2) * x)
    : e === 'fixed-fixed' ? (x: number) => 1 - Math.cos(2 * Math.PI * x)
    : (x: number) => l * (1 - x) - l * Math.cos(l * x) + Math.sin(l * x); // w(0) = w′(0) = 0, w(1) = w″(1) = 0
  let m = 0; for (let i = 0; i <= 400; i++) m = Math.max(m, Math.abs(raw(i / 400)));
  return (x) => raw(x) / m;
}

export interface Column { E: number; sy: number; L: number; section: Section; ends: Ends }
export interface BucklingResult {
  K: number; lambda: number; A: number; I: number; r: number; slender: number; slenderT: number;
  euler: number; johnson: number; Pcr: number; sigmaCr: number; regime: 'Euler' | 'Johnson';
}
export function buckle(c: Column): BucklingResult {
  const { A, I } = sectionProps(c.section), r = Math.sqrt(I / A), K = kFactor(c.ends), lambda = eigenvalue(c.ends);
  const slender = (K * c.L) / r, slenderT = Math.sqrt((2 * Math.PI ** 2 * c.E) / c.sy);
  const euler = (Math.PI ** 2 * c.E * I) / (K * c.L) ** 2;
  const sj = c.sy - (c.sy / (2 * Math.PI)) ** 2 * slender ** 2 / c.E;
  const regime = slender >= slenderT ? 'Euler' : 'Johnson';
  const sigmaCr = regime === 'Euler' ? euler / A : sj;
  return { K, lambda, A, I, r, slender, slenderT, euler, johnson: sj * A, Pcr: sigmaCr * A, sigmaCr, regime };
}
/** Critical stress against slenderness KL/r: Euler above the tangent point, Johnson below. */
export function criticalStress(slender: number, E: number, sy: number): number {
  const t = Math.sqrt((2 * Math.PI ** 2 * E) / sy);
  return slender >= t ? (Math.PI ** 2 * E) / slender ** 2 : sy - (sy / (2 * Math.PI)) ** 2 * slender ** 2 / E;
}
