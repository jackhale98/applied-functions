/* ==========================================================================
   Error functions for real arguments, and conduction into a thick body.

     erf x  = (2/√π) ∫₀ˣ e^{−t²} dt,  erfc x = 1 − erf x              DLMF 7.2.1, 7.2.2
     erfcx x = e^{x²} erfc x (scaled, so it neither underflows nor cancels)
     ierfc x = ∫ₓ^∞ erfc t dt = e^{−x²}/√π − x erfc x                DLMF 7.18.1, 7.18.2, 7.18.7 (n = 1)

   Algorithm (x ≥ 0; odd/even symmetry for x < 0):
     x ≤ X_SWITCH   power series with positive terms                  DLMF 7.6.2
                    erf x = (2/√π) e^{−x²} Σ 2ⁿ x^{2n+1} / (1·3···(2n+1))
     x > X_SWITCH   continued fraction for √π e^{x²} erfc x           DLMF 7.9.2
                    √π erfcx = 2x / (2x² + 1 − K),  K = 1·2/(2x² + 5 − 3·4/(2x² + 9 − …))
                    The tail K is evaluated on its own (modified Lentz), which also gives
                    ierfc without cancellation: √π e^{x²} ierfc x = (1 − K)/(2x² + 1 − K).
   ========================================================================== */

export const SQRTPI = Math.sqrt(Math.PI);

/** e^{−x²} with x² split exactly (Veltkamp): x² = hi² + 2·hi·lo + lo², the first two products exact. Rounding x² first
 *  would put a relative error of about x²·10⁻¹⁶ into the result (5 × 10⁻¹⁴ near x = 20). */
export function expMinusSq(x: number): number {
  const a = Math.abs(x);
  if (a < 1) return Math.exp(-a * a);
  const t = 134217729 * a, hi = t - (t - a), lo = a - hi;
  return Math.exp(-hi * hi) * Math.exp(-(2 * hi * lo + lo * lo));
}
/** Below this x the series is used; above it, the continued fraction. Measured against mpmath on a 0.01 grid, the
 *  series gives erfc (as 1 − erf) to 2e-15 below 1 and gets worse above; the fraction is below 1e-15 from 1 up and
 *  needs over 150 terms below 0.8 (erf.test.ts). */
export const X_SWITCH = 1;

export interface ErfResult { erf: number; erfc: number; erfcx: number; method: 'power series' | 'continued fraction' | 'limit'; terms: number }

/** Tail K of the continued fraction 7.9.2 for real z > 0, by the modified Lentz method. */
export function cfTail(z: number): { K: number; terms: number } {
  const tiny = 1e-300, z2 = 2 * z * z;
  // T = b2 − a3/(b3 − a4/(b4 − …)), b_n = 2z² + 4n − 3, a_{n+1} = (2n − 1)(2n); K = a2 / T = 2 / T
  let f = z2 + 5, C = f, D = 0, n = 2;
  for (; n < 20000; n++) {
    const a = -(2 * n - 1) * (2 * n), b = z2 + 4 * (n + 1) - 3; // numerator between b_n and b_{n+1}, then b_{n+1}
    D = b + a * D; if (D === 0) D = tiny; D = 1 / D;
    C = b + a / C; if (C === 0) C = tiny;
    const del = C * D; f *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return { K: 2 / f, terms: n };
}

/** Series DLMF 7.6.2 for x ≥ 0 (all terms positive). */
export function erfSeries(x: number): { erf: number; terms: number } {
  const x2 = x * x;
  let t = x, s = x, n = 0;
  for (; n < 500; n++) { t *= (2 * x2) / (2 * n + 3); s += t; if (t < 1e-17 * s) break; }
  return { erf: (2 / SQRTPI) * Math.exp(-x2) * s, terms: n + 2 };
}

/** erf, erfc and erfcx = e^{x²} erfc x for real x. */
export function erfAll(x: number): ErfResult {
  if (Number.isNaN(x)) return { erf: NaN, erfc: NaN, erfcx: NaN, method: 'power series', terms: 0 };
  if (x === Infinity) return { erf: 1, erfc: 0, erfcx: 0, method: 'limit', terms: 0 };
  if (x === -Infinity) return { erf: -1, erfc: 2, erfcx: Infinity, method: 'limit', terms: 0 };
  const a = Math.abs(x);
  let erf: number, erfc: number, erfcx: number, method: ErfResult['method'], terms: number;
  if (a <= X_SWITCH) {
    const s = erfSeries(a); erf = s.erf; erfc = 1 - erf; erfcx = Math.exp(a * a) * erfc; method = 'power series'; terms = s.terms;
  } else {
    const { K, terms: n } = cfTail(a);
    erfcx = (2 * a) / ((2 * a * a + 1 - K) * SQRTPI); erfc = erfcx * expMinusSq(a); erf = 1 - erfc; method = 'continued fraction'; terms = n;
  }
  if (x < 0) return { erf: -erf, erfc: 2 - erfc, erfcx: 2 * Math.exp(a * a) - erfcx, method, terms };
  return { erf, erfc, erfcx, method, terms };
}
export const erf = (x: number) => erfAll(x).erf;
export const erfc = (x: number) => erfAll(x).erfc;
export const erfcx = (x: number) => erfAll(x).erfcx;

/** ierfc x = ∫ₓ^∞ erfc t dt (x ≥ 0 accurate to full relative precision; x < 0 by ierfc(−x) = ierfc(x) + 2x... see below). */
export function ierfc(x: number): number {
  if (x === Infinity) return 0;
  if (x < 0) return ierfc(-x) - 2 * x; // ierfc(x) − ierfc(−x) = −2x, from d/dx ierfc = −erfc and erfc(−x) = 2 − erfc(x)
  if (x <= X_SWITCH) return expMinusSq(x) / SQRTPI - x * erfc(x);
  const { K } = cfTail(x);
  return (expMinusSq(x) / SQRTPI) * ((1 - K) / (2 * x * x + 1 - K));
}

/** Inverse of erfc on (0, 2), by Newton's method on log erfc (well conditioned in the tail). */
export function erfcInv(y: number): number {
  if (!(y > 0 && y < 2)) return y === 0 ? Infinity : y === 2 ? -Infinity : NaN;
  if (y > 1) return -erfcInv(2 - y);
  // start from the leading asymptotic term, refined
  let x = y > 0.5 ? (1 - y) * SQRTPI / 2 : Math.sqrt(Math.max(0.1, -Math.log(y * SQRTPI)));
  for (let i = 0; i < 60; i++) {
    const r = erfAll(x), g = Math.log(r.erfc) - Math.log(y); // d/dx log erfc = −2/(√π erfcx)
    const dx = g * (SQRTPI * r.erfcx) / 2;
    x += dx;
    if (Math.abs(dx) < 1e-15 * Math.max(1, Math.abs(x))) break;
  }
  return x;
}

/* ---------------- Conduction into a semi-infinite body ----------------
   Body at Ti fills x > 0; from t = 0 its surface x = 0 sees one of:
     temperature  surface held at Ts:   (T − Ti)/(Ts − Ti) = erfc η
     flux         heat flux q0 in:      T − Ti = (2 q0 √(αt)/k) ierfc η
     convection   fluid at Tf, coefficient h:
                  (T − Ti)/(Tf − Ti) = erfc η − e^{−η²} erfcx(η + β),  β = h√(αt)/k
   with η = x / (2√(αt)). The convection form is the usual
   erfc η − exp(hx/k + h²αt/k²) erfc(η + β) rewritten with erfcx so it cannot overflow.   */
export type SurfaceBC = 'temperature' | 'flux' | 'convection';
export interface Body { k: number; rho: number; cp: number; Ti: number }
export interface Surface { bc: SurfaceBC; Ts?: number; q0?: number; h?: number; Tf?: number }

export const alphaOf = (b: Body) => b.k / (b.rho * b.cp);
/** Thermal effusivity e = √(kρc): sets how strongly a surface resists a change in temperature. */
export const effusivity = (b: Body) => Math.sqrt(b.k * b.rho * b.cp);

export function temperatureSI(b: Body, s: Surface, x: number, t: number): number {
  if (t <= 0) return x > 0 ? b.Ti : surfaceStart(b, s);
  const a = alphaOf(b), r = Math.sqrt(a * t), eta = x / (2 * r);
  switch (s.bc) {
    case 'temperature': return b.Ti + (s.Ts! - b.Ti) * erfc(eta);
    case 'flux': return b.Ti + ((2 * s.q0! * r) / b.k) * ierfc(eta);
    case 'convection': { const beta = (s.h! * r) / b.k; return b.Ti + (s.Tf! - b.Ti) * (erfc(eta) - Math.exp(-eta * eta) * erfcx(eta + beta)); }
  }
}
const surfaceStart = (b: Body, s: Surface) => (s.bc === 'temperature' ? s.Ts! : b.Ti);

/** Heat flux into the surface, W/m² (positive into the body). */
export function surfaceFlux(b: Body, s: Surface, t: number): number {
  const a = alphaOf(b);
  switch (s.bc) {
    case 'temperature': return (b.k * (s.Ts! - b.Ti)) / Math.sqrt(Math.PI * a * t);
    case 'flux': return s.q0!;
    case 'convection': return s.h! * (s.Tf! - temperatureSI(b, s, 0, t));
  }
}

/** Heat taken in per unit surface area up to time t, J/m² (∫ flux dt). */
export function heatIn(b: Body, s: Surface, t: number): number {
  const a = alphaOf(b);
  switch (s.bc) {
    case 'temperature': return 2 * b.k * (s.Ts! - b.Ti) * Math.sqrt(t / (Math.PI * a));
    case 'flux': return s.q0! * t;
    case 'convection': {
      // ∫₀ᵗ h(Tf − Ts) dt with Ts − Ti = (Tf − Ti)(1 − erfcx β): closed form in β
      // h ∫ erfcx(β(τ)) dτ, β = h√(ατ)/k  ⇒  = (Tf − Ti) k²/(hα) · [erfcx β + 2β/√π − 1]
      const beta = (s.h! * Math.sqrt(a * t)) / b.k;
      return (s.Tf! - b.Ti) * ((b.k * b.k) / (s.h! * a)) * (erfcx(beta) + (2 * beta) / SQRTPI - 1);
    }
  }
}

/** Depth at which the change from Ti is `frac` of the change at the surface (monotone profiles; bisection on η). */
export function penetrationDepth(b: Body, s: Surface, t: number, frac = 0.01): number {
  const r = Math.sqrt(alphaOf(b) * t), dT0 = temperatureSI(b, s, 0, t) - b.Ti;
  if (dT0 === 0) return 0;
  const g = (eta: number) => (temperatureSI(b, s, 2 * r * eta, t) - b.Ti) / dT0 - frac;
  let lo = 0, hi = 1;
  while (g(hi) > 0 && hi < 1e3) hi *= 2;
  for (let i = 0; i < 200 && hi - lo > 1e-14 * hi; i++) { const m = 0.5 * (lo + hi); if (g(m) > 0) lo = m; else hi = m; }
  return 2 * r * 0.5 * (lo + hi);
}

/** Interface temperature when two thick bodies at T1, T2 touch: Tc = (e1 T1 + e2 T2)/(e1 + e2), constant in time. */
export const contactTemperature = (b1: Body, b2: Body) => (effusivity(b1) * b1.Ti + effusivity(b2) * b2.Ti) / (effusivity(b1) + effusivity(b2));

/** Fo = αt/L² below which a wall of thickness L heated on one face (other face insulated) matches the
 *  semi-infinite answer to within 0.2 % of the temperature change everywhere (erf.test.ts). */
export const FO_THICK = 0.05;
