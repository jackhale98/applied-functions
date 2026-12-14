/* ==========================================================================
   Hyperbolic functions: what to use and what to avoid in floating point.

     sinh x = (eˣ − e⁻ˣ)/2,  cosh x = (eˣ + e⁻ˣ)/2,  tanh = sinh/cosh   DLMF 4.28.1, 4.28.2, 4.28.4
     cosh x ± sinh x = e^{±x}                                         DLMF 4.28.3

   The library uses Math.sinh, Math.cosh and Math.tanh, which the tests check
   against mpmath. Three traps, kept here as "naive" versions so the explorer
   and the tests can show them:
     1. (eˣ − e⁻ˣ)/2 for small x subtracts two numbers close to 1;
     2. cosh x − sinh x for large x subtracts two huge, nearly equal numbers;
        use e⁻ˣ (4.28.3) or rewrite with e^{−x}-scaled terms, as the beam
        solvers on this site do;
     3. cosh overflows past x ≈ 710.48, so 1/cosh x becomes 0 long before
        sech x underflows; sech x = 2e^{−|x|}/(1 + e^{−2|x|}) does not overflow.
   ========================================================================== */

export const sinhNaive = (x: number) => (Math.exp(x) - Math.exp(-x)) / 2;
export const coshMinusSinhNaive = (x: number) => Math.cosh(x) - Math.sinh(x);
export const coshMinusSinh = (x: number) => Math.exp(-x); // DLMF 4.28.3
export const sechNaive = (x: number) => 1 / Math.cosh(x);
export function sech(x: number): number { const e = Math.exp(-Math.abs(x)); return (2 * e) / (1 + e * e); }
/** cosh² − sinh² computed directly: exactly 1 in theory (DLMF 4.35.11), not in floating point for large x. */
export const pythagorasNaive = (x: number) => Math.cosh(x) ** 2 - Math.sinh(x) ** 2;

/** Largest x for which cosh x is finite in double precision: ln(2 · MAX_VALUE). */
export const COSH_OVERFLOW = Math.log(2) + Math.log(Number.MAX_VALUE);
