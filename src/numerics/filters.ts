/* ==========================================================================
   Analog low-pass filters: Butterworth and Chebyshev (type I).

   Squared magnitude, with ω normalised to the passband edge ω_p:
     Butterworth   |H|² = 1 / (1 + ε² ω^{2n})          (ε = 1: −3.01 dB at ω = 1)
     Chebyshev I   |H|² = 1 / (1 + ε² T_n(ω)²)        (ripple ε² = 10^{R/10} − 1)
   T_n swings between ±1 in the passband, so the gain ripples between 1 and
   1/√(1 + ε²); beyond ω = 1, T_n grows like cosh(n arccosh ω) — much faster
   than ωⁿ — which is why Chebyshev cuts off more steeply for the same order.

   Poles (left half-plane), θ_k = (2k − 1)π/(2n), k = 1 … n:
     Butterworth  s_k = −sin θ_k + i cos θ_k  (unit circle: −3 dB at ω = 1; callers rescale by butterworth3dB to lose r dB at ω_p)
     Chebyshev I  s_k = −sinh(a) sin θ_k + i cosh(a) cos θ_k,  a = asinh(1/ε)/n
   The transfer function is H(s) = K / Π(s − s_k), with K fixing the DC gain
   (1 for Butterworth and odd-order Chebyshev, 1/√(1 + ε²) for even order).

   Each complex pair is one second-order stage, s² + (ω₀/Q)s + ω₀², built here
   as a unity-gain Sallen–Key circuit; an odd order adds a first-order RC.
   ========================================================================== */
import { chebT } from './chebyshev';

export type Kind = 'butterworth' | 'chebyshev';
export interface Spec { kind: Kind; n: number; rippleDb: number }

export const rippleEps = (rDb: number) => Math.sqrt(10 ** (rDb / 10) - 1);

/** |H(jω)|² from the closed form, ω normalised to the passband edge. */
export function magSq(sp: Spec, w: number): number {
  if (sp.kind === 'butterworth') return 1 / (1 + w ** (2 * sp.n));
  const e = rippleEps(sp.rippleDb), t = chebT(sp.n, w);
  return 1 / (1 + e * e * t * t);
}
export const gainDb = (sp: Spec, w: number) => 10 * Math.log10(magSq(sp, w));

export interface Pole { re: number; im: number }
/** Left-half-plane poles for a passband edge at ω = 1 (Butterworth: the −3 dB point). */
export function poles(sp: Spec): Pole[] {
  const out: Pole[] = [];
  for (let k = 1; k <= sp.n; k++) {
    const th = ((2 * k - 1) * Math.PI) / (2 * sp.n);
    if (sp.kind === 'butterworth') out.push({ re: -Math.sin(th), im: Math.cos(th) });
    else { const a = Math.asinh(1 / rippleEps(sp.rippleDb)) / sp.n; out.push({ re: -Math.sinh(a) * Math.sin(th), im: Math.cosh(a) * Math.cos(th) }); }
  }
  return out;
}
/** DC gain of the realised filter. */
export const dcGain = (sp: Spec) => (sp.kind === 'chebyshev' && sp.n % 2 === 0 ? 1 / Math.sqrt(1 + rippleEps(sp.rippleDb) ** 2) : 1);

/** |H(jω)| evaluated from the poles (independent of the closed form). */
export function magFromPoles(sp: Spec, w: number): number {
  const ps = poles(sp);
  let num = 1, den = 1;
  for (const p of ps) { num *= Math.hypot(p.re, p.im); den *= Math.hypot(-p.re, w - p.im); }
  return (dcGain(sp) * num) / den;
}
/** Phase of H(jω) in radians, unwrapped (sum of pole angles). */
export function phase(sp: Spec, w: number): number {
  return poles(sp).reduce((s, p) => s - Math.atan2(w - p.im, -p.re), 0);
}

/** Second-order stages (ω₀, Q) from the conjugate pairs, plus the real pole of an odd order (Q = NaN). */
export function stages(sp: Spec): { w0: number; Q: number }[] {
  const ps = poles(sp).filter((p) => p.im >= -1e-12);
  return ps.map((p) => (Math.abs(p.im) < 1e-12 ? { w0: -p.re, Q: NaN } : { w0: Math.hypot(p.re, p.im), Q: Math.hypot(p.re, p.im) / (-2 * p.re) })).sort((a, b) => (Number.isNaN(a.Q) ? -1 : Number.isNaN(b.Q) ? 1 : a.Q - b.Q));
}

/** Minimum order meeting ≤ Ap dB loss up to ω_p and ≥ As dB attenuation from ω_s (ratio ws = ω_s/ω_p > 1). */
export function minOrder(kind: Kind, Ap: number, As: number, ws: number): number {
  const d = Math.sqrt((10 ** (As / 10) - 1) / (10 ** (Ap / 10) - 1));
  return Math.ceil(kind === 'butterworth' ? Math.log(d) / Math.log(ws) - 1e-12 : Math.acosh(d) / Math.acosh(ws) - 1e-12);
}
/** For a Butterworth filter specified by its passband loss Ap at ω_p, the −3 dB frequency relative to ω_p. */
export const butterworth3dB = (n: number, Ap: number) => (10 ** (Ap / 10) - 1) ** (-1 / (2 * n));

/** Unity-gain Sallen–Key with equal resistors R: C_f (feedback, to the output) = 2Q/(ω₀R), C_g (to ground) = 1/(2Qω₀R). */
export function sallenKey(w0: number, Q: number, R: number): { Cf: number; Cg: number } {
  return { Cf: (2 * Q) / (w0 * R), Cg: 1 / (2 * Q * w0 * R) };
}
/** ω₀ and Q of a unity-gain Sallen–Key stage from its parts (TI SBOA226 form: a₀ = 1/(R₁R₂C_fC_g), a₁ = 1/(R₁C_f) + 1/(R₂C_f)). */
export function sallenKeyResponse(R1: number, R2: number, Cf: number, Cg: number): { w0: number; Q: number } {
  const a0 = 1 / (R1 * R2 * Cf * Cg), a1 = 1 / (R1 * Cf) + 1 / (R2 * Cf), w0 = Math.sqrt(a0);
  return { w0, Q: w0 / a1 };
}

/** Step response by RK4 on the cascade of stages (each stage driven by the previous one's output), for time in units of 1/ω_p. */
export function stepResponse(sp: Spec, tEnd: number, N = 4000): { t: number[]; y: number[] } {
  const st = stages(sp), g = dcGain(sp), h = tEnd / N;
  const state = st.map(() => [0, 0]);
  const t: number[] = [0], y: number[] = [0];
  const deriv = (s: number[][], u0: number) => {
    let u = u0;
    return s.map((x, i) => {
      const { w0, Q } = st[i];
      if (Number.isNaN(Q)) { const d = [w0 * (u - x[0]), 0]; u = x[0]; return d; }
      const d = [x[1], w0 * w0 * (u - x[0]) - (w0 / Q) * x[1]]; u = x[0]; return d;
    });
  };
  for (let k = 0; k < N; k++) {
    const add = (s: number[][], d: number[][], c: number) => s.map((x, i) => [x[0] + c * d[i][0], x[1] + c * d[i][1]]);
    const k1 = deriv(state, 1), k2 = deriv(add(state, k1, h / 2), 1), k3 = deriv(add(state, k2, h / 2), 1), k4 = deriv(add(state, k3, h), 1);
    for (let i = 0; i < state.length; i++) for (let j = 0; j < 2; j++) state[i][j] += (h / 6) * (k1[i][j] + 2 * k2[i][j] + 2 * k3[i][j] + k4[i][j]);
    t.push((k + 1) * h); y.push(g * state[state.length - 1][0]);
  }
  return { t, y };
}
