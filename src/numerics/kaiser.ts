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

/**
 * The same A(ω) for many frequencies: folds the symmetric taps into a cosine sum and adds it with Clenshaw's recurrence,
 * so each frequency costs one cosine instead of one per tap. Rounding grows like (taps/sin ω)·10⁻¹⁶: ample for a plot or
 * for finding where the peaks are.
 */
export function amplitudeFast(h: Float64Array): (om: number) => number {
  const M = h.length - 1, odd = M % 2 === 1, K = odd ? (M + 1) / 2 : M / 2, c = new Float64Array(K + 1); // c[k] multiplies cos(kω), or cos((k − ½)ω) for odd M
  for (let k = 1; k <= K; k++) c[k] = 2 * h[K - k];
  if (!odd) c[0] = h[K];
  return (om) => {
    const x2 = 2 * Math.cos(om); let b1 = 0, b2 = 0;
    for (let k = K; k >= 1; k--) { const b = c[k] + x2 * b1 - b2; b2 = b1; b1 = b; }
    return odd ? Math.cos(om / 2) * (b1 - b2) : c[0] + 0.5 * x2 * b1 - b2;
  };
}

/** Largest |f| on [lo, hi]: a dense scan and golden-section refinement of the largest few samples with the cheap `scan`, then f itself at each peak found. */
function maxAbs(f: (x: number) => number, scan: (x: number) => number, lo: number, hi: number, pts: number): number {
  if (hi <= lo) return Math.abs(f(lo));
  const dx = (hi - lo) / pts, ys = new Float64Array(pts + 1), peaks: number[] = [];
  for (let i = 0; i <= pts; i++) ys[i] = Math.abs(scan(lo + dx * i));
  for (let i = 0; i <= pts; i++) if ((i === 0 || ys[i] >= ys[i - 1]) && (i === pts || ys[i] >= ys[i + 1])) peaks.push(i);
  const g = (Math.sqrt(5) - 1) / 2, s = (x: number) => Math.abs(scan(x));
  let best = 0;
  for (const i of peaks.sort((p, q) => ys[q] - ys[p]).slice(0, 6)) {
    let a = lo + dx * Math.max(0, i - 1), b = lo + dx * Math.min(pts, i + 1);
    let c = b - g * (b - a), d = a + g * (b - a), fc = s(c), fd = s(d);
    for (let k = 0; k < 30; k++) { if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = s(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = s(d); } }
    best = Math.max(best, Math.abs(f(lo + dx * i)), Math.abs(f((a + b) / 2)));
  }
  return best;
}

export interface Measured { passRipple: number; stopPeak: number; attenuation: number; passDb: number; meets: boolean }
/** Measured pass-band deviation max |A − 1| on [0, ω_p], stop-band peak max |A| on [ω_s, π], and the attenuation in dB. */
export function measure(d: Design): Measured {
  const pts = (width: number) => Math.max(400, Math.min(12000, Math.ceil((12 * d.M * width) / (2 * Math.PI)))); // 12 samples per side lobe (2π/M wide), then refined
  const fast = amplitudeFast(d.h);
  const passRipple = maxAbs((x) => amplitude(d.h, x) - 1, (x) => fast(x) - 1, 0, d.wp, pts(d.wp));
  const stopPeak = maxAbs((x) => amplitude(d.h, x), fast, d.ws, Math.PI, pts(Math.PI - d.ws));
  const attenuation = -20 * Math.log10(stopPeak);
  return { passRipple, stopPeak, attenuation, passDb: 20 * Math.log10(1 + passRipple), meets: attenuation >= d.A && passRipple <= 10 ** (-d.A / 20) };
}
