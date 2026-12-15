/* ==========================================================================
   The rainbow in Airy's theory.

   A ray entering a sphere of index n at impact parameter b = sin i (in units
   of the radius a), refracted to r (sin i = n sin r) and reflected p times
   inside, is turned through the deviation
       D(b) = 2(i − r) + p(π − 2r).
   D has a minimum D_R at cos²i = (n² − 1)/(p(p + 2)) (Descartes): light piles
   up there, and that is the geometric rainbow, at an angle π − D_R from the
   point opposite the sun (about 42° for the primary bow, p = 1).

   Waves smooth the pile-up. Near the minimum D ≈ D_R + ½D''(b − b_R)², and
   the phase of the wave leaving direction θ along the ray b obeys
   dφ/db = ka (D(b) − θ) (k = 2π/λ; the semiclassical form of the
   partial-wave sum, Ford & Wheeler 1959). Integrating the cubic phase across
   the drop gives the Airy integral (DLMF 9.5.1):
       amplitude ∝ Ai(−x),   x = (2(ka)²/D'')^{1/3} (θ − D_R),
   so the intensity follows Ai²(−x): it oscillates for x > 0 (inside the bow:
   the supernumerary arcs) and dies away for x < 0 (outside, Alexander's dark
   band). The brightest point sits at the first maximum of Ai², x = −a'₁ =
   1.0188, not at the geometric angle.
   ========================================================================== */
import { airy, airyZero } from './airy';

/** Absolute refractive index of water (relative to vacuum) at 20 °C, λ in µm (0.182–1.129 µm): Sellmeier fit of Daimon & Masumura, Appl. Opt. 46 (2007) 3811. */
export function waterIndexVacuum(lamUm: number): number {
  const L2 = lamUm * lamUm;
  const B = [0.5684027565, 0.1726177391, 0.02086189578, 0.1130748688], C = [0.005101829712, 0.01821153936, 0.02620722293, 10.69792721];
  let s = 1;
  for (let i = 0; i < 4; i++) s += (B[i] * L2) / (L2 - C[i]);
  return Math.sqrt(s);
}
/** Refractive index of standard dry air (15 °C, 101.325 kPa, 450 ppm CO₂), λ in µm: Ciddor, Appl. Opt. 35 (1996) 1566, eq. 1. */
export function airIndex(lamUm: number): number {
  const s2 = 1 / (lamUm * lamUm);
  return 1 + 1e-8 * (5792105 / (238.0185 - s2) + 167917 / (57.362 - s2));
}
/** Index of water relative to the surrounding air — what refraction at a raindrop's surface depends on (1.3330 at 589 nm). */
export const waterIndex = (lamUm: number) => waterIndexVacuum(lamUm) / airIndex(lamUm);

/** Deviation D(b) and its first two derivatives with respect to b = sin i, for p internal reflections. */
export function deviation(b: number, n: number, p = 1) {
  const i = Math.asin(b), r = Math.asin(b / n);
  const c1 = Math.sqrt(1 - b * b), c2 = Math.sqrt(n * n - b * b);
  return {
    D: 2 * (i - r) + p * (Math.PI - 2 * r),
    D1: 2 / c1 - (2 * (p + 1)) / c2,
    D2: (2 * b) / c1 ** 3 - (2 * (p + 1) * b) / c2 ** 3,
  };
}

/** The rainbow ray: b_R, the minimum deviation D_R, the bow's radius π − D_R (primary; for p = 2 the secondary's radius is D_R − π), and D'' there. */
export function rainbowRay(n: number, p = 1) {
  const cosi = Math.sqrt((n * n - 1) / (p * (p + 2))), b = Math.sqrt(1 - cosi * cosi);
  const d = deviation(b, n, p);
  return { b, i: Math.asin(b), D: d.D, D2: d.D2, radius: p === 1 ? Math.PI - d.D : d.D - Math.PI };
}

/** Airy's scale: x per radian of deviation, (2(ka)²/D'')^{1/3}, with a and λ in the same units. */
export const airyScale = (a: number, lam: number, n: number, p = 1) => Math.cbrt((2 * ((2 * Math.PI * a) / lam) ** 2) / rainbowRay(n, p).D2);

/** x at deviation θ (rad) for a drop of radius a and wavelength λ (same units). */
export const airyArg = (theta: number, a: number, lam: number, n: number, p = 1) => airyScale(a, lam, n, p) * (theta - rainbowRay(n, p).D);

/** Ai² of the first maximum, Ai(a'₁)² = 0.2874…: Airy intensity normalised to 1 at the brightest point. */
export const AI2_MAX = (() => { const x = airyZero(1, 'aip').x; return airy(x).ai ** 2; })();
/** Positions x of the first few maxima of Ai²(−x): −a'_k. */
export const intensityMaxima = (count: number) => Array.from({ length: count }, (_, k) => -airyZero(k + 1, 'aip').x);

/** Normalised Airy intensity Ai²(−x)/Ai²max at deviation θ. */
export const airyIntensity = (theta: number, a: number, lam: number, n: number, p = 1) => airy(-airyArg(theta, a, lam, n, p)).ai ** 2 / AI2_MAX;

/** Angular positions (deviation, rad) of the main bow and the supernumeraries for one wavelength; and the geometric angle. */
export function bowAngles(a: number, lam: number, n: number, count = 3) {
  const R = rainbowRay(n), s = airyScale(a, lam, n);
  return { geometric: R.D, maxima: intensityMaxima(count).map((x) => R.D + x / s), spacing: (intensityMaxima(2)[1] - intensityMaxima(2)[0]) / s };
}

/**
 * Independent check of the cubic (Airy) approximation: the phase integral ∫ exp(i ka ∫(D(b) − θ)db) db over the whole
 * rainbow region, evaluated by brute-force quadrature with a smooth taper (no expansion of D). Returns |∫|² for a list of θ.
 */
export function phaseIntegralIntensity(thetas: number[], ka: number, n: number, halfWidth = 0.12, N = 20000): number[] {
  const R = rainbowRay(n), b0 = R.b - halfWidth, b1 = Math.min(0.999999, R.b + halfWidth), h = (b1 - b0) / N;
  // cumulative ∫ D db by the trapezium rule on the same grid
  const Dg = new Float64Array(N + 1), cum = new Float64Array(N + 1);
  for (let j = 0; j <= N; j++) Dg[j] = deviation(b0 + j * h, n).D;
  for (let j = 1; j <= N; j++) cum[j] = cum[j - 1] + 0.5 * h * (Dg[j] + Dg[j - 1]);
  return thetas.map((th) => {
    let re = 0, im = 0;
    for (let j = 0; j <= N; j++) {
      const u = (j / N) * 2 - 1, w = Math.exp(-((u / 0.6) ** 8)) * (j === 0 || j === N ? 0.5 : 1); // flat-topped taper
      const ph = ka * (cum[j] - th * j * h);
      re += w * Math.cos(ph); im += w * Math.sin(ph);
    }
    return (re * re + im * im) * h * h;
  });
}

/* ---- colour: CIE 1931 2° matching functions (Wyman, Sloan & Shirley, JCGT 2 (2013), multi-lobe fit) and sRGB ---- */
const lobe = (l: number, a: number, b: number, g: number, d: number) => { const t = (l - b) * (l < b ? g : d); return a * Math.exp(-0.5 * t * t); };
export function cieXYZ(nm: number): [number, number, number] {
  return [
    lobe(nm, 0.362, 442.0, 0.0624, 0.0374) + lobe(nm, 1.056, 599.8, 0.0264, 0.0323) + lobe(nm, -0.065, 501.1, 0.049, 0.0382),
    lobe(nm, 0.821, 568.8, 0.0213, 0.0247) + lobe(nm, 0.286, 530.9, 0.0613, 0.0322),
    lobe(nm, 1.217, 437.0, 0.0845, 0.0278) + lobe(nm, 0.681, 459.0, 0.0385, 0.0725),
  ];
}
/** XYZ → linear sRGB (IEC 61966-2-1 matrix, D65). */
export const xyzToLinearRGB = ([X, Y, Z]: number[]): [number, number, number] => [
  3.2406 * X - 1.5372 * Y - 0.4986 * Z,
  -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
  0.0557 * X - 0.204 * Y + 1.057 * Z,
];
export const srgbGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** Wavelength grid for white light, nm. */
export const WAVELENGTHS = Array.from({ length: 32 }, (_, i) => 390 + i * 10); // 390 … 700 nm

/**
 * Colour of the bow at deviation θ for equal-energy white light: Σ_λ λ^{−1/3} Ai²(−x_λ) × (x̄, ȳ, z̄)(λ).
 * (Per drop the Airy intensity carries a factor (ka)^{1/3}; the Fresnel factors, which vary little across the visible, are left out.)
 * sunBlur averages over the sun's disc (0.53° across) with the weights of a uniform disc seen edge-on.
 */
export function bowXYZ(theta: number, aUm: number, sunBlur: boolean): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  const offs = sunBlur ? SUN_OFFSETS : [[0, 1]];
  for (const nm of WAVELENGTHS) {
    const n = waterIndex(nm / 1000), cmf = cieXYZ(nm), wl = (nm / 550) ** (-1 / 3);
    let I = 0;
    for (const [o, w] of offs) I += w * airyIntensity(theta + o, aUm, nm / 1000, n);
    for (let c = 0; c < 3; c++) out[c] += wl * I * cmf[c];
  }
  return out;
}
const SUN_R = (0.533 / 2) * (Math.PI / 180);
/** 15-point quadrature of a uniform disc of angular radius SUN_R projected on one axis (weights ∝ √(1 − u²)). */
export const SUN_OFFSETS: [number, number][] = (() => {
  const m = 15, pts: [number, number][] = [];
  let s = 0;
  for (let j = 0; j < m; j++) { const u = -1 + (2 * (j + 0.5)) / m, w = Math.sqrt(1 - u * u); pts.push([u * SUN_R, w]); s += w; }
  return pts.map(([o, w]) => [o, w / s] as [number, number]);
})();
