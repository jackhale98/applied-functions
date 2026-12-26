/* ==========================================================================
   Kummer's confluent hypergeometric function M(a, b, x) = ₁F₁(a; b; x),
   real arguments (DLMF chapter 13)

     M = Σ (a)ₛ/((b)ₛ s!) xˢ                                  DLMF 13.2.2
     x w″ + (b − x) w′ − a w = 0                              DLMF 13.2.1

   The series is only safe when its terms have one sign. For a < 0 < x they
   alternate, and at a = −39.5, b = 1, x = 40 cancel more than a double's 16 digits.
   Method:
     x < 0            Kummer's transformation M(a,b,x) = eˣ M(b−a,b,−x)  (13.2.39)
     x ≥ 0, a ≥ 0     the series, all terms positive (b > 0)
     a = −1, −2, …    a polynomial of degree |a| (a Laguerre polynomial):
                      recurrence 13.3.1 upwards in |a|, stable for every x
     other a < 0 < x  the series up to x₁ ≈ 2/|a|, where it still loses no
                      more than a digit, then Taylor steps of the differential
                      equation from there to x. M then grows at least as fast as
                      any other solution as x increases, so rounding errors are
                      not amplified. (Within δ of a negative integer that growth
                      starts from a coefficient of size δ, and far beyond
                      x = 4|a| the relative error rises to about 10⁻¹⁶/δ.)
   Range: b > 0, |x| ≤ 600, −2000 ≤ a.
   ========================================================================== */
export interface KummerResult { value: number; steps: number; method: 'series' | 'recurrence' | 'Taylor steps' }

/** Plain power series; `loss` is the largest term divided by the sum (digits lost ≈ log₁₀ loss). */
export function kummerSeries(a: number, b: number, x: number, first = 1): { value: number; terms: number; loss: number } {
  let t = first, s = first, mx = first, k = 0; // `first` multiplies the whole sum, so that eˣ M(…) cannot overflow on the way
  for (; k < 20000; k++) {
    t *= ((a + k) / (b + k)) * (x / (k + 1));
    s += t; mx = Math.max(mx, Math.abs(t));
    if (t === 0 || (Math.abs(t) < 1e-17 * Math.abs(s) && Math.abs(x) < k)) break;
  }
  return { value: s, terms: k + 2, loss: mx / Math.abs(s) };
}

/** M and dM/dx at x ≥ 0 for a < 0, stepping the differential equation from the series near 0. */
function taylorSteps(a: number, b: number, x: number): { w: number; wp: number; steps: number } {
  let x0 = Math.min(x, 2 / -a), steps = 0;
  let w = kummerSeries(a, b, x0).value, wp = (a / b) * kummerSeries(a + 1, b + 1, x0).value;
  while (x0 < x) {
    // the Taylor series about x₀ converges for h < x₀; the second limit keeps h within about a radian of oscillation
    const h = Math.min(x - x0, x0 / 3, 1.2 * Math.sqrt(x0 / -a), 2);
    let c0 = w, c1 = wp, p = h, s = w + wp * h, d = wp, small = 0;
    for (let k = 0; k < 80; k++) {
      const c2 = ((k + a) * c0 - (k + 1) * (k + b - x0) * c1) / (x0 * (k + 1) * (k + 2));
      d += (k + 2) * c2 * p; p *= h;
      const t = c2 * p; s += t;
      small = Math.abs(t) < 1e-18 * (Math.abs(s) + Math.abs(w)) ? small + 1 : 0;
      if (small > 1) break;
      c0 = c1; c1 = c2;
    }
    w = s; wp = d; x0 = h === x - x0 ? x : x0 + h; steps++;
  }
  return { w, wp, steps };
}

export function kummerInfo(a: number, b: number, x: number): KummerResult {
  if (!(b > 0) || Math.abs(x) > 600 || a < -2000 || a > 2000) return { value: NaN, steps: 0, method: 'series' };
  if (x < 0) {
    if (b - a >= -1) { const r = kummerSeries(b - a, b, -x, Math.exp(x)); return { value: r.value, steps: r.terms, method: 'series' }; }
    const r = kummerInfo(b - a, b, -x); return { ...r, value: Math.exp(x) * r.value };
  }
  if (a >= -1 || x <= 2 / -a) { const r = kummerSeries(a, b, x); return { value: r.value, steps: r.terms, method: 'series' }; }
  if (Number.isInteger(a)) { // a polynomial: DLMF 13.3.1 from M(0) = 1 and M(−1) = 1 − x/b
    let m1 = 1, m = 1 - x / b;
    for (let k = -1; k > a; k--) [m1, m] = [m, ((b - 2 * k - x) * m + k * m1) / (b - k)];
    return { value: m, steps: -a, method: 'recurrence' };
  }
  const r = taylorSteps(a, b, x);
  return { value: r.w, steps: r.steps, method: 'Taylor steps' };
}
/** M(a, b, x), b > 0. */
export const kummerM = (a: number, b: number, x: number): number => kummerInfo(a, b, x).value;
/** dM/dx = (a/b) M(a + 1, b + 1, x) (DLMF 13.3.15). */
export const kummerMPrime = (a: number, b: number, x: number): number => (a / b) * kummerM(a + 1, b + 1, x);
