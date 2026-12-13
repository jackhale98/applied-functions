/** Gauss–Legendre nodes and weights on [0, 1] (Newton iteration on P_n). */
export function gaussLegendre01(n: number): { x: Float64Array; w: Float64Array } {
  const x = new Float64Array(n), w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let pp = 0;
    for (let it = 0; it < 100; it++) {
      let p1 = 1, p2 = 0;
      for (let j = 1; j <= n; j++) {
        const p3 = p2; p2 = p1;
        p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j;
      }
      pp = (n * (z * p1 - p2)) / (z * z - 1);
      const dz = p1 / pp;
      z -= dz;
      if (Math.abs(dz) < 1e-15) break;
    }
    x[i] = 0.5 * (1 - z);
    w[i] = 1 / ((1 - z * z) * pp * pp);
  }
  return { x, w };
}

/** Integral of f over [0, 1] with an n-point Gauss–Legendre rule. */
export function integrate01(f: (t: number) => number, n = 64): number {
  const { x, w } = gaussLegendre01(n);
  let s = 0;
  for (let i = 0; i < n; i++) s += w[i] * f(x[i]);
  return s;
}
