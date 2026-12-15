/* ==========================================================================
   Lambert W: the solution of w eʷ = x (DLMF 4.13.1), real branches only.
     W₀(x)   x ≥ −1/e, W₀ ≥ −1   (DLMF calls it Wp, the principal branch)
     W₋₁(x)  −1/e ≤ x < 0, W₋₁ ≤ −1   (Wm)
   and Wright's ω(z) = W₀(eᶻ), the solution of ω + ln ω = z (DLMF 4.13.1_2),
   which never needs eᶻ itself and so works for any real z.

   Method
     • Starting values: near the branch point the series in p = √(2(e x + 1))
       (DLMF 4.13.9_1–9_2: W = −1 + p − p²/3 + 11p³/72 − 43p⁴/540 …, with −p
       for W₋₁); the Maclaurin series near 0 (DLMF 4.13.5); ln x − ln ln x for
       large |x| (DLMF 4.13.10–11).
     • Refinement: Halley's method on w eʷ − x for moderate w, and Newton's
       method on the logarithmic form w + ln|w| − ln|x| = 0 for large |w|, where
       eʷ would overflow or underflow.
     • e x + 1 is formed as e·((x + 1/e_hi) + 1/e_lo) with 1/e split into two
       doubles, so the distance from the branch point is not lost to rounding
       before the series sees it. Near the branch point W is infinitely
       sensitive to x (dW/dx = ∞ at −1/e, DLMF 4.13.4), so callers who know the
       offset t = e x + 1 directly should use lambertWFromOffset.
   ========================================================================== */

const EINV_HI = 0.36787944117144233, EINV_LO = -1.2428753672788363e-17;
const E_ = Math.E;

/** t = e·x + 1, accurate near the branch point x = −1/e. */
export const branchOffset = (x: number) => E_ * ((x + EINV_HI) + EINV_LO);

/** Branch-point series (DLMF 4.13.9_1) in p = ±√(2t): + for W₀, − for W₋₁. */
function branchSeries(p: number): number {
  // coefficients of pⁿ: d_n 2^(−n/2) from DLMF 4.13.9_2 (−1, 1, −1/3, 11/72, −43/540), continued by reverting
  // p²/2 = 1 − (1 − u)eᵘ, u = W + 1, with computer algebra
  const c = [-1, 1, -1 / 3, 11 / 72, -43 / 540, 769 / 17280, -221 / 8505, 680863 / 43545600, -1963 / 204120, 226287557 / 37623398400, -5776369 / 1515591000];
  let s = 0, pw = 1;
  for (const ck of c) { s += ck * pw; pw *= p; }
  return s;
}

/** W + 1 from the offset t = e x + 1, without the cancellation of forming W first (near the branch point W + 1 ≈ ±√(2t) is tiny and W itself holds it to only about 2 × 10⁻¹⁶ absolute). */
export function lambertWp1FromOffset(t: number, branch: 0 | -1 = 0): number {
  if (!(t >= 0)) return NaN;
  if (t >= 1e-3) return lambertWFromOffset(t, branch) + 1;
  const p = (branch === 0 ? 1 : -1) * Math.sqrt(2 * t);
  return seriesP1(p);
}
function seriesP1(p: number): number {
  const c = [1, -1 / 3, 11 / 72, -43 / 540, 769 / 17280, -221 / 8505, 680863 / 43545600, -1963 / 204120, 226287557 / 37623398400, -5776369 / 1515591000];
  let s = 0;
  for (let k = c.length - 1; k >= 0; k--) s = s * p + c[k];
  return s * p;
}

function halley(x: number, w: number): number {
  for (let i = 0; i < 30; i++) {
    const ew = Math.exp(w), f = w * ew - x, wp1 = w + 1;
    if (wp1 === 0) return w;
    const dw = f / (ew * wp1 - ((w + 2) * f) / (2 * wp1));
    w -= dw;
    if (Math.abs(dw) <= 4e-16 * Math.max(1, Math.abs(w))) break;
  }
  return w;
}

/** Newton on w + ln|w| = ln|x| (valid on both branches away from w = −1). */
function logNewton(lnAbsX: number, w: number): number {
  for (let i = 0; i < 50; i++) {
    const g = w + Math.log(Math.abs(w)) - lnAbsX, dw = g / (1 + 1 / w);
    w -= dw;
    if (Math.abs(dw) <= 4e-16 * Math.abs(w)) break;
  }
  return w;
}

/** Principal branch W₀(x), x ≥ −1/e. */
export function lambertW0(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return Infinity;
  if (x === 0) return 0;
  const t = branchOffset(x);
  if (t < 0) return t > -4e-16 ? -1 : NaN; // below the branch point (allow rounding of −1/e itself)
  if (t < 1e-3) return lambertWFromOffset(t, 0);
  if (Math.abs(x) < 1e-3) return halley(x, x - x * x + 1.5 * x ** 3);
  if (x > 1e3) { const L1 = Math.log(x), L2 = Math.log(L1); return logNewton(L1, L1 - L2 + L2 / L1); }
  const w0 = t < 0.6 ? branchSeries(Math.sqrt(2 * t)) : Math.log1p(x) * (1 - Math.log1p(Math.log1p(x)) / (2 + Math.log1p(x)));
  return halley(x, w0);
}

/** Lower branch W₋₁(x), −1/e ≤ x < 0. */
export function lambertWm1(x: number): number {
  if (!(x < 0)) return x === 0 ? -Infinity : NaN;
  const t = branchOffset(x);
  if (t < 0) return t > -4e-16 ? -1 : NaN;
  if (t < 1e-3) return lambertWFromOffset(t, -1);
  if (t < 0.5) return halley(x, branchSeries(-Math.sqrt(2 * t)));
  const L1 = Math.log(-x), L2 = Math.log(-L1);
  return logNewton(L1, L1 - L2 + L2 / L1);
}

/**
 * W at x = (t − 1)/e given the offset t = e x + 1 ≥ 0 itself, for points so close to the branch point that x
 * cannot carry the information. Series for small t, otherwise the ordinary routines.
 */
export function lambertWFromOffset(t: number, branch: 0 | -1 = 0): number {
  if (t < 0) return NaN;
  const p = Math.sqrt(2 * t);
  if (t < 1e-3) return branchSeries(branch === 0 ? p : -p); // terms to p¹⁰: the first omitted, about 0.002 p¹¹, is below 10⁻¹⁷ at t = 10⁻³
  const x = (t - 1) / E_;
  return branch === 0 ? lambertW0(x) : lambertWm1(x);
}

/** Wright's ω(z) = W₀(eᶻ): the solution of ω + ln ω = z (DLMF 4.13.1_2), for any real z. */
export function wrightOmega(z: number): number {
  if (Number.isNaN(z)) return NaN;
  if (z === Infinity) return Infinity;
  if (z < -745) return 0; // eᶻ underflows; ω ≈ eᶻ
  let w: number;
  if (z < -2) { const e = Math.exp(z); w = e * (1 - e); }
  else if (z <= 600) return lambertW0(Math.exp(z));
  else w = z - Math.log(z) + Math.log(z) / z;
  for (let i = 0; i < 50; i++) {
    const g = w + Math.log(w) - z, dw = g / (1 + 1 / w);
    w -= dw;
    if (Math.abs(dw) <= 4e-16 * Math.abs(w)) break;
  }
  return w;
}

/** Residual check used by the explorer: |w eʷ − x| relative to |x| (log form where eʷ would overflow). */
export function residual(x: number, w: number): number {
  if (Math.abs(w) > 600) return Math.abs(w + Math.log(Math.abs(w)) - Math.log(Math.abs(x))) / Math.max(1, Math.abs(Math.log(Math.abs(x))));
  return Math.abs(w * Math.exp(w) - x) / Math.max(Math.abs(x), 1e-300);
}
