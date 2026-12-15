/* ==========================================================================
   Hertz contact between two curved elastic bodies (Johnson, Contact
   Mechanics, 1985, §3.4–3.5 and §4.2).

   Near the first point of contact the gap is h = A x² + B y² (B ≥ A), with
     A + B = ½(1/R₁′ + 1/R₁″ + 1/R₂′ + 1/R₂″)
     B − A = ½ √[(1/R₁′ − 1/R₁″)² + (1/R₂′ − 1/R₂″)² + 2(1/R₁′ − 1/R₁″)(1/R₂′ − 1/R₂″) cos 2α]
   (radii positive for convex surfaces, negative for concave ones; α is the
   angle between the principal planes of the two bodies). The contact is an
   ellipse with semi-axes a ≥ b (a along x) and pressure
     p = p₀ √(1 − x²/a² − y²/b²),   P = ⅔ π a b p₀.
   With e² = 1 − b²/a² and the complete elliptic integrals K(e), E(e)
   (DLMF 19.2.8), the elastic displacements give
     A = (p₀ b / E* a²)(K − E)/e²,   B = (p₀ b / E* a²)(E/(1 − e²) − K)/e²
   so the shape follows from   B/A = (E/(1 − e²) − K)/(K − E)
   and the size from           a³ = 3 P (K − E) / (2π E* A e²),
   with the contact modulus 1/E* = (1 − ν₁²)/E₁ + (1 − ν₂²)/E₂.
   The approach of distant points is δ = p₀ b K(e)/E*.

   (K − E)/e² and (E/(1 − e²) − K)/e² both cancel as e → 0 (a nearly
   circular contact), so they are summed from the Maclaurin series of K and
   E (DLMF 19.5.1, 19.5.2) for e² < 0.3, where every term is positive.
   K and E come from the AGM started from the complementary modulus b/a,
   which stays accurate for very long, thin contacts.

   Stresses on the axis under the centre: the pressure is integrated against
   Boussinesq's point-load solution (Johnson ch. 3) by Gauss–Legendre
   quadrature over the ellipse, with x = a sin u cos φ, y = b sin u sin φ so
   the square-root edge of the pressure becomes smooth. By symmetry the shear
   stresses on that axis vanish, so σx, σy, σz are the principal stresses.
   Checked against the closed forms on the axis of a circular contact and,
   as b/a → 0, of a line contact (Johnson ch. 3–4), and against mpmath.
   ========================================================================== */
import { gaussLegendre } from './legendre';

export interface Body { Rx: number; Ry: number; E: number; nu: number }

export const contactModulus = (E1: number, n1: number, E2: number, n2: number) => 1 / ((1 - n1 * n1) / E1 + (1 - n2 * n2) / E2);

/** A and B (B ≥ A) from the principal radii; Infinity is a flat direction. */
export function curvatureSums(b1: Body, b2: Body, alpha = 0): { A: number; B: number } {
  const k = (R: number) => (Number.isFinite(R) ? 1 / R : 0);
  const d1 = k(b1.Rx) - k(b1.Ry), d2 = k(b2.Rx) - k(b2.Ry);
  const sum = 0.5 * (k(b1.Rx) + k(b1.Ry) + k(b2.Rx) + k(b2.Ry));
  const diff = 0.5 * Math.sqrt(Math.max(0, d1 * d1 + d2 * d2 + 2 * d1 * d2 * Math.cos(2 * alpha)));
  return { A: 0.5 * (sum - diff), B: 0.5 * (sum + diff) };
}

/** K and E from the complementary modulus k′ = b/a by the AGM (DLMF 19.8.5, 19.8.6). */
export function ellipticKEc(kp: number): { K: number; E: number } {
  let a = 1, b = kp, c = Math.sqrt(Math.max(0, (1 - kp) * (1 + kp)));
  let sum = 0.5 * c * c, p2 = 0.5;
  for (let i = 0; i < 40 && Math.abs(c) > 1e-17 * a; i++) {
    const an = 0.5 * (a + b);
    c = 0.5 * (a - b); b = Math.sqrt(a * b); a = an;
    p2 *= 2;
    sum += p2 * c * c;
  }
  const K = Math.PI / (2 * a);
  return { K, E: K * (1 - sum) };
}

/** G1 = (K − E)/e² and G2 = (E/(1 − e²) − K)/e², without cancellation. */
export function shapeIntegrals(kp: number): { G1: number; G2: number; K: number; E: number } {
  const m = (1 - kp) * (1 + kp);
  const { K, E } = ellipticKEc(kp);
  if (m < 0.3) {
    // c_n = (½)_n / n!;  (K − E)/m = π/2 Σ_{n≥1} c_n² m^{n−1} 2n/(2n − 1)
    let cn = 1, G1 = 0, Ks = 1, mn = 1;
    for (let n = 1; n < 200; n++) {
      cn *= (n - 0.5) / n;
      const c2 = cn * cn;
      const t = (c2 * mn * 2 * n) / (2 * n - 1);
      G1 += t;
      mn *= m;
      Ks += c2 * mn;
      if (t < 1e-18 * G1) break;
    }
    G1 *= Math.PI / 2;
    const Kser = (Math.PI / 2) * Ks;
    return { G1, G2: (Kser - G1) / (1 - m), K, E };
  }
  // 1 − e² is (b/a)² exactly: forming it as 1 − m would cancel for long, thin contacts
  return { G1: (K - E) / m, G2: (E / (kp * kp) - K) / m, K, E };
}

/** b/a from the curvature ratio B/A ≥ 1 by bisection on ln(b/a). */
export function aspectFromRatio(ratio: number): number {
  if (!(ratio > 1 + 1e-15)) return 1;
  let lo = Math.log(1e-12), hi = 0;
  for (let i = 0; i < 200; i++) {
    const mid = 0.5 * (lo + hi), s = shapeIntegrals(Math.exp(mid));
    if (s.G2 / s.G1 > ratio) lo = mid; else hi = mid;
    if (hi - lo < 1e-15) break;
  }
  return Math.exp(0.5 * (lo + hi));
}

export interface PointContact { a: number; b: number; p0: number; pm: number; delta: number; Estar: number; A: number; B: number; kp: number; K: number; E: number; area: number }

/** Elliptical (or circular) Hertz contact under load P. Units: N, m, Pa. */
export function pointContact(b1: Body, b2: Body, P: number, alpha = 0): PointContact {
  const Estar = contactModulus(b1.E, b1.nu, b2.E, b2.nu);
  const { A, B } = curvatureSums(b1, b2, alpha);
  const kp = aspectFromRatio(B / A), s = shapeIntegrals(kp);
  const a = Math.cbrt((3 * P * s.G1) / (2 * Math.PI * Estar * A)), b = a * kp;
  const p0 = (3 * P) / (2 * Math.PI * a * b);
  return { a, b, p0, pm: P / (Math.PI * a * b), delta: (p0 * b * s.K) / Estar, Estar, A, B, kp, K: s.K, E: s.E, area: Math.PI * a * b };
}

export interface LineContact { b: number; p0: number; R: number; Estar: number }
/** Two parallel cylinders (or a cylinder on a flat) pressed together with load per unit length w (Johnson ch. 4). */
export function lineContact(R1: number, R2: number, E1: number, n1: number, E2: number, n2: number, w: number): LineContact {
  const R = 1 / ((Number.isFinite(R1) ? 1 / R1 : 0) + (Number.isFinite(R2) ? 1 / R2 : 0));
  const Estar = contactModulus(E1, n1, E2, n2);
  return { b: Math.sqrt((4 * w * R) / (Math.PI * Estar)), p0: Math.sqrt((w * Estar) / (Math.PI * R)), R, Estar };
}

export interface AxisStress { sx: number; sy: number; sz: number; tau: number; vm: number }
const derived = (sx: number, sy: number, sz: number): AxisStress => {
  const tau = 0.5 * (Math.max(sx, sy, sz) - Math.min(sx, sy, sz));
  const vm = Math.sqrt(0.5 * ((sx - sy) ** 2 + (sy - sz) ** 2 + (sz - sx) ** 2));
  return { sx, sy, sz, tau, vm };
};

/** Stresses on the axis below the centre of an elliptical contact (z ≥ 0 into the body), by quadrature of Boussinesq's solution. Tension positive. */
export function axisStressEllipse(a: number, b: number, p0: number, nu: number, z: number, n = 96): AxisStress {
  if (z <= 0) {
    // at the surface the quadrature is singular: σz = −p0 and, for the in-plane stresses at the centre,
    // σx = −p0[2ν + (1 − 2ν) b/(a + b)], σy = −p0[2ν + (1 − 2ν) a/(a + b)] (the z → 0 limit; it reduces to
    // −(1 + 2ν)p0/2 for a circle and to −2νp0, −p0 for a line contact)
    return derived(-p0 * (2 * nu + (1 - 2 * nu) * (b / (a + b))), -p0 * (2 * nu + (1 - 2 * nu) * (a / (a + b))), -p0);
  }
  // Near the surface the kernel is concentrated within a distance ~z of the centre, i.e. at u ~ z/a along the
  // long axis. The u-range is split geometrically from u ~ z/(4a) upwards so every scale gets its own Gauss rule.
  const g = gaussLegendre(n), gu = gaussLegendre(Math.max(16, n >> 2));
  const cuts = [0];
  for (let u = Math.min(z / (4 * a), Math.PI / 8); u < Math.PI / 2; u *= 3) cuts.push(u);
  cuts.push(Math.PI / 2);
  let sx = 0, sy = 0, sz = 0;
  for (let k = 0; k + 1 < cuts.length; k++) {
    const u0 = cuts[k], u1 = cuts[k + 1], hu = 0.5 * (u1 - u0);
    for (let i = 0; i < gu.x.length; i++) {
      const u = u0 + hu * (gu.x[i] + 1), su = Math.sin(u), cu = Math.cos(u), wu = hu * gu.w[i];
      for (let j = 0; j < n; j++) {
        const ph = (Math.PI / 4) * (g.x[j] + 1), wp = (Math.PI / 4) * g.w[j];
        const x = a * su * Math.cos(ph), y = b * su * Math.sin(ph);
        const F = p0 * a * b * su * cu * cu * wu * wp * 4;
        const rho2 = x * x + y * y, r = Math.sqrt(rho2 + z * z), r3 = r * r * r, r5 = r3 * r * r;
        const c2 = rho2 > 0 ? (x * x - y * y) / rho2 : 0, sx2 = rho2 > 0 ? (x * x) / rho2 : 0.5, sy2 = 1 - sx2;
        const k1 = (1 - 2 * nu) / (r * (r + z));
        sx += (F / (2 * Math.PI)) * (k1 * c2 + (1 - 2 * nu) * (z * sy2) / r3 - (3 * z * x * x) / r5);
        sy += (F / (2 * Math.PI)) * (-k1 * c2 + (1 - 2 * nu) * (z * sx2) / r3 - (3 * z * y * y) / r5);
        sz += (-3 * F * z * z * z) / (2 * Math.PI * r5);
      }
    }
  }
  return derived(sx, sy, sz);
}

/** Closed form on the axis of a circular contact (Johnson ch. 3). */
export function axisStressCircle(a: number, p0: number, nu: number, z: number): AxisStress {
  const zr = z / a, at = zr > 0 ? zr * Math.atan(1 / zr) : 0;
  const sr = -p0 * (1 + nu) * (1 - at) + (0.5 * p0) / (1 + zr * zr);
  return derived(sr, sr, -p0 / (1 + zr * zr));
}

/** Closed form below the centre of a line contact, plane strain (Johnson ch. 4; σy = ν(σx + σz)). */
export function axisStressLine(b: number, p0: number, nu: number, z: number): AxisStress {
  const q = Math.sqrt(b * b + z * z);
  const sx = -(p0 / b) * ((b * b + 2 * z * z) / q - 2 * z), sz = -(p0 * b) / q;
  return derived(sx, nu * (sx + sz), sz);
}

/** Depth and value of the largest shear stress (and von Mises) below the centre. */
export function maxBelow(f: (z: number) => AxisStress, scale: number): { zTau: number; tau: number; zVm: number; vm: number } {
  const golden = (g: (z: number) => number) => {
    // coarse scan, then golden-section refine
    let best = 0, bz = 0;
    for (let i = 1; i <= 60; i++) { const z = (i / 60) * 2.5 * scale, v = g(z); if (v > best) { best = v; bz = z; } }
    let lo = Math.max(1e-6 * scale, bz - (2.5 * scale) / 60), hi = bz + (2.5 * scale) / 60;
    const gr = (Math.sqrt(5) - 1) / 2;
    let c = hi - gr * (hi - lo), d = lo + gr * (hi - lo), fc = g(c), fd = g(d);
    for (let i = 0; i < 60; i++) {
      if (fc > fd) { hi = d; d = c; fd = fc; c = hi - gr * (hi - lo); fc = g(c); } else { lo = c; c = d; fc = fd; d = lo + gr * (hi - lo); fd = g(d); }
    }
    const z = 0.5 * (lo + hi);
    return { z, v: g(z) };
  };
  const t = golden((z) => f(z).tau), v = golden((z) => f(z).vm);
  return { zTau: t.z, tau: t.v, zVm: v.z, vm: v.v };
}
