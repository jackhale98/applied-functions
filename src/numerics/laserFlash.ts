/* ==========================================================================
   Laser-flash measurement of thermal diffusivity

   A disc of thickness L absorbs a short pulse of heat Q″ (J/m²) on its front
   face. With no losses, and Fo = αt/L², X = x/L measured from the front face,

     T(x, t)/ΔT∞ = 1 + 2 Σ cos(nπX) e^{−n²π²Fo} = θ₃(πX/2, e^{−π²Fo}),   ΔT∞ = Q″/(ρcL)

   so the rear face (X = 1) follows θ₄(0, e^{−π²Fo}). It reaches half of its
   final rise at Fo = 0.1388, which is Parker's formula α = 0.1388 L²/t½.

   Heat loss from both faces, Biot number Bi = hL/k: the eigenfunctions
   cos βX + (Bi/β) sin βX, with (β/2)tan(β/2) = Bi/2 for the even modes about
   the mid-plane and (β/2)cot(β/2) = −Bi/2 for the odd ones, give
     rear face:  V = Σ (−1)ⁿ 2β²/(β² + Bi² + 2Bi) e^{−β²Fo}.
   ========================================================================== */
import { theta } from './theta';
import { biotModes, illinois } from './biot';
import { gaussLegendre01 } from './quadrature';

/** Temperature rise ÷ final rise at depth X (0 front, 1 rear), no losses. */
export const flashProfile = (X: number, Fo: number): number => (Fo <= 0 ? (X === 0 ? Infinity : 0) : theta(3, (Math.PI * X) / 2, Math.PI * Fo));
/** Rear face, no losses: θ₄(0, e^{−π²Fo}). */
export const flashRear = (Fo: number): number => (Fo <= 0 ? 0 : theta(4, 0, Math.PI * Fo));

/** Fo at which the rear face (no losses) has reached the fraction p of its final rise. */
export function foForFraction(p: number): number {
  return illinois((Fo) => flashRear(Fo) - p, 1e-3, 3);
}
/** 0.1388…: Parker's constant. */
export const FO_HALF = foForFraction(0.5);

/** Values β of the plate with loss Bi on both faces, in increasing order (β₀ belongs to the slowest mode). */
export function lossEigenvalues(Bi: number, count: number): Float64Array {
  const half = Math.ceil(count / 2) + 1, out = new Float64Array(count);
  const even = biotModes('slab', Bi / 2, half).lam, odd = biotModes('sphere', 1 + Bi / 2, half).lam;
  for (let i = 0; i < count; i++) out[i] = 2 * (i % 2 ? odd[(i - 1) / 2] : even[i / 2]);
  return out;
}
export interface LossModel { Bi: number; beta: Float64Array; c: Float64Array }
export function lossModel(Bi: number, count = 60): LossModel {
  const beta = lossEigenvalues(Bi, count);
  // without loss the slowest mode is the constant 1: the limit of the formula as β² → 2Bi → 0
  const c = beta.map((b, n) => (n === 0 && Bi <= 0 ? 1 : ((n % 2 ? -1 : 1) * 2 * b * b) / (b * b + Bi * Bi + 2 * Bi)));
  return { Bi, beta, c };
}
/** Rear-face rise ÷ the no-loss final rise ΔT∞, with loss from both faces. */
export function rearWithLoss(m: LossModel, Fo: number): number {
  if (Fo <= 0) return 0;
  if (Fo < 0.01) return Math.max(0, flashRear(Fo)); // far too early for a loss to matter; the rise is below 1e-9
  let s = 0;
  for (let n = 0; n < m.beta.length; n++) {
    const e = Math.exp(-m.beta[n] * m.beta[n] * Fo);
    s += m.c[n] * e;
    if (e < 1e-17) break;
  }
  return s;
}
export interface RearCurve { peak: number; foPeak: number; foAt: (fractionOfPeak: number) => number }
/** Peak of the rear-face curve and the times at which it passes given fractions of that peak on the way up. */
export function rearCurve(m: LossModel): RearCurve {
  if (m.Bi <= 0) return { peak: 1, foPeak: Infinity, foAt: foForFraction };
  // golden-section search on ln Fo; the curve rises once and falls once
  let a = Math.log(0.05), b = Math.log(8);
  const g = (Math.sqrt(5) - 1) / 2, f = (u: number) => rearWithLoss(m, Math.exp(u));
  let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
  for (let i = 0; i < 80; i++) { if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); } }
  const foPeak = Math.exp((a + b) / 2), peak = rearWithLoss(m, foPeak);
  return { peak, foPeak, foAt: (p) => illinois((Fo) => rearWithLoss(m, Fo) - p * peak, 1e-3, foPeak) };
}
/** Clark & Taylor's heat-loss correction: multiply Parker's α by K_R/0.13885, from the ratio t₇₅/t₂₅ of the measured rise. */
export const clarkTaylor = (t75overt25: number) => (-0.3461467 + 0.361578 * t75overt25 - 0.06520543 * t75overt25 ** 2) / 0.13885;

export interface FlashTest { peak: number; foPeak: number; fo25: number; fo50: number; fo75: number; parker: number; centred: number; corrected: number; rise: (Fo: number) => number }
/**
 * What an analyst would report from one shot, as multiples of the true diffusivity. The pulse is rectangular, from Fo = 0
 * to `tau`; `parker` counts time from its start, `centred` from its middle, `corrected` adds Clark & Taylor's loss correction.
 */
export function flashTest(Bi: number, tau: number): FlashTest {
  const m = lossModel(Bi);
  // the response to a long pulse is the average of the responses to its parts
  const q = gaussLegendre01(24);
  const rise = (Fo: number): number => {
    if (!(tau > 0)) return rearWithLoss(m, Fo);
    const w = Math.min(tau, Fo); let s = 0;
    for (let i = 0; i < 24; i++) s += q.w[i] * rearWithLoss(m, Fo - w * q.x[i]);
    return (s * w) / tau;
  };
  let foPeak = Infinity, peak = 1;
  if (Bi > 0) {
    let a = Math.log(0.05), b = Math.log(8 + 2 * tau);
    const g = (Math.sqrt(5) - 1) / 2, f = (u: number) => rise(Math.exp(u));
    let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
    for (let i = 0; i < 60; i++) { if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); } }
    foPeak = Math.exp((a + b) / 2); peak = rise(foPeak);
  }
  const at = (p: number) => illinois((Fo) => rise(Fo) - p * peak, 1e-3, Math.min(foPeak, 6 + 2 * tau));
  const fo25 = at(0.25), fo50 = at(0.5), fo75 = at(0.75), c = tau / 2, centred = FO_HALF / (fo50 - c);
  return { peak, foPeak, fo25, fo50, fo75, parker: FO_HALF / fo50, centred, corrected: centred * clarkTaylor((fo75 - c) / (fo25 - c)), rise };
}
