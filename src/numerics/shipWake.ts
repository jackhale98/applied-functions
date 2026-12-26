/* ==========================================================================
   The wave pattern behind a ship on deep water (Kelvin wake)

   Point source (DLMF 36.13.1, 36.13.2), φ from the line astern, ρ = gr/V²:
     z(φ, ρ) = ∫_{−π/2}^{π/2} cos(ρ cos(θ + φ)/cos²θ) dθ
   Its two stationary points θ± (36.13.4) are the transverse and the diverging
   waves; they merge at sin φ_c = 1/3, φ_c = 19.47°.

   A hull of finite length is represented by a Gaussian patch of pressure with
   total load G and spread b = L/4 moving at V. Linear deep-water theory gives,
   with X = gx/V², Y = gy/V², κ = gb/V² = 1/(4Fr²) and s = tan θ,
     ζ = −(gG/(πρV⁴)) J(X, Y),
     J = ∫ (1 + s²) e^{−½κ²(1+s²)²} sin(X√(1+s²) + Y s√(1+s²)) ds.
   The minus sign: the pressure pushes the water down as it passes, so the first
   half wave behind it is a trough.
   Every s is one wave train of wavenumber (1 + s²)g/V²; a patch cannot make
   waves much shorter than itself, which removes the large s and, for a fast
   boat, leaves the highest waves well inside 19.47°.
   ========================================================================== */
import { airy } from './airy';

export const G0 = 9.80665;
export const KELVIN_ANGLE = Math.asin(1 / 3);
export const froude = (V: number, L: number) => V / Math.sqrt(G0 * L);
/** Length of the transverse waves directly astern. */
export const transverseWavelength = (V: number) => (2 * Math.PI * V * V) / G0;
export const hullSpeed = (L: number) => Math.sqrt((G0 * L) / (2 * Math.PI));

/** Stationary points for |φ| ≤ φ_c (DLMF 36.13.4): transverse θ₊ and diverging θ₋. */
export function stationaryPoints(phi: number): [number, number] {
  const a = Math.asin(Math.min(1, 3 * Math.sin(phi)));
  return [(a - phi) / 2, (Math.PI - phi - a) / 2];
}
/** Uniform approximation DLMF 36.13.8, valid through the edge of the wake, for |φ| ≤ φ_c. */
export function kelvinUniform(rho: number, phi: number): number {
  if (Math.abs(phi) > KELVIN_ANGLE) return NaN;
  const p = Math.min(Math.max(Math.abs(phi), 1e-4), KELVIN_ANGLE * (1 - 1e-5)); // the second train has vanished at φ = 0, and the two meet at φ_c
  // f = +cos(θ + φ)/cos²θ, the negative of DLMF 36.13.3: z does not change, and the roots in 36.13.7 are then real
  const f = (t: number) => Math.cos(t + p) / Math.cos(t) ** 2;
  const f2 = (t: number) => f(t) * (1 - 2 * Math.tan(t) ** 2); // at a stationary point, where tan(θ + φ) = 2 tan θ
  const [tp, tm] = stationaryPoints(p), fp = f(tp), fm = f(tm);
  const D = (0.75 * (fm - fp)) ** (2 / 3), ft = (fp + fm) / 2;
  const a = 1 / Math.sqrt(Math.abs(f2(tp))), b = 1 / Math.sqrt(Math.abs(f2(tm)));
  const u = Math.sqrt(Math.sqrt(D) / 2) * (a + b), v = Math.sqrt(1 / (2 * Math.sqrt(D))) * (a - b);
  const A = airy(-(rho ** (2 / 3)) * D);
  return 2 * Math.PI * (rho ** (-1 / 3) * u * Math.cos(rho * ft) * A.ai + rho ** (-2 / 3) * v * Math.sin(rho * ft) * A.aip);
}

/** Amplitude of wave train s, without the common factor e^{−κ²/2}: for a slow ship that factor alone would underflow. */
const amp = (s: number, k: number) => (1 + s * s) * Math.exp(-0.5 * k * k * s * s * (2 + s * s));
/** Nodes s for the trapezoidal rule: far enough for the amplitude to vanish, close enough to follow the phase at (X, Y). */
function nodes(k: number, X: number, Y: number): { h: number; n: number } {
  // the exponent ½κ²s²(2 + s²) is 37 at sMax, and the bell curve e^{−κ²s²} has at least two nodes to its width
  const sMax = Math.sqrt(Math.sqrt(1 + 74 / (k * k)) - 1), rate = X + 2 * sMax * Y + 4;
  const h = Math.min(0.05, 2 / rate, 0.5 / k);
  return { h, n: Math.ceil(sMax / h) };
}
/** J(X, Y) at one point, divided by e^{−κ²/2}. */
function relativeHeight(X: number, Y: number, k: number): number {
  if (X <= 0) return 0; // waves only astern (the small disturbance beside and ahead of the hull is left out)
  const { h, n } = nodes(k, X, Math.abs(Y));
  let sum = 0.5 * amp(0, k) * Math.sin(X);
  for (let i = 1; i <= n; i++) { const s = i * h, c = Math.sqrt(1 + s * s); sum += amp(s, k) * Math.sin(X * c) * Math.cos(Y * s * c); }
  return 2 * h * sum;
}
/** J(X, Y) at one point. A positive J is a trough. */
export const wakeHeight = (X: number, Y: number, k: number): number => Math.exp(-0.5 * k * k) * relativeHeight(X, Y, k);
/** Surface height behind the hull, positive upwards and in relative units (−J/e^{−κ²/2}), on a grid, rows Y[j], columns X[i]: the integrand separates into X- and Y-factors, so this is a matrix product. */
export function wakeGrid(Xs: number[], Ys: number[], k: number): Float64Array {
  const { h, n } = nodes(k, Math.max(...Xs, 0), Math.max(...Ys.map(Math.abs)));
  const out = new Float64Array(Xs.length * Ys.length), sx = new Float64Array(Xs.length * (n + 1)), cy = new Float64Array(n + 1);
  for (let i = 0; i < Xs.length; i++) if (Xs[i] > 0) for (let q = 0; q <= n; q++) { const s = q * h; sx[i * (n + 1) + q] = (q ? 2 : 1) * h * amp(s, k) * Math.sin(Xs[i] * Math.sqrt(1 + s * s)); }
  for (let j = 0; j < Ys.length; j++) {
    for (let q = 0; q <= n; q++) { const s = q * h; cy[q] = Math.cos(Ys[j] * s * Math.sqrt(1 + s * s)); }
    for (let i = 0; i < Xs.length; i++) { let t = 0; const o = i * (n + 1); if (Xs[i] > 0) for (let q = 0; q <= n; q++) t -= sx[o + q] * cy[q]; out[j * Xs.length + i] = t; }
  }
  return out;
}
/** Relative height of the waves (largest |J|/e^{−κ²/2} over about one and a half wavelengths of distance) against the angle from the line astern, at radius R. */
export function waveHeightByAngle(k: number, R: number, angles: number[]): number[] {
  return angles.map((a) => {
    let m = 0;
    const M = 36, L = 3 * Math.PI;
    for (let i = 0; i < M; i++) { const r = R + (L * i) / M; m = Math.max(m, Math.abs(relativeHeight(r * Math.cos(a), r * Math.sin(a), k))); }
    return m;
  });
}
