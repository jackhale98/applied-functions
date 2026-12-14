/* ==========================================================================
   Kelvin functions of order 0 and skin effect in a round conductor.

     ber x + i bei x = J0(x e^{3πi/4})                       DLMF 10.61.1
     ber' x + i bei' x = −e^{3πi/4} J1(x e^{3πi/4})           (chain rule, J0' = −J1, 10.6.3)

   Evaluation of J0, J1 at z = x e^{3πi/4}:
     x ≤ 26   power series DLMF 10.2.2 in complex arithmetic (equivalent to
              the real series 10.65.2); terms grow like e^{x}, the result like
              e^{x/√2}; the largest term exceeds the result by about 2.5 digits at x = 26
     x > 26   Hankel expansion DLMF 10.17.3, valid for |ph z| ≤ π − δ, which
              is the complex form of 10.67.3–10.67.8 for ν = 0, 1. It also
              carries the exponentially small e^{−x/√2} part, whose coefficient
              is only asymptotic: the relative error is about e^{−√2 x}, which
              is 9e-12 at x = 18 (measured) but 1e-16 at x = 26, hence the switch.
              DLMF 10.67 notes the same effect for its ker/kei terms.

   Skin effect, round wire of radius a, conductivity σ, permeability μ, at
   angular frequency ω, with x = a√(ωμσ) = √2 a/δ:
     Z/R_dc = (i x/2) (ber x + i bei x)/(ber' x + i bei' x)
   from Maxwell's equations with E_z ∝ J0(κr), κ² = −iωμσ. Checked against an
   independent mpmath evaluation with complex Bessel functions.
   ========================================================================== */
import { gamma } from './special';

export interface C { re: number; im: number }
const c = (re: number, im = 0): C => ({ re, im });
const add = (a: C, b: C): C => c(a.re + b.re, a.im + b.im);
const mul = (a: C, b: C): C => c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
/** Complex division by Smith's method: no intermediate |b|², so it does not overflow for large b. */
const div = (a: C, b: C): C => {
  if (Math.abs(b.re) >= Math.abs(b.im)) { const r = b.im / b.re, d = b.re + b.im * r; return c((a.re + a.im * r) / d, (a.im - a.re * r) / d); }
  const r = b.re / b.im, d = b.re * r + b.im; return c((a.re * r + a.im) / d, (a.im * r - a.re) / d);
};
const scale = (a: C, s: number): C => c(a.re * s, a.im * s);
const cexp = (a: C): C => { const e = Math.exp(a.re); return c(e * Math.cos(a.im), e * Math.sin(a.im)); };
const ccos = (a: C): C => c(Math.cos(a.re) * Math.cosh(a.im), -Math.sin(a.re) * Math.sinh(a.im));
const csin = (a: C): C => c(Math.sin(a.re) * Math.cosh(a.im), Math.cos(a.re) * Math.sinh(a.im));
const csqrt = (a: C): C => { const r = Math.hypot(a.re, a.im), t = Math.atan2(a.im, a.re) / 2, s = Math.sqrt(r); return c(s * Math.cos(t), s * Math.sin(t)); };

const ROT = cexp(c(0, (3 * Math.PI) / 4)); // e^{3πi/4}
export const KELVIN_SERIES_MAX = 26;

/** J_n(z), n = 0 or 1, by the power series 10.2.2. */
function jSeries(n: 0 | 1, z: C): C {
  const q = scale(mul(z, z), -0.25);
  let term = n === 0 ? c(1) : scale(z, 0.5), sum = term;
  for (let k = 1; k < 300; k++) {
    term = scale(mul(term, q), 1 / (k * (n + k)));
    sum = add(sum, term);
    if (Math.hypot(term.re, term.im) < 1e-17 * Math.hypot(sum.re, sum.im) && k > 10) break;
  }
  void gamma;
  return sum;
}
/** cos w and sin w times e^{−|Im w|}, which stay bounded however large Im w is. */
const ccosS = (a: C): C => { const e = Math.exp(-2 * Math.abs(a.im)), sg = Math.sign(a.im); return c((Math.cos(a.re) * (1 + e)) / 2, (-Math.sin(a.re) * sg * (1 - e)) / 2); };
const csinS = (a: C): C => { const e = Math.exp(-2 * Math.abs(a.im)), sg = Math.sign(a.im); return c((Math.sin(a.re) * (1 + e)) / 2, (Math.cos(a.re) * sg * (1 - e)) / 2); };
/** J_n(z), n = 0 or 1, by the Hankel expansion 10.17.3 (complex z, |ph z| < π); with `scaled`, times e^{−|Im z|}. */
function jHankel(n: 0 | 1, z: C, scaled = false): C {
  const mu4 = 4 * n * n, iz = div(c(1), z);
  let P = c(1), Q = c(0), a = c(1), izk = c(1), prev = Infinity;
  for (let k = 1; k < 60; k++) {
    a = scale(a, (mu4 - (2 * k - 1) ** 2) / (8 * k)); // a_k(ν) (real)
    izk = mul(izk, iz);
    const t = mul(a, izk), mag = Math.hypot(t.re, t.im);
    if (mag > prev) break;
    prev = mag;
    const sgn = k % 2 === 0 ? ((k / 2) % 2 === 0 ? 1 : -1) : (((k - 1) / 2) % 2 === 0 ? 1 : -1);
    if (k % 2 === 0) P = add(P, scale(t, sgn)); else Q = add(Q, scale(t, sgn));
    if (mag < 1e-17) break;
  }
  const w = add(z, c(-(n * Math.PI) / 2 - Math.PI / 4));
  const pre = csqrt(div(c(2 / Math.PI), z));
  const cw = scaled ? ccosS(w) : ccos(w), sw = scaled ? csinS(w) : csin(w);
  return mul(pre, add(mul(P, cw), scale(mul(Q, sw), -1)));
}
const jRot = (n: 0 | 1, x: number): C => { const z = scale(ROT, x); return x <= KELVIN_SERIES_MAX ? jSeries(n, z) : jHankel(n, z); };
/** J_n(x e^{3πi/4}) e^{−x/√2}: bounded for all x (|Im z| = x/√2). */
const jRotScaled = (n: 0 | 1, x: number): C => { const z = scale(ROT, x); return x <= KELVIN_SERIES_MAX ? scale(jSeries(n, z), Math.exp(-x / Math.SQRT2)) : jHankel(n, z, true); };

export interface Kelvin { ber: number; bei: number; dber: number; dbei: number }
/** ber, bei and their derivatives at x ≥ 0. */
export function kelvin(x: number): Kelvin {
  if (!(x >= 0)) return { ber: NaN, bei: NaN, dber: NaN, dbei: NaN };
  const j0 = jRot(0, x), j1 = jRot(1, x), d = scale(mul(ROT, j1), -1);
  return { ber: j0.re, bei: j0.im, dber: d.re, dbei: d.im };
}

/** ber, bei and derivatives times e^{−x/√2}. The plain values overflow past x ≈ 1000, and their squares past x ≈ 500. */
export function kelvinScaled(x: number): Kelvin {
  if (!(x >= 0)) return { ber: NaN, bei: NaN, dber: NaN, dbei: NaN };
  const j0 = jRotScaled(0, x), j1 = jRotScaled(1, x), d = scale(mul(ROT, j1), -1);
  return { ber: j0.re, bei: j0.im, dber: d.re, dbei: d.im };
}

/* ---- skin effect ---- */
export const MU0 = 4e-7 * Math.PI;

/** Internal impedance of a round wire relative to its DC resistance, as a function of x = a√(ωμσ). */
export function wireImpedanceRatio(x: number): { r: number; xl: number } {
  if (x < 1e-3) return { r: 1 + x ** 4 / 192, xl: x * x / 8 }; // leading terms; series avoids 0/0
  const k = kelvinScaled(x), num = c(k.ber, k.bei), den = c(k.dber, k.dbei); // the scale factors cancel
  const z = mul(c(0, x / 2), div(num, den));
  return { r: z.re, xl: z.im };
}
export const skinDepth = (f: number, sigma: number, mu = MU0) => 1 / Math.sqrt(Math.PI * f * mu * sigma);
export const xParam = (a: number, f: number, sigma: number, mu = MU0) => a * Math.sqrt(2 * Math.PI * f * mu * sigma);

/** |J(r)|/|J(a)| and phase lag of the current density across the radius. */
export function currentDensity(x: number, rho: number): { mag: number; phase: number } {
  const ka = kelvinScaled(x), kr = kelvinScaled(rho * x);
  const q = scale(div(c(kr.ber, kr.bei), c(ka.ber, ka.bei)), Math.exp(((rho - 1) * x) / Math.SQRT2));
  return { mag: Math.hypot(q.re, q.im), phase: Math.atan2(q.im, q.re) };
}

/** Largest x with R_ac/R_dc ≤ ratio (ratio > 1), by bisection; R/R_dc increases with x. */
export function xForRatio(ratio: number): number {
  let lo = 0, hi = 200;
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (wireImpedanceRatio(m).r > ratio) hi = m; else lo = m; }
  return lo;
}
