/* ==========================================================================
   Kummer function explorer, and laminar heat transfer in a pipe (Graetz)
   Numerics: src/numerics/kummer.ts, src/numerics/graetz.ts
   ========================================================================== */
import { kummerFns as KM, graetzFns as GZ } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, css, fT, minus, onTheme, rampAt, readColours, sig, sizeCanvas } from './chart';
import { observeResize } from '../app/resize';
import { getDigits } from './digits';
import { appKit, explorerKit, fig, warn } from './kit';

type Pt = [number, number];
const grid = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/* ---------------- Explorer ---------------- */
/** The elementary or named function that M(a, b, x) reduces to, if any. */
function special(a: number, b: number): string {
  const near = (v: number) => Math.abs(v) < 1e-9, whole = (v: number) => near(v - Math.round(v));
  if (near(a - b)) return 'eˣ, because a = b';
  if (near(a)) return '1, because a = 0';
  if (whole(a) && a < 0) return `a polynomial of degree ${-a}${b === 0.5 || b === 1.5 ? `: the Hermite polynomial H${b === 0.5 ? 'ₙ of even order' : 'ₙ/x of odd order'} in √x` : `: the Laguerre polynomial of order ${-a}, scaled`}`;
  if (whole(a - b) && a > b) return `eˣ times a polynomial of degree ${Math.round(a - b)}`; // Kummer's transformation of the line above
  if (near(a - 1) && near(b - 2)) return '(eˣ − 1)/x';
  if (near(b - 2 * a)) return 'e<sup>x/2</sup> x<sup>½−a</sup> times the Bessel function I of order a − ½, up to a constant'; // DLMF 13.6.9
  if (near(b - a - 1)) return a === 0.5 ? 'the error function (at −x²)' : 'the incomplete gamma function (at −x)';
  return 'none of the everyday ones';
}
export const mountKummerExplorer: MountFn = (el, _p, ctx) => {
  const K = explorerKit(el, ctx, {
    prefix: 'km', init: { a: -3.5, b: 1, x: 8 },
    specs: [{ key: 'a', label: 'Parameter a', unit: '', min: -40, max: 10, step: 0.05 }, { key: 'b', label: 'Parameter b', unit: '', min: 0.5, max: 10, step: 0.05 }, { key: 'x', label: 'Evaluate at x', unit: '', min: -60, max: 60, step: 0.1 }],
    a: { cls: 'ka', title: '<span class="ka-t"></span>', aria: 'Kummer function times a decaying exponential', lg: [['s1', 'chosen a'], ['sm thin', 'a − 1 and a + 1']] },
    b: { cls: 'kb', title: '<b>Digits lost</b> if the series is simply added up', aria: 'Digits lost by the power series', lg: [['s1', 'lost to cancellation'], ['sm dash', 'all a double has']] },
  }, () => draw());
  const { S, q } = K;
  /** What is drawn: M itself on the negative side; for x > 0, M times the exponential that keeps it in the frame (M grows like eˣ for a > 0, and swings within e^{x/2} for a < 0). */
  const rate = () => (S.x < 0 ? 0 : S.a > 0 ? 1 : 0.5);
  const f = (a: number, x: number) => Math.exp(-rate() * x) * KM.kummerM(a, S.b, x);
  const tick = (v: number) => (v !== 0 && (Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3) ? sig(v, 2) : String(+v.toPrecision(6)).replace('-', '−'));
  const A = new Chart(q('.ka'), { h: 260, yf: tick, pick: (v) => K.set({ x: +v.toFixed(1) }), hover: (v) => { const y = f(S.a, v); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`x = ${v.toFixed(2)}`, ...(rate() ? [`curve ${sig(y, 4)}`] : []), `M ${sig(KM.kummerM(S.a, S.b, v), 4)}`] }; } }, K.tip('ka'));
  const loss = (x: number) => { const r = KM.kummerSeries(S.a, S.b, x), m = KM.kummerM(S.a, S.b, x); return Math.min(30, Math.max(0, Math.log10((r.loss * Math.abs(r.value)) / Math.abs(m)))); };
  const B = new Chart(q('.kb'), { h: 260, hover: (v) => ({ x: v, pts: [{ y: loss(v), cls: 'dot1' }], rows: [`x = ${v.toFixed(1)}`, `${loss(v).toFixed(1)} digits lost`] }) }, K.tip('kb'));
  function draw() {
    const X = Math.max(20, 1.4 * Math.abs(S.x), Math.min(60, 4.6 * Math.max(0, -S.a + S.b / 2))), neg = S.x < 0, xs = neg ? grid(400, -X, 0) : grid(400, 0, X), c = (a: number) => xs.map((x) => [x, f(a, x)] as Pt), pts = c(S.a);
    const ys = pts.map((p) => p[1]), top = Math.max(1, ...ys), bot = Math.min(0, ...ys);
    q('.ka-t').innerHTML = neg ? '<b>M(a, b, x)</b> for negative x' : S.a > 0 ? '<b>e<sup>−x</sup> M(a, b, x)</b>, which goes like x<sup>a−b</sup>' : '<b>e<sup>−x/2</sup> M(a, b, x)</b>, with the growth taken out';
    A.set({ xd: neg ? [-X, 0] : [0, X], yd: [bot - 0.05 * (top - bot), top + 0.05 * (top - bot)], xl: 'x', series: [{ pts: c(S.a - 1), cls: 'sm thin' }, { pts: c(S.a + 1), cls: 'sm thin' }, { pts, cls: 's1' }], dots: [{ x: S.x, y: f(S.a, S.x), cls: 'dotr' }] });
    B.set({ xd: [-60, 60], yd: [0, 30], xl: 'x', yl: 'digits', series: [{ pts: [[-60, 16], [60, 16]], cls: 'sm dash' }, { pts: grid(240, -60, 60).map((x) => [x, loss(x)] as Pt), cls: 's1' }], dots: [{ x: S.x, y: loss(S.x), cls: 'dotr' }] });
    const d = getDigits(), r = KM.kummerInfo(S.a, S.b, S.x), how = { series: 'power series (DLMF 13.2.2)', recurrence: 'recurrence in a (DLMF 13.3.1)', 'Taylor steps': 'Taylor steps of the differential equation (DLMF 13.2.1)' }[r.method];
    K.value(`M(${minus(S.a)}, ${S.b}, ${minus(S.x)}) = ${sig(r.value, d)}`, [
      ['Derivative dM/dx', sig(KM.kummerMPrime(S.a, S.b, S.x), d)],
      ['This one is', special(S.a, S.b)],
      ['Method', S.x < 0 && S.a !== S.b ? `M = eˣ M(b − a, b, −x) (DLMF 13.2.39), then the ${r.method === 'series' ? 'power series' : how}` : how],
      ['Accuracy', 'about 10<sup>−11</sup>, relative (checked for −250 ≤ a ≤ 100, |x| ≤ 400), except very near a zero of M'],
    ]);
  }
  draw();
  return () => { K.undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Laminar flow in a pipe with a wall at one temperature ---------------- */
interface Fluid { n: string; rho: number; cp: number; k: number; mu: number }
const FLUIDS: Record<string, Fluid> = {
  oil: { n: 'Mineral oil ISO VG 46, 60 °C', rho: 845, cp: 2000, k: 0.13, mu: 0.0177 },
  egw: { n: 'Ethylene glycol and water 50 %, 40 °C', rho: 1057, cp: 3420, k: 0.398, mu: 0.0022 },
  water: { n: 'Water, 40 °C', rho: 992, cp: 4179, k: 0.631, mu: 0.000653 },
  blood: { n: 'Blood, 37 °C', rho: 1050, cp: 3617, k: 0.52, mu: 0.0035 },
};
type GS = { fl: string; D: number; L: number; V: number; Ti: number; Tw: number };
const oil: GS = { fl: 'oil', D: 10, L: 3, V: 2, Ti: 70, Tw: 30 };
export const mountGraetz: MountFn = (el, _p, ctx) => {
  const K = appKit<GS>(el, ctx, {
    prefix: 'gz', init: oil,
    presets: {
      oil: { label: 'Hydraulic oil cooler tube, 10 mm × 3 m', v: {} },
      solar: { label: 'Solar collector riser, glycol, 8 mm × 2 m', v: { fl: 'egw', D: 8, L: 2, V: 1, Ti: 30, Tw: 60 } },
      micro: { label: 'Water in a 0.5 mm cooling channel, 50 mm long', v: { fl: 'water', D: 0.5, L: 0.05, V: 0.03, Ti: 25, Tw: 60 } },
      blood: { label: 'Blood warmer, 3 mm × 1.5 m', v: { fl: 'blood', D: 3, L: 1.5, V: 0.15, Ti: 10, Tw: 40 } },
      fast: { label: 'Water at 5 L/min in 10 mm: no longer laminar', v: { fl: 'water', D: 10, L: 2, V: 5, Ti: 20, Tw: 60 } },
    },
    selects: [{ key: 'fl', label: 'Fluid (properties held constant)', options: Object.entries(FLUIDS).map(([k, f]) => [k, f.n]) }],
    specs: [
      { key: 'D', label: 'Inside diameter D', unit: 'mm', min: 0.1, max: 50, log: true },
      { key: 'L', label: 'Length', unit: 'm', min: 0.01, max: 100, log: true },
      { key: 'V', label: 'Flow rate', unit: 'L/min', min: 0.001, max: 100, log: true },
      { key: 'Ti', label: 'Fluid enters at', unit: '°C', min: -20, max: 200, step: 1 },
      { key: 'Tw', label: 'Wall temperature', unit: '°C', min: -20, max: 200, step: 1 },
    ],
    figs: [
      fig({ cls: 'pp', title: '<b>Temperature inside the pipe</b> · flow from left to right, the whole length; diameter exaggerated', aria: 'Temperature field in the pipe', canvas: 760, note: '' }, true),
      fig({ cls: 'tm', title: '<b>Along the pipe</b>', aria: 'Mean and centre temperature along the pipe', lg: [['s1', 'mean (what a mixed sample reads)'], ['s2', 'centre line'], ['sm dash', 'wall']], dock: true }),
      fig({ cls: 'nu', title: '<b>Nusselt number hD/k</b>, both scales logarithmic', aria: 'Local and mean Nusselt number', lg: [['s1', 'average from the inlet'], ['s2', 'local'], ['sm dash', '3.657'], ['dotr', 'this pipe']] }),
    ].join(''),
    note: 'Laminar flow whose velocity profile is already the full parabola, a wall held at one temperature from the inlet on, constant properties. If the oil next to the wall is much thicker or thinner than the rest, multiply h by (μ/μ<sub>wall</sub>)<sup>0.14</sup> (Sieder and Tate).',
  }, () => update());
  const { S, q } = K;
  let xs1 = 1; // x* at the outlet
  const Tof = (th: number) => S.Tw + (S.Ti - S.Tw) * th;
  const len = (m: number) => (m >= 1000 ? `${sig(m / 1000, 3)} km` : m >= 1 ? `${sig(m, 3)} m` : `${sig(m * 1000, 3)} mm`);
  const A = new Chart(q('.tm'), { h: 240, hover: (v) => { const x = (v / S.L) * xs1, a = Tof(GZ.thetaMean(x)), b = Tof(GZ.thetaProfile(x, 0)); return { x: v, pts: [{ y: a, cls: 'dot1' }, { y: b, cls: 'dot1' }], rows: [`${len(v)} from the inlet`, `mean ${fT(a)} °C`, `centre ${fT(b)} °C`] }; } }, K.tip('tm'));
  const lx = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 ? `10<tspan dy="-5" font-size="10">${minus(Math.round(v))}</tspan>` : '');
  const B = new Chart(q('.nu'), { h: 250, ylog: true, xf: lx, hover: (v) => { const x = 10 ** v; return { x: v, pts: [{ y: GZ.nuMean(x), cls: 'dot1' }, { y: GZ.nuLocal(x), cls: 'dot1' }], rows: [`x* = ${sig(x, 3)}`, `average ${sig(GZ.nuMean(x), 4)}`, `local ${sig(GZ.nuLocal(x), 4)}`] }; } }, K.tip('nu'));
  const lgs = grid(200, -5, 0), nuM = lgs.map((v) => [v, GZ.nuMean(10 ** v)] as Pt), nuL = lgs.map((v) => [v, GZ.nuLocal(10 ** v)] as Pt);
  const cv = q<HTMLCanvasElement>('.pp'), off = document.createElement('canvas');
  const NR = 26, NX = 180, rs = grid(NR - 1, 0, 1), modes = GZ.graetzModes(), R = rs.map((r) => Float64Array.from(modes.lam, (l, n) => modes.C[n] * GZ.graetzR(l, r)));
  function paint() {
    const w = cv.clientWidth, dims = sizeCanvas(cv, Math.round(Math.max(92, w * 0.2)));
    if (!dims) return;
    const C = readColours(), hot = S.Ti > S.Tw;
    off.width = NX; off.height = 2 * NR - 1;
    const c2 = off.getContext('2d')!, img = c2.createImageData(NX, 2 * NR - 1);
    for (let i = 0; i < NX; i++) {
      const x = ((i + 0.5) / NX) * xs1, e = Float64Array.from(modes.lam, (l) => Math.exp(-2 * l * l * x));
      for (let j = 0; j < NR; j++) {
        let t = 0;
        if (x < GZ.X_SERIES) t = GZ.thetaProfile(x, rs[j]); else for (let n = 0; n < e.length && e[n] > 1e-12; n++) t += R[j][n] * e[n];
        const col = rampAt(C, hot ? t : 1 - t);
        for (const row of j ? [NR - 1 - j, NR - 1 + j] : [NR - 1]) { const p = 4 * (row * NX + i); img.data[p] = col[0]; img.data[p + 1] = col[1]; img.data[p + 2] = col[2]; img.data[p + 3] = 255; }
      }
    }
    c2.putImageData(img, 0, 0);
    const { ctx: g, h, dpr } = dims, wall = 5 * dpr;
    g.imageSmoothingEnabled = true; g.drawImage(off, 0, wall, w * dpr, h * dpr - 2 * wall);
    g.fillStyle = css(rampAt(C, hot ? 0 : 1)); g.fillRect(0, 0, w * dpr, wall); g.fillRect(0, h * dpr - wall, w * dpr, wall);
  }
  function update() {
    const f = FLUIDS[S.fl], D = S.D / 1000, Q = S.V / 60000, V = Q / ((Math.PI * D * D) / 4), Re = (f.rho * V * D) / f.mu, Pr = (f.cp * f.mu) / f.k;
    xs1 = S.L / (D * Re * Pr);
    const nu = GZ.nuMean(xs1), h = (nu * f.k) / D, th = GZ.thetaMean(xs1), To = Tof(th), heat = f.rho * Q * f.cp * (S.Ti - To), turb = Re > 2300;
    const xs = grid(160, 0, S.L), lo = Math.min(S.Ti, S.Tw), hi = Math.max(S.Ti, S.Tw), pad = 0.06 * (hi - lo || 1);
    A.set({ xd: [0, S.L], yd: [lo - pad, hi + pad], xl: 'distance from the inlet, m', yl: '°C', series: [{ pts: [[0, S.Tw], [S.L, S.Tw]], cls: 'sm dash' }, { pts: xs.map((x) => [x, Tof(GZ.thetaProfile((x / S.L) * xs1, 0))] as Pt), cls: 's2' }, { pts: xs.map((x) => [x, Tof(GZ.thetaMean((x / S.L) * xs1))] as Pt), cls: 's1' }] });
    B.set({ xd: [-5, 0], yd: [3, 100], xl: 'x* = x/(D·Re·Pr)', series: [{ pts: [[-5, 3.6568], [0, 3.6568]], cls: 'sm dash' }, { pts: nuL, cls: 's2' }, { pts: nuM, cls: 's1' }], dots: xs1 >= 1e-5 && xs1 <= 1 ? [{ x: Math.log10(xs1), y: nu, cls: 'dotr', r: 5 }] : [] });
    const T = (v: number) => `${fT(v)} °C`, entry = 0.0335 * D * Re * Pr, dev = 0.056 * Re * D, bad = turb ? warn('laminar formula: not valid here') : '';
    q('.pp-n').textContent = turb ? 'At this Reynolds number the real flow is turbulent: it mixes, and this picture does not apply.' : `The layer that has felt the wall is thin at first and grows to the centre. From about ${len(entry)} on, heat transfer is within 5 % of its final value.`;
    K.readouts([
      ['Fluid leaves at', `${T(To)}<small> (${sig(100 * (1 - th), 3)} % of the way to the wall)</small>${bad}`, true],
      ['Heat exchanged', `${Math.abs(heat) >= 1000 ? `${sig(Math.abs(heat) / 1000, 3)} kW` : `${sig(Math.abs(heat), 3)} W`}<small> ${heat >= 0 ? 'given up by the fluid' : 'taken up by the fluid'}</small>${bad}`, true],
      ['Reynolds number', `${sig(Re, 3)}${turb ? warn('above 2300: turbulent, use Gnielinski’s formula instead') : '<small> (laminar)</small>'}`],
      ['Average coefficient h', `${sig(h, 3)} W/(m²·K)<small> (Nu = ${sig(nu, 3)})</small>${bad}`],
    ], [
      ['Mean velocity', `${sig(V, 3)} m/s`],
      ['Prandtl number', sig(Pr, 3)],
      ['x* = L/(D·Re·Pr)', sig(xs1, 3)],
      ['h if you had used Nu = 3.66 throughout', `${sig((3.6568 * f.k) / D, 3)} W/(m²·K)`],
      ['Thermal entrance ends near (local Nu within 5 %)', len(entry)],
      ['Velocity profile needs about 0.056 Re·D to form', `${len(dev)}${!turb && dev > 0.3 * S.L ? warn('(long: real heat transfer is somewhat higher)') : ''}`],
      ['Pressure drop 32μVL/D²', `${sig((32 * f.mu * V * S.L) / (D * D) / 1000, 3)} kPa`],
      ['Fully developed Nu with uniform heat flux instead', '4.364<small> (48/11)</small>'],
    ]);
    paint();
  }
  update();
  const ro = observeResize(cv, paint), th = onTheme(paint);
  return () => { A.destroy(); B.destroy(); ro.disconnect(); th(); };
};
