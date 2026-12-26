/* ==========================================================================
   Bernoulli numbers and polynomials (DLMF chapter 24), and the Euler–Maclaurin
   correction of the trapezoidal rule

     t/(eᵗ − 1) = Σ Bₙ tⁿ/n!,  t·e^{xt}/(eᵗ − 1) = Σ Bₙ(x) tⁿ/n!     DLMF 24.2.1, 24.2.3

   The numbers are computed once, exactly, as fractions of big integers from
   Σ_{k<n} C(n, k) B_k = 0. Bₙ(x) on [0, 1]: Σ C(n, k) B_k x^{n−k} up to n = 12;
   its Fourier series (DLMF 24.8.1, 24.8.2) above that, where the sum starts to
   cancel and the series needs only a few terms. Elsewhere,
   Bₙ(x + 1) = Bₙ(x) + n x^{n−1} (DLMF 24.4.1).
   ========================================================================== */
export interface Fraction { p: bigint; q: bigint }
const gcd = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
const red = (p: bigint, q: bigint): Fraction => { const g = gcd(p, q) || 1n; return q < 0n ? { p: -p / g, q: -q / g } : { p: p / g, q: q / g }; };
const table: Fraction[] = [{ p: 1n, q: 1n }];
/** Bₙ exactly (B₁ = −½). */
export function bernoulliFraction(n: number): Fraction {
  for (let m = table.length; m <= n; m++) {
    // (m + 1) B_m = −Σ_{k<m} C(m + 1, k) B_k
    let p = 0n, q = 1n, c = 1n;
    for (let k = 0; k < m; k++) {
      const b = table[k];
      if (b.p) { const r = red(p * b.q + c * b.p * q, q * b.q); p = r.p; q = r.q; }
      c = (c * BigInt(m + 1 - k)) / BigInt(k + 1);
    }
    table.push(red(-p, q * BigInt(m + 1)));
  }
  return table[n];
}
/** A big fraction as the nearest double (or within one unit in the last place). */
function toNumber({ p, q }: Fraction): number {
  const neg = p < 0n, a = neg ? -p : p;
  if (a === 0n) return 0;
  // scale so that the quotient has about 64 bits
  const sh = BigInt(Math.max(0, 64 - (a.toString(2).length - q.toString(2).length)));
  const v = Number((a << sh) / q) / 2 ** Number(sh);
  return neg ? -v : v;
}
const nums: number[] = [];
export const bernoulliB = (n: number): number => (nums[n] ??= toNumber(bernoulliFraction(n)));

/** cos 2πt and sin 2πt with exact zeros at the quarter turns: at x = ¼ a rounding error in the first term would swamp the sum. */
const cosTurn = (t: number) => { const f = Math.abs(t - Math.round(t)); return f <= 0.125 ? Math.cos(2 * Math.PI * f) : f <= 0.375 ? Math.sin(2 * Math.PI * (0.25 - f)) : -Math.cos(2 * Math.PI * (0.5 - f)); };
const sinTurn = (t: number) => cosTurn(t - 0.25);
const factorial = (n: number) => { let f = 1; for (let k = 2; k <= n; k++) f *= k; return f; };
/** Bernoulli polynomial Bₙ(x), 0 ≤ n ≤ 60. */
export function bernoulliPoly(n: number, x: number): number {
  if (n === 0) return 1;
  let add = 0;
  while (x > 1) { x -= 1; add += n * x ** (n - 1); }
  while (x < 0) { add -= n * (x === 0 && n === 1 ? 1 : x ** (n - 1)); x += 1; }
  if (n % 2 && n > 1 && (x === 0 || x === 0.5 || x === 1)) return add; // odd orders vanish there (DLMF 24.4.3)
  if (n <= 12) {
    let s = 0, c = 1;
    for (let k = 0; k <= n; k++) { s = s * x + c * bernoulliB(k); c = (c * (n - k)) / (k + 1); } // Horner: coefficient of x^{n−k} is C(n, k)B_k
    return s + add;
  }
  const even = n % 2 === 0, m = even ? n / 2 : (n - 1) / 2;
  let s = 0;
  for (let k = 1; k < 200; k++) { const w = k ** -n; s += w * (even ? cosTurn(k * x) : sinTurn(k * x)); if (w < 1e-17) break; }
  return ((m % 2 ? 1 : -1) * 2 * factorial(n) * s) / (2 * Math.PI) ** n + add;
}

/** Trapezoidal sum with N equal panels. */
export function trapezoidN(f: (x: number) => number, a: number, b: number, N: number): number {
  const h = (b - a) / N;
  let s = (f(a) + f(b)) / 2;
  for (let i = 1; i < N; i++) s += f(a + i * h);
  return s * h;
}
/**
 * Terms to subtract from the trapezoidal sum: Σ_{k=1}^{m} B_{2k}/(2k)! h^{2k} [f^{(2k−1)}(b) − f^{(2k−1)}(a)] (DLMF 2.10.1).
 * `ends[k − 1]` is the difference of the (2k − 1)th derivative between the ends.
 */
export function eulerMaclaurinCorrection(ends: number[], h: number): number {
  let s = 0;
  for (let k = 1; k <= ends.length; k++) s += (bernoulliB(2 * k) / factorial(2 * k)) * h ** (2 * k) * ends[k - 1];
  return s;
}
/** Romberg table from trapezoidal sums with N, 2N, 4N… panels: the last entry of each row. */
export function romberg(f: (x: number) => number, a: number, b: number, rows: number, N0 = 1): { N: number; value: number }[] {
  const out: { N: number; value: number }[] = [];
  let prev: number[] = [];
  for (let i = 0; i < rows; i++) {
    const N = N0 * 2 ** i, row = [trapezoidN(f, a, b, N)];
    for (let j = 1; j <= i; j++) row.push(row[j - 1] + (row[j - 1] - prev[j - 1]) / (4 ** j - 1));
    out.push({ N, value: row[i] }); prev = row;
  }
  return out;
}

/* ---- a mains current with harmonics, i(θ) = Σ aₘ sin mθ, for the trapezoid rule page ---- */
export const HARMONICS: [m: number, a: number][] = [[1, 1], [3, -0.6], [5, 0.3], [7, -0.1]]; // alternating signs make one tall pulse at each crest
/** i(θ)² = Σ cₖ cos kθ, k even: the coefficients. */
export const squareCosines = (hs = HARMONICS): Map<number, number> => {
  const c = new Map<number, number>(), add = (k: number, v: number) => c.set(k, (c.get(k) ?? 0) + v);
  for (const [m, a] of hs) for (const [n, b] of hs) { add(Math.abs(m - n), (a * b) / 2); add(m + n, (-a * b) / 2); } // sin m sin n = ½[cos(m−n) − cos(m+n)]
  return c;
};
export const currentSquared = (t: number): number => { let s = 0; for (const [m, a] of HARMONICS) s += a * Math.sin(m * t); return s * s; };
/** ∫ of i² from t0 to t1, and its (2k − 1)th derivatives' differences between the ends, k = 1…count. */
export function currentIntegral(t0: number, t1: number, count = 3): { integral: number; ends: number[] } {
  let I = 0; const ends = new Array<number>(count).fill(0);
  for (const [k, c] of squareCosines()) {
    if (k === 0) { I += c * (t1 - t0); continue; }
    const ds = Math.sin(k * t1) - Math.sin(k * t0);
    I += (c * ds) / k;
    for (let j = 1; j <= count; j++) ends[j - 1] += c * (j % 2 ? -1 : 1) * k ** (2 * j - 1) * ds; // d^{2j−1} cos kθ = (−1)^j k^{2j−1} sin kθ
  }
  return { integral: I, ends };
}
