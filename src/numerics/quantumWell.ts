/* ==========================================================================
   A particle on a hard floor in a uniform force F (a "triangular" well):
   V(z) = F z for z > 0, an impenetrable wall at z = 0.

   Schrödinger's equation −(ħ²/2m)ψ'' + F z ψ = E ψ becomes Airy's equation
   (DLMF 9.2.1) in the variable z/l − E/(F l), with the length and energy scales
       l = (ħ²/(2mF))^{1/3},   E₀ = F l = (ħ²F²/(2m))^{1/3}.
   The solution that decays upwards is Ai; ψ(0) = 0 puts a zero of Ai at the
   floor, so with a_k the zeros of Ai (DLMF 9.9.6):
       E_k = −a_k E₀,   ψ_k(z) = Ai(z/l + a_k) / (√l |Ai′(a_k)|),
   normalised because ∫_{a_k}^∞ Ai² = Ai′(a_k)² (from DLMF 9.11.5). A classical particle of
   energy E_k reaches z_k = −a_k l; the mean height is ⟨z⟩ = (2/3)z_k (virial
   theorem for a linear potential).

   Two real cases:
     · a neutron above a mirror in Earth's gravity (F = m g): l = 5.87 µm,
       E₁ = 1.41 peV (Nesvizhevsky et al., Nature 415 (2002) 297).
     · an electron in a silicon MOSFET's inversion layer (F = eℰ, effective
       mass m_z): subband energies of tens to hundreds of meV within a nm or two.
   ========================================================================== */
import { airyInfo, airyZero } from './airy';

export const HBAR = 1.054571817e-34; // J s (exact, SI 2019)
export const ME = 9.1093837015e-31; // kg (CODATA 2018)
export const MN = 1.67492749804e-27; // kg (CODATA 2018)
export const QE = 1.602176634e-19; // C (exact)
export const G0 = 9.80665; // m/s² (standard gravity)

/** Length and energy scales for mass m (kg) in force F (N). */
export function scales(m: number, F: number) {
  const l = Math.cbrt((HBAR * HBAR) / (2 * m * F));
  return { l, E0: F * l };
}

export interface Level { k: number; a: number; E: number; zTurn: number; zMean: number; norm: number }
/** The first `count` levels: energy (J), classical turning height and mean height (m), and the normalising factor 1/(√l |Ai′(a_k)|). */
export function levels(m: number, F: number, count: number): Level[] {
  const { l, E0 } = scales(m, F);
  return Array.from({ length: count }, (_, i) => {
    const a = airyZero(i + 1).x, aip = airyInfo(a).aip;
    return { k: i + 1, a, E: -a * E0, zTurn: -a * l, zMean: (-2 / 3) * a * l, norm: 1 / (Math.sqrt(l) * Math.abs(aip)) };
  });
}
/** ψ_k(z) for a level from `levels`. */
export const psi = (lv: Level, l: number, z: number) => (z < 0 ? 0 : lv.norm * airyInfo(z / l + lv.a).ai);

/**
 * Independent check: lowest eigenvalues of −u'' + ζu = εu on 0 < ζ < Z (u(0) = u(Z) = 0), dimensionless (ζ = z/l, ε = E/E₀),
 * by second-order finite differences and Sturm-sequence bisection on the tridiagonal matrix.
 */
export function fdEigen(count: number, Z = 30, N = 6000): number[] {
  const h = Z / (N + 1), d = Array.from({ length: N }, (_, i) => 2 / (h * h) + (i + 1) * h), e = -1 / (h * h);
  const below = (x: number) => { let c = 0, q = d[0] - x; if (q < 0) c++; for (let i = 1; i < N; i++) { q = d[i] - x - (e * e) / (q === 0 ? 1e-300 : q); if (q < 0) c++; } return c; };
  return Array.from({ length: count }, (_, k) => {
    let lo = 0, hi = 50;
    for (let i = 0; i < 80; i++) { const m = 0.5 * (lo + hi); if (below(m) > k) hi = m; else lo = m; }
    return 0.5 * (lo + hi);
  });
}

/* ---- presets ---- */
export const neutronScales = () => scales(MN, MN * G0);
/** Silicon (100) inversion layer in a field ℰ (V/m): the two-fold "unprimed" valleys (m_z = 0.916 m₀) and the four-fold "primed" ones (m_z = 0.190 m₀). */
export const SI_ML = 0.916, SI_MT = 0.19;
export const siliconLevels = (field: number, count: number) => ({
  unprimed: levels(SI_ML * ME, QE * field, count),
  primed: levels(SI_MT * ME, QE * field, count),
});
