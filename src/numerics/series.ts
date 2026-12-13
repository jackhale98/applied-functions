/** Partial sums of the square-wave Fourier series (4/π) Σ_{k<n} sin((2k+1)x)/(2k+1), DLMF 6.16.1–6.16.2 scaled to ±1. */
export function squareWavePartial(x: number, n: number): number {
  let s = 0;
  for (let k = 0; k < n; k++) s += Math.sin((2 * k + 1) * x) / (2 * k + 1);
  return (4 / Math.PI) * s;
}

/** Peak of the n-term partial sum on (0, π/2], found on a fine grid near the jump then refined. */
export function squareWavePeak(n: number): { x: number; value: number } {
  let best = { x: 0, value: -Infinity };
  const xs = Math.PI / (2 * n);
  for (let i = 1; i <= 400; i++) {
    const x = (i / 200) * xs; // search up to 2× the predicted location π/(2n)
    const v = squareWavePartial(x, n);
    if (v > best.value) best = { x, value: v };
  }
  return best;
}

/** Limit of the peak as n → ∞: (2/π) Si(π) ≈ 1.178979744472167. */
export const GIBBS_LIMIT = 1.178979744472167;
