/* ==========================================================================
   Vibrating circular membrane (drumhead, diaphragm) of radius a, fixed rim,
   tension T per unit length and mass σ per unit area.

     ∂²w/∂t² = c²∇²w,  c = √(T/σ)
     w = J_n(j_{n,m} r/a) cos nφ cos ω t,   ω_{nm} = c j_{n,m} / a

   j_{n,m} is the m-th positive zero of J_n (src/numerics/special.ts, checked
   against mpmath). Mode (n, m) has n nodal diameters and m − 1 nodal circles
   inside the rim. The frequencies are not integer multiples of the lowest.
   ========================================================================== */
import { besselJ, besselJZeros } from './special';

export interface Mode { n: number; m: number; j: number; ratio: number }

/** The lowest `count` modes, in order of frequency (n ≤ 10, m ≤ 6). */
export function modes(count = 12): Mode[] {
  const all: Mode[] = [];
  for (let n = 0; n <= 10; n++) besselJZeros(n, 6).forEach((j, i) => all.push({ n, m: i + 1, j, ratio: 0 }));
  all.sort((p, q) => p.j - q.j);
  const j01 = all[0].j;
  return all.slice(0, count).map((md) => ({ ...md, ratio: md.j / j01 }));
}

/** Frequency in Hz of a mode with zero j, for radius a (m), tension T (N/m) and areal density σ (kg/m²). */
export const frequency = (j: number, a: number, T: number, sigma: number) => (j / (2 * Math.PI * a)) * Math.sqrt(T / sigma);

/** Mode shape at (ρ = r/a, φ), with cos nφ; zero outside the rim. */
export const shape = (md: Mode, rho: number, phi: number) => (rho > 1 ? 0 : besselJ(md.n, md.j * rho) * Math.cos(md.n * phi));
