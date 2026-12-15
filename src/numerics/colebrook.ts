/* ==========================================================================
   Pipe friction: the Colebrook–White equation for the Darcy friction factor f,
     1/√f = −2 log₁₀( (ε/D)/3.7 + 2.51/(Re √f) ),
   solved exactly with the Lambert W function. With x = 1/√f, a = 2.51/Re,
   b = (ε/D)/3.7 and c = 2/ln 10 the equation is x = −c ln(b + a x), and
     x = −c ln(a c ω(z)),   z = b/(a c) − ln(a c),
   where ω is Wright's omega, ω + ln ω = z (DLMF 4.13.1_2). Written this way
   nothing overflows (the textbook form W(e^{b/(ac)}/(ac)) overflows for
   rough pipes at high Re, as soon as b/(ac) > 709) and nothing cancels (the
   textbook x = cW − b/a subtracts numbers up to a hundred times larger than
   the answer).
   ========================================================================== */
import { wrightOmega } from './lambertw';

const C = 2 / Math.LN10;

/** Darcy friction factor from Colebrook–White, exactly (to rounding). rr = ε/D. */
export function colebrook(Re: number, rr: number): number {
  const a = 2.51 / Re, b = rr / 3.7, ac = a * C, z = b / ac - Math.log(ac);
  const x = -C * Math.log(ac * wrightOmega(z));
  return 1 / (x * x);
}

/** The same root by the textbook explicit-W form x = cW(e^{b/ac}/ac) − b/a, kept only to show why it is not used. */
export function colebrookNaive(Re: number, rr: number, W0: (x: number) => number): number {
  const a = 2.51 / Re, b = rr / 3.7, ac = a * C, x = C * W0(Math.exp(b / ac) / ac) - b / a;
  return 1 / (x * x);
}

/** Fixed-point iteration x ← −c ln(b + a x) from x = 7 (a contraction: |dx'/dx| = ac/(b + ax) ≪ 1). Returns f and the step count. */
export function colebrookIterate(Re: number, rr: number, tol = 1e-15): { f: number; steps: number } {
  const a = 2.51 / Re, b = rr / 3.7;
  let x = 7, steps = 0;
  for (; steps < 200; steps++) {
    const nx = -C * Math.log(b + a * x);
    if (Math.abs(nx - x) <= tol * nx) { x = nx; steps++; break; }
    x = nx;
  }
  return { f: 1 / (x * x), steps };
}

/** Haaland (1983): 1/√f = −1.8 log₁₀[((ε/D)/3.7)^1.11 + 6.9/Re]. */
export const haaland = (Re: number, rr: number) => 1 / (-1.8 * Math.log10((rr / 3.7) ** 1.11 + 6.9 / Re)) ** 2;
/** Swamee–Jain (1976): f = 0.25 / [log₁₀((ε/D)/3.7 + 5.74/Re^0.9)]². */
export const swameeJain = (Re: number, rr: number) => 0.25 / Math.log10(rr / 3.7 + 5.74 / Re ** 0.9) ** 2;
/** Laminar flow in a round pipe: f = 64/Re. */
export const laminar = (Re: number) => 64 / Re;

export type Regime = 'laminar' | 'transitional' | 'turbulent';
export const regime = (Re: number): Regime => (Re < 2300 ? 'laminar' : Re < 4000 ? 'transitional' : 'turbulent');

/** Pressure drop by Darcy–Weisbach, Δp = f (L/D) ρ v²/2. */
export const pressureDrop = (f: number, L: number, D: number, rho: number, v: number) => (f * L * rho * v * v) / (2 * D);
