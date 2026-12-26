/* ==========================================================================
   Hermite polynomials and Hermite functions (DLMF chapter 18)

     H₀ = 1, H₁ = 2x, H_{n+1} = 2x Hₙ − 2n H_{n−1}            DLMF Table 18.9.1
     ψₙ(x) = Hₙ(x) e^{−x²/2} / √(2ⁿ n! √π),   ∫ ψₘψₙ dx = δₘₙ  DLMF Table 18.3.1

   The normalized functions are computed by their own recurrence,
     ψ_{n+1} = √(2/(n+1)) x ψₙ − √(n/(n+1)) ψ_{n−1},
   which neither overflows nor cancels; where e^{−x²/2} underflows the
   recurrence is carried with a separate exponent.
   ========================================================================== */
/** Physicists' Hₙ(x), DLMF's normalisation. Overflows for large n and x; use hermitePsi there. */
export function hermiteH(n: number, x: number): number {
  let a = 1, b = 2 * x;
  if (n === 0) return 1;
  for (let k = 1; k < n; k++) { const c = 2 * x * b - 2 * k * a; a = b; b = c; }
  return b;
}
/** Orthonormal Hermite function ψₙ(x). */
export function hermitePsi(n: number, x: number): number {
  let e = (-x * x) / 2, a = 0, b = Math.PI ** -0.25;
  for (let k = 0; k < n; k++) {
    const c = Math.sqrt(2 / (k + 1)) * x * b - Math.sqrt(k / (k + 1)) * a;
    a = b; b = c;
    const m = Math.abs(b);
    if (m > 1e100) { a *= 1e-100; b *= 1e-100; e += 100 * Math.LN10; }
  }
  return e < -700 ? Math.sign(b) * Math.exp(e + Math.log(Math.abs(b) || 1e-300)) : b * Math.exp(e);
}
