/* ==========================================================================
   Earth's oblateness and the drift of a satellite's orbit.

   Earth's gravitational potential, expanded in Legendre polynomials of the
   sine of latitude φ (zonal harmonics), starts
       U = −(μ/r) [1 − J₂ (R/r)² P₂(sin φ) − …],   P₂(s) = (3s² − 1)/2,
   with J₂ = 1.0826267 × 10⁻³ the equatorial bulge. Averaged over an orbit,
   the bulge's torque turns the orbit plane about Earth's axis (nodal
   precession) and turns the ellipse within its plane (apsidal precession):
       dΩ/dt = −(3/2) n J₂ (R/p)² cos i,
       dω/dt = (3/4) n J₂ (R/p)² (5 cos² i − 1),
   n = √(μ/a³), p = a(1 − e²) (first order in J₂, secular rates).
   A Sun-synchronous orbit picks i so that dΩ/dt = 360° per tropical year,
   keeping the plane at a fixed angle to the Sun.
   ========================================================================== */

export const MU = 398600.4418; // km³/s², Earth (WGS 84)
export const RE = 6378.137; // km, equatorial radius (WGS 84)
export const J2 = 1.0826267e-3; // tide-free (IAG 1999)
export const YEAR = 365.2421897 * 86400; // tropical year, s
export const SUN_RATE = (2 * Math.PI) / YEAR; // rad/s, 0.98565°/day
export const DAY = 86400;

export const meanMotion = (a: number) => Math.sqrt(MU / (a * a * a));
const kFac = (a: number, e: number) => 1.5 * meanMotion(a) * J2 * (RE / (a * (1 - e * e))) ** 2;
/** Secular node drift dΩ/dt, rad/s (negative: westward for prograde orbits). */
export const nodalRate = (a: number, e: number, i: number) => -kFac(a, e) * Math.cos(i);
/** Secular perigee drift dω/dt, rad/s. */
export const apsidalRate = (a: number, e: number, i: number) => 0.5 * kFac(a, e) * (5 * Math.cos(i) ** 2 - 1);
/** Inclination (rad) for a Sun-synchronous orbit; NaN above the altitude where even a polar retrograde orbit cannot precess fast enough. */
export function sunSyncInclination(a: number, e = 0): number {
  const c = -SUN_RATE / kFac(a, e);
  return c >= -1 ? Math.acos(c) : NaN;
}
/** Largest semi-major axis (km) of a circular Sun-synchronous orbit (i = 180°). */
export function sunSyncMaxA(): number {
  let lo = RE, hi = 4 * RE;
  for (let k = 0; k < 200; k++) { const m = 0.5 * (lo + hi); if (kFac(m, 0) > SUN_RATE) lo = m; else hi = m; }
  return 0.5 * (lo + hi);
}
/** The critical inclination where the perigee stops turning: 5 cos² i = 1. */
export const CRITICAL_INCLINATION = Math.acos(1 / Math.sqrt(5));
export const period = (a: number) => (2 * Math.PI) / meanMotion(a);

/* ---- independent check: integrate the motion in the J₂ field directly ---- */
type V6 = [number, number, number, number, number, number];
/** Acceleration from −∇U with the J₂ term (z along Earth's axis), km/s². */
export function accelJ2(x: number, y: number, z: number): [number, number, number] {
  const r2 = x * x + y * y + z * z, r = Math.sqrt(r2), r3 = r2 * r, k = 1.5 * J2 * MU * RE * RE / (r2 * r3), zz = (5 * z * z) / r2;
  return [-MU * x / r3 + k * x * (zz - 1), -MU * y / r3 + k * y * (zz - 1), -MU * z / r3 + k * z * (zz - 3)];
}
/**
 * Propagate a circular orbit (osculating elements a, i, Ω₀ = 0) for `orbits` revolutions with RK4 (`steps` per orbit) and
 * return the node angle Ω(t) of the angular-momentum vector at the end, unwrapped, with the elapsed time.
 */
export function propagateNode(a: number, inc: number, orbits: number, steps = 400): { dOmega: number; t: number } {
  const v = Math.sqrt(MU / a), T = period(a), h = T / steps;
  let s: V6 = [a, 0, 0, 0, v * Math.cos(inc), v * Math.sin(inc)];
  const f = (u: V6): V6 => { const g = accelJ2(u[0], u[1], u[2]); return [u[3], u[4], u[5], g[0], g[1], g[2]]; };
  const add = (u: V6, k: V6, c: number): V6 => u.map((x, i) => x + c * k[i]) as V6;
  const node = (u: V6) => { const hx = u[1] * u[5] - u[2] * u[4], hy = u[2] * u[3] - u[0] * u[5]; return Math.atan2(hx, -hy); };
  let om = node(s), prev = om, total = 0;
  const N = Math.round(orbits * steps);
  for (let k = 0; k < N; k++) {
    const k1 = f(s), k2 = f(add(s, k1, h / 2)), k3 = f(add(s, k2, h / 2)), k4 = f(add(s, k3, h));
    s = s.map((x, i) => x + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])) as V6;
    om = node(s); let d = om - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; total += d; prev = om;
  }
  return { dOmega: total, t: N * h };
}
