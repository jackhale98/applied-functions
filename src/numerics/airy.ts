/* ==========================================================================
   Airy functions Ai, Bi and their derivatives for real x (DLMF chapter 9),
   with the zeros a_k, a'_k, b_k. DLMF numbers refer to https://dlmf.nist.gov/9.

   Ai and Bi solve w'' = x w (9.2.1). For x > 0 Ai decays like e^{−ζ} and Bi
   grows like e^{ζ}, ζ = (2/3)x^{3/2} (9.7.1); for x < 0 both oscillate with
   amplitude about π^{−1/2}|x|^{−1/4}. No single formula is accurate over the
   whole line, so:

     −2 ≤ x ≤ 1   Ai, Ai': Maclaurin series 9.4.1–9.4.2 (little cancellation here).
     −2 ≤ x ≤ 10  Bi, Bi': Maclaurin series 9.4.3–9.4.4. For x ≥ 0 every term
                  is positive, so there is no cancellation however large Bi gets.
     x > 1        Ai, Ai' from the modified Bessel function K of order 1/3 and
                  2/3 (9.6.2, 9.6.3), computed by Temme's series for ζ < 2 and
                  by the Thompson–Barnett continued fraction (Steed's CF2) for
                  ζ ≥ 2; both give e^ζ K directly, so the scaled e^ζ Ai never
                  underflows.
     x > 10       Bi, Bi': the asymptotic expansions 9.7.7–9.7.8; with ζ > 21
                  the smallest term is below 10⁻¹⁸.
     x < −2       Ai, Bi and derivatives from J and Y of order 1/3 and 2/3
                  (9.6.6–9.6.9, with J_{−ν} = J_ν cos νπ − Y_ν sin νπ), using
                  the Bessel J/Y code of the Y_ν page (besselY.ts).
   ========================================================================== */
import { besselJY, temmeGammas } from './besselY';

export const AI0 = 0.3550280538878172; // Ai(0) = 1/(3^{2/3} Γ(2/3)), DLMF 9.2.3
export const AIP0 = -0.2588194037928068; // Ai'(0) = −1/(3^{1/3} Γ(1/3)), 9.2.4
export const BI0 = 0.6149266274460007; // Bi(0) = 1/(3^{1/6} Γ(2/3)), 9.2.5
export const BIP0 = 0.4482883573538264; // Bi'(0) = 3^{1/6}/Γ(1/3), 9.2.6
const SQ3 = Math.sqrt(3), SQPI = Math.sqrt(Math.PI);

export interface Airy { ai: number; aip: number; bi: number; bip: number }
export interface AiryInfo extends Airy { method: string; zeta: number }

/** The four Maclaurin series f, f', g, g' of 9.4.1–9.4.4 (f = 1 + x³/3! + 1·4 x⁶/6! + …, g = x + 2x⁴/4! + …). */
export function airySeries(x: number) {
  const z3 = x * x * x;
  let tf = 1, tg = x, f = 1, g = x, fp = 0, gp = 1;
  for (let k = 1; k < 500; k++) {
    tf *= z3 / ((3 * k - 1) * (3 * k)); // 1·4⋯(3k−2) x^{3k}/(3k)!
    tg *= z3 / ((3 * k) * (3 * k + 1)); // 2·5⋯(3k−1) x^{3k+1}/(3k+1)!
    const dfp = x === 0 ? 0 : (tf * 3 * k) / x, dgp = x === 0 ? 0 : (tg * (3 * k + 1)) / x;
    f += tf; g += tg; fp += dfp; gp += dgp;
    if (Math.abs(tf) + Math.abs(tg) + Math.abs(dfp) + Math.abs(dgp) <= 1e-17 * (Math.abs(f) + Math.abs(g) + Math.abs(fp) + Math.abs(gp)) && k > 2) break;
  }
  return { f, g, fp, gp };
}

/** e^x K_μ(x) and e^x K_{μ+1}(x) for |μ| ≤ ½, x > 0 (Temme's series below x = 2, Steed's CF2 above). */
export function besselKScaledPair(mu: number, x: number): { k0: number; k1: number; method: string } {
  const EPS = 1e-16;
  if (x < 2) {
    const x2 = 0.5 * x, pimu = Math.PI * mu, mu2 = mu * mu;
    const fct = Math.abs(pimu) < EPS ? 1 : pimu / Math.sin(pimu);
    let d = -Math.log(x2), e = mu * d;
    const fct2 = Math.abs(e) < EPS ? 1 : Math.sinh(e) / e;
    const { g1, g2, gp, gm } = temmeGammas(mu);
    let ff = fct * (g1 * Math.cosh(e) + g2 * fct2 * d);
    let sum = ff;
    e = Math.exp(e);
    let p = (0.5 * e) / gp, q = 0.5 / (e * gm), c = 1;
    d = x2 * x2;
    let sum1 = p;
    for (let i = 1; i < 500; i++) {
      ff = (i * ff + p + q) / (i * i - mu2);
      c *= d / i; p /= i - mu; q /= i + mu;
      const del = c * ff; sum += del;
      sum1 += c * (p - i * ff);
      if (Math.abs(del) < Math.abs(sum) * EPS) break;
    }
    const ex = Math.exp(x);
    return { k0: sum * ex, k1: ((sum1 * 2) / x) * ex, method: 'Temme series' };
  }
  let b = 2 * (1 + x), d = 1 / b, h = d, delh = d, q1 = 0, q2 = 1;
  const a1 = 0.25 - mu * mu;
  let q = a1, c = a1, a = -a1, s = 1 + q * delh;
  for (let i = 2; i < 100000; i++) {
    a -= 2 * (i - 1);
    c = (-a * c) / i;
    const qnew = (q1 - b * q2) / a;
    q1 = q2; q2 = qnew; q += c * qnew;
    b += 2; d = 1 / (b + a * d);
    delh = (b * d - 1) * delh; h += delh;
    const dels = q * delh; s += dels;
    if (Math.abs(dels / s) < EPS) break;
  }
  h = a1 * h;
  const k0 = Math.sqrt(Math.PI / (2 * x)) / s;
  return { k0, k1: (k0 * (mu + x + 0.5 - h)) / x, method: 'continued fraction CF2' };
}

/** u_k of DLMF 9.7.2 by the recurrence u_k = (6k−5)(6k−3)(6k−1)/((2k−1)·216k) u_{k−1}; v_k = (6k+1)/(1−6k) u_k. */
export const U_K: number[] = [1];
export const V_K: number[] = [1];
for (let k = 1; k <= 40; k++) { U_K.push((U_K[k - 1] * (6 * k - 5) * (6 * k - 3) * (6 * k - 1)) / ((2 * k - 1) * 216 * k)); V_K.push(((6 * k + 1) / (1 - 6 * k)) * U_K[k]); }

/** Σ c_k s^k/ζ^k (s = ±1) summed until the terms stop shrinking or fall below 10⁻¹⁷. */
function asymSum(c: number[], zeta: number, s: number): number {
  let sum = 0, t = 1, last = Infinity;
  for (let k = 0; k < c.length; k++) {
    const term = c[k] * t;
    if (Math.abs(term) > last) break;
    sum += term; last = Math.abs(term);
    if (last < 1e-17 * Math.abs(sum)) break;
    t *= s / zeta;
  }
  return sum;
}

/**
 * Ai, Ai', Bi, Bi' at real x. Where Ai would underflow or Bi overflow, use airyScaled.
 * Domain: −2800 ≤ x (the J/Y code accepts ζ ≤ 10⁵).
 */
export function airyInfo(x: number): AiryInfo {
  const s = airyScaled(x);
  if (x <= 0) return s;
  const ez = Math.exp(-s.zeta), eZ = Math.exp(s.zeta);
  return { ai: s.ai * ez, aip: s.aip * ez, bi: s.bi * eZ, bip: s.bip * eZ, method: s.method, zeta: s.zeta };
}

/** For x > 0: e^ζ Ai, e^ζ Ai', e^{−ζ} Bi, e^{−ζ} Bi' (ζ = (2/3)x^{3/2}); for x ≤ 0 the plain values (ζ reported as (2/3)|x|^{3/2}). */
export function airyScaled(x: number): AiryInfo {
  if (!Number.isFinite(x)) return { ai: NaN, aip: NaN, bi: NaN, bip: NaN, method: 'outside domain', zeta: NaN };
  const ax = Math.abs(x), zeta = (2 / 3) * ax * Math.sqrt(ax);
  if (x >= -2 && x <= 1) {
    const { f, g, fp, gp } = airySeries(x);
    const ai = AI0 * f + AIP0 * g, aip = AI0 * fp + AIP0 * gp, bi = BI0 * f + BIP0 * g, bip = BI0 * fp + BIP0 * gp;
    if (x <= 0) return { ai, aip, bi, bip, method: 'Maclaurin series (9.4.1–9.4.4)', zeta };
    const ez = Math.exp(zeta);
    return { ai: ai * ez, aip: aip * ez, bi: bi / ez, bip: bip / ez, method: 'Maclaurin series (9.4.1–9.4.4)', zeta };
  }
  if (x > 1) {
    // Ai = π⁻¹√(x/3) K_{1/3}(ζ), Ai' = −π⁻¹ (x/√3) K_{2/3}(ζ) (9.6.2, 9.6.3); μ = −1/3 gives K_{1/3} and K_{2/3} together
    const K = besselKScaledPair(-1 / 3, zeta);
    const ai = (Math.sqrt(x / 3) * K.k0) / Math.PI, aip = (-(x / SQ3) * K.k1) / Math.PI;
    let bi: number, bip: number, mb: string;
    if (x <= 10) {
      const { f, g, fp, gp } = airySeries(x), ez = Math.exp(-zeta);
      bi = (BI0 * f + BIP0 * g) * ez; bip = (BI0 * fp + BIP0 * gp) * ez; mb = 'Bi: series';
    } else {
      const x4 = Math.sqrt(Math.sqrt(x));
      bi = asymSum(U_K, zeta, 1) / (SQPI * x4); bip = (x4 * asymSum(V_K, zeta, 1)) / SQPI; mb = 'Bi: asymptotic 9.7.7';
    }
    return { ai, aip, bi, bip, method: `Ai: K (${K.method}); ${mb}`, zeta };
  }
  // x < −2: Ai(−z) = (√z/2)(J_{1/3} − Y_{1/3}/√3), Bi(−z) = −(√z/2)(J_{1/3}/√3 + Y_{1/3}),
  //         Ai'(−z) = (z/2)(J_{2/3} + Y_{2/3}/√3), Bi'(−z) = (z/2)(J_{2/3}/√3 − Y_{2/3})
  const z = ax, r = Math.sqrt(z);
  const a = besselJY(1 / 3, zeta), b = besselJY(2 / 3, zeta);
  return {
    ai: (r / 2) * (a.J - a.Y / SQ3), bi: (-r / 2) * (a.J / SQ3 + a.Y),
    aip: (z / 2) * (b.J + b.Y / SQ3), bip: (z / 2) * (b.J / SQ3 - b.Y),
    method: `Bessel J, Y of order 1/3, 2/3 (${a.method})`, zeta,
  };
}

export const airy = (x: number): Airy => airyInfo(x);
export const ai = (x: number) => airyInfo(x).ai;
export const bi = (x: number) => airyInfo(x).bi;

/** T(t) and U(t) of DLMF 9.9.18–9.9.19, summed while the terms shrink. */
function tExp(t: number, c: number[]): number {
  let s = 0, p = 1, last = Infinity;
  for (const ck of c) { const term = ck * p; if (Math.abs(term) > last) break; s += term; last = Math.abs(term); p /= t * t; }
  return Math.cbrt(t * t) * s;
}
const T_C = [1, 5 / 48, -5 / 36, 77125 / 82944, -108056875 / 6967296];
const U_C = [1, -7 / 48, 35 / 288, -181223 / 207360, 18683371 / 1244160];

type ZeroKind = 'ai' | 'aip' | 'bi';
/** The k-th zero (k ≥ 1) of Ai (a_k), Ai' (a'_k) or Bi (b_k): asymptotic start (9.9.6, 9.9.8, 9.9.10) polished by Newton's method (w'' = x w gives the derivative of Ai' and Bi'). */
export function airyZero(k: number, kind: ZeroKind = 'ai'): { x: number; steps: number } {
  const t = kind === 'ai' ? (3 * Math.PI * (4 * k - 1)) / 8 : (3 * Math.PI * (4 * k - 3)) / 8;
  let x = -(kind === 'aip' ? tExp(t, U_C) : tExp(t, T_C));
  let steps = 0, last = Infinity;
  for (; steps < 30; steps++) {
    const A = airyInfo(x);
    const dx = kind === 'ai' ? A.ai / A.aip : kind === 'bi' ? A.bi / A.bip : A.aip / (x * A.ai);
    if (Math.abs(dx) >= last) break; // at the rounding level: further steps only dither
    x -= dx; last = Math.abs(dx);
    if (Math.abs(dx) <= 4e-16 * Math.abs(x)) { steps++; break; }
  }
  return { x, steps };
}
export function airyZeros(count: number, kind: ZeroKind = 'ai'): number[] {
  return Array.from({ length: count }, (_, i) => airyZero(i + 1, kind).x);
}
