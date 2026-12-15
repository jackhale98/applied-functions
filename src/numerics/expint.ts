/* ==========================================================================
   Exponential integral E₁(x) = ∫ₓ^∞ e⁻ᵗ/t dt for x > 0 (DLMF 6.2.1), the
   "well function" W(u) of groundwater hydraulics, and the line-source
   solutions built on it.

   Method
     0 < x ≤ 1   the convergent series E₁ = −γ − ln x − Σ (−x)ⁿ/(n·n!)
                 (DLMF 6.6.2); its terms never exceed 1 in size here, so it
                 loses at most a digit or so to cancellation.
     x > 1       the continued fraction (DLMF 6.9.1), which gives eˣE₁(x)
                 directly. The modified Lentz method finds how many terms are
                 needed; the fraction is then summed from the bottom up, which
                 holds the error to about one rounding (Lentz's running product
                 alone drifts to 10⁻¹⁴ near x = 1.1, after ~100 factors). The
                 scaled form never overflows or underflows: E₁ itself goes
                 subnormal past x ≈ 702 and underflows to 0 near 740; eˣE₁ ≈ 1/x.
   Ein(x) = E₁(x) + ln x + γ (DLMF 6.2.4) is summed from its own series
   (DLMF 6.6.4) for x ≤ 1, where forming it from E₁ would cancel, and from
   E₁ above that, where the alternating series would cancel instead.
   ========================================================================== */

export const EULER_GAMMA = 0.5772156649015329;

/** Ein(x) = Σ_{n≥1} (−1)^(n−1) xⁿ/(n·n!) (DLMF 6.6.4): entire, and accurate for small x. */
export function ein(x: number): number {
  if (x > 1) return e1(x) + Math.log(x) + EULER_GAMMA;
  let term = x, sum = x;
  for (let n = 2; n < 400; n++) {
    term *= (-x * (n - 1)) / (n * n);
    sum += term;
    if (Math.abs(term) < 1e-17 * Math.abs(sum)) break;
  }
  return sum;
}

/** eˣ E₁(x) by the continued fraction (DLMF 6.9.1), x > 1 (converges for any x > 0, slowly below 1). */
function e1ScaledCF(x: number): number {
  // number of terms from Lentz, then a bottom-up sum of the same fraction (with 10 spare terms)
  const n = lentzTerms(x) + 10;
  let t = 0;
  for (let i = n; i >= 1; i--) t = (i * i) / (x + 2 * i + 1 - t);
  return 1 / (x + 1 - t);
}

/** Terms the modified Lentz method needs for the even contraction to converge to 10⁻¹⁶ (90–120 just above x = 1, 15 at x = 10, 7 at x = 100). */
export function lentzTerms(x: number): number {
  // E₁(x) eˣ = 1/(x + 1/(1 + 1/(x + 2/(1 + 2/(x + …))))) written as the even contraction
  // 1/(x + 1 − 1²/(x + 3 − 2²/(x + 5 − …))), evaluated by the modified Lentz method
  const TINY = 1e-300;
  let b = x + 1, c = 1 / TINY, d = 1 / b, h = d;
  for (let i = 1; i < 10000; i++) {
    const a = -i * i;
    b += 2;
    d = 1 / (a * d + b);
    c = b + a / c;
    if (Math.abs(c) < TINY) c = TINY;
    const del = c * d;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) return i;
  }
  return 10000;
}

export interface E1Result { value: number; scaled: number; method: string }

/** E₁(x) and eˣE₁(x) for x > 0, with the method used. */
export function e1Info(x: number): E1Result {
  if (!(x > 0)) return { value: x === 0 ? Infinity : NaN, scaled: NaN, method: 'outside domain (x > 0)' };
  if (x <= 1) {
    const v = -EULER_GAMMA - Math.log(x) + ein(x);
    return { value: v, scaled: v * Math.exp(x), method: 'series (DLMF 6.6.2)' };
  }
  const s = e1ScaledCF(x);
  return { value: s * Math.exp(-x), scaled: s, method: 'continued fraction (DLMF 6.9.1)' };
}
export const e1 = (x: number) => e1Info(x).value;
export const e1Scaled = (x: number) => e1Info(x).scaled;

/** Theis drawdown s = Q/(4πT) W(u), u = r²S/(4Tt): Q in m³/s, T m²/s, S dimensionless, r m, t s → s in m. */
export function theis(Q: number, T: number, S: number, r: number, t: number) {
  const u = (r * r * S) / (4 * T * t), W = e1(u), jacob = -EULER_GAMMA - Math.log(u);
  return { u, W, s: (Q / (4 * Math.PI * T)) * W, sJacob: (Q / (4 * Math.PI * T)) * jacob, jacobError: (jacob - W) / W };
}

/** Line heat source of q W/m in a medium of conductivity k, diffusivity α: temperature rise at radius r after time t. */
export function lineSource(q: number, k: number, alpha: number, r: number, t: number) {
  const u = (r * r) / (4 * alpha * t), E = e1(u), log = -EULER_GAMMA - Math.log(u);
  return { u, dT: (q / (4 * Math.PI * k)) * E, dTlog: (q / (4 * Math.PI * k)) * log };
}
