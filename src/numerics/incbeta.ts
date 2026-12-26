/* ==========================================================================
   Normalized incomplete beta function (DLMF §8.17)

     I_x(a, b) = (1/B(a, b)) ∫₀ˣ t^{a−1}(1 − t)^{b−1} dt     DLMF 8.17.1, 8.17.2

   Statistics is written in it:
     binomial:   Pr(at least m successes in n) = I_p(m, n − m + 1)     DLMF 8.17.5
     Student t:  Pr(|T_ν| > t) = I_{ν/(ν+t²)}(ν/2, ½)
     F ratio:    Pr(F ≤ f) = I_{d₁f/(d₁f+d₂)}(d₁/2, d₂/2)

   Method: the continued fraction DLMF 8.17.22 (contracted) for
   x < (a + 1)/(a + b + 2), and I_x(a, b) = 1 − I_{1−x}(b, a) (DLMF 8.17.4) on
   the other side. Both tails are returned, and the smaller is always the one
   computed directly. The prefactor xᵃ(1−x)ᵇ/B(a, b) is formed about the peak
   x₀ = a/(a + b) when a and b are large, so that a and b in the thousands do
   not cost digits.
   Inverse: bisection on ln x (or ln(1 − x)) safeguarding Newton's method.
   ========================================================================== */
import { lgamma } from './gammafn';

const LN2PI = Math.log(2 * Math.PI);
/** ln Γ*(a) (Stirling's series), a ≥ 10. */
function lnGammaStar(a: number): number {
  const r = 1 / a, r2 = r * r;
  return r * (1 / 12 - r2 * (1 / 360 - r2 * (1 / 1260 - r2 * (1 / 1680 - r2 * (1 / 1188 - r2 * (691 / 360360))))));
}
/** ln(1 + t) − t, small t by series. */
function log1pmx(t: number): number {
  if (Math.abs(t) > 0.4) return Math.log1p(t) - t;
  let s = 0, p = t;
  for (let k = 2; k < 120; k++) { p *= -t; const v = p / k; s += v; if (Math.abs(v) < 1e-18 * Math.abs(s)) break; }
  return s;
}
/** ln Γ(a + d) − ln Γ(a) for a ≥ 10, d ≥ 0, without subtracting two large logarithms. */
const lgammaStep = (a: number, d: number) => (a - 0.5) * Math.log1p(d / a) + d * (Math.log(a + d) - 1) + lnGammaStar(a + d) - lnGammaStar(a);
/** ln[xᵃ y^b / B(a, b)] with y = 1 − x given separately. */
export function lnBetaKernel(a: number, b: number, x: number, y: number): number {
  if (x <= 0 || y <= 0) return -Infinity;
  if (a >= 10 && b >= 10) {
    // a ln(x/x₀) + b ln(y/y₀) with x₀ = a/(a+b): first-order parts cancel exactly, so take them out
    const n = a + b, d = x * b - y * a, tx = d / a, ty = -d / b; // x/x₀ − 1 = (xb − ya)/a, y/y₀ − 1 = −(xb − ya)/b
    const g = (r: number, t: number) => (Math.abs(t) < 0.4 ? log1pmx(t) : Math.log(r) - t);
    return a * g((x * n) / a, tx) + b * g((y * n) / b, ty) + 0.5 * (Math.log(a) + Math.log(b / n) - LN2PI) - (lnGammaStar(a) + lnGammaStar(b) - lnGammaStar(n));
  }
  // ln x from whichever of x, y is the small one; ln Γ(a+b) − ln Γ(a) as one difference when a is large
  const lx = x > 0.5 ? Math.log1p(-y) : Math.log(x), ly = y > 0.5 ? Math.log1p(-x) : Math.log(y);
  if (a >= 10) return a * lx + b * ly + lgammaStep(a, b) - lgamma(b);
  if (b >= 10) return a * lx + b * ly + lgammaStep(b, a) - lgamma(a);
  return a * lx + b * ly + lgamma(a + b) - lgamma(a) - lgamma(b);
}
/**
 * I_x(a, b) ÷ [xᵃ yᵇ/B(a, b)]: the continued fraction 8.17.22 taken two steps at a time, in Didonato and Morris's
 * arrangement (ACM TOMS 708). It is written with λ = ay − bx instead of 1 − x-like differences, which would lose digits
 * when a is large and x close to 1.
 */
function fraction(a: number, b: number, x: number, y: number): number {
  const c = 1 + a * y - b * x, c0 = b / a, c1 = 1 + 1 / a;
  let p = 1, s = a + 1, an = 0, bn = 1, an1 = 1, bn1 = c / c1, r = c1 / c;
  for (let n = 1; n < 20000; n++) {
    const t = n / a, w = n * (b - n) * x, e = a / s, al = p * (p + c0) * e * e * (w * x);
    const be = n + w / s + ((1 + t) / (c1 + t + t)) * (c + n * (1 + y));
    p = 1 + t; s += 2;
    const A = al * an + be * an1, B = al * bn + be * bn1;
    const r0 = r; r = A / B;
    // divide through so that nothing overflows
    an = an1 / B; bn = bn1 / B; an1 = r; bn1 = 1;
    if (Math.abs(r - r0) <= 2e-16 * r) break;
  }
  return r;
}
/** Both tails: p = I_x(a, b) and q = 1 − p, given x and y = 1 − x. */
export function ibetaTails(a: number, b: number, x: number, y = 1 - x): { p: number; q: number } {
  if (!(a > 0) || !(b > 0) || !(x >= 0) || !(y >= 0)) return { p: NaN, q: NaN };
  if (x === 0) return { p: 0, q: 1 };
  if (y === 0) return { p: 1, q: 0 };
  const k = Math.exp(lnBetaKernel(a, b, x, y));
  if (x < (a + 1) / (a + b + 2)) { const p = k * fraction(a, b, x, y); return { p, q: 1 - p }; }
  const q = k * fraction(b, a, y, x);
  return { p: 1 - q, q };
}
/** I_x(a, b). */
export const ibeta = (a: number, b: number, x: number): number => ibetaTails(a, b, x).p;

/** x (and y = 1 − x) with I_x(a, b) = p; give `upper` to have 1 − I = p instead. */
export function ibetaInv(a: number, b: number, p: number, upper = false): { x: number; y: number } {
  if (!(p >= 0 && p <= 1)) return { x: NaN, y: NaN };
  if (p === 0 || p === 1) { const one = (p === 1) !== upper; return one ? { x: 1, y: 0 } : { x: 0, y: 1 }; }
  // logit variable w = ln(x/y): both ends are reached without losing small x or small y
  const at = (w: number) => (w < 0 ? { x: Math.exp(w) / (1 + Math.exp(w)), y: 1 / (1 + Math.exp(w)) } : { x: 1 / (1 + Math.exp(-w)), y: Math.exp(-w) / (1 + Math.exp(-w)) });
  const lp = Math.log(p);
  let lo = -745, hi = 745, w = Math.log(a / b);
  const sg = upper ? -1 : 1;
  for (let i = 0; i < 200; i++) {
    const { x, y } = at(w), t = ibetaTails(a, b, x, y), tail = upper ? t.q : t.p, r = Math.log(tail) - lp;
    if (r === 0) break;
    if (sg * r > 0) hi = w; else lo = w;
    // d ln(tail)/dw = ± kernel/tail (since dx/dw = xy)
    let next = w - (r * tail) / (sg * Math.exp(lnBetaKernel(a, b, x, y)));
    if (!(next > lo && next < hi)) next = (lo + hi) / 2;
    if (Math.abs(next - w) < 1e-16 * Math.max(1, Math.abs(w))) { w = next; break; }
    w = next;
  }
  return at(w);
}

/* ---- distributions ---- */
/** Pr(|T| > t) for Student's t with ν degrees of freedom. */
export const tTwoSided = (nu: number, t: number): number => { const d = nu + t * t; return ibetaTails(nu / 2, 0.5, nu / d, (t * t) / d).p; };
/** Pr(T ≤ t). */
export const tCdf = (nu: number, t: number): number => (t < 0 ? tTwoSided(nu, t) / 2 : 1 - tTwoSided(nu, t) / 2);
/** Factor t* with Pr(|T| ≤ t*) = C. */
export function tFactor(nu: number, C: number): number { const { x, y } = ibetaInv(nu / 2, 0.5, 1 - C); return Math.sqrt((nu * y) / x); }
/** One-sided factor: Pr(T ≤ t*) = C, C ≥ ½. */
export const tFactor1 = (nu: number, C: number) => (C === 0.5 ? 0 : tFactor(nu, 2 * C - 1));
/** Pr(F ≤ f) for the ratio of two variances. */
export const fCdf = (d1: number, d2: number, f: number): number => ibetaTails(d1 / 2, d2 / 2, (d1 * f) / (d1 * f + d2), d2 / (d1 * f + d2)).p;
/** Pr(at most k failures in n) when each fails with probability p. */
export const binomCdf = (k: number, n: number, p: number): number => (k >= n ? 1 : k < 0 ? 0 : ibetaTails(k + 1, n - k, p).q);
