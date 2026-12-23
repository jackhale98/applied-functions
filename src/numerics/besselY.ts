/* ==========================================================================
   Bessel functions of the second kind Y_ν(x), with J_ν and both derivatives,
   for real ν ≥ 0 and x > 0. DLMF numbers refer to https://dlmf.nist.gov/10.

   Why not the textbook formula? Y_ν = (J_ν cos νπ − J_−ν)/sin νπ (10.2.3) is
   0/0 at integer ν and loses digits near it, and the integer-order series
   (10.8.1) cancels badly for x past a few units. Instead:

     x ≤ 2       Temme's series for Y_μ and Y_μ+1 with |μ| ≤ ½ (N. M. Temme,
                 J. Comput. Phys. 21 (1976) 343), which treats μ → 0 without
                 cancellation: the 1/Γ(1 ± μ) combinations come from the Taylor
                 series of 1/Γ (DLMF 5.7.1) rather than from a difference.
     2 < x ≤ 25  Steed's method: the continued fraction for J'_ν/J_ν (from
                 the recurrence 10.6.1), carried down to order μ, and the
                 complex continued fraction for (H¹_μ)'/H¹_μ; the Wronskian
                 10.5.2 then fixes the scale (Barnett, Feng, Steed & Goldfarb,
                 Comput. Phys. Commun. 8 (1974) 377).
     x > 25      Hankel's expansion 10.17.4 for Y_μ, Y_μ+1 with μ = frac(ν).
   In every branch Y is then carried up to order ν by the recurrence 10.6.1,
   which is stable upwards for Y at any order (Y grows with order).

   Domain: 0 ≤ ν ≤ 50, 0 < x ≤ 10⁵. Measured accuracy against 50-digit mpmath:
   see besselY.test.ts.
   ========================================================================== */

/** Taylor coefficients of 1/Γ(z) = Σ c_k z^k (DLMF 5.7.1), c_1 … c_26, from mpmath. */
const RG = [
  1.0, 0.57721566490153286061, -0.65587807152025388108, -0.042002635034095235529, 0.1665386113822914895,
  -0.042197734555544336748, -0.0096219715278769735621, 0.0072189432466630995424, -0.0011651675918590651121,
  -0.00021524167411495097282, 0.00012805028238811618615, -0.000020134854780788238656, -1.2504934821426706573e-6,
  1.1330272319816958824e-6, -2.0563384169776071035e-7, 6.1160951044814158179e-9, 5.0020076444692229301e-9,
  -1.1812745704870201446e-9, 1.0434267116911005105e-10, 7.782263439905071254e-12, -3.6968056186422057082e-12,
  5.100370287454475979e-13, -2.0583260535665067832e-14, -5.3481225394230179824e-15, 1.2267786282382607902e-15,
  -1.1812593016974587695e-16,
];

/**
 * For |μ| ≤ ½: 1/Γ(1+μ), 1/Γ(1−μ), and Temme's
 *   γ₁ = (1/Γ(1−μ) − 1/Γ(1+μ)) / (2μ),   γ₂ = (1/Γ(1−μ) + 1/Γ(1+μ)) / 2,
 * summed term by term so that γ₁ has no 0/0 at μ = 0 (γ₁(0) = −Euler's γ).
 */
export function temmeGammas(mu: number) {
  // 1/Γ(1±μ) = Σ_{k≥1} c_k (±μ)^{k−1}; split into even and odd powers of μ
  let g1 = 0, g2 = 0, p = 1;
  for (let k = 1; k <= RG.length; k += 2) { g2 += RG[k - 1] * p; p *= mu * mu; } // γ₂ = Σ_{k odd} c_k μ^{k−1}
  p = 1;
  for (let k = 2; k <= RG.length; k += 2) { g1 -= RG[k - 1] * p; p *= mu * mu; } // γ₁ = −Σ_{k even} c_k μ^{k−2}
  return { g1, g2, gp: g2 - mu * g1, gm: g2 + mu * g1 }; // gp = 1/Γ(1+μ), gm = 1/Γ(1−μ)
}

const EPS = 1e-16, TINY = 1e-305;

export interface JY { J: number; Y: number; Jp: number; Yp: number; method: string }

/** J_ν, Y_ν and their derivatives at x > 0 for 0 ≤ ν. */
export function besselJY(nu: number, x: number): JY {
  if (!(x > 0) || !(nu >= 0) || !Number.isFinite(x)) return { J: NaN, Y: NaN, Jp: NaN, Yp: NaN, method: 'outside domain' };
  if (x > 25) return hankelJY(nu, x);
  const XMIN = 2;
  const nl = x < XMIN ? Math.floor(nu + 0.5) : Math.max(0, Math.floor(nu - x + 1.5));
  const mu = nu - nl, mu2 = mu * mu, xi = 1 / x, xi2 = 2 * xi, w = xi2 / Math.PI; // w: Wronskian J Y' − J' Y = 2/(πx)
  // CF1: f = J'_ν/J_ν by the modified Lentz method on the recurrence 10.6.1
  let isign = 1, h = nu * xi; if (h < TINY) h = TINY;
  let b = xi2 * nu, d = 0, c = h, i = 1;
  for (; i <= 100000; i++) {
    b += xi2; d = b - d; if (Math.abs(d) < TINY) d = TINY;
    c = b - 1 / c; if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d; const del = c * d; h *= del; if (d < 0) isign = -isign;
    if (Math.abs(del - 1) < EPS) break;
  }
  // carry an unnormalised J and J' down from ν to μ (10.6.2), rescaling to stay in range
  let rjl = isign * 1e-200, rjpl = h * rjl;
  let rjl1 = rjl, rjp1 = rjpl, fact = nu * xi;
  for (let l = nl; l >= 1; l--) {
    const t = fact * rjl + rjpl; fact -= xi; rjpl = fact * t - rjl; rjl = t;
    if (Math.abs(rjl) > 1e200) { rjl *= 1e-200; rjpl *= 1e-200; rjl1 *= 1e-200; rjp1 *= 1e-200; }
  }
  if (rjl === 0) rjl = EPS;
  const f = rjpl / rjl; // J'_μ/J_μ
  let rjmu: number, rymu: number, rymup: number, ry1: number, method: string;
  if (x < XMIN) {
    // Temme's series for Y_μ and Y_μ+1
    const x2 = 0.5 * x, pimu = Math.PI * mu;
    const fct = Math.abs(pimu) < EPS ? 1 : pimu / Math.sin(pimu);
    const dd = -Math.log(x2), e = mu * dd, fct2 = Math.abs(e) < EPS ? 1 : Math.sinh(e) / e;
    const { g1, g2, gp, gm } = temmeGammas(mu);
    let ff = (2 / Math.PI) * fct * (g1 * Math.cosh(e) + g2 * fct2 * dd);
    const ee = Math.exp(e);
    let p = ee / (gp * Math.PI), q = 1 / (ee * Math.PI * gm);
    const pimu2 = 0.5 * pimu, fct3 = Math.abs(pimu2) < EPS ? 1 : Math.sin(pimu2) / pimu2, r = Math.PI * pimu2 * fct3 * fct3;
    let cc = 1; const dq = -x2 * x2;
    let sum = ff + r * q, sum1 = p;
    for (let k = 1; k < 200; k++) {
      ff = (k * ff + p + q) / (k * k - mu2);
      cc *= dq / k; p /= k - mu; q /= k + mu;
      const del = cc * (ff + r * q); sum += del;
      const del1 = cc * p - k * del; sum1 += del1;
      if (Math.abs(del) < (1 + Math.abs(sum)) * EPS) break;
    }
    rymu = -sum; ry1 = -sum1 * xi2;
    rymup = mu * xi * rymu - ry1;
    rjmu = w / (rymup - f * rymu);
    method = 'Temme series';
  } else {
    // Steed's complex continued fraction CF2 for p + iq = (H¹_μ)'/H¹_μ
    let a = 0.25 - mu2, p = -0.5 * xi, q = 1;
    const br = 2 * x; let bi = 2;
    let fc = (a * xi) / (p * p + q * q);
    let cr = br + q * fc, ci = bi + p * fc;
    let den = br * br + bi * bi, dr = br / den, di = -bi / den;
    let dlr = cr * dr - ci * di, dli = cr * di + ci * dr;
    let t = p * dlr - q * dli; q = p * dli + q * dlr; p = t;
    for (let k = 2; k < 100000; k++) {
      a += 2 * (k - 1); bi += 2;
      dr = a * dr + br; di = a * di + bi;
      if (Math.abs(dr) + Math.abs(di) < TINY) dr = TINY;
      fc = a / (cr * cr + ci * ci); cr = br + cr * fc; ci = bi - ci * fc;
      if (Math.abs(cr) + Math.abs(ci) < TINY) cr = TINY;
      den = dr * dr + di * di; dr /= den; di /= -den;
      dlr = cr * dr - ci * di; dli = cr * di + ci * dr;
      t = p * dlr - q * dli; q = p * dli + q * dlr; p = t;
      if (Math.abs(dlr - 1) + Math.abs(dli) < EPS) break;
    }
    const gam = (p - f) / q;
    rjmu = Math.sqrt(w / ((p - f) * gam + q));
    rjmu = rjl < 0 ? -rjmu : rjmu;
    rymu = rjmu * gam;
    rymup = rymu * (p + q / gam);
    ry1 = mu * xi * rymu - rymup;
    method = 'Steed continued fractions';
  }
  const sc = rjmu / rjl;
  const J = rjl1 * sc, Jp = rjp1 * sc;
  for (let k = 1; k <= nl; k++) { const t = (mu + k) * xi2 * ry1 - rymu; rymu = ry1; ry1 = t; }
  if (!Number.isFinite(rymu) || !Number.isFinite(ry1)) return { J, Y: -Infinity, Jp, Yp: Infinity, method: `${method}: Y overflows (below −1.8e308)` };
  return { J, Y: rymu, Jp, Yp: nu * xi * rymu - ry1, method: nl ? `${method} + ${nl} recurrence steps` : method };
}

/** Hankel's expansion (DLMF 10.17.3–4) for orders μ = frac(ν) and μ + 1, then upward recurrence 10.6.1 for Y. */
function hankelPQ(v: number, x: number) {
  const mu4 = 4 * v * v;
  let P = 1, Q = 0, a = 1, prev = Infinity;
  for (let k = 1; k < 60; k++) {
    a *= (mu4 - (2 * k - 1) ** 2) / (8 * k * x);
    const mag = Math.abs(a);
    if (mag > prev) break;
    prev = mag;
    if (k % 2 === 0) P += ((k / 2) % 2 === 0 ? 1 : -1) * a;
    else Q += (((k - 1) / 2) % 2 === 0 ? 1 : -1) * a;
    if (mag < 1e-17) break;
  }
  const om = x - (v * Math.PI) / 2 - Math.PI / 4, s = Math.sqrt(2 / (Math.PI * x));
  return { J: s * (P * Math.cos(om) - Q * Math.sin(om)), Y: s * (P * Math.sin(om) + Q * Math.cos(om)) };
}
function hankelJY(nu: number, x: number): JY {
  const n = Math.floor(nu), mu = nu - n;
  const a = hankelPQ(mu, x), b = hankelPQ(mu + 1, x);
  let y0 = a.Y, y1 = b.Y, j0 = a.J, j1 = b.J;
  for (let k = 1; k <= n; k++) {
    const s = (2 * (mu + k)) / x;
    const t = s * y1 - y0; y0 = y1; y1 = t;
    const u = s * j1 - j0; j0 = j1; j1 = u; // J upwards is stable while the order stays below x
  }
  const Y = y0, Yp = (nu / x) * Y - y1; // 10.6.2
  let J = j0, Jp = (nu / x) * J - j1;
  if (nu + 1 > x) { // past the turning point upward J is unstable: use J'/J from the continued fraction and the Wronskian 10.5.2
    const f = cf1(nu, x); J = 2 / (Math.PI * x) / (Yp - f * Y); Jp = f * J;
  }
  return { J, Y, Jp, Yp, method: n ? `Hankel expansion + ${n} recurrence steps` : 'Hankel expansion' };
}

/** J'_ν/J_ν by the continued fraction from 10.6.1 (modified Lentz). */
function cf1(nu: number, x: number) {
  const xi = 1 / x, xi2 = 2 * xi;
  let h = nu * xi; if (h < TINY) h = TINY;
  let b = xi2 * nu, d = 0, c = h;
  for (let i = 1; i <= 200000; i++) {
    b += xi2; d = b - d; if (Math.abs(d) < TINY) d = TINY;
    c = b - 1 / c; if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d; const del = c * d; h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

export const besselY = (nu: number, x: number) => besselJY(nu, x).Y;

/**
 * Cross products for an annulus a ≤ r ≤ b, with c = b/a > 1 (DLMF 10.21(x), where c is written λ):
 *   'value'  F(x) = J_n(x) Y_n(cx) − Y_n(x) J_n(cx)       (10.21.48): the function is zero on both edges
 *   'slope'  G(x) = J'_n(x) Y'_n(cx) − Y'_n(x) J'_n(cx)   (10.21.49): its slope is zero on both edges
 * Zeros x_m = k a give, for example, the TM ('value') and TE ('slope') cut-offs of a coaxial line, the modes of
 * an annular membrane held on both edges, and the decay rates of a pipe wall whose two faces are held at fixed
 * temperature.
 */
export type CrossKind = 'value' | 'slope';
export function crossProduct(n: number, c: number, x: number, kind: CrossKind = 'value'): number {
  const A = besselJY(n, x), B = besselJY(n, c * x);
  return kind === 'value' ? A.J * B.Y - A.Y * B.J : A.Jp * B.Yp - A.Yp * B.Jp;
}

/** McMahon-type expansion of the m-th zero, DLMF 10.21.50 with 10.21.51 ('value') or 10.21.52 ('slope'). */
export function crossZeroAsymptotic(n: number, c: number, m: number, kind: CrossKind = 'value'): number {
  const mu = 4 * n * n, L3 = (c ** 3 - 1) / (c - 1), L5 = (c ** 5 - 1) / (c - 1), f3 = 6 * (4 * c) ** 3, f5 = 5 * (4 * c) ** 5;
  const [al, p, q, r] = kind === 'value'
    ? [(m * Math.PI) / (c - 1), (mu - 1) / (8 * c), ((mu - 1) * (mu - 25) * L3) / f3, ((mu - 1) * (mu * mu - 114 * mu + 1073) * L5) / f5]
    : [((m - 1) * Math.PI) / (c - 1), (mu + 3) / (8 * c), ((mu * mu + 46 * mu - 63) * L3) / f3, ((mu ** 3 + 185 * mu * mu - 2053 * mu + 1899) * L5) / f5];
  return al + p / al + (q - p * p) / al ** 3 + (r - 4 * p * q + 2 * p ** 3) / al ** 5;
}

/** First `count` positive zeros of a cross product: scan in steps of a fraction of π/(c−1), then safeguarded secant. */
export function crossZeros(n: number, c: number, count: number, kind: CrossKind = 'value'): number[] {
  if (!(c > 1)) return []; // the two edges coincide: no gap, no modes
  const out: number[] = [], step = Math.min(0.25, Math.PI / (c - 1) / 10);
  const F = (x: number) => crossProduct(n, c, x, kind);
  let lo = 1e-4, flo = F(lo);
  while (out.length < count && lo < 1e4) {
    const hi = lo + step, fhi = F(hi);
    if (flo === 0) out.push(lo);
    else if (flo < 0 !== fhi < 0) {
      let a = lo, b = hi, fa = flo, fb = fhi;
      for (let k = 0; k < 200 && b - a > 4e-16 * b; k++) {
        let m = b - (fb * (b - a)) / (fb - fa);
        if (!(m > a && m < b) || k % 3 === 2) m = 0.5 * (a + b); // bisect every third step so the bracket always shrinks
        const fm = F(m);
        if (fm === 0) { a = b = m; break; }
        if (fa < 0 !== fm < 0) { b = m; fb = fm; } else { a = m; fa = fm; }
      }
      out.push(0.5 * (a + b));
    }
    lo = hi; flo = fhi;
  }
  return out;
}
