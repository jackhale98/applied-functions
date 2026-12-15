/* ==========================================================================
   Analog low-pass filters: Butterworth, Chebyshev (type I) and elliptic (Cauer).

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

   Elliptic (Cauer): equal ripple in the passband AND the stopband; for a given
   order, passband ripple and stopband attenuation, the narrowest transition. Design after S. J. Orfanidis,
   "Lecture Notes on Elliptic Filter Design" (2006), with ω_p = 1 and the
   selectivity k = ω_p/ω_s < 1:
     ε_p = √(10^{A_p/10} − 1);  the degree equation n K′/K = K₁′/K₁ fixes the
       discrimination k₁ = ε_p/ε_s; through nomes, q₁ = qⁿ (q = e^{−πK′/K});
     zeros  ±j/(k ζᵢ),  ζᵢ = cd(uᵢK, k),  uᵢ = (2i − 1)/n,  i = 1 … ⌊n/2⌋;
     poles  j cd((uᵢ − j v₀)K, k),  plus −sc(v₀K, k′) for odd n,
       v₀ = F(arctan(1/ε_p), k₁′) / (n K₁).
   The stopband attenuation achieved from ω_s on is A_s = 10 log₁₀(1 + ε_p²/k₁²).
   Each stage then has a pair of zeros on the jω axis (a notch at ω_z), so it
   needs a notch-capable biquad rather than a plain Sallen–Key low-pass.
   ========================================================================== */
import { chebT } from './chebyshev';
import { ellipticF, jacobi, jacobiComplex, modulusFromNome, quarterPeriods } from './jacobi';

export type Kind = 'butterworth' | 'chebyshev' | 'elliptic';
/** sel: selectivity ω_p/ω_s, used by the elliptic design only. */
export interface Spec { kind: Kind; n: number; rippleDb: number; sel?: number }

export const rippleEps = (rDb: number) => Math.sqrt(10 ** (rDb / 10) - 1);

/** |H(jω)|² from the closed form, ω normalised to the passband edge (elliptic: from its poles and zeros). */
export function magSq(sp: Spec, w: number): number {
  if (sp.kind === 'butterworth') return 1 / (1 + w ** (2 * sp.n));
  if (sp.kind === 'elliptic') return magFromPoles(sp, w) ** 2;
  const e = rippleEps(sp.rippleDb), t = chebT(sp.n, w);
  return 1 / (1 + e * e * t * t);
}
export const gainDb = (sp: Spec, w: number) => 10 * Math.log10(magSq(sp, w));

export interface Pole { re: number; im: number }

export interface EllipticDesign { poles: Pole[]; zeros: number[]; k: number; k1: number; As: number; v0: number }
const ellCache = new Map<string, EllipticDesign>();
/** Elliptic prototype for ω_p = 1: poles (all n), zero frequencies ω_z (one per conjugate pair), and the stopband attenuation reached. */
export function ellipticDesign(n: number, Ap: number, sel: number): EllipticDesign {
  const key = `${n}|${Ap}|${sel}`, hit = ellCache.get(key);
  if (hit) return hit;
  const k = sel, kp = Math.sqrt((1 - k) * (1 + k)), { K, Kp } = quarterPeriods(k, kp);
  const ep = rippleEps(Ap);
  const q1 = Math.exp((-Math.PI * Kp * n) / K); // q₁ = qⁿ
  const { k: k1, kp: k1p } = modulusFromNome(q1);
  const K1 = quarterPeriods(k1, k1p).K;
  const v0 = ellipticF(Math.atan(1 / ep), k1p) / (n * K1);
  const out: Pole[] = [], zeros: number[] = [];
  const L = Math.floor(n / 2);
  for (let i = 1; i <= L; i++) {
    const u = (2 * i - 1) / n;
    const r = jacobi(u * K, k, K, kp);
    zeros.push(1 / (k * (r.cn / r.dn)));
    // cd(x − j y) = cn/dn at the complex point; pole = j·cd
    const c = jacobiComplex(u * K, -v0 * K, k), den = c.dn.re * c.dn.re + c.dn.im * c.dn.im;
    const cd = { re: (c.cn.re * c.dn.re + c.cn.im * c.dn.im) / den, im: (c.cn.im * c.dn.re - c.cn.re * c.dn.im) / den };
    const p = { re: -cd.im, im: cd.re }; // j·cd
    out.push({ re: p.re, im: p.im }, { re: p.re, im: -p.im });
  }
  if (n % 2) { const r = jacobi(v0 * K, kp); out.push({ re: -r.sn / r.cn, im: 0 }); }
  const d: EllipticDesign = { poles: out, zeros, k, k1, As: 10 * Math.log10(1 + (ep * ep) / (k1 * k1)), v0 };
  ellCache.set(key, d);
  return d;
}

/** Left-half-plane poles for a passband edge at ω = 1 (Butterworth: the −3 dB point). */
export function poles(sp: Spec): Pole[] {
  if (sp.kind === 'elliptic') return ellipticDesign(sp.n, sp.rippleDb, sp.sel ?? 0.5).poles;
  const out: Pole[] = [];
  for (let k = 1; k <= sp.n; k++) {
    const th = ((2 * k - 1) * Math.PI) / (2 * sp.n);
    if (sp.kind === 'butterworth') out.push({ re: -Math.sin(th), im: Math.cos(th) });
    else { const a = Math.asinh(1 / rippleEps(sp.rippleDb)) / sp.n; out.push({ re: -Math.sinh(a) * Math.sin(th), im: Math.cosh(a) * Math.cos(th) }); }
  }
  return out;
}
/** DC gain of the realised filter. */
export const dcGain = (sp: Spec) => (sp.kind !== 'butterworth' && sp.n % 2 === 0 ? 1 / Math.sqrt(1 + rippleEps(sp.rippleDb) ** 2) : 1);

/** Zero frequencies ω_z (elliptic only; each is a conjugate pair ±jω_z). */
export const zeros = (sp: Spec): number[] => (sp.kind === 'elliptic' ? ellipticDesign(sp.n, sp.rippleDb, sp.sel ?? 0.5).zeros : []);

/** |H(jω)| evaluated from the poles and zeros (independent of the closed form), scaled to the DC gain. */
export function magFromPoles(sp: Spec, w: number): number {
  const ps = poles(sp);
  let num = 1, den = 1;
  for (const p of ps) { num *= Math.hypot(p.re, p.im); den *= Math.hypot(-p.re, w - p.im); }
  for (const z of zeros(sp)) num *= Math.abs(z * z - w * w) / (z * z);
  return (dcGain(sp) * num) / den;
}
/** Phase of H(jω) in radians, unwrapped (sum of pole angles). */
export function phase(sp: Spec, w: number): number {
  // each pair of zeros ±jω_z adds a phase jump of π as ω passes ω_z
  const zj = zeros(sp).reduce((s, z) => s + (w > z ? Math.PI : 0), 0);
  return poles(sp).reduce((s, p) => s - Math.atan2(w - p.im, -p.re), 0) + zj;
}

/** Second-order stages (ω₀, Q, and for elliptic the notch ω_z) from the conjugate pairs, plus the real pole of an odd order (Q = NaN). */
export function stages(sp: Spec): { w0: number; Q: number; wz?: number }[] {
  if (sp.kind === 'elliptic') {
    const d = ellipticDesign(sp.n, sp.rippleDb, sp.sel ?? 0.5), out: { w0: number; Q: number; wz?: number }[] = [];
    d.zeros.forEach((wz, i) => { const p = d.poles[2 * i], w0 = Math.hypot(p.re, p.im); out.push({ w0, Q: w0 / (-2 * p.re), wz }); });
    if (sp.n % 2) out.unshift({ w0: -d.poles[d.poles.length - 1].re, Q: NaN });
    return out.sort((a, b) => (Number.isNaN(a.Q) ? -1 : Number.isNaN(b.Q) ? 1 : a.Q - b.Q));
  }
  const ps = poles(sp).filter((p) => p.im >= -1e-12);
  return ps.map((p) => (Math.abs(p.im) < 1e-12 ? { w0: -p.re, Q: NaN } : { w0: Math.hypot(p.re, p.im), Q: Math.hypot(p.re, p.im) / (-2 * p.re) })).sort((a, b) => (Number.isNaN(a.Q) ? -1 : Number.isNaN(b.Q) ? 1 : a.Q - b.Q));
}

/** Minimum order meeting ≤ Ap dB loss up to ω_p and ≥ As dB attenuation from ω_s (ratio ws = ω_s/ω_p > 1). */
export function minOrder(kind: Kind, Ap: number, As: number, ws: number): number {
  const d = Math.sqrt((10 ** (As / 10) - 1) / (10 ** (Ap / 10) - 1));
  if (kind === 'elliptic') {
    // degree equation: n ≥ K(k) K′(k₁) / (K′(k) K(k₁)), k = 1/ws, k₁ = 1/d
    const a = quarterPeriods(1 / ws), b = quarterPeriods(1 / d);
    return Math.ceil((a.K * b.Kp) / (a.Kp * b.K) - 1e-9);
  }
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
  // each stage has unit DC gain: low-pass w0²/(s² + (w0/Q)s + w0²) or, with a notch, (w0²/wz²)(s² + wz²)/(…)
  const out = (x: number[], i: number, u: number) => {
    const { w0, Q, wz } = st[i];
    if (Number.isNaN(Q) || !wz) return x[0];
    const b2 = (w0 * w0) / (wz * wz);
    // with state x0 = low-pass output, x1 = its derivative: y = b2·u + (1 − b2)·x0 − b2 (w0/Q)/w0² … rewritten exactly:
    // H = b2 + (1 − b2)·LP(s) − b2 (w0/Q) s/w0² · LP(s)  →  y = b2 u + (1 − b2) x0 − (b2/(w0 Q)) x1
    return b2 * u + (1 - b2) * x[0] - (b2 / (w0 * Q)) * x[1];
  };
  const deriv = (s: number[][], u0: number) => {
    let u = u0;
    return s.map((x, i) => {
      const { w0, Q } = st[i];
      if (Number.isNaN(Q)) { const d = [w0 * (u - x[0]), 0]; u = out(x, i, u); return d; }
      const d = [x[1], w0 * w0 * (u - x[0]) - (w0 / Q) * x[1]]; u = out(x, i, u); return d;
    });
  };
  for (let k = 0; k < N; k++) {
    const add = (s: number[][], d: number[][], c: number) => s.map((x, i) => [x[0] + c * d[i][0], x[1] + c * d[i][1]]);
    const k1 = deriv(state, 1), k2 = deriv(add(state, k1, h / 2), 1), k3 = deriv(add(state, k2, h / 2), 1), k4 = deriv(add(state, k3, h), 1);
    for (let i = 0; i < state.length; i++) for (let j = 0; j < 2; j++) state[i][j] += (h / 6) * (k1[i][j] + 2 * k2[i][j] + 2 * k3[i][j] + k4[i][j]);
    let u = 1; for (let i = 0; i < state.length; i++) u = out(state[i], i, u);
    t.push((k + 1) * h); y.push(g * u);
  }
  return { t, y };
}
