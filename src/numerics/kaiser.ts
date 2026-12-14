/* ==========================================================================
   Low-pass FIR filter design with a Kaiser window.

   The ideal low-pass filter with cut-off ω_c (rad/sample) has the infinitely
   long impulse response sin(ω_c n)/(πn). Truncating it to M + 1 taps
   centred on α = M/2 and tapering the ends with the Kaiser window

     w[n] = I₀(β √(1 − ((n − α)/α)²)) / I₀(β),   0 ≤ n ≤ M

   gives a linear-phase filter. Kaiser's empirical formulas pick β and M from
   the required stop-band attenuation A = −20 log₁₀ δ (dB) and the transition
   width Δω = ω_s − ω_p (rad/sample):

     β = 0.1102 (A − 8.7)                          A > 50
         0.5842 (A − 21)^0.4 + 0.07886 (A − 21)    21 ≤ A ≤ 50
         0                                         A < 21
     M = (A − 8) / (2.285 Δω), rounded up.

   The window method gives (nearly) the same ripple δ in the pass band and the
   stop band. The formulas are fits, so the achieved response is measured
   here rather than assumed.
   I₀ comes from src/numerics/modbessel.ts, in scaled form so that large β
   cannot overflow.
   ========================================================================== */
import { besselIScaled } from './modbessel';

export function kaiserBeta(A: number): number {
  if (A > 50) return 0.1102 * (A - 8.7);
  if (A >= 21) return 0.5842 * (A - 21) ** 0.4 + 0.07886 * (A - 21);
  return 0;
}
/** Filter order M (taps = M + 1) from Kaiser's formula, rounded up. */
export const kaiserOrder = (A: number, dw: number) => Math.max(1, Math.ceil((A - 8) / (2.285 * dw)));

/** Kaiser window of M + 1 points. */
export function kaiserWindow(M: number, beta: number): Float64Array {
  const w = new Float64Array(M + 1), a = M / 2, d = besselIScaled(0, beta);
  for (let n = 0; n <= M; n++) {
    const r = a === 0 ? 0 : (n - a) / a, s = Math.sqrt(Math.max(0, 1 - r * r));
    w[n] = (besselIScaled(0, beta * s) / d) * Math.exp(beta * (s - 1)); // I₀(βs)/I₀(β) with both scaled by e^{−β·}
  }
  return w;
}

export interface Design { A: number; wp: number; ws: number; wc: number; beta: number; M: number; h: Float64Array; w: Float64Array }

/** Low-pass design from pass-band edge ω_p, stop-band edge ω_s (rad/sample) and attenuation A (dB). Optional overrides for M and β. */
export function designLowpass(wp: number, ws: number, A: number, over: { M?: number; beta?: number } = {}): Design {
  const beta = over.beta ?? kaiserBeta(A), M = over.M ?? kaiserOrder(A, ws - wp), wc = (wp + ws) / 2, a = M / 2;
  const w = kaiserWindow(M, beta), h = new Float64Array(M + 1);
  for (let n = 0; n <= M; n++) { const t = n - a; h[n] = (t === 0 ? wc / Math.PI : Math.sin(wc * t) / (Math.PI * t)) * w[n]; }
  return { A, wp, ws, wc, beta, M, h, w };
}

/** Real amplitude response A(ω) = Σ h[n] cos(ω(n − M/2)); |H(e^{iω})| = |A(ω)| for a symmetric filter. */
export function amplitude(h: Float64Array, om: number): number {
  const a = (h.length - 1) / 2;
  let s = 0; for (let n = 0; n < h.length; n++) s += h[n] * Math.cos(om * (n - a));
  return s;
}

/** Largest |f| on [lo, hi]: a dense scan, then golden-section refinement around the largest few samples. */
function maxAbs(f: (x: number) => number, lo: number, hi: number, pts: number): number {
  if (hi <= lo) return Math.abs(f(lo));
  const xs = Array.from({ length: pts + 1 }, (_, i) => lo + ((hi - lo) * i) / pts), ys = xs.map((x) => Math.abs(f(x)));
  let best = 0; for (const y of ys) if (y > best) best = y; // a loop: spreading a long array into Math.max overflows the stack
  const idx = ys.map((y, i) => [y, i]).sort((p, q) => q[0] - p[0]).slice(0, 6).map((p) => p[1]);
  const g = (Math.sqrt(5) - 1) / 2;
  for (const i of idx) {
    let a = xs[Math.max(0, i - 1)], b = xs[Math.min(pts, i + 1)];
    let c = b - g * (b - a), d = a + g * (b - a), fc = Math.abs(f(c)), fd = Math.abs(f(d));
    for (let k = 0; k < 40; k++) { if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = Math.abs(f(c)); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = Math.abs(f(d)); } }
    best = Math.max(best, fc, fd);
  }
  return best;
}

export interface Measured { passRipple: number; stopPeak: number; attenuation: number; passDb: number; meets: boolean }
/** Measured pass-band deviation max |A − 1| on [0, ω_p], stop-band peak max |A| on [ω_s, π], and the attenuation in dB. */
export function measure(d: Design): Measured {
  const pts = Math.max(400, Math.min(16 * d.M, 12000)); // at least ~12 samples per side lobe up to M = 2000, then refined
  const passRipple = maxAbs((x) => amplitude(d.h, x) - 1, 0, d.wp, pts);
  const stopPeak = maxAbs((x) => amplitude(d.h, x), d.ws, Math.PI, pts);
  const attenuation = -20 * Math.log10(stopPeak);
  return { passRipple, stopPeak, attenuation, passDb: 20 * Math.log10(1 + passRipple), meets: attenuation >= d.A && passRipple <= 10 ** (-d.A / 20) };
}
