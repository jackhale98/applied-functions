/* ==========================================================================
   Hermite–Gaussian laser beams

   Paraxial beam of wavelength λ and waist radius w₀ (1/e² radius of the
   fundamental mode), z_R = πw₀²/λ, w(z) = w₀√(1 + z²/z_R²):
     I_mn(x, y, z) = (2P/w²) ψₘ²(√2 x/w) ψₙ²(√2 y/w)
   The second-moment radius of mode m along x is w√(2m + 1), so M²ₓ = 2m + 1.
   A lens of focal length f fed with a collimated beam of fundamental radius
   w_L gives w₀ = w_L/√(1 + (πw_L²/λf)²) ≈ λf/(πw_L), a little before the focus.
   ========================================================================== */
import { hermitePsi } from './hermite';
import { gaussLegendre } from './legendre';
import { besselJ } from './special';

export const rayleigh = (w0: number, lam: number) => (Math.PI * w0 * w0) / lam;
export const beamRadius = (z: number, w0: number, zR: number) => w0 * Math.hypot(1, z / zR);
/** Waist made by a lens of focal length f from a collimated beam of radius wL at the lens, and its distance from the lens. */
export function focus(wL: number, f: number, lam: number): { w0: number; zR: number; dist: number } {
  const zL = rayleigh(wL, lam), r = zL / f, w0 = wL / Math.hypot(1, r);
  return { w0, zR: rayleigh(w0, lam), dist: f / (1 + 1 / (r * r)) };
}
/** Line density of mode m along x, normalized to unit area; x and w in the same unit. */
export const lineProfile = (m: number, x: number, w: number) => (Math.SQRT2 / w) * hermitePsi(m, (Math.SQRT2 * x) / w) ** 2;
/** Intensity of mode (m, n) for total power P. */
export const intensity = (m: number, n: number, x: number, y: number, w: number, P = 1) => P * lineProfile(m, x, w) * lineProfile(n, y, w);
/** Largest intensity in the cross-section for total power P. */
export function peakIntensity(m: number, n: number, w: number, P = 1): number {
  const top = (k: number) => { let best = 0; for (let i = 0; i <= 4000; i++) best = Math.max(best, lineProfile(k, (i / 4000) * w * Math.sqrt(2 * k + 2), w)); return best; };
  return P * top(m) * top(n);
}
/** Share of the power of mode (m, n) that passes a centred round hole of radius a. */
export function throughHole(m: number, n: number, a: number, w: number): number {
  if (m === 0 && n === 0) return -Math.expm1((-2 * a * a) / (w * w));
  const q = gaussLegendre(80);
  // cap the integration where nothing is left
  const A = Math.min(a, w * (Math.sqrt(2 * Math.max(m, n) + 2) + 4.5));
  let s = 0;
  for (let i = 0; i < 80; i++) {
    const r = ((q.x[i] + 1) / 2) * A;
    let t = 0;
    const N = 48;
    for (let k = 0; k < N; k++) { const th = ((k + 0.5) / N) * 2 * Math.PI; t += intensity(m, n, r * Math.cos(th), r * Math.sin(th), w); }
    s += (q.w[i] * A) / 2 * r * t * ((2 * Math.PI) / N);
  }
  return s;
}
/**
 * Spot of the fundamental mode, radius wL at a round lens of radius a that cuts it off, in the plane where it focuses, a distance s behind the lens:
 * E(r) = ∫₀ᵃ e^{−t²/wL²} J₀(2πrt/(λs)) t dt. `d` is the diameter where the brightness has fallen to 1/e² of its peak; `peak` is the peak intensity
 * for total power P in front of the lens.
 */
export function clippedFocus(wL: number, a: number, s: number, lam: number, P = 1): { d: number; peak: number } {
  const q = gaussLegendre(60), A = Math.min(a, 6 * wL), t = Array.from(q.x, (x) => ((x + 1) / 2) * A), g = t.map((v, i) => q.w[i] * v * Math.exp(-((v / wL) ** 2)));
  const E = (u: number) => g.reduce((sum, v, i) => sum + v * besselJ(0, (u * t[i]) / A), 0), E0 = E(0); // u = 2πrA/(λs)
  let lo = 0, hi = 0.25; while (E(hi) > E0 / Math.E) { lo = hi; hi += 0.25; }
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (E(m) > E0 / Math.E) lo = m; else hi = m; }
  return { d: ((lo + hi) / 2) * ((lam * s) / (Math.PI * A)), peak: (2 * P * Math.PI * wL * wL * Math.expm1(-((a / wL) ** 2)) ** 2) / (lam * s) ** 2 };
}
/** Waist made by a thin lens at distance z beyond a waist w0: its radius and its distance behind the lens. */
export function refocus(w0: number, z: number, f: number, lam: number): { w0: number; zR: number; dist: number } {
  const zR = rayleigh(w0, lam), D = (z - f) ** 2 + zR * zR, w = (w0 * f) / Math.sqrt(D);
  return { w0: w, zR: rayleigh(w, lam), dist: f + (f * f * (z - f)) / D };
}
