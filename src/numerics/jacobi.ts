/* ==========================================================================
   Jacobian elliptic functions sn, cn, dn and the amplitude am (DLMF chapter 22),
   with the incomplete elliptic integral F(φ, k) and the nome, which the
   elliptic-filter design needs.

   Real argument x, modulus 0 ≤ k ≤ 1, k′ = √(1 − k²):
     • k = 0: sin, cos, 1;  k = 1: tanh, sech, sech (DLMF Tables 22.5.3, 22.5.4)
     • reduce x modulo 4K (sn, cn have period 4K, dn 2K) to [0, 2K] with the
       symmetries sn(−x) = −sn x, sn(2K − x) = sn x, cn(2K − x) = −cn x;
     • on [0, K/2]: the AGM descending recursion DLMF 22.20.1–22.20.5,
         φ_N = 2^N a_N x,  φ_{n−1} = ½(φ_n + arcsin((c_n/a_n) sin φ_n)),
         sn = sin φ₀, cn = cos φ₀,
       with dn = √(k′² + k² cn²) (DLMF 22.6.1; DLMF 22.20 notes that the
       dn of 22.20.5 is unstable near x = K);
     • on (K/2, K]: the quarter-period shift (DLMF Table 22.4.3) with y = K − x,
         sn x = cd y, cn x = k′ sd y, dn x = k′ nd y,
       so cn keeps its relative accuracy as it goes to zero at x = K.
   Complex argument x + iy: the addition theorems DLMF 22.8.1–22.8.3 with
   Jacobi's imaginary transformation (DLMF Table 22.6.1),
       sn(iy, k) = i sc(y, k′), cn(iy, k) = nc(y, k′), dn(iy, k) = dc(y, k′).
   F(φ, k) = sin φ · R_F(cos²φ, 1 − k² sin²φ, 1)  (DLMF 19.25.5, rescaled by the homogeneity of R_F), with Carlson’s
   R_F by the duplication algorithm (DLMF 19.36.1). The nome q = e^{−πK′/K}
   (DLMF 22.2.1) and its inverse through theta functions (22.2.2, 20.2.2–20.2.4).
   ========================================================================== */
import { agm, ellipticKE } from './elliptic';

export interface SCD { sn: number; cn: number; dn: number }

const kPrime = (k: number) => Math.sqrt((1 - k) * (1 + k));

/** sn, cn, dn on 0 ≤ x ≤ K/2 by the descending AGM (DLMF 22.20). */
function scdCore(x: number, k: number, kp: number): SCD {
  if (k === 0) return { sn: Math.sin(x), cn: Math.cos(x), dn: 1 };
  const a: number[] = [1], c: number[] = [k];
  let an = 1, bn = kp;
  for (let n = 1; n < 40; n++) {
    const a1 = 0.5 * (an + bn), c1 = 0.5 * (an - bn);
    bn = Math.sqrt(an * bn); an = a1;
    a.push(an); c.push(c1);
    if (Math.abs(c1) <= Number.EPSILON * an) break;
  }
  const N = a.length - 1;
  let phi = 2 ** N * a[N] * x;
  for (let n = N; n >= 1; n--) phi = 0.5 * (phi + Math.asin((c[n] / a[n]) * Math.sin(phi)));
  const sn = Math.sin(phi), cn = Math.cos(phi);
  return { sn, cn, dn: Math.sqrt(kp * kp + k * k * cn * cn) };
}

/** sn(x, k), cn(x, k), dn(x, k) for real x and 0 ≤ k ≤ 1. Optionally pass K and k′ to save work. */
export function jacobi(x: number, k: number, Kin?: number, kpIn?: number): SCD {
  k = Math.abs(k);
  if (!(k <= 1) || !Number.isFinite(x)) return { sn: NaN, cn: NaN, dn: NaN };
  if (k === 1) { const c = 1 / Math.cosh(x); return { sn: Math.tanh(x), cn: c, dn: c }; }
  const kp = kpIn ?? kPrime(k);
  if (k === 0) return { sn: Math.sin(x), cn: Math.cos(x), dn: 1 };
  const K = Kin ?? ellipticKE(k).K;
  // reduce to [−2K, 2K], then to [0, 2K] with odd sn, even cn and dn
  let r = x - 4 * K * Math.round(x / (4 * K)), sgn = 1;
  if (r < 0) { r = -r; sgn = -1; }
  let flip = 1;
  if (r > K) { r = 2 * K - r; flip = -1; } // sn(2K − r) = sn r, cn(2K − r) = −cn r, dn(2K − r) = dn r
  let s: SCD;
  if (r <= 0.5 * K) s = scdCore(r, k, kp);
  else {
    const y = scdCore(K - r, k, kp); // DLMF Table 22.4.3: shift by K
    s = { sn: y.cn / y.dn, cn: (kp * y.sn) / y.dn, dn: kp / y.dn };
  }
  return { sn: sgn * s.sn, cn: flip * s.cn, dn: s.dn };
}

/** Jacobi amplitude am(x, k): sn = sin am, cn = cos am, continuous in x (DLMF 22.16.1, 22.16.12–13). */
export function amplitude(x: number, k: number): number {
  const K = ellipticKE(k).K;
  if (!Number.isFinite(K)) return 2 * Math.atan(Math.tanh(x / 2)); // gudermannian, k = 1
  const m = Math.round(x / (2 * K)), { sn, cn } = jacobi(x - 2 * K * m, k, K);
  return m * Math.PI + Math.atan2(sn, cn);
}

export interface Complex { re: number; im: number }
export interface SCDc { sn: Complex; cn: Complex; dn: Complex }

/** sn, cn, dn at x + iy (k real, 0 ≤ k < 1) by DLMF 22.8.1–22.8.3 and Table 22.6.1. */
export function jacobiComplex(x: number, y: number, k: number): SCDc {
  const kp = kPrime(k);
  const a = jacobi(x, k), b = jacobi(y, kp);
  const s = a.sn, c = a.cn, d = a.dn, s1 = b.sn, c1 = b.cn, d1 = b.dn;
  const den = c1 * c1 + k * k * s * s * s1 * s1;
  return {
    sn: { re: (s * d1) / den, im: (c * d * s1 * c1) / den },
    cn: { re: (c * c1) / den, im: (-s * d * s1 * d1) / den },
    dn: { re: (d * c1 * d1) / den, im: (-k * k * s * c * s1) / den },
  };
}

/** Carlson's R_F(x, y, z) by duplication (DLMF 19.36.1), x, y, z ≥ 0 with at most one zero. */
export function carlsonRF(x: number, y: number, z: number): number {
  for (let i = 0; i < 100; i++) {
    const A = (x + y + z) / 3;
    const dx = 1 - x / A, dy = 1 - y / A, dz = 1 - z / A;
    if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) < 1e-4) {
      const E2 = dx * dy - dz * dz, E3 = dx * dy * dz;
      return (1 - E2 / 10 + E3 / 14 + (E2 * E2) / 24 - (3 * E2 * E3) / 44) / Math.sqrt(A);
    }
    const sx = Math.sqrt(x), sy = Math.sqrt(y), sz = Math.sqrt(z), lam = sx * sy + sy * sz + sz * sx;
    x = (x + lam) / 4; y = (y + lam) / 4; z = (z + lam) / 4;
  }
  return NaN;
}

/** Incomplete elliptic integral of the first kind F(φ, k), |φ| ≤ π/2 (DLMF 19.25.5). */
export function ellipticF(phi: number, k: number): number {
  const s = Math.sin(phi), c = Math.cos(phi), kp2 = (1 - k) * (1 + k);
  // 1 − k² sin²φ written as k′² + k² cos²φ: no cancellation when k and sin φ are both near 1
  return s * carlsonRF(c * c, kp2 + k * k * c * c, 1);
}

/**
 * K(k) and K′(k) = K(k′) straight from k and k′ by DLMF 22.20.6: K = π/(2M(1, k′)), K′ = π/(2M(1, k)).
 * Forming k′ of k′ (≈ 1 − tiny) and then its own complement would lose the small modulus entirely.
 */
export function quarterPeriods(k: number, kp = kPrime(k)): { K: number; Kp: number } {
  return { K: Math.PI / (2 * agm(1, kp, k).M), Kp: k > 0 ? Math.PI / (2 * agm(1, k, kp).M) : Infinity };
}

/** Nome q = exp(−π K′/K) (DLMF 22.2.1). */
export function nome(k: number, kp = kPrime(k)): number {
  const { K, Kp } = quarterPeriods(k, kp);
  return Math.exp((-Math.PI * Kp) / K);
}

/**
 * Modulus and complementary modulus from the nome: k = θ₂²/θ₃², k′ = θ₄²/θ₃² at z = 0 (DLMF 22.2.2), with the
 * theta series DLMF 20.2.2–20.2.4. For q ≥ ½ the series converge slowly, so the roles swap: the complementary
 * nome q′ = exp(π²/ln q) gives k′ and k the same way.
 */
export function modulusFromNome(q: number): { k: number; kp: number } {
  if (q <= 0) return { k: 0, kp: 1 };
  if (q >= 1) return { k: 1, kp: 0 };
  const theta = (qq: number) => {
    let t2 = 0, t3 = 1, t4 = 1;
    for (let n = 0; n < 400; n++) {
      const a = qq ** ((n + 0.5) * (n + 0.5)), b = n >= 1 ? qq ** (n * n) : 0;
      t2 += 2 * a;
      if (n >= 1) { t3 += 2 * b; t4 += (n % 2 ? -2 : 2) * b; }
      if (a < 1e-18 * t2 && n >= 1) break;
    }
    return { k: (t2 * t2) / (t3 * t3), kp: (t4 * t4) / (t3 * t3) };
  };
  if (q < 0.5) return theta(q);
  const c = theta(Math.exp((Math.PI * Math.PI) / Math.log(q)));
  return { k: c.kp, kp: c.k };
}

/**
 * Pendulum released from rest at θ₀ (|θ₀| < π), θ'' = −ω₀² sin θ: the exact angle at time t (DLMF 22.19.2, with
 * t scaled by ω₀ = √(g/L)): sin(θ/2) = k sn(ω₀t + K, k), k = sin(θ₀/2).
 */
export function pendulumAngle(theta0: number, w0: number, t: number): number {
  const k = Math.sin(Math.abs(theta0) / 2), K = ellipticKE(k).K;
  const s = jacobi(w0 * t + K, k, K).sn;
  return Math.sign(theta0) * 2 * Math.asin(Math.max(-1, Math.min(1, k * s)));
}
/** Angular velocity of the same motion: θ′ = 2kω₀ cn(ω₀t + K, k) (differentiating 22.19.2, with cos(θ/2) = dn; cn turns negative just after t = 0). */
export function pendulumRate(theta0: number, w0: number, t: number): number {
  const k = Math.sin(Math.abs(theta0) / 2), K = ellipticKE(k).K;
  return Math.sign(theta0) * 2 * k * w0 * jacobi(w0 * t + K, k, K).cn;
}
