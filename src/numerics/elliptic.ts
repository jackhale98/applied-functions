/* ==========================================================================
   Complete elliptic integrals of the first and second kind, modulus k.

     K(k) = ∫₀^{π/2} dθ / √(1 − k² sin²θ),  E(k) = ∫₀^{π/2} √(1 − k² sin²θ) dθ
                                                    DLMF 19.2.4, 19.2.5, 19.2.8
   Algorithm: arithmetic–geometric mean (DLMF 19.8.1) with a₀ = 1, g₀ = k′ = √(1 − k²):
     K = π / (2 M(1, k′))                                      DLMF 19.8.5
     E = K (a₀² − Σ_{n≥0} 2^{n−1} c_n²),  c₀ = k               DLMF 19.8.6
   c_{n+1} = (a_n − g_n)/2 is used instead of √(a² − g²) to avoid cancellation.
   Convergence is quadratic: correct digits roughly double each step.
   ========================================================================== */
export interface AgmStep { n: number; a: number; g: number; c: number }

export function agm(a0: number, g0: number, c0: number): { M: number; steps: AgmStep[] } {
  let a = a0, g = g0, c = c0;
  const steps: AgmStep[] = [{ n: 0, a, g, c }];
  // stop once c is below one ulp of a: further steps only trade the last bit (c² adds nothing to E)
  for (let n = 1; n < 40 && Math.abs(c) > Number.EPSILON * a; n++) {
    const an = (a + g) / 2, gn = Math.sqrt(a * g);
    c = (a - g) / 2;
    a = an; g = gn;
    steps.push({ n, a, g, c });
  }
  return { M: a, steps };
}

/** K(k) and E(k) for 0 ≤ k < 1, plus the AGM iterations used. K(1) = ∞, E(1) = 1. */
export function ellipticKE(k: number): { K: number; E: number; steps: AgmStep[] } {
  if (!(Math.abs(k) <= 1)) return { K: NaN, E: NaN, steps: [] };
  const kk = Math.abs(k);
  if (kk === 1) return { K: Infinity, E: 1, steps: [] };
  const kp = Math.sqrt((1 - kk) * (1 + kk)); // accurate k′ near k = 1
  const { M, steps } = agm(1, kp, kk);
  const K = Math.PI / (2 * M);
  let s = 0;
  for (const st of steps) s += 2 ** (st.n - 1) * st.c * st.c;
  return { K, E: K * (1 - s), steps };
}
export const ellipK = (k: number) => ellipticKE(k).K;
export const ellipE = (k: number) => ellipticKE(k).E;

/* ---------------- Magnetic field of a circular current loop ----------------
   Loop of radius a in the plane z = 0, current I; field at (ρ, z):
     α² = (a − ρ)² + z²,  β² = (a + ρ)² + z²,  k² = 1 − α²/β² = 4aρ/β²
     B_z = μ0 I /(2π β) · [K(k) + (a² − ρ² − z²)/α² · E(k)]
     B_ρ = μ0 I z /(2π ρ β) · [−K(k) + (a² + ρ² + z²)/α² · E(k)]
   On the axis B_z = μ0 I a² / (2(a² + z²)^{3/2}). Checked against direct
   Biot–Savart integration in elliptic.test.ts.                              */
export const MU0 = 4e-7 * Math.PI;

export function loopField(a: number, I: number, rho: number, z: number): { Bz: number; Br: number } {
  const r = Math.abs(rho);
  if (r < 1e-12 * a) return { Bz: (MU0 * I * a * a) / (2 * (a * a + z * z) ** 1.5), Br: 0 };
  const a2 = (a - r) ** 2 + z * z, b2 = (a + r) ** 2 + z * z, b = Math.sqrt(b2);
  const k = Math.sqrt(Math.max(0, 1 - a2 / b2));
  const { K, E } = ellipticKE(Math.min(k, 1 - 1e-16));
  const C = (MU0 * I) / (2 * Math.PI * b);
  const Bz = C * (K + ((a * a - r * r - z * z) / a2) * E);
  const Br = ((C * z) / r) * (-K + ((a * a + r * r + z * z) / a2) * E);
  return { Bz, Br: rho < 0 ? -Br : Br };
}

/** Coaxial set of loops at axial positions zs (same radius and current). */
export function coilField(a: number, I: number, zs: number[], rho: number, z: number): { Bz: number; Br: number } {
  let Bz = 0, Br = 0;
  for (const z0 of zs) { const f = loopField(a, I, rho, z - z0); Bz += f.Bz; Br += f.Br; }
  return { Bz, Br };
}

/* ---------------- Simple pendulum ----------------
   θ'' = −(g/L) sin θ, released from rest at θ0:
     T = 4 √(L/g) K(sin(θ0/2));  small-angle T0 = 2π √(L/g).                  */
export const pendulumPeriod = (theta0: number, L: number, g: number) => 4 * Math.sqrt(L / g) * ellipK(Math.sin(Math.abs(theta0) / 2));
export const smallAnglePeriod = (L: number, g: number) => 2 * Math.PI * Math.sqrt(L / g);

/** RK4 integration of the full pendulum from rest. */
export function simulatePendulum(theta0: number, L: number, g: number, tEnd: number, n: number) {
  const h = tEnd / n, t = new Float64Array(n + 1), th = new Float64Array(n + 1), w = new Float64Array(n + 1);
  let x = theta0, v = 0;
  th[0] = x;
  const f = (x_: number) => -(g / L) * Math.sin(x_);
  for (let i = 0; i < n; i++) {
    const k1x = v, k1v = f(x);
    const k2x = v + (h / 2) * k1v, k2v = f(x + (h / 2) * k1x);
    const k3x = v + (h / 2) * k2v, k3v = f(x + (h / 2) * k2x);
    const k4x = v + h * k3v, k4v = f(x + h * k3x);
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    t[i + 1] = (i + 1) * h; th[i + 1] = x; w[i + 1] = v;
  }
  return { t, theta: th, omega: w };
}
