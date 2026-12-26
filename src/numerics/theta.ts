/* ==========================================================================
   Jacobi theta functions of real argument (DLMF chapter 20)

     θ₁(z, q) = 2 Σ_{n≥0} (−1)ⁿ q^{(n+½)²} sin((2n+1)z)      DLMF 20.2.1
     θ₂(z, q) = 2 Σ_{n≥0} q^{(n+½)²} cos((2n+1)z)            DLMF 20.2.2
     θ₃(z, q) = 1 + 2 Σ_{n≥1} q^{n²} cos(2nz)                DLMF 20.2.3
     θ₄(z, q) = 1 + 2 Σ_{n≥1} (−1)ⁿ q^{n²} cos(2nz)          DLMF 20.2.4

   The nome is held as q = e^{−πs} (τ = is), because the engineering problems
   give s directly (time) and q → 1 is exactly where forming q loses digits.

   Method: s ≥ 1 sums the series above (q ≤ e^{−π} = 0.043, so five terms are
   enough). For s < 1 Jacobi's transformation (DLMF 20.7.30–33) turns each
   function into a row of Gaussians, one per image:
     θ₃(z) = s^{−½} Σ_n        exp(−(z + nπ)²/(πs))           (DLMF 20.13.4)
     θ₂(z) = s^{−½} Σ_n (−1)ⁿ  exp(−(z + nπ)²/(πs))           (DLMF 20.13.5)
     θ₄(z) = θ₃(z + π/2),  θ₁(z) = θ₂(z − π/2)
   Neighbouring Gaussians differ by at least a factor e^{−π/s·…}, so a few
   are enough, and θ₃, θ₄ are sums of positive terms: tiny values keep their
   relative accuracy, which the q-series loses completely.
   ========================================================================== */
export type ThetaIndex = 1 | 2 | 3 | 4;

/** s such that q = e^{−πs}. */
export const sOfNome = (q: number) => -Math.log(q) / Math.PI;
export const nomeOfS = (s: number) => Math.exp(-Math.PI * s);

export interface ThetaResult { value: number; terms: number; method: 'series in q' | 'images' }

/** The defining series, whatever s is (used to show how many terms it needs). `tol` is the absolute size at which it stops. */
export function thetaSeries(j: ThetaIndex, z: number, s: number, tol = 1e-17, maxTerms = 2000): ThetaResult {
  const odd = j === 1 || j === 2;
  let sum = odd ? 0 : 1, terms = odd ? 0 : 1;
  for (let n = odd ? 0 : 1; n < maxTerms; n++) {
    const m = odd ? n + 0.5 : n, w = 2 * Math.exp(-Math.PI * s * m * m);
    const sg = (j === 1 || j === 4) && n % 2 ? -1 : 1;
    sum += sg * w * (j === 1 ? Math.sin(2 * m * z) : Math.cos(2 * m * z));
    terms++;
    if (w < tol) break;
  }
  return { value: sum, terms, method: 'series in q' };
}

/** Σ over images of (−1)^{n·alt} exp(−(z + nπ)²/(πs))/√s. */
export function thetaImages(z: number, s: number, alt: boolean): { value: number; terms: number } {
  // reduce z to [−π/2, π/2]; for the alternating sum each shift by π changes the sign
  const k = Math.round(z / Math.PI), r = z - k * Math.PI, flip = alt && Math.abs(k) % 2 ? -1 : 1;
  const e = (n: number) => Math.exp(-((r + n * Math.PI) ** 2) / (Math.PI * s));
  let sum = e(0), terms = 1;
  for (let n = 1; n < 200; n++) {
    const t = e(n) + e(-n);
    sum += alt && n % 2 ? -t : t;
    terms += 2;
    if (t < 1e-18 * Math.abs(sum) || t === 0) break;
  }
  return { value: (flip * sum) / Math.sqrt(s), terms };
}

export function thetaInfo(j: ThetaIndex, z: number, s: number): ThetaResult {
  if (!(s > 0)) return { value: NaN, terms: 0, method: 'images' };
  if (s >= 1) return thetaSeries(j, z, s);
  const alt = j === 1 || j === 2, shift = j === 4 ? Math.PI / 2 : j === 1 ? -Math.PI / 2 : 0;
  // θ₁ is odd: at z = 0 the two nearest images cancel exactly
  if (j === 1 && z === 0) return { value: 0, terms: 1, method: 'images' };
  return { ...thetaImages(z + shift, s, alt), method: 'images' };
}
/** θ_j(z, q) with q = e^{−πs}, s > 0. */
export const theta = (j: ThetaIndex, z: number, s: number): number => thetaInfo(j, z, s).value;
/** θ_j(z, q) for a nome 0 < q < 1. */
export const thetaQ = (j: ThetaIndex, z: number, q: number): number => theta(j, z, sOfNome(q));
