/* ==========================================================================
   Function glyphs: a small, real plot of the function that characterises a
   topic (J0 for the cylinder, cos for the wall, a damped cosine for an
   oscillator...). They are thumbnails for recognition, computed from the
   actual functions; a few use simple closed forms noted inline.
   ========================================================================== */
import { besselJ } from '../numerics/special';
import { squareWavePartial } from '../numerics/series';
import { kelvin } from '../numerics/kelvin';
import { lambertW0, lambertWm1 } from '../numerics/lambertw';
import { e1 } from '../numerics/expint';
import { ai, bi } from '../numerics/airy';
import { legendreP } from '../numerics/legendre';
import { chebT } from '../numerics/chebyshev';
import { gammaP, poissonCdf } from '../numerics/incgamma';
import { jacobi } from '../numerics/jacobi';
import { knifeEdgeLoss } from '../numerics/diffraction';
import { struveH, pistonImpedance } from '../numerics/struve';
import { mathieuA, mathieuB } from '../numerics/mathieu';
import { bucklingMode, GREENHILL_Q } from '../numerics/heavyColumn';
import { theta } from '../numerics/theta';
import { zeta } from '../numerics/polylog';
import { ibeta } from '../numerics/incbeta';
import { kummerM } from '../numerics/kummer';
import { Ci, Si } from '../numerics/sici';
import { hermitePsi } from '../numerics/hermite';

export const GLYPHS = [
  'cos', 'j0', 'sinc', 'exp-decay', 'exp-rise', 'cosh', 'damped', 'erfc', 'deflection', 'beam-mode', 'log', 'inv-square', 'kirsch',
  'pendulum', 'contact', 'bode', 'step2', 'square', 'gauss', 'linear', 'skin', 'loop-field', 'sampled', 'gamma', 'spread',
  'lambert-w', 'expint', 'friction', 'diode', 'drawdown', 'line-source', 'airy', 'rainbow', 'heavy-column', 'airy-well', 'legendre', 'orbit', 'chebyshev', 'lowpass', 'incgamma', 'oc-curve', 'jacobi-sn', 'knife-edge', 'struve', 'piston', 'mathieu', 'parametric',
  'modes', 'orthogonal', 'envelope', 'quadrature', 'root', 'staircase', 'membrane', 'modified-bessel', 'helix', 'resonance', 'kelvin', 'torque-speed', 'spec-box', 'ellip-ke', 'womersley', 'cornu', 'curvature-ramp',
  'theta', 'flash-rise', 'zeta', 'planck', 'ibeta', 't-interval', 'kummer', 'graetz', 'sici', 'dipole', 'hermite', 'laser-beam', 'bernoulli', 'trapezoid', 'prolate', 'spectrum', 'pearcey', 'wake',
] as const;
export type Glyph = (typeof GLYPHS)[number];

type Pts = [number, number][];
const span = (n: number, f: (x: number) => number, a = 0, b = 1): Pts => Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return [x, f(x)]; });
const norm = (pts: Pts): Pts => { const m = Math.max(...pts.map(([, y]) => Math.abs(y))) || 1; return pts.map(([x, y]) => [x, y / m]); };
/** Abramowitz & Stegun 7.1.26 (|error| < 1.5e-7): adequate for a thumbnail, not used for any computed result. */
const erfc = (x: number) => { const t = 1 / (1 + 0.3275911 * x); return t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x); };
/** Complete elliptic integral K(k) by the arithmetic–geometric mean. */
/** E(k) by midpoint quadrature (thumbnail only). */
const E_ = (k: number) => { let s = 0; for (let i = 0; i < 64; i++) { const t = ((i + 0.5) / 64) * (Math.PI / 2); s += Math.sqrt(1 - k * k * Math.sin(t) ** 2); } return (s * Math.PI) / 128; };
const ellK = (k: number) => { let a = 1, b = Math.sqrt(1 - k * k); for (let i = 0; i < 20; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]; return Math.PI / (2 * a); };

/** Returns 1–3 series on x ∈ [0, 1], y roughly in [−1, 1], plus whether to draw the zero line. */
function series(g: Glyph): { s: Pts[]; zero: boolean; dots?: Pts } {
  switch (g) {
    case 'cos': return { s: [span(80, (x) => Math.cos(2.5 * Math.PI * x))], zero: true };
    case 'j0': return { s: [span(120, (x) => besselJ(0, 22 * x))], zero: true };
    case 'sinc': return { s: [span(120, (x) => (x === 0 ? 1 : Math.sin(22 * x) / (22 * x)))], zero: true };
    case 'exp-decay': return { s: [span(60, (x) => Math.exp(-4 * x))], zero: true };
    case 'exp-rise': return { s: [span(60, (x) => 1 - Math.exp(-4 * x))], zero: true };
    case 'cosh': return { s: [span(60, (x) => Math.cosh(2.4 * (1 - x)) / Math.cosh(2.4))], zero: true };
    case 'damped': return { s: [span(160, (x) => Math.exp(-3.2 * x) * Math.cos(26 * x))], zero: true };
    case 'erfc': return { s: [0.15, 0.4, 1].map((t) => span(60, (x) => erfc(x / (0.35 * Math.sqrt(t))))), zero: true };
    case 'deflection': return { s: [span(60, (x) => -(x * x * (3 - x)) / 2)], zero: true };
    case 'beam-mode': { const b = 1.8751, s = 0.7341; return { s: [norm(span(80, (x) => Math.cosh(b * x) - Math.cos(b * x) - s * (Math.sinh(b * x) - Math.sin(b * x))))], zero: true }; }
    case 'log': return { s: [span(60, (x) => 1 - Math.log(1 + 9 * x) / Math.log(10))], zero: true };
    case 'inv-square': return { s: [norm(span(60, (x) => 0.2 + 1 / (0.5 + x) ** 2)), norm(span(60, (x) => 0.2 - 1 / (0.5 + x) ** 2))], zero: true };
    case 'kirsch': return { s: [span(60, (x) => { const r = 1 + 3 * x; return (1 + 1 / (2 * r * r) + 3 / (2 * r ** 4)) / 3; })], zero: true };
    case 'pendulum': return { s: [span(60, (x) => (2 * ellK(Math.sin((x * 0.95 * Math.PI) / 2)) / Math.PI - 1) / 1.6)], zero: true };
    case 'contact': return { s: [span(80, (x) => { const u = 2 * x - 1; return Math.abs(u) < 0.7 ? Math.sqrt(1 - (u / 0.7) ** 2) : 0; })], zero: true };
    case 'bode': return { s: [2, 4].map((n) => span(60, (x) => { const w = 10 ** (2 * x - 1); return 1 / Math.sqrt(1 + w ** (2 * n)); })), zero: true };
    case 'step2': return { s: [0.2, 0.7].map((z) => span(100, (x) => { const t = 14 * x, wd = Math.sqrt(1 - z * z); return 0.8 * (1 - Math.exp(-z * t) * (Math.cos(wd * t) + (z / wd) * Math.sin(wd * t))); })), zero: true };
    case 'square': return { s: [span(200, (x) => 0.8 * squareWavePartial(2 * Math.PI * (x - 0.5), 6))], zero: true };
    case 'gauss': return { s: [0.08, 0.18].map((w) => span(80, (x) => Math.exp(-(((x - 0.5) / w) ** 2) / 2))), zero: true };
    case 'linear': return { s: [span(2, (x) => x)], zero: true };
    case 'skin': return { s: [1, 0.25].map((d) => span(60, (x) => Math.exp((x - 1) / d))), zero: true };
    case 'loop-field': return { s: [span(80, (x) => (1 + (6 * (x - 0.5)) ** 2) ** -1.5)], zero: true };
    case 'sampled': return { s: [span(100, (x) => Math.sin(2 * Math.PI * 2.2 * x))], zero: true, dots: span(9, (x) => Math.sin(2 * Math.PI * 2.2 * x)) };
    case 'gamma': return { s: [span(80, (x) => { const z = 0.35 + 3.6 * x; return Math.min(1, gammaLite(z) / 6); })], zero: true };
    case 'spread': return { s: [0.04, 0.1, 0.2].map((w) => span(80, (x) => (0.04 / w) ** 0.5 * Math.exp(-(((x - 0.5) / w) ** 2) / 2))), zero: true };
    case 'modes': return { s: [1, 3, 5].map((k) => span(80, (x) => Math.cos((k * Math.PI * x) / 2) / (k === 1 ? 1 : 1.4))), zero: true };
    case 'orthogonal': return { s: [span(80, (x) => Math.sin(Math.PI * x) * Math.sin(2 * Math.PI * x) * 1.6)], zero: true };
    // W₀ from the branch point and W₋₁ below it (x ∈ [−1/e, 2.5] mapped to [0, 1])
    case 'lambert-w': return { s: [span(80, (x) => lambertW0(-1 / Math.E + x * (2.5 + 1 / Math.E)) / 1.2), span(60, (x) => Math.max(-1, lambertWm1(-1 / Math.E * (1 - x) - 1e-12) / 3.2), 0, 0.16)], zero: true };
    // E₁ on a logarithmic x axis, 10⁻³ … 10
    case 'expint': return { s: [span(80, (x) => e1(10 ** (-3 + 4 * x)) / 6.4)], zero: true };
    // friction factor against log Re: laminar line falling, then a family of flattening turbulent curves (Haaland, thumbnail only)
    case 'friction': return { s: [span(40, (x) => 1 - 1.4 * x, 0, 0.36), ...[1e-4, 1e-3, 1e-2].map((rr) => span(50, (x) => { const Re = 10 ** (3.6 + 4.4 * x); return (1 / (-1.8 * Math.log10((rr / 3.7) ** 1.11 + 6.9 / Re)) ** 2) * 9 - 0.1; }, 0.3, 1))], zero: false };
    // a diode's exponential I–V curve and a resistor's straight load line crossing it
    case 'diode': return { s: [span(60, (x) => Math.min(1, 0.002 * (Math.exp(7 * x) - 1))), span(2, (x) => 0.9 - 0.9 * x)], zero: true };
    // drawdown cone around a well: −E₁(r²) mirrored about the well
    case 'drawdown': return { s: [span(80, (x) => -Math.min(1, e1(Math.max(1e-6, (6 * (x - 0.5)) ** 2) * 0.4 + 1e-9) / 2.2))], zero: true };
    // temperature rise of a line source against log time: E₁ climbing to the straight line
    case 'line-source': return { s: [span(80, (x) => e1(10 ** (1 - 4 * x)) / 6.4), span(2, (x) => (-0.5772156649 - Math.log(10 ** (1 - 4 * (0.35 + 0.65 * x)))) / 6.4, 0.35, 1)], zero: true };
    // Ai and Bi: Ai oscillating on the left and dying away on the right, Bi climbing
    case 'airy': return { s: [span(120, (x) => 2.2 * ai(-10 + 13 * x)), span(120, (x) => Math.min(1, 1.3 * bi(-10 + 13 * x)), 0, 0.97)], zero: true };
    // rainbow intensity against angle: Ai²(−x) with the bright first peak and supernumeraries, dark band outside
    case 'rainbow': return { s: [span(120, (x) => 3.4 * ai(-(9 - 12 * x)) ** 2 - 0.9)], zero: false };
    // a clamped pole bowing under its own weight: Greenhill's mode, base on the left, free top on the right
    case 'heavy-column': { const m = bucklingMode(GREENHILL_Q, 0, 60); return { s: [m.y.map((yv, i) => [1 - m.xi[i], -0.75 + 1.5 * yv] as [number, number]).reverse()], zero: false }; }
    // a linear well V = z with its first three Airy states drawn at their energies (z = 7x)
    case 'airy-well': return { s: [span(2, (x) => -0.9 + 1.9 * x), ...[2.338, 4.088, 5.521].map((a) => { const E = -0.9 + (1.9 * a) / 7; return span(70, (x) => E + 0.3 * (ai(7 * x - a) / 0.54), 0, Math.min(1, (a + 1.6) / 7)); })], zero: false };
    // P₁ … P₄ on [−1, 1]
    case 'legendre': return { s: [4, 2, 3].map((n) => span(80, (x) => legendreP(n, 2 * x - 1))), zero: true };
    // node angle drifting through a year: a Sun-synchronous line and a drifting one
    // node drift against inclination, −cos i, crossing the Sun's steady rate just past 90°
    case 'orbit': return { s: [span(60, (x) => -0.85 * Math.cos(Math.PI * x)), span(2, () => 0.12)], zero: true };
    // T₅ on [−1, 1] and a little beyond: equal ripple, then a steep climb
    case 'chebyshev': return { s: [span(90, (x) => Math.max(-1.6, Math.min(1.6, chebT(5, -1.08 + 2.16 * x))) / 1.6)], zero: true };
    // Butterworth and Chebyshev gain against log frequency: flat, then falling, the Chebyshev with ripple and a steeper edge
    case 'lowpass': return { s: [span(80, (x) => Math.max(-1, 0.5 * Math.log10(1 / (1 + (10 ** (2 * x - 1)) ** 8)) / 2 + 0.6)), span(80, (x) => Math.max(-1, 0.5 * Math.log10(1 / (1 + 0.25 * chebT(4, 10 ** (2 * x - 1)) ** 2)) / 2 + 0.6))], zero: false };
    // P(3, x) rising and Q(3, x) falling: the two tails of the gamma distribution
    case 'incgamma': return { s: [span(80, (x) => 1.7 * gammaP(3, 9 * x) - 0.85), span(80, (x) => 0.85 - 1.7 * gammaP(3, 9 * x))], zero: false };
    // chance of passing a demonstration test against the true life: no failures allowed, and three
    case 'oc-curve': return { s: [span(80, (x) => 1.7 * poissonCdf(0, 2.303 / 10 ** (2 * x - 0.6)) - 0.85), span(80, (x) => 1.7 * poissonCdf(3, 6.681 / 10 ** (2 * x - 0.6)) - 0.85)], zero: false };
    // sn at k = 0.99 against sin: the flattened, squarer wave
    case 'jacobi-sn': return { s: [span(90, (x) => 0.85 * jacobi(x * 4 * 3.3566, 0.99).sn), span(90, (x) => 0.85 * Math.sin((x * 4 * 3.3566 * Math.PI) / (2 * 3.3566)))], zero: true };
    // knife-edge loss against ν: a few ripples (gain) before the edge, then a steady climb
    // H₀ and H₁ on 0 ≤ x ≤ 16; piston R₁ and X₁ against log ka from 0.05 to 20
    case 'struve': return { s: [span(120, (x) => 0.8 * struveH(0, 16 * x)), span(120, (x) => 0.8 * struveH(1, 16 * x))], zero: true };
    case 'piston': return { s: [span(100, (x) => 0.75 * pistonImpedance(0.05 * 400 ** x).R1), span(100, (x) => 0.75 * pistonImpedance(0.05 * 400 ** x).X1)], zero: true };
    // a₀, b₁, a₁, b₂ against q on 0 ≤ q ≤ 6; a parametrically growing swing (closed form e^{μt} sin)
    case 'mathieu': return { s: [0, 1, 2].flatMap((n) => [span(60, (x) => (mathieuA(n, 6 * x) + 2) / 8)].concat(n ? [span(60, (x) => (mathieuB(n, 6 * x) + 2) / 8)] : [])), zero: false };
    case 'parametric': return { s: [span(140, (x) => 0.12 * Math.exp(2.2 * x) * Math.sin(2 * Math.PI * 7 * x))], zero: true };
    case 'knife-edge': return { s: [span(90, (x) => 0.85 - 0.06 * knifeEdgeLoss(-3 + 8 * x))], zero: false };
    case 'envelope': return { s: [span(120, (x) => besselJ(0, 30 * x)), span(60, (x) => Math.min(1, Math.sqrt(2 / (Math.PI * 30 * Math.max(x, 0.02)))), 0.05, 1)], zero: true };
    case 'quadrature': return { s: [span(60, (x) => Math.sin(Math.PI * x) * 0.9)], zero: true, dots: [0.0469, 0.2308, 0.5, 0.7692, 0.9531].map((x) => [x, Math.sin(Math.PI * x) * 0.9]) };
    case 'root': return { s: [span(60, (x) => 0.9 * Math.sin(Math.PI * (x - 0.3)))], zero: true, dots: [[0.3, 0]] };
    case 'staircase': return { s: [span(10, (x) => Math.exp(-3 * x)).flatMap(([x, y], i, a) => (i ? [[x, a[i - 1][1]], [x, y]] : [[x, y]]) as Pts)], zero: true };
    case 'membrane': return { s: [0, 1, 2].map((n) => norm(span(80, (x) => besselJ(n, [2.4048, 3.8317, 5.1356][n] * x)))).map((p, i) => p.map(([x, y]) => [x, y / (i ? 1.3 : 1)] as [number, number])), zero: true };
    case 'modified-bessel': return { s: [span(60, (x) => Math.min(1, besselI0Lite(3 * x) / besselI0Lite(3))), span(60, (x) => Math.min(1, 0.12 / Math.max(x, 0.02) ** 0.9))], zero: true };
    case 'resonance': return { s: [0.1, 0.3].map((z) => norm(span(120, (x) => { const r = 2.5 * x; return 1 / Math.sqrt((1 - r * r) ** 2 + (2 * z * r) ** 2); }))).map((p, i) => p.map(([x, y]) => [x, y * (i ? 0.6 : 1)] as [number, number])), zero: true };
    case 'kelvin': return { s: [span(100, (x) => kelvin(8 * x).ber / 21), span(100, (x) => kelvin(8 * x).bei / 21)], zero: true };
    case 'torque-speed': return { s: [span(2, (x) => 1 - x), span(80, (x) => Math.min(1, 0.95 * (1 - Math.exp(-6 * x)) + 0.6 * Math.exp(-18 * x) * (x > 0.02 ? 1 : x / 0.02)))], zero: true };
    case 'spec-box': return { s: [span(140, (x) => { const t = 14 * x, z = 0.45, wd = Math.sqrt(1 - z * z); return 0.85 * (1 - Math.exp(-z * t) * (Math.cos(wd * t) + (z / wd) * Math.sin(wd * t))); }), span(2, () => 0.85 * 1.2), span(2, () => 0.85 * 1.02)], zero: true };
    case 'womersley': return { s: [span(80, (x) => 1 - (2 * x - 1) ** 2), span(80, (x) => 0.55 * (1 - Math.exp(-14 * (1 - Math.abs(2 * x - 1))))), span(80, (x) => -0.4 * (1 - Math.exp(-6 * (1 - Math.abs(2 * x - 1)))) + 0.55 * Math.exp(-8 * (1 - Math.abs(2 * x - 1))) * (1 - Math.exp(-40 * (1 - Math.abs(2 * x - 1)))))], zero: true };
    case 'ellip-ke': return { s: [span(100, (x) => (ellK(0.995 * x) - 1.2) / 2.6), span(100, (x) => (E_(0.995 * x) - 1.2) / 2.6)], zero: false };
    // Cornu spiral (C(t), S(t)), −3.2 ≤ t ≤ 3.2, x scaled so the 72×44 thumbnail keeps its aspect
    case 'cornu': return { s: [cornuLite(3.2, 320).map(([c, sv]) => [0.5 + 0.375 * c, sv / 0.75] as [number, number])], zero: false };
    // curvature along a turn: ramp–arc–ramp with transitions, and the step of a plain arc
    case 'curvature-ramp': return { s: [[[0, 0], [0.2, 0], [0.4, 0.85], [0.6, 0.85], [0.8, 0], [1, 0]], [[0, 0], [0.3, 0], [0.3, 0.85], [0.7, 0.85], [0.7, 0], [1, 0]]], zero: false };
    case 'theta': return { s: [0.12, 0.35, 0.9].map((q) => span(70, (x) => 0.45 * theta(3, Math.PI * (2 * x - 1), q) - 0.55)), zero: false };
    case 'flash-rise': return { s: [span(80, (x) => 1.6 * theta(4, 0, Math.PI * Math.max(x * 0.6, 1e-4)) - 0.8), span(80, (x) => 1.6 * theta(4, 0, Math.PI * Math.max(x * 0.6, 1e-4)) * Math.exp(-0.9 * x) - 0.8)], zero: false };
    case 'zeta': return { s: [span(60, (x) => Math.max(-1, zeta(-5 + 10 * x) / 6), 0, 0.584), span(60, (x) => Math.min(1, zeta(-5 + 10 * x) / 6), 0.616, 1)], zero: true };
    case 'planck': { const B = (l: number, T: number) => 1 / (l ** 5 * Math.expm1(1 / (l * T))); return { s: [1, 0.85, 0.7].map((T) => span(80, (x) => (0.95 * B(Math.max(x, 0.02), T)) / B(0.2014, 1))), zero: true }; }
    case 'ibeta': return { s: ([[1, 4], [4, 4], [6, 1.4]] as const).map(([a, b]) => span(70, (x) => 1.7 * ibeta(a, b, x) - 0.85)), zero: false };
    case 't-interval': return { s: ([[0.75, 0.46], [0.25, 0.26], [-0.25, 0.15], [-0.75, 0.08]] as const).map(([y, w]) => [[0.5 - w, y], [0.5 + w, y]] as Pts), zero: false, dots: [0.75, 0.25, -0.25, -0.75].map((y) => [0.5, y]) };
    case 'kummer': return { s: [-0.6, -2.4, -4.2].map((a) => span(80, (x) => 0.95 * Math.exp(-7 * x) * kummerM(a, 1, 14 * x))), zero: true };
    case 'graetz': return { s: [40, 8, 2.2].map((p) => span(60, (x) => 0.9 * (1 - Math.abs(2 * x - 1) ** p))).concat([[[0, 0], [1, 0]]]), zero: false };
    case 'sici': return { s: [span(110, (x) => 0.5 * Si(20 * x)), span(110, (x) => Math.max(-1, 0.5 * Ci(20 * Math.max(x, 0.004))))], zero: true };
    case 'dipole': return { s: [Array.from({ length: 121 }, (_, i) => { const t = (i / 120) * 2 * Math.PI, st = Math.sin(t), r = Math.abs(st) < 1e-6 ? 0 : (Math.cos((Math.PI / 2) * Math.cos(t)) / st) ** 2; return [0.5 + 0.48 * r * st, 0.95 * r * Math.cos(t) * 0.96] as [number, number]; }), [[0.5, -0.9], [0.5, 0.9]]], zero: false };
    case 'hermite': return { s: [span(60, (x) => hermitePsi(0, 10 * x - 5)), span(100, (x) => hermitePsi(4, 10 * x - 5) * 1.3)], zero: true };
    case 'laser-beam': return { s: [1, 0.6, -0.6, -1].map((k) => span(60, (x) => k * 0.2 * Math.sqrt(1 + (6 * (x - 0.3)) ** 2))), zero: true };
    case 'bernoulli': return { s: [span(60, (x) => 5 * (x * x - x + 1 / 6)), span(60, (x) => 17 * (x ** 3 - 1.5 * x * x + 0.5 * x))], zero: true };
    case 'trapezoid': { const f = (x: number) => 0.9 * Math.sin(Math.PI * (0.06 + 0.88 * x)) * (1 - 0.35 * x); return { s: [span(60, f), span(4, f), ...[0.25, 0.5, 0.75].map((x) => [[x, 0], [x, f(x)]] as Pts)], zero: true }; }
    case 'prolate': return { s: [[0.95, 1.5], [0.95, 5]].map(([h, k]) => span(60, (x) => h * Math.exp(-k * (2 * x - 1) ** 2) * (1 - (2 * x - 1) ** 2 * Math.exp(-k / 2)))).concat([span(60, (x) => { const u = 2 * x - 1; return 2.9 * u * Math.exp(-5 * u * u); })]), zero: true };
    case 'spectrum': { const db = (b: number, a: number, w: number) => a - w * b * b, y = (v: number) => Math.max(-0.85, v); return { s: [span(160, (x) => y(Math.max(db(x - 0.35, 0.95, 900), db(x - 0.72, 0.05, 900)))), span(160, (x) => y(0.95 - 0.62 * Math.log10(1 + (60 * (x - 0.35)) ** 2) / 2.2 - 0.25))], zero: false }; }
    case 'pearcey': return { s: [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((t) => [0, 1].map((x) => [x, (-4 * t ** 3 - 2 * (1 - 5 * x) * t) / 5.2] as [number, number])), zero: false };
    case 'wake': return { s: [0.4, 0.65, 0.9].map((n) => Array.from({ length: 81 }, (_, i) => { const t = ((i - 40) / 80) * Math.PI; return [(n * (5 * Math.cos(t) - Math.cos(3 * t))) / 4, 2.2 * n * (Math.sin(t) + Math.sin(3 * t)) / 4] as [number, number]; })), zero: false };
    case 'helix': return { s: [span(160, (x) => Math.sin(12 * Math.PI * x) * 0.8), span(160, (x) => Math.sin(12 * Math.PI * x + Math.PI) * 0.8)], zero: false };
  }
}
/** Rough Γ for the thumbnail only (Stirling with shift). */
function gammaLite(z: number): number { let p = 1; while (z < 6) { p *= z; z += 1; } return Math.sqrt((2 * Math.PI) / z) * (z / Math.E) ** z / p; }
/** Cornu spiral by midpoint sums of the defining integrals (thumbnail only; the library uses src/numerics/fresnel.ts). */
function cornuLite(T: number, n: number): Pts {
  const h = (2 * T) / n, out: Pts = [];
  let c = 0, s = 0; // start at t = −T: C(−T) = −C(T), so accumulate from 0 to −T first
  for (let i = 0; i < n / 2; i++) { const t = -(i + 0.5) * h; c -= Math.cos((Math.PI / 2) * t * t) * h; s -= Math.sin((Math.PI / 2) * t * t) * h; }
  out.push([c, s]);
  for (let i = 0; i < n; i++) { const t = -T + (i + 0.5) * h; c += Math.cos((Math.PI / 2) * t * t) * h; s += Math.sin((Math.PI / 2) * t * t) * h; out.push([c, s]); }
  return out;
}
function besselI0Lite(x: number): number { let s = 1, t = 1; for (let k = 1; k < 25; k++) { t *= (x * x) / (4 * k * k); s += t; } return s; }

const cache = new Map<string, string>();
export function glyphSvg(g: string | undefined, w = 72, h = 44): string {
  if (!g || !(GLYPHS as readonly string[]).includes(g)) return `<svg class="glyph" width="${w}" height="${h}" aria-hidden="true"></svg>`;
  const key = `${g}${w}${h}`;
  if (cache.has(key)) return cache.get(key)!;
  const raw = series(g as Glyph), zero = raw.zero, dots = raw.dots;
  const s = raw.s.map((p) => p.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))); // a stray NaN would blank the whole path
  const ys = s.flat().map(([, y]) => y);
  const lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), pad = 4;
  const X = (x: number) => pad + x * (w - 2 * pad), Y = (y: number) => h - pad - ((y - lo) / (hi - lo || 1)) * (h - 2 * pad);
  const path = (p: Pts) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join('');
  const cls = ['g1', 'g2', 'g3'];
  const out = `<svg class="glyph" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${zero ? `<line class="g0" x1="${pad}" x2="${w - pad}" y1="${Y(0)}" y2="${Y(0)}"/>` : ''}${s.map((p, i) => `<path class="${cls[i] ?? 'g3'}" d="${path(p)}"/>`).join('')}${(dots ?? []).map(([x, y]) => `<circle class="gd" cx="${X(x)}" cy="${Y(y)}" r="2.2"/>`).join('')}</svg>`;
  cache.set(key, out);
  return out;
}
