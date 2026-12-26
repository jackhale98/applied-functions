/* ==========================================================================
   Prolate spheroidal wave functions of order zero, and the discrete
   (Slepian, "DPSS") windows of signal analysis (DLMF chapter 30, §30.15)

     d/dx[(1 − x²) w′] + (λ + γ²(1 − x²)) w = 0 on −1 < x < 1       DLMF 30.2.1
   Psₙ(x, γ²) is its bounded solution, → Pₙ(x) as γ → 0, with
     ∫ Psₙ² dx = 2/(2n + 1)                                         DLMF 30.4.1
   Its eigen-property makes it useful: for σ·τ = γ,
     ∫_{−τ}^{τ} sin σ(t−s)/(π(t−s)) φₙ(s) ds = Λₙ φₙ(t)              DLMF 30.15.3
   and Λₙ is the share of the energy of the band-limited φₙ that falls inside
   |t| ≤ τ: no band-limited signal beats Λ₀.

   Method: Psₙ is expanded in Legendre polynomials (DLMF 30.8.1). With
   normalized polynomials the three-term relation 30.8.4 is a symmetric
   tridiagonal eigenproblem, solved by bisection (Sturm counts) and inverse
   iteration. Λₙ follows from the first expansion coefficient.
   The discrete window of N samples and half-bandwidth W (cycles/sample) is the
   top eigenvector of Slepian's tridiagonal matrix.
   ========================================================================== */
/** k-th eigenvalue (k = 0 smallest) and unit eigenvector of a symmetric tridiagonal matrix with diagonal d and off-diagonal e. */
export function tridiagonalEigen(d: ArrayLike<number>, e: ArrayLike<number>, k: number): { value: number; vector: Float64Array } {
  const n = d.length;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { const r = (i ? Math.abs(e[i - 1]) : 0) + (i < n - 1 ? Math.abs(e[i]) : 0); lo = Math.min(lo, d[i] - r); hi = Math.max(hi, d[i] + r); }
  const scale = Math.max(Math.abs(lo), Math.abs(hi), 1e-300), tiny = 1e-290 + 1e-20 * scale;
  const below = (x: number) => { let c = 0, q = d[0] - x; if (q < 0) c++; for (let i = 1; i < n; i++) { q = d[i] - x - (e[i - 1] * e[i - 1]) / (Math.abs(q) < tiny ? (q < 0 ? -tiny : tiny) : q); if (q < 0) c++; } return c; };
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (m <= lo || m >= hi) break; if (below(m) > k) hi = m; else lo = m; }
  const value = (lo + hi) / 2;
  // inverse iteration with partial pivoting
  let v = new Float64Array(n).fill(1).map((_, i) => 1 + 0.01 * ((i * 7919) % 13));
  const s = value + 4e-16 * scale;
  for (let it = 0; it < 4; it++) {
    const a = Float64Array.from({ length: n }, (_, i) => d[i] - s), b = new Float64Array(n), c = new Float64Array(n), r = v.slice();
    for (let i = 0; i < n - 1; i++) b[i] = e[i];
    for (let i = 0; i < n - 1; i++) {
      const sub = e[i];
      if (Math.abs(sub) > Math.abs(a[i])) {
        // swap rows i and i + 1
        const f = a[i] / sub, ai = sub, bi = a[i + 1], ci = b[i + 1];
        a[i + 1] = b[i] - f * bi; b[i + 1] = -f * ci; a[i] = ai; b[i] = bi; c[i] = ci;
        const t = r[i]; r[i] = r[i + 1]; r[i + 1] = t - f * r[i];
      } else {
        const p = Math.abs(a[i]) < tiny ? tiny : a[i], f = sub / p;
        a[i] = p; a[i + 1] -= f * b[i]; r[i + 1] -= f * r[i];
      }
    }
    if (Math.abs(a[n - 1]) < tiny) a[n - 1] = tiny;
    for (let i = n - 1; i >= 0; i--) r[i] = (r[i] - (i < n - 1 ? b[i] * r[i + 1] : 0) - (i < n - 2 ? c[i] * r[i + 2] : 0)) / a[i];
    let nrm = 0;
    for (const x of r) nrm = Math.max(nrm, Math.abs(x));
    let ss = 0;
    for (let i = 0; i < n; i++) { r[i] /= nrm; ss += r[i] * r[i]; }
    ss = Math.sqrt(ss);
    v = r.map((x) => x / ss);
  }
  return { value, vector: v };
}

export interface Prolate { n: number; gamma: number; lambda: number; Lambda: number; ps: (x: number) => number }
/** Psₙ(x, γ²) on |x| ≤ 1, its DLMF eigenvalue λₙ(γ²) and the concentration Λₙ. n ≤ 60, 0 ≤ γ ≤ 100. */
export function prolate(n: number, gamma: number): Prolate {
  const par = n % 2, K = Math.ceil(n / 2 + 0.8 * gamma + 26), g2 = gamma * gamma;
  const k = (i: number) => par + 2 * i;
  // −d/dx[(1−x²)w′] + γ²x²w = χw in normalized Legendre polynomials; χ = λ + γ²
  const d = Float64Array.from({ length: K }, (_, i) => { const q = k(i); return q * (q + 1) + (g2 * (2 * q * (q + 1) - 1)) / ((2 * q + 3) * (2 * q - 1)); });
  const e = Float64Array.from({ length: K - 1 }, (_, i) => { const q = k(i); return (g2 * (q + 1) * (q + 2)) / ((2 * q + 3) * Math.sqrt((2 * q + 1) * (2 * q + 5))); });
  const { value, vector } = tridiagonalEigen(d, e, (n - par) / 2);
  // sign: positive at x = 1, where every Legendre polynomial is 1
  let at1 = 0;
  for (let i = 0; i < K; i++) at1 += vector[i] * Math.sqrt(k(i) + 0.5);
  const sg = at1 < 0 ? -1 : 1, scale = sg * Math.sqrt(2 / (2 * n + 1));
  const unit = (x: number): [number, number] => {
    let p0 = 1, p1 = x, d0 = 0, d1 = 1, s = 0, t = 0;
    for (let q = 0, i = 0; i < K; q++) {
      if (q % 2 === par) { const c = vector[i++] * Math.sqrt(q + 0.5); s += c * p0; t += c * d0; }
      const p2 = ((2 * q + 3) * x * p1 - (q + 1) * p0) / (q + 2), d2 = d0 + (2 * q + 3) * p1;
      p0 = p1; p1 = p2; d0 = d1; d1 = d2;
    }
    return [s, t];
  };
  // ∫ e^{iγxt}ψ(t)dt = μψ(x) at x = 0 (even n), or its derivative there (odd n); Λ = γ|μ|²/2π
  const [v0, dv0] = unit(0), mu = par ? (gamma * Math.sqrt(2 / 3) * vector[0]) / dv0 : (Math.SQRT2 * vector[0]) / v0;
  return { n, gamma, lambda: value - g2, Lambda: Math.min(1, (gamma * mu * mu) / (2 * Math.PI)), ps: (x) => scale * unit(x)[0] };
}

/** Slepian's discrete window of N samples with half-bandwidth NW/N cycles per sample, k-th taper; largest sample 1 for k = 0. */
export function dpss(N: number, NW: number, k = 0): Float64Array {
  if (N === 1) return new Float64Array([1]);
  const W = NW / N, d = Float64Array.from({ length: N }, (_, i) => (((N - 1 - 2 * i) / 2) ** 2) * Math.cos(2 * Math.PI * W));
  const e = Float64Array.from({ length: N - 1 }, (_, i) => ((i + 1) * (N - 1 - i)) / 2);
  const v = tridiagonalEigen(d, e, N - 1 - k).vector;
  let s = 0; for (const x of v) s += x;
  if (k === 0) { const m = Math.max(...v.map(Math.abs)) * (s < 0 ? -1 : 1); return v.map((x) => x / m); }
  return s < 0 ? v.map((x) => -x) : v;
}
