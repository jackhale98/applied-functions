/* ==========================================================================
   Sine and cosine integrals (DLMF chapter 6), real x ≥ 0

     Si(x) = ∫₀ˣ (sin t)/t dt                        DLMF 6.2.9
     Ci(x) = −∫ₓ^∞ (cos t)/t dt                      DLMF 6.2.11
     Cin(x) = ∫₀ˣ (1 − cos t)/t dt = γ + ln x − Ci   DLMF 6.2.12, 6.2.13

   Method: the power series (DLMF 6.6.5, 6.6.6) up to x = 4, where the terms
   cancel by less than two digits. Above that, the auxiliary functions f and g
   from g + if = e^{−ix}·(integral) = E₁(−ix)e^{−ix} (DLMF 6.5.7), with E₁ from
   its continued fraction (DLMF 6.9.1, even part) in complex arithmetic:
     Si = π/2 − f cos x − g sin x,  Ci = f sin x − g cos x   (6.2.19, 6.2.20)
   f and g do not oscillate, so nothing is lost at large x beyond the rounding
   of cos x and sin x themselves.
   ========================================================================== */
import { EULER_GAMMA } from './expint';

export const SERIES_MAX = 4;
export interface SiCi { Si: number; Ci: number; Cin: number; f: number; g: number; method: string }

/** f and g (DLMF 6.2.17, 6.2.18) from the continued fraction of e^z E₁(z) at z = ix; good for x ≥ 2. */
export function auxFG(x: number): { f: number; g: number; terms: number } {
  // e^z E₁(z) = 1/(z+1 − 1²/(z+3 − 2²/(z+5 − …))), z = ix; e^{ix}E₁(ix) = g − if
  let br = 1, bi = x, d = br * br + bi * bi;
  let dr = br / d, di = -bi / d, hr = dr, hi = di, cr = 1e300, ci = 0, n = 1;
  for (; n < 500; n++) {
    const a = -n * n;
    br += 2;
    let tr = br + a * dr, ti = bi + a * di; d = tr * tr + ti * ti; dr = tr / d; di = -ti / d;
    d = cr * cr + ci * ci; const pr = (a * cr) / d, pi = (-a * ci) / d; cr = br + pr; ci = bi + pi;
    tr = cr * dr - ci * di; ti = cr * di + ci * dr;
    const h = hr * tr - hi * ti; hi = hr * ti + hi * tr; hr = h;
    if (Math.abs(tr - 1) + Math.abs(ti) < 1e-16) break;
  }
  return { f: -hi, g: hr, terms: n };
}

export function siciInfo(x: number): SiCi {
  if (!(x >= 0)) return { Si: NaN, Ci: NaN, Cin: NaN, f: NaN, g: NaN, method: '' };
  if (x === 0) return { Si: 0, Ci: -Infinity, Cin: 0, f: Math.PI / 2, g: Infinity, method: 'limit' };
  if (x === Infinity) return { Si: Math.PI / 2, Ci: 0, Cin: Infinity, f: 0, g: 0, method: 'limit' };
  if (x <= SERIES_MAX) {
    let t = x, Si = x, u = 1, Cin = 0;
    for (let n = 1; n < 40; n++) {
      u = (u * x * x) / ((2 * n - 1) * (2 * n)); // x^{2n}/(2n)!
      const c = u / (2 * n);
      Cin += n % 2 ? c : -c;
      t = (u * x) / (2 * n + 1); // x^{2n+1}/(2n+1)!
      Si += (n % 2 ? -t : t) / (2 * n + 1);
      if (u < 1e-18 * Math.max(Cin, 1e-300)) break;
    }
    const Ci = EULER_GAMMA + Math.log(x) - Cin, s = Math.sin(x), c = Math.cos(x), si = Si - Math.PI / 2;
    return { Si, Ci, Cin, f: Ci * s - si * c, g: -Ci * c - si * s, method: 'power series' };
  }
  const { f, g } = auxFG(x), s = Math.sin(x), c = Math.cos(x);
  const Ci = f * s - g * c;
  return { Si: Math.PI / 2 - f * c - g * s, Ci, Cin: EULER_GAMMA + Math.log(x) - Ci, f, g, method: 'continued fraction for f and g' };
}
/** Si is odd. */
export const Si = (x: number): number => (x < 0 ? -siciInfo(-x).Si : siciInfo(x).Si);
export const Ci = (x: number): number => siciInfo(x).Ci;
export const Cin = (x: number): number => siciInfo(Math.abs(x)).Cin;
