/* ==========================================================================
   Mathieu's equation w'' + (a − 2q cos 2z) w = 0 (DLMF 28.2.1)
   --------------------------------------------------------------------------
   Characteristic values a_n(q), b_n(q): eigenvalues of the four symmetric
   tridiagonal matrices that the Fourier series of ce_n and se_n produce
   (DLMF §28.4), found by bisection on Sturm counts (robust, and every
   eigenvalue to full precision independently of the others). Eigenvectors by
   inverse iteration give the Fourier coefficients, normalised so that
   ∫₀^{2π} ce_n² dx = π (DLMF 28.2.30).
   For any (a, q), the Floquet discriminant w_I(π) = cos πν (DLMF 28.2.16)
   is integrated to z = π/2 only, using w_I(π) = 2 w_I(π/2) w_II′(π/2) − 1,
   which follows from the evenness of the coefficient and the Wronskian.
   ========================================================================== */

export type Family = 'a-even' | 'a-odd' | 'b-odd' | 'b-even';

interface Tri { d: Float64Array; e: Float64Array } // diagonal, off-diagonal (e[i] couples i and i+1)

function matrix(fam: Family, q: number, N: number): Tri {
  const d = new Float64Array(N), e = new Float64Array(N - 1);
  for (let m = 0; m < N; m++) {
    const k = fam === 'a-even' ? 2 * m : fam === 'b-even' ? 2 * m + 2 : 2 * m + 1;
    d[m] = k * k;
  }
  e.fill(q);
  if (fam === 'a-even') e[0] = Math.SQRT2 * q; // symmetrised with v₀ = √2 A₀
  if (fam === 'a-odd') d[0] += q;
  if (fam === 'b-odd') d[0] -= q;
  return { d, e };
}

/** Number of eigenvalues of T below x (Sturm count). */
function sturm({ d, e }: Tri, x: number): number {
  let c = 0, p = d[0] - x;
  if (p < 0) c++;
  for (let i = 1; i < d.length; i++) {
    const den = p === 0 ? 1e-300 : p;
    p = d[i] - x - (e[i - 1] * e[i - 1]) / den;
    if (p < 0) c++;
  }
  return c;
}

const size = (k: number, q: number) => Math.max(30, Math.ceil(k / 2) + 20 + Math.ceil(3 * Math.sqrt(Math.abs(q))));

/** The j-th eigenvalue (0-based, ascending) of family `fam` at q. */
function eig(fam: Family, q: number, j: number): number {
  const T = matrix(fam, q, size(2 * j + 2, q));
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < T.d.length; i++) { const r = (i > 0 ? Math.abs(T.e[i - 1]) : 0) + (i < T.e.length ? Math.abs(T.e[i]) : 0); lo = Math.min(lo, T.d[i] - r); hi = Math.max(hi, T.d[i] + r); }
  for (let it = 0; it < 200 && hi - lo > 2e-16 * Math.max(1, Math.abs(lo), Math.abs(hi)); it++) {
    const mid = 0.5 * (lo + hi);
    if (sturm(T, mid) > j) hi = mid; else lo = mid;
  }
  return 0.5 * (lo + hi);
}

/** a_n(q): even Mathieu functions ce_n (n ≥ 0). */
export function mathieuA(n: number, q: number): number {
  if (!(n >= 0) || !Number.isInteger(n)) return NaN;
  return n % 2 === 0 ? eig('a-even', q, n / 2) : eig('a-odd', q, (n - 1) / 2);
}
/** b_n(q): odd Mathieu functions se_n (n ≥ 1). */
export function mathieuB(n: number, q: number): number {
  if (!(n >= 1) || !Number.isInteger(n)) return NaN;
  return n % 2 === 1 ? eig('b-odd', q, (n - 1) / 2) : eig('b-even', q, n / 2 - 1);
}

/* ------------------------- Fourier coefficients ------------------------- */

/** Solve (T − s I) x = b for tridiagonal T, with partial pivoting. */
function triSolve({ d, e }: Tri, s: number, b: Float64Array): Float64Array {
  const N = d.length;
  // rows as [lower, diag, up1, up2] after pivoting
  const A = Array.from({ length: N }, (_, i) => [i > 0 ? e[i - 1] : 0, d[i] - s, i < N - 1 ? e[i] : 0, 0]);
  const x = Float64Array.from(b);
  // forward elimination: row i has entries at columns i-1 (lower), i, i+1, i+2
  const U = Array.from({ length: N }, () => [0, 0, 0]); // U[i] = [u_ii, u_i,i+1, u_i,i+2]
  let cur = [A[0][1], A[0][2], 0], rhs = x[0];
  for (let i = 0; i < N - 1; i++) {
    const nxt = [A[i + 1][0], A[i + 1][1], A[i + 1][2]]; // columns i, i+1, i+2
    let r1 = cur, r1b = rhs, r2 = nxt, r2b = x[i + 1];
    if (Math.abs(nxt[0]) > Math.abs(cur[0])) { r1 = nxt; r1b = x[i + 1]; r2 = cur; r2b = rhs; }
    const piv = r1[0] === 0 ? 1e-300 : r1[0], f = r2[0] / piv;
    U[i] = [piv, r1[1], r1[2]]; x[i] = r1b;
    cur = [r2[1] - f * r1[1], r2[2] - f * r1[2], 0]; rhs = r2b - f * r1b;
  }
  U[N - 1] = [cur[0] === 0 ? 1e-300 : cur[0], 0, 0]; x[N - 1] = rhs;
  for (let i = N - 1; i >= 0; i--) {
    let v = x[i];
    if (i + 1 < N) v -= U[i][1] * x[i + 1];
    if (i + 2 < N) v -= U[i][2] * x[i + 2];
    x[i] = v / U[i][0];
  }
  return x;
}

export interface MathieuFn { kind: 'ce' | 'se'; n: number; q: number; value: number; coef: Float64Array; ks: Int32Array }

/** Fourier coefficients of ce_n (kind 'ce') or se_n ('se'): f(z) = Σ coef[m]·cos/sin(ks[m] z),
 *  normalised by ∫₀^{2π} f² = π (DLMF 28.2.30), sign fixed so that ce_n(0, q) > 0 and se_n′(0, q) > 0. */
export function mathieuFunction(kind: 'ce' | 'se', n: number, q: number): MathieuFn {
  const fam: Family = kind === 'ce' ? (n % 2 ? 'a-odd' : 'a-even') : n % 2 ? 'b-odd' : 'b-even';
  const j = kind === 'ce' ? Math.floor(n / 2) : n % 2 ? (n - 1) / 2 : n / 2 - 1;
  const value = eig(fam, q, j), N = size(2 * j + 2, q) + 10, T = matrix(fam, q, N);
  let v: Float64Array = new Float64Array(N).fill(1);
  const shift = value + 1e-13 * Math.max(1, Math.abs(value));
  for (let it = 0; it < 3; it++) {
    v = triSolve(T, shift, v);
    let s = 0; for (const t of v) s += t * t; s = Math.sqrt(s); for (let i = 0; i < N; i++) v[i] /= s;
  }
  // |v| = 1 is the normalisation 28.2.30 (with v₀ = √2 A₀ for ce_2n)
  const coef = Float64Array.from(v), ks = new Int32Array(N);
  for (let m = 0; m < N; m++) ks[m] = fam === 'a-even' ? 2 * m : fam === 'b-even' ? 2 * m + 2 : 2 * m + 1;
  if (fam === 'a-even') coef[0] /= Math.SQRT2;
  let s0 = 0; for (let m = 0; m < N; m++) s0 += kind === 'ce' ? coef[m] : ks[m] * coef[m];
  if (s0 < 0) for (let m = 0; m < N; m++) coef[m] = -coef[m];
  return { kind, n, q, value, coef, ks };
}
export function evalMathieu(f: MathieuFn, z: number): number {
  let s = 0;
  for (let m = 0; m < f.coef.length; m++) s += f.coef[m] * (f.kind === 'ce' ? Math.cos(f.ks[m] * z) : Math.sin(f.ks[m] * z));
  return s;
}

/* ------------------------- Floquet theory ------------------------- */

/** w_I(π) = cos πν for Mathieu's equation, by RK4 on [0, π/2] with Richardson extrapolation. */
export function floquetTrace(a: number, q: number): number {
  const run = (n: number) => {
    const h = Math.PI / 2 / n;
    // state: w1, w1', w2, w2'
    let y = [1, 0, 0, 1], z = 0;
    const f = (zz: number, s: number[]) => { const k = a - 2 * q * Math.cos(2 * zz); return [s[1], -k * s[0], s[3], -k * s[2]]; };
    for (let i = 0; i < n; i++) {
      const k1 = f(z, y), y2 = y.map((v, j) => v + 0.5 * h * k1[j]);
      const k2 = f(z + h / 2, y2), y3 = y.map((v, j) => v + 0.5 * h * k2[j]);
      const k3 = f(z + h / 2, y3), y4 = y.map((v, j) => v + h * k3[j]);
      const k4 = f(z + h, y4);
      y = y.map((v, j) => v + (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
      z += h;
    }
    return 2 * y[0] * y[3] - 1; // w_I(π) = 2 w_I(π/2) w_II′(π/2) − 1
  };
  const n = Math.max(300, Math.ceil(90 * Math.sqrt(Math.abs(a) + 2 * Math.abs(q) + 1)));
  const c = run(n), f2 = run(2 * n);
  return f2 + (f2 - c) / 15;
}

export interface Floquet { trace: number; stable: boolean; nu: number; mu: number }
/** Stability of Mathieu's equation at (a, q): ν real in [0, 1] when |cos πν| < 1 (stable); otherwise the
 *  growth exponent μ (per unit z): solutions grow like e^{μz}. */
export function floquet(a: number, q: number): Floquet {
  const t = floquetTrace(a, q);
  if (Math.abs(t) < 1) return { trace: t, stable: true, nu: Math.acos(t) / Math.PI, mu: 0 };
  const lam = Math.abs(t) + Math.sqrt(t * t - 1);
  return { trace: t, stable: false, nu: t > 0 ? 0 : 1, mu: Math.log(lam) / Math.PI };
}

/** With damping, x'' + c x' + (a − 2q cos 2z) x = 0: substituting x = e^{−cz/2} u leaves Mathieu's equation
 *  for u with a − c²/4, so x decays when the undamped growth exponent is below c/2. Returns the net exponent. */
export function dampedExponent(a: number, q: number, c: number): { stable: boolean; rate: number; nu: number } {
  const f = floquet(a - (c * c) / 4, q);
  const rate = f.mu - c / 2;
  return { stable: f.stable || rate < 0, rate: f.stable ? -c / 2 : rate, nu: f.nu };
}

/* ------------------------- stability chart ------------------------- */

/** Unstable intervals of a at fixed q ≥ 0: (−∞, a₀) and (b_n, a_n) for q > 0 (DLMF 28.2.25 ordering
 *  a₀ < b₁ < a₁ < b₂ < a₂ < …), up to order nmax. */
export function unstableBands(q: number, nmax: number): [number, number][] {
  const Q = Math.abs(q), out: [number, number][] = [[-Infinity, mathieuA(0, Q)]];
  for (let n = 1; n <= nmax; n++) out.push([mathieuB(n, Q), mathieuA(n, Q)]);
  return out;
}
export const isStable = (a: number, q: number, nmax = 30) => !unstableBands(q, nmax).some(([lo, hi]) => a > lo && a < hi);

/* ------------------------- the two applications ------------------------- */

const G = 9.80665;
/** Pendulum of length L (m) whose pivot moves vertically as A cos ωt (A in m, f in Hz).
 *  Hanging: θ'' + (g − Aω² cos ωt)/L · θ = 0; with z = ωt/2: a = 4g/(Lω²), q = 2A/L.
 *  Inverted: a = −4g/(Lω²) (q changes sign, which does not change stability). */
export function pendulumAQ(L: number, A: number, f: number, inverted: boolean) {
  const w = 2 * Math.PI * f;
  return { a: ((inverted ? -4 : 4) * G) / (L * w * w), q: (2 * A) / L, w };
}
/** Smallest pivot amplitude (m) that holds the inverted pendulum up: a = −4g/(Lω²) must lie above a₀(q). */
export function kapitzaMinAmplitude(L: number, f: number): { exact: number; estimate: number } {
  const w = 2 * Math.PI * f, a = (-4 * G) / (L * w * w);
  let lo = 0, hi = 0.9;
  while (mathieuA(0, hi) > a && hi < 100) hi *= 2; // slow shaking needs a large q: a₀(q) falls roughly as −2q
  if (mathieuA(0, hi) > a) return { exact: NaN, estimate: Math.sqrt(2 * G * L) / w };
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (mathieuA(0, m) < a) hi = m; else lo = m; }
  return { exact: (hi * L) / 2, estimate: Math.sqrt(2 * G * L) / w };
}

const E = 1.602176634e-19, U_AMU = 1.66053906660e-27;
/** Linear quadrupole (mass filter): rods at ±(U − V cos Ωt), field radius r0 (m), RF Ω/2π = f (Hz), DC U and RF amplitude V (volts),
 *  ion mass m (u) and charge z (elementary charges): a = 8zeU/(m r0² Ω²), q = 4zeV/(m r0² Ω²);
 *  x obeys Mathieu with (a, q), y with (−a, −q), in ξ = Ωt/2. */
export function quadrupoleAQ(mu: number, z: number, r0: number, f: number, U: number, V: number) {
  const W = 2 * Math.PI * f, m = mu * U_AMU;
  return { a: (8 * z * E * U) / (m * r0 * r0 * W * W), q: (4 * z * E * V) / (m * r0 * r0 * W * W) };
}
/** Apex of the first region where x and y are both stable: b₁(q) = −a₀(q). */
export function quadrupoleApex(): { q: number; a: number } {
  let lo = 0.5, hi = 0.9;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (mathieuB(1, m) + mathieuA(0, m) > 0) lo = m; else hi = m; }
  const q = (lo + hi) / 2;
  return { q, a: mathieuB(1, q) };
}
