/* ==========================================================================
   Straight fin of uniform cross-section (pin or plate), steady state.

     d²θ/dx² − m²θ = 0,   θ = T − T∞,   m² = hP / (k A_c),   θ(0) = θ_b

   Tip conditions:
     convective   −k θ′(L) = h θ(L)
     insulated    θ′(L) = 0
     infinite     θ → 0 as x → ∞
   Solutions are cosh and sinh of m(L − x). They are evaluated here in a form
   that only contains e^{−mx} and e^{−2m(L−x)}, both at most 1, so a long or
   highly conducting fin (mL in the hundreds) cannot overflow, and nothing is
   subtracted that could cancel. With a = h/(mk):

     θ/θ_b = e^{−mx} [(1 + a) + (1 − a) e^{−2m(L−x)}] / [(1 + a) + (1 − a) e^{−2mL}]
     q / M = [(1 − E) + a(1 + E)] / [(1 + E) + a(1 − E)],  E = e^{−2mL},  M = √(hPkA_c) θ_b
   a = 0 gives the insulated tip (q/M = tanh mL).
   ========================================================================== */

import { besselIScaled as Is, besselKScaled as Ks } from './modbessel';

export type Tip = 'convective' | 'insulated' | 'infinite' | 'corrected';
export type FinShape = { kind: 'pin'; D: number } | { kind: 'plate'; t: number; w: number };
export interface Fin { k: number; h: number; L: number; shape: FinShape; tip: Tip }

/** Perimeter and cross-section area. */
export function finGeometry(s: FinShape): { P: number; Ac: number } {
  if (s.kind === 'pin') return { P: Math.PI * s.D, Ac: (Math.PI * s.D * s.D) / 4 };
  return { P: 2 * (s.w + s.t), Ac: s.w * s.t };
}

/** Dimensionless profile θ/θ_b at x for given m, L and tip parameter a = h/(mk) (a = 0: insulated). */
export function profile(m: number, L: number, a: number, x: number): number {
  const E = Math.exp(-2 * m * L), Ex = Math.exp(-2 * m * (L - x));
  return (Math.exp(-m * x) * ((1 + a) + (1 - a) * Ex)) / ((1 + a) + (1 - a) * E);
}
/** q / M for tip parameter a. */
export function heatRatio(mL: number, a: number): number {
  const E = Math.exp(-2 * mL);
  return ((1 - E) + a * (1 + E)) / ((1 + E) + a * (1 - E));
}

/** The textbook forms with cosh and sinh, kept to show where they fail. */
export function profileNaive(m: number, L: number, a: number, x: number): number {
  return (Math.cosh(m * (L - x)) + a * Math.sinh(m * (L - x))) / (Math.cosh(m * L) + a * Math.sinh(m * L));
}

export interface FinResult {
  m: number; mL: number; M: number; q: number; eta: number; eff: number; Lc: number;
  Af: number; P: number; Ac: number; a: number; Bi: number; qInf: number; tipTheta: number;
  /** θ/θ_b along the fin, for the profile plot */
  theta: (x: number) => number;
}

/** Heat per unit base excess temperature (θ_b = 1 K), so q is in W/K. */
export function solveFin(f: Fin): FinResult {
  const { P, Ac } = finGeometry(f.shape);
  const m = Math.sqrt((f.h * P) / (f.k * Ac)), M = Math.sqrt(f.h * P * f.k * Ac);
  const half = f.shape.kind === 'pin' ? f.shape.D / 2 : f.shape.t / 2;
  const Bi = (f.h * half) / f.k;
  const Lc = f.L + Ac / P; // corrected length: the tip area spread over the perimeter (D/4 for a pin, ≈ t/2 for a wide plate)
  let q: number, Af: number, a = 0, L = f.L, theta: (x: number) => number;
  switch (f.tip) {
    case 'infinite':
      q = M; Af = Infinity; theta = (x) => Math.exp(-m * x); break;
    case 'insulated':
      q = M * heatRatio(m * L, 0); Af = P * L; theta = (x) => profile(m, L, 0, x); break;
    case 'corrected':
      L = Lc; q = M * heatRatio(m * Lc, 0); Af = P * Lc; theta = (x) => profile(m, Lc, 0, x); break;
    default:
      a = f.h / (m * f.k); q = M * heatRatio(m * L, a); Af = P * L + Ac; theta = (x) => profile(m, L, a, x);
  }
  const eta = Number.isFinite(Af) ? q / (f.h * Af) : 0;
  return { m, mL: m * L, M, q, eta, eff: q / (f.h * Ac), Lc, Af, P, Ac, a, Bi, qInf: M, tipTheta: f.tip === 'infinite' ? 0 : theta(f.L), theta };
}

/** Fin length at which an insulated-tip fin carries the fraction `frac` of an infinite fin's heat: tanh mL = frac. */
export const lengthForFraction = (m: number, frac: number) => Math.atanh(frac) / m;

/* ---------------- Annular (circumferential) fin ----------------
   A thin disc fin of thickness t from radius r1 (the tube) to r2, losing heat
   from both faces:   θ″ + θ′/r − m²θ = 0,  m² = 2h/(kt)
   — the modified Bessel equation of order 0 in mr (DLMF 10.25.1). With an
   insulated rim (θ′(r2) = 0) and θ(r1) = θ_b:
     θ/θ_b = [I₀(mr)K₁(mr₂) + K₀(mr)I₁(mr₂)] / [I₀(mr₁)K₁(mr₂) + K₀(mr₁)I₁(mr₂)]
     q = 2πk t r₁ m θ_b [K₁(mr₁)I₁(mr₂) − I₁(mr₁)K₁(mr₂)] / [K₀(mr₁)I₁(mr₂) + I₀(mr₁)K₁(mr₂)]
   Every product is evaluated from the scaled functions e^{−x}I and eˣK, with
   the exponentials collected so that each is e^{(negative)}: nothing
   overflows however large m r₂ is. The rim can be allowed for by the
   corrected radius r₂ + t/2.
   --------------------------------------------------------------- */

export interface Annular { k: number; h: number; t: number; r1: number; r2: number; corrected?: boolean }
export interface AnnularResult { m: number; r2c: number; q: number; eta: number; eff: number; Af: number; theta: (r: number) => number; etaStraight: number }

export function solveAnnular(f: Annular): AnnularResult {
  const m = Math.sqrt((2 * f.h) / (f.k * f.t)), r2 = f.corrected ? f.r2 + f.t / 2 : f.r2, x1 = m * f.r1, x2 = m * r2;
  const E = Math.exp(-2 * (x2 - x1));
  const i0a = Is(0, x1), k0a = Ks(0, x1), i1a = Is(1, x1), k1a = Ks(1, x1), i1b = Is(1, x2), k1b = Ks(1, x2);
  const den = k0a * i1b + i0a * k1b * E;
  const ratio = (k1a * i1b - i1a * k1b * E) / den; // [K₁(x₁)I₁(x₂) − I₁(x₁)K₁(x₂)] / [K₀(x₁)I₁(x₂) + I₀(x₁)K₁(x₂)]
  const q = 2 * Math.PI * f.k * f.t * f.r1 * m * ratio; // per kelvin of base excess
  const Af = 2 * Math.PI * (r2 * r2 - f.r1 * f.r1);
  const theta = (r: number) => {
    const x = m * r;
    return (Is(0, x) * k1b * Math.exp(x - x2 - (x2 - x1)) + Ks(0, x) * i1b * Math.exp(x1 - x)) / den;
  };
  const L = r2 - f.r1;
  return { m, r2c: r2, q, eta: q / (f.h * Af), eff: q / (f.h * 2 * Math.PI * f.r1 * f.t), Af, theta, etaStraight: Math.tanh(m * L) / (m * L) };
}
