/* ==========================================================================
   Fresnel integrals and clothoid (Euler-spiral) paths.

     C(x) = ∫₀ˣ cos(πt²/2) dt,   S(x) = ∫₀ˣ sin(πt²/2) dt          DLMF 7.2.7, 7.2.8
     C, S → 1/2 as x → ∞                                            DLMF 7.2.9
   Auxiliary functions (the distance and phase of the approach to ½ + ½i):
     f = (½ − S) cos(πx²/2) − (½ − C) sin(πx²/2)                    DLMF 7.2.10
     g = (½ − C) cos(πx²/2) + (½ − S) sin(πx²/2)                    DLMF 7.2.11
     C = ½ + f sin(πx²/2) − g cos(πx²/2),  S = ½ − f cos − g sin    DLMF 7.5.3, 7.5.4

   Algorithm (real x):
     |x| ≤ 1.5  power series DLMF 7.6.4, 7.6.6 (all terms from one recurrence).
     1.5 < |x| < 5  g + i f = ½(1 + i) e^{ζ²} erfc ζ, ζ = ½√π (1 − i) x  DLMF 7.5.7, 7.5.10
                      with √π e^{ζ²} erfc ζ from the continued fraction       DLMF 7.9.2
                      (valid for Re ζ > 0), evaluated by the modified Lentz method.
     |x| ≥ 5        f, g from their asymptotic series, summed to the       DLMF 7.12.4, 7.12.5
                      smallest term. (From the fraction, g ≪ f is the
                      difference of two nearly equal numbers and loses about
                      log10(πx²) digits; the series has no such cancellation.)
   The phase πx²/2 is reduced modulo 2π using an exact split of x², so C and S
   stay accurate for large x where x² itself has rounding error.

   The curve (C(t), S(t)) has unit speed, so t is arc length; its heading is
   πt²/2 and its curvature is πt: curvature grows in proportion to distance.
   That is the clothoid used for road, rail and robot transition curves.
   ========================================================================== */
import { gaussLegendre01 } from './quadrature';

/** Above this |x| the continued fraction is used; below it, the power series. The two agree best (below 1e-15)
 *  for 1.5 ≤ x ≤ 1.7 (fresnel.test.ts); the series loses digits beyond that and the fraction needs hundreds of terms below 0.6. */
export const X_SWITCH = 1.5;

export interface FresnelResult { C: number; S: number; f: number; g: number; method: 'power series' | 'continued fraction' | 'asymptotic series' | 'limit'; terms: number }

/** sin and cos of πx²/2 with x² split exactly (Veltkamp), so the phase is reduced without losing digits. */
export function sinCosHalfPiSq(x: number): { s: number; c: number } {
  const a = Math.abs(x);
  if (a < 1) { const p = (Math.PI / 2) * a * a; return { s: Math.sin(p), c: Math.cos(p) }; }
  const t = 134217729 * a, hi = t - (t - a), lo = a - hi; // a = hi + lo, hi has ≤ 26 bits
  // x² = hi² + 2·hi·lo + lo²; the first two products are exact in double precision.
  let r = ((hi * hi) % 4) + ((2 * hi * lo) % 4) + lo * lo;
  r %= 4; // πx²/2 has period 2π ⇔ x² has period 4
  const p = (Math.PI / 2) * r;
  return { s: Math.sin(p), c: Math.cos(p) };
}

/** √π e^{z²} erfc z for Re z > 0 by DLMF 7.9.2 (even continued fraction), modified Lentz. Complex numbers as [re, im]. */
function erfcxCF(zr: number, zi: number): { re: number; im: number; terms: number } {
  const tiny = 1e-300;
  const z2r = 2 * (zr * zr - zi * zi), z2i = 4 * zr * zi; // 2z²
  // CF: 2z / (b1 − a2/(b2 − a3/(b3 − …))), b_n = 2z² + 4n − 3, a_{n+1} = (2n − 1)(2n)
  // Lentz on D = b1 + K(−a_{n+1} / b_{n+1})
  let fr = z2r + 1, fi = z2i; // f = b1
  if (fr === 0 && fi === 0) fr = tiny;
  let Cr = fr, Ci = fi, Dr = 0, Di = 0, n = 1;
  for (; n < 5000; n++) {
    const an = -(2 * n - 1) * (2 * n), br = z2r + 4 * (n + 1) - 3, bi = z2i;
    // D = 1 / (b + a D)
    let dr = br + an * Dr, di = bi + an * Di;
    if (dr === 0 && di === 0) dr = tiny;
    let m = dr * dr + di * di; Dr = dr / m; Di = -di / m;
    // C = b + a / C
    m = Cr * Cr + Ci * Ci;
    Cr = br + (an * Cr) / m; Ci = bi - (an * Ci) / m;
    if (Cr === 0 && Ci === 0) Cr = tiny;
    // f *= C D
    const delr = Cr * Dr - Ci * Di, deli = Cr * Di + Ci * Dr;
    const nfr = fr * delr - fi * deli, nfi = fr * deli + fi * delr; fr = nfr; fi = nfi;
    if (Math.abs(delr - 1) + Math.abs(deli) < 1e-16) break;
  }
  // result = 2z / f
  const m = fr * fr + fi * fi, nr = 2 * zr, ni = 2 * zi;
  return { re: (nr * fr + ni * fi) / m, im: (ni * fr - nr * fi) / m, terms: n };
}

/** Power series DLMF 7.6.4, 7.6.6 for a ≥ 0 (accurate for small a; loses digits as a grows). */
export function fresnelSeries(a: number): FresnelResult {
  const { s: sn, c: cs } = sinCosHalfPiSq(a);
  // t_k = (πx²/2)^k / k!;  C = x Σ_{k even} (−1)^{k/2} t_k/(2k+1),  S = x Σ_{k odd} (−1)^{(k−1)/2} t_k/(2k+1)
  const u = (Math.PI / 2) * a * a;
  let t = 1, C = 0, S = 0, k = 0;
  for (; k < 200; k++) {
    if (k > 0) t *= u / k;
    const term = t / (2 * k + 1), sign = (k >> 1) & 1 ? -1 : 1;
    if (k % 2 === 0) C += sign * term; else S += sign * term;
    if (k > 2 && term < 1e-17 * Math.max(Math.abs(C), Math.abs(S), 1e-300)) break;
  }
  C *= a; S *= a;
  const f = (0.5 - S) * cs - (0.5 - C) * sn, g = (0.5 - C) * cs + (0.5 - S) * sn;
  return { C, S, f, g, method: 'power series', terms: k + 1 };
}

/** Auxiliary functions from the erfc continued fraction, then C and S, for a > 0 (accurate for moderate and large a). */
export function fresnelCF(a: number): FresnelResult {
  const { s: sn, c: cs } = sinCosHalfPiSq(a);
  // ζ = ½√π(1 − i)a, Re ζ > 0
  const h = 0.5 * Math.sqrt(Math.PI) * a;
  const w = erfcxCF(h, -h); // √π e^{ζ²} erfc ζ
  // g + i f = ½(1 + i) · w/√π
  const sp = 1 / (2 * Math.sqrt(Math.PI));
  const g = sp * (w.re - w.im), f = sp * (w.re + w.im);
  const C = 0.5 + f * sn - g * cs, S = 0.5 - f * cs - g * sn;
  return { C, S, f, g, method: 'continued fraction', terms: w.terms };
}

/** Above this x the auxiliary functions come from their asymptotic series (no cancellation in g). */
export const X_ASYM = 5;

/** DLMF 7.12.4, 7.12.5 for real a ≥ X_ASYM: sums stopped at the smallest term (below 1e-17 relative there). */
export function fresnelAsym(a: number): FresnelResult {
  const { s: sn, c: cs } = sinCosHalfPiSq(a);
  const u = (Math.PI * a * a) / 2;
  // terms of Σ (−1)^m (½)_k / u^k: k = 2m for f, k = 2m + 1 for g
  let t = 1, F = 0, G = 0, k = 0, prev = Infinity;
  for (; k < 120; k++) {
    if (k > 0) t *= (0.5 + k - 1) / u;
    if (t > prev) break; // asymptotic: stop before the terms grow
    const sign = (k >> 1) & 1 ? -1 : 1;
    if (k % 2 === 0) F += sign * t; else G += sign * t;
    if (t < 1e-18 * F) break;
    prev = t;
  }
  const f = F / (Math.PI * a), g = G / (Math.PI * a);
  return { C: 0.5 + f * sn - g * cs, S: 0.5 - f * cs - g * sn, f, g, method: 'asymptotic series', terms: k + 1 };
}

/** Fresnel integrals C(x), S(x) (odd in x) and auxiliary functions f, g (evaluated at |x|). */
export function fresnel(x: number): FresnelResult {
  if (Number.isNaN(x)) return { C: NaN, S: NaN, f: NaN, g: NaN, method: 'power series', terms: 0 };
  const sgn = x < 0 ? -1 : 1, a = Math.abs(x);
  if (a === Infinity) return { C: sgn * 0.5, S: sgn * 0.5, f: 0, g: 0, method: 'limit', terms: 0 };
  const r = a <= X_SWITCH ? fresnelSeries(a) : a < X_ASYM ? fresnelCF(a) : fresnelAsym(a);
  return { ...r, C: sgn * r.C, S: sgn * r.S };
}
export const fresnelC = (x: number) => fresnel(x).C;
export const fresnelS = (x: number) => fresnel(x).S;

/** Leading terms of DLMF 7.12.2–7.12.3: f ≈ 1/(πx) − 3/(π³x⁵), g ≈ 1/(π²x³). */
export const fAsym = (x: number) => 1 / (Math.PI * x) - 3 / (Math.PI ** 3 * x ** 5);
export const gAsym = (x: number) => 1 / (Math.PI ** 2 * x ** 3);

/* ---------------- Clothoid segments ----------------
   A planar curve with heading θ(s) = θ0 + κ0 s + c s²/2 (curvature κ0 + c s,
   changing at the constant rate c) has displacement
     ∫₀ᴸ e^{iθ(s)} ds = (e^{iφ}/λ) [ (C(u1) − C(u0)) + i sgn(c) (S(u1) − S(u0)) ]
   with λ = √(|c|/π), u = λ (s + κ0/c), φ = θ0 − κ0²/(2c).
   When that form would cancel badly (curvature rate tiny relative to the
   curvature already present), Gauss–Legendre quadrature is used instead.   */
const GL = gaussLegendre01(24);
export interface SegEnd { dx: number; dy: number; theta: number; kappa: number; method: 'line/arc' | 'fresnel' | 'quadrature' }

export function clothoidSegment(theta0: number, kappa0: number, c: number, L: number): SegEnd {
  const theta = theta0 + kappa0 * L + 0.5 * c * L * L, kappa = kappa0 + c * L;
  if (c === 0) {
    const h = 0.5 * kappa0 * L, sinc = Math.abs(h) < 1e-8 ? 1 - (h * h) / 6 : Math.sin(h) / h, m = theta0 + h;
    return { dx: L * sinc * Math.cos(m), dy: L * sinc * Math.sin(m), theta, kappa, method: 'line/arc' };
  }
  const shift = kappa0 / c;
  if (Math.abs(shift) <= 4 * L) {
    const lam = Math.sqrt(Math.abs(c) / Math.PI), sg = c > 0 ? 1 : -1;
    const u0 = lam * shift, u1 = lam * (L + shift);
    const F0 = fresnel(u0), F1 = fresnel(u1);
    const dC = F1.C - F0.C, dS = sg * (F1.S - F0.S), phi = theta0 - (kappa0 * kappa0) / (2 * c);
    const cp = Math.cos(phi), sp = Math.sin(phi);
    return { dx: (cp * dC - sp * dS) / lam, dy: (sp * dC + cp * dS) / lam, theta, kappa, method: 'fresnel' };
  }
  // composite Gauss–Legendre: 8 panels × 24 points; the integrand is smooth and the turning is moderate here
  let dx = 0, dy = 0;
  const P = 8;
  for (let p = 0; p < P; p++) for (let i = 0; i < GL.x.length; i++) {
    const s = ((p + GL.x[i]) / P) * L, th = theta0 + kappa0 * s + 0.5 * c * s * s;
    dx += GL.w[i] * Math.cos(th); dy += GL.w[i] * Math.sin(th);
  }
  return { dx: (dx * L) / P, dy: (dy * L) / P, theta, kappa, method: 'quadrature' };
}

/* ---------------- Symmetric turn with clothoid transitions ----------------
   Straight → clothoid (curvature 0 → 1/R over Ls) → circular arc of radius R →
   clothoid (1/R → 0 over Ls) → straight. Total deflection Δ. Each transition
   turns τ = Ls/(2R), so the arc turns Δ − 2τ; Ls = RΔ leaves no arc at all.
   The path starts at the origin heading along +x and turns left.            */
export interface TurnSpec { R: number; Ls: number; delta: number }
export interface TurnPoint { s: number; x: number; y: number; theta: number; kappa: number }
export interface Turn {
  pts: TurnPoint[];
  /** length of the curved part (two transitions + arc) = RΔ + Ls */
  length: number;
  arcLength: number;
  /** spiral angle Ls/(2R) */
  tau: number;
  /** inward shift p of the arc relative to a plain arc tangent to the same straights, and q, the centre's offset along the entry tangent */
  p: number; q: number;
  /** tangent length from the start of the turn to the intersection of the straights */
  Ts: number;
  /** intersection point of the two straights (in path coordinates) */
  PI: [number, number];
  end: [number, number];
}

export function symmetricTurn({ R, Ls, delta }: TurnSpec, n = 240): Turn {
  Ls = Math.max(0, Math.min(Ls, R * delta));
  const tau = Ls / (2 * R), arcLen = R * delta - Ls, c = Ls > 0 ? 1 / (R * Ls) : 0;
  const pieces: { L: number; k0: number; c: number }[] = [
    { L: Ls, k0: 0, c },
    { L: arcLen, k0: 1 / R, c: 0 },
    { L: Ls, k0: 1 / R, c: -c },
  ];
  const total = 2 * Ls + arcLen;
  const pts: TurnPoint[] = [{ s: 0, x: 0, y: 0, theta: 0, kappa: 0 }];
  let x = 0, y = 0, th = 0, s0 = 0;
  for (const pc of pieces) {
    if (pc.L <= 0) continue;
    const m = Math.max(2, Math.ceil((n * pc.L) / total));
    for (let i = 1; i <= m; i++) {
      const l = (pc.L * i) / m, e = clothoidSegment(th, pc.k0, pc.c, l);
      pts.push({ s: s0 + l, x: x + e.dx, y: y + e.dy, theta: e.theta, kappa: e.kappa });
    }
    const e = clothoidSegment(th, pc.k0, pc.c, pc.L);
    x += e.dx; y += e.dy; th = e.theta; s0 += pc.L;
  }
  // Spiral offsets from the entry clothoid's end point (xs, ys):
  const e1 = Ls > 0 ? clothoidSegment(0, 0, c, Ls) : { dx: 0, dy: 0 };
  const p = e1.dy - R * (1 - Math.cos(tau)), q = e1.dx - R * Math.sin(tau);
  const Ts = (R + p) * Math.tan(delta / 2) + q;
  return { pts, length: total, arcLength: arcLen, tau, p, q, Ts, PI: [Ts, 0], end: [x, y] };
}

/** A plain circular arc of radius R between the same two straights (curvature jumps from 0 to 1/R). */
export function plainArcTurn(R: number, delta: number, PIx: number, n = 120): TurnPoint[] {
  const T = R * Math.tan(delta / 2), x0 = PIx - T;
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (delta * i) / n;
    return { s: R * a, x: x0 + R * Math.sin(a), y: R * (1 - Math.cos(a)), theta: a, kappa: 1 / R };
  });
}

/** Ride quantities at speed v (m/s) for a car-like robot with wheelbase W (m). */
export function turnDynamics(R: number, Ls: number, v: number, W: number) {
  const aLat = (v * v) / R;
  const jerk = Ls > 0 ? (v ** 3) / (R * Ls) : Infinity;       // da/dt = v³ dκ/ds
  const steer = Math.atan(W / R);                               // bicycle model: tan δ = W κ
  const steerRate = Ls > 0 ? (v * W) / (R * Ls) : Infinity;     // peak dδ/dt = v W κ' / (1 + (Wκ)²), largest at κ = 0
  return { aLat, jerk, steer, steerRate, transitionTime: Ls / v };
}

/** Shortest transition that keeps lateral jerk at or below jMax: Ls = v³/(R jMax). */
export const minTransition = (R: number, v: number, jMax: number) => (v ** 3) / (R * jMax);
