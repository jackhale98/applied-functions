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
/** Waist made by a thin lens at distance z beyond a waist w0: its radius and its distance behind the lens. */
export function refocus(w0: number, z: number, f: number, lam: number): { w0: number; zR: number; dist: number } {
  const zR = rayleigh(w0, lam), D = (z - f) ** 2 + zR * zR, w = (w0 * f) / Math.sqrt(D);
  return { w0: w, zR: rayleigh(w, lam), dist: f + (f * f * (z - f)) / D };
}
