/* ==========================================================================
   Pearcey integral explorer (coalescing saddles), and the ship wake
   Numerics: src/numerics/pearcey.ts, src/numerics/shipWake.ts
   ========================================================================== */
import { pearceyFns as PC, wakeFns as WK } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, css, divergeAt, minus, onTheme, rampAt, readColours, sig, sizeCanvas } from './chart';
import { observeResize } from '../app/resize';
import { getDigits } from './digits';
import { appKit, explorerKit, fig } from './kit';

type Pt = [number, number];
const grid = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const DEG = Math.PI / 180;

/* ---------------- Explorer ---------------- */
const X0 = 12, Y0 = -9, Y1 = 5, PX = 241, PY = 141;
let map: { g: Float32Array; max: number } | null = null; // |Ψ₂| over the picture: the same for every setting
export const mountPearceyExplorer: MountFn = (el, _p, ctx) => {
  const K = explorerKit(el, ctx, {
    prefix: 'pc', init: { x: 2, y: -5 },
    specs: [{ key: 'x', label: 'Across, x', unit: '', min: -12, max: 12, step: 0.05 }, { key: 'y', label: 'Along, y', unit: '', min: -9, max: 5, step: 0.05 }],
    a: { cls: 'pm', title: '<b>|Ψ₂(x, y)|</b>, brightest where the colour is strongest · tap to choose a point', aria: 'Map of the size of the Pearcey integral', canvas: 560, note: 'Line: the cusp 27x² = −8y³. Three rays reach each point inside it, one ray each point outside.' },
    b: { cls: 'pcut', title: '<b>Cut across the picture</b> at the chosen y', aria: 'Cut through the Pearcey pattern', lg: [['s1', '|Ψ₂|'], ['cross', 'edges of the cusp'], ['dotr', 'x']] },
  }, () => draw());
  const { S, q } = K;
  const cv = q<HTMLCanvasElement>('.pm'), off = document.createElement('canvas');
  cv.style.cursor = 'crosshair'; cv.style.touchAction = 'manipulation';
  cv.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(); K.set({ x: +(-X0 + (2 * X0 * (e.clientX - r.left)) / r.width).toFixed(2), y: +(Y1 - ((Y1 - Y0) * (e.clientY - r.top)) / r.height).toFixed(2) }); });
  const B = new Chart(q('.pcut'), { h: 300, pick: (v) => K.set({ x: +v.toFixed(2) }), hover: (v) => { const y = PC.pearceyAbs(v, S.y); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`x = ${v.toFixed(2)}`, `|Ψ| ${sig(y, 4)}`] }; } }, K.tip('pcut'));
  function paint() {
    const w = cv.clientWidth, dims = sizeCanvas(cv, Math.round((w * (Y1 - Y0)) / (2 * X0))); if (!dims) return;
    if (!map) { const g = PC.pearceyGrid(grid(PX - 1, -X0, X0), grid(PY - 1, Y1, Y0)); map = { g, max: Math.max(...g) }; }
    const C = readColours(); off.width = PX; off.height = PY;
    const c2 = off.getContext('2d')!, img = c2.createImageData(PX, PY);
    for (let i = 0; i < PX * PY; i++) { const c = rampAt(C, map.g[i] / map.max); img.data[4 * i] = c[0]; img.data[4 * i + 1] = c[1]; img.data[4 * i + 2] = c[2]; img.data[4 * i + 3] = 255; }
    c2.putImageData(img, 0, 0);
    const { ctx: g, h, dpr } = dims, sx = (x: number) => ((x + X0) / (2 * X0)) * w * dpr, sy = (y: number) => ((Y1 - y) / (Y1 - Y0)) * h * dpr;
    g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, w * dpr, h * dpr);
    g.strokeStyle = css(C.ink); g.lineWidth = 1.3 * dpr;
    for (const s of [1, -1]) { g.beginPath(); grid(80, 0, 9).forEach((v, i) => { const X = sx(s * PC.cuspEdge(-v)), Y = sy(-v); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); }
    g.beginPath(); g.arc(sx(S.x), sy(S.y), 5 * dpr, 0, 2 * Math.PI); g.fillStyle = css(C.red); g.fill(); g.strokeStyle = css(C.bg); g.lineWidth = 2 * dpr; g.stroke();
  }
  function draw() {
    const xs = grid(360, -X0, X0), e = PC.cuspEdge(S.y);
    B.set({ xd: [-X0, X0], yd: [0, Math.max(3, 1.08 * Math.max(...xs.map((x) => PC.pearceyAbs(x, S.y))))], xl: 'x', series: [{ pts: xs.map((x) => [x, PC.pearceyAbs(x, S.y)] as Pt), cls: 's1' }], vlines: S.y < 0 && e < X0 ? [{ x: -e, cls: 'cross' }, { x: e, cls: 'cross' }] : [], dots: [{ x: S.x, y: PC.pearceyAbs(S.x, S.y), cls: 'dotr' }] });
    const d = getDigits(), [re, im] = PC.pearcey(S.x, S.y), rays = PC.cuspRays(S.x, S.y);
    K.value(`|Ψ₂(${minus(S.x)}, ${minus(S.y)})| = ${sig(Math.hypot(re, im), d)}`, [
      ['Ψ₂', `${sig(re, d)} ${im < 0 ? '−' : '+'} ${sig(Math.abs(im), d)}i`],
      ['Rays through this point', `${rays.length}, at t = ${rays.map((t) => sig(t, 4)).join(', ')}`],
      ['Edge of the cusp at this y', S.y < 0 ? `x = ±${sig(e, 4)}` : 'none for y ≥ 0'],
      ['Method', 'integral along a path shifted into the complex plane, where the integrand dies out quickly'],
      ['Accuracy', 'about 10<sup>−12</sup> over the picture'],
    ]);
    paint();
  }
  draw();
  const ro = observeResize(cv, paint), th = onTheme(paint);
  return () => { K.undig(); B.destroy(); ro.disconnect(); th(); };
};

/* ---------------- Ship wake ---------------- */
type WS = { V: number; L: number };
const KN = 0.514444;
const yacht: WS = { V: 7, L: 10 };
const FMAX = 3; // the pattern hardly changes beyond; keeps the sums short
const HALF = 0.4; // the picture is ±0.4 of its length wide
export const mountShipWake: MountFn = (el, _p, ctx) => {
  let raf = 0;
  const K = appKit<WS>(el, ctx, {
    prefix: 'wk', init: yacht,
    presets: {
      yacht: { label: 'Sailing yacht, 10 m, at 7 knots', v: {} },
      duck: { label: 'Duck, 35 cm, at 1.4 knots', v: { V: 1.4, L: 0.35 } },
      ship: { label: 'Container ship, 300 m, at 22 knots', v: { V: 22, L: 300 } },
      ferry: { label: 'Fast ferry, 40 m, at 35 knots', v: { V: 35, L: 40 } },
      speed: { label: 'Speedboat, 6 m, at 30 knots', v: { V: 30, L: 6 } },
    },
    specs: [{ key: 'V', label: 'Speed', unit: 'knots', min: 0.5, max: 60, log: true }, { key: 'L', label: 'Waterline length', unit: 'm', min: 0.1, max: 400, log: true }],
    figs: [
      fig({ cls: 'wv', title: '<b>The wake from above</b> · the boat moves to the left', aria: 'Wave pattern behind the boat seen from above', canvas: 900, dock: true, note: '' }, true),
      fig({ cls: 'wa', title: '<b>Height of the waves against angle</b>, ten wavelengths behind', aria: 'Wave height against the angle from the track', lg: [['s1', 'relative height'], ['dotr', 'highest']] }),
    ].join(''),
    note: 'Deep, calm water and a steady, straight course. The hull is replaced by a smooth, round patch of pressure about as wide as the hull is long, so the angles and wavelengths are right but the heights are only relative: a sharp bow adds short waves that a smooth patch does not make.',
  }, () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); });
  const { S, q } = K;
  const cv = q<HTMLCanvasElement>('.wv'), off = document.createElement('canvas');
  let NX = 0, NY = 0, XW = 0, LH = 0, xs: number[] = [], ys: number[] = [];
  const deg = grid(56, 0, 28);
  /** Lengths here are in units of V²/g; the hull is 1/F² long. The wake shown is six transverse wavelengths or two hulls long, whichever is more; from F = 1 up, where the waves are short against that, always the same number of hulls. */
  const size = (F: number) => {
    LH = 1 / Math.max(F, 0.1) ** 2; XW = Math.max(12 * Math.PI * Math.min(1, LH), 2 * LH);
    [NX, NY] = F > 0.6 || F < 0.2 ? [480, 121] : [240, 61]; xs = grid(NX - 1, XW / NX / 2, XW * (1 - 0.5 / NX)); ys = grid(NY - 1, 0, HALF * (XW + 0.55 * LH));
  };
  let field: { g: Float64Array; top: number } | null = null, cur: Pt[] = [];
  const fr = () => WK.froude(S.V * KN, S.L);
  const A = new Chart(q('.wa'), { h: 220, hover: (v) => { const p = cur[Math.round(v * 2)]; return p ? { x: p[0], pts: [{ y: p[1], cls: 'dot1' }], rows: [`${p[0]}° from the track`, `${sig(100 * p[1], 2)} % of the highest`] } : null; } }, K.tip('wa'));
  function paint() {
    const w = cv.clientWidth, dims = sizeCanvas(cv, Math.round(w * 2 * HALF)); if (!dims || !field) return;
    const C = readColours(), rows = 2 * NY - 1; off.width = NX; off.height = rows;
    const c2 = off.getContext('2d')!, img = c2.createImageData(NX, rows);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const c = divergeAt(C, field.g[j * NX + i] / field.top);
      for (const r of j ? [NY - 1 - j, NY - 1 + j] : [NY - 1]) { const p = 4 * (r * NX + i); img.data[p] = c[0]; img.data[p + 1] = c[1]; img.data[p + 2] = c[2]; img.data[p + 3] = 255; }
    }
    c2.putImageData(img, 0, 0);
    const { ctx: g, h, dpr } = dims, sc = (w * dpr) / (XW + 0.55 * LH), x0 = 0.55 * LH * sc, cy = (h * dpr) / 2, HH = cy;
    g.fillStyle = css(C.bg); g.fillRect(0, 0, w * dpr, h * dpr);
    g.imageSmoothingEnabled = true; g.drawImage(off, x0, cy - HH, XW * sc, 2 * HH);
    g.strokeStyle = css(C.ink); g.lineWidth = 1.5 * dpr; g.setLineDash([6 * dpr, 5 * dpr]);
    for (const s of [1, -1]) { g.beginPath(); g.moveTo(x0, cy); g.lineTo(x0 + XW * sc, cy + s * XW * sc * Math.tan(WK.KELVIN_ANGLE)); g.stroke(); }
    g.setLineDash([]);
    // the hull, centred on the origin and to scale
    const Lh = LH * sc, b = Lh * 0.16;
    g.fillStyle = css(C.ink); g.beginPath(); g.moveTo(x0 - Lh / 2, cy); g.quadraticCurveTo(x0 - Lh / 6, cy - b * 1.3, x0 + Lh / 2, cy - b); g.lineTo(x0 + Lh / 2, cy + b); g.quadraticCurveTo(x0 - Lh / 6, cy + b * 1.3, x0 - Lh / 2, cy); g.fill();
  }
  const m3 = (v: number) => (v >= 1000 ? `${sig(v / 1000, 3)} km` : v >= 1 ? `${sig(v, 3)} m` : `${sig(v * 100, 3)} cm`);
  function update() {
    const V = S.V * KN, F = fr(), k = 1 / (4 * Math.min(F, FMAX) ** 2), lam = WK.transverseWavelength(V);
    size(Math.min(F, FMAX));
    const g = WK.wakeGrid(xs, ys, k), far = Array.from(g).filter((_, i) => i % NX > NX / 12).map(Math.abs).sort((a, b) => a - b);
    field = { g, top: far[Math.floor(0.985 * far.length)] || 1 };
    const hs = WK.waveHeightByAngle(k, 20 * Math.PI, deg.map((d) => d * DEG)), mx = Math.max(...hs), at = hs.indexOf(mx);
    cur = deg.map((d, i) => [d, hs[i] / mx]);
    A.set({ xd: [0, 28], yd: [0, 1.1], xl: 'angle from the track, degrees', series: [{ pts: cur, cls: 's1' }], vlines: [{ x: WK.KELVIN_ANGLE / DEG, cls: 'cross', label: 'Kelvin 19.47°' }], dots: [{ x: deg[at], y: 1, cls: 'dotr', r: 5 }] });
    q('.wv-n').innerHTML = `The picture is ${m3(((XW + 0.55 * LH) * S.L) / LH)} long${F < 0.1 ? '' : ', with the hull to scale'}. Red: crests. Blue: troughs. Dashed: 19.47° either side of the track.${F > FMAX ? ' Drawn for Froude number 3; the real pattern is narrower still.' : ''}${F < 0.1 ? ' The waves are too short to draw for the whole hull, so it is drawn too small.' : ''}${F < 0.3 ? ' At this Froude number a smooth hull would hardly make waves: the picture is scaled up to show the pattern.' : ''}`;
    const hull = WK.hullSpeed(S.L) / KN;
    K.readouts([
      ['Half-angle of the wake', '19.47°<small> (arcsin ⅓, at any speed)</small>', true],
      ['Highest waves at', at === 0 ? 'the track itself' : `±${deg[at]}°${deg[at] < 15 ? '<small> (a narrower V, as fast boats show)</small>' : ''}`, true],
      ['Waves straight behind are apart by', m3(lam)],
      ['Froude number V/√(gL)', `${sig(F, 3)}<small>${F < 0.35 ? ' (easy cruising)' : F < 0.5 ? ' (near hull speed: drag climbs steeply)' : F < 1 ? ' (past hull speed)' : ' (planing)'}</small>`],
    ], [
      ['Speed', `${sig(V, 3)} m/s = ${sig(V * 3.6, 3)} km/h`],
      ['Hull speed, wavelength = length', `${sig(hull, 3)} knots`],
      ['Period of those waves at a fixed buoy, 2πV/g', `${sig((2 * Math.PI * V) / WK.G0, 3)} s`],
      ['Depth needed to count as deep, half a wavelength', m3(lam / 2)],
      ['Wavelength at the edge, two-thirds of that', m3((2 * lam) / 3)],
    ]);
    paint();
  }
  update();
  const ro = observeResize(cv, paint), th = onTheme(paint);
  return () => { cancelAnimationFrame(raf); A.destroy(); ro.disconnect(); th(); };
};
