/* ==========================================================================
   Hermite polynomial explorer, and laser beams (Hermite–Gauss modes)
   Numerics: src/numerics/hermite.ts, src/numerics/laserBeam.ts
   ========================================================================== */
import { hermiteFns as HM, laserBeamFns as LB } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, css, minus, onTheme, rampAt, readColours, sig, sizeCanvas } from './chart';
import { observeResize } from '../app/resize';
import { getDigits } from './digits';
import { appKit, explorerKit, fig, warn } from './kit';

type Pt = [number, number];
const grid = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const SUB = (n: number) => String(n).replace(/\d/g, (c) => '₀₁₂₃₄₅₆₇₈₉'[+c]);

/* ---------------- Explorer ---------------- */
export const mountHermiteExplorer: MountFn = (el, _p, ctx) => {
  const K = explorerKit(el, ctx, {
    prefix: 'hm', init: { n: 4, x: 1 },
    specs: [{ key: 'n', label: 'Degree n', unit: '', min: 0, max: 60, step: 1 }, { key: 'x', label: 'Evaluate at x', unit: '', min: -15, max: 15, step: 0.01 }],
    a: { cls: 'ha', title: '<b>ψ<sub>n</sub>(x)</b>: H<sub>n</sub>(x) e<sup>−x²/2</sup>, scaled to unit energy', aria: 'Hermite function of the chosen degree', lg: [['s1', 'ψ<sub>n</sub>'], ['sm thin', 'ψ<sub>n</sub>²'], ['cross', 'turning points ±√(2n + 1)']] },
    b: { cls: 'hb', title: '<b>The first six</b>, each drawn at height 2n + 1 inside the parabola x²', aria: 'The first six Hermite functions stacked', lg: [['s1', 'ψ<sub>0</sub> to ψ<sub>5</sub>'], ['sm', 'x²']] },
  }, () => draw());
  const { S, q } = K;
  const A = new Chart(q('.ha'), { h: 270, pick: (v) => K.set({ x: +v.toFixed(2) }), hover: (v) => { const y = HM.hermitePsi(S.n, v); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`x = ${v.toFixed(2)}`, `ψ ${sig(y, 4)}`] }; } }, K.tip('ha'));
  const B = new Chart(q('.hb'), { h: 270 }, K.tip('hb'));
  const xs = grid(300, -5, 5);
  B.set({ xd: [-5, 5], yd: [0, 13], xl: 'x', yticks: [1, 3, 5, 7, 9, 11], series: [{ pts: xs.map((x) => [x, x * x] as Pt), cls: 'sm' }, ...[0, 1, 2, 3, 4, 5].map((n) => ({ pts: xs.map((x) => [x, 2 * n + 1 + 1.3 * HM.hermitePsi(n, x)] as Pt), cls: 's1' }))] });
  function draw() {
    const t = Math.sqrt(2 * S.n + 1), X = Math.max(4, t + 2.2), g = grid(Math.max(300, 12 * S.n), -X, X), p = g.map((x) => HM.hermitePsi(S.n, x));
    A.set({ xd: [-X, X], yd: [-0.72, 0.82], xl: 'x', series: [{ pts: g.map((x, i) => [x, p[i] ** 2] as Pt), cls: 'sm thin' }, { pts: g.map((x, i) => [x, p[i]] as Pt), cls: 's1' }], vlines: [{ x: -t, cls: 'cross' }, { x: t, cls: 'cross' }], dots: Math.abs(S.x) <= X ? [{ x: S.x, y: HM.hermitePsi(S.n, S.x), cls: 'dotr' }] : [] });
    const d = getDigits();
    K.value(`H<sub>${S.n}</sub>(${minus(S.x)}) = ${sig(HM.hermiteH(S.n, S.x), d)}<br>ψ<sub>${S.n}</sub>(${minus(S.x)}) = ${sig(HM.hermitePsi(S.n, S.x), d)}`, [
      ['Zeros', S.n ? `${S.n}, all real, all inside ±√(2n + 1) = ±${sig(t, 4)}` : 'none'],
      ['Mean square width ∫x²ψ²dx', `n + ½ = ${S.n + 0.5}`],
      ['Method', 'the three-term recurrence (DLMF 18.9.1), with the exponential built in from the start so that nothing overflows'],
      ['Accuracy', 'about 10<sup>−14</sup> (checked up to n = 200)'],
    ]);
  }
  draw();
  return () => { K.undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Laser beam ---------------- */
type LS = { lam: number; w0: number; z: number; m: number; n: number; P: number; f: number; a: number };
const hene: LS = { lam: 632.8, w0: 0.4, z: 10, m: 0, n: 0, P: 0.005, f: 100, a: 12 };
const fmtL = (v: number) => (v >= 1000 ? `${sig(v / 1000, 3)} km` : v >= 1 ? `${sig(v, 3)} m` : v >= 1e-3 ? `${sig(v * 1e3, 3)} mm` : `${sig(v * 1e6, 3)} µm`);
const fmtI = (v: number) => { const c = v / 1e4; return c >= 1e6 ? `${sig(c / 1e6, 3)} MW/cm²` : c >= 1e3 ? `${sig(c / 1e3, 3)} kW/cm²` : c >= 1 ? `${sig(c, 3)} W/cm²` : c >= 1e-3 ? `${sig(c * 1e3, 3)} mW/cm²` : `${sig(c * 1e6, 3)} µW/cm²`; };
export const mountLaserBeam: MountFn = (el, _p, ctx) => {
  const K = appKit<LS>(el, ctx, {
    prefix: 'lb', init: hene,
    presets: {
      hene: { label: 'Helium–neon laser across a lab, 10 m', v: {} },
      pointer: { label: 'Red pointer on a wall 100 m away', v: { lam: 650, w0: 0.5, z: 100, P: 0.001, a: 50 } },
      cut: { label: '2 kW fibre laser and a 150 mm cutting lens', v: { lam: 1070, w0: 5, z: 0.5, P: 2000, f: 150, a: 20 } },
      tem: { label: 'The same helium–neon in the TEM₂₁ mode', v: { m: 2, n: 1 } },
      link: { label: 'Satellite link, 10 cm beam, 4000 km', v: { lam: 1550, w0: 50, z: 4e6, P: 1, f: 500, a: 300 } },
    },
    specs: [
      { key: 'lam', label: 'Wavelength', unit: 'nm', min: 150, max: 11000, log: true },
      { key: 'w0', label: 'Waist radius w₀ (1/e²)', unit: 'mm', min: 0.005, max: 500, log: true },
      { key: 'z', label: 'Distance from the waist', unit: 'm', min: 0.01, max: 1e7, log: true, zero: true },
      { key: 'm', label: 'Mode, dark lines across x', unit: '', min: 0, max: 8, step: 1 },
      { key: 'n', label: 'Mode, dark lines across y', unit: '', min: 0, max: 8, step: 1 },
      { key: 'P', label: 'Power', unit: 'W', min: 1e-6, max: 20000, log: true },
      { key: 'a', label: 'Hole or lens diameter there', unit: 'mm', min: 0.05, max: 5000, log: true },
      { key: 'f', label: 'Focal length of a lens there', unit: 'mm', min: 1, max: 10000, log: true },
    ],
    figs: [
      fig({ cls: 'mo', title: '<b>The spot at that distance</b> · brightness across the beam', aria: 'Brightness across the laser beam', canvas: 340, note: '' }, true),
      fig({ cls: 'ca', title: '<b>The beam from the side</b>, its width along x · the vertical scale is stretched', aria: 'Beam radius against distance', lg: [['s1', 'this mode, second-moment edge'], ['sm dash', 'fundamental, 1/e² edge'], ['dotr', 'chosen distance']], dock: true }),
      fig({ cls: 'pr', title: '<b>Brightness along x</b>, summed over y', aria: 'Profile of the mode', lg: [['s1', 'this mode'], ['sm dash', 'fundamental']] }),
    ].join(''),
    note: 'A clean Hermite–Gauss mode in free space, with angles small enough for the paraxial theory (half-angle under about 20°), and thin, perfect lenses. Beyond the hole, the light that its edge scatters is left out.',
  }, () => update());
  const { S, q } = K;
  let W = 1; // fundamental radius at z, mm
  const zu = () => (S.z >= 2000 ? { d: 1000, u: 'km' } : S.z < 0.5 ? { d: 0.001, u: 'mm' } : { d: 1, u: 'm' });
  let cu = zu(), zR = 1;
  const wAt = (z: number) => LB.beamRadius(z, S.w0, zR);
  const A = new Chart(q('.ca'), { h: 230, hover: (v) => { const w = wAt(v * cu.d), k = Math.sqrt(2 * S.m + 1); return { x: v, pts: [{ y: w * k, cls: 'dot1' }, { y: -w * k, cls: 'dot1' }], rows: [`${sig(v, 3)} ${cu.u}`, `radius ${fmtL((w * k) / 1000)}`] }; } }, K.tip('ca'));
  const B = new Chart(q('.pr'), { h: 210, hover: (v) => { const y = LB.lineProfile(S.m, v, W) * W; return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`${sig(v, 3)} mm from the axis`] }; } }, K.tip('pr'));
  const cv = q<HTMLCanvasElement>('.mo'), off = document.createElement('canvas');
  function paint() {
    const w = cv.clientWidth, dims = sizeCanvas(cv, w); if (!dims) return;
    const C = readColours(), N = 121, ext = W * (Math.sqrt(2 * Math.max(S.m, S.n) + 1) + 1.25), px = grid(N - 1, -ext, ext);
    const fx = px.map((x) => LB.lineProfile(S.m, x, W)), fy = px.map((y) => LB.lineProfile(S.n, y, W)), mx = Math.max(...grid(2000, -ext, ext).map((x) => LB.lineProfile(S.m, x, W))) * Math.max(...grid(2000, -ext, ext).map((x) => LB.lineProfile(S.n, x, W)));
    off.width = N; off.height = N;
    const c2 = off.getContext('2d')!, img = c2.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = rampAt(C, (fx[i] * fy[j]) / mx), p = 4 * (j * N + i); img.data[p] = c[0]; img.data[p + 1] = c[1]; img.data[p + 2] = c[2]; img.data[p + 3] = 255; }
    c2.putImageData(img, 0, 0);
    const { ctx: g, dpr } = dims, s = w * dpr, u = s / (2 * ext);
    g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, s, s);
    const ring = (r: number, col: number[], dash: number[]) => { g.beginPath(); g.setLineDash(dash.map((v) => v * dpr)); g.strokeStyle = css(col); g.lineWidth = 1.5 * dpr; g.arc(s / 2, s / 2, r * u, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]); };
    ring(W, C.red, [5, 4]);
    if ((S.a / 2) * u < s * 0.72) ring(S.a / 2, C.ink, []);
    q('.mo-n').textContent = `The picture is ${fmtL((2 * ext) / 1000)} wide. Dashed: radius w of the fundamental, ${fmtL(W / 1000)}.${(S.a / 2) * u < s * 0.72 ? ` Solid: the ${fmtL(S.a / 1000)} hole.` : ' The hole is wider than the picture.'}`;
  }
  function update() {
    const lam = S.lam * 1e-9, w0 = S.w0 / 1000;
    zR = LB.rayleigh(w0, lam); W = LB.beamRadius(S.z, S.w0, zR); cu = zu();
    const kx = Math.sqrt(2 * S.m + 1), ky = Math.sqrt(2 * S.n + 1), k = Math.max(kx, ky), zm = Math.max(1.25 * S.z, S.z > 0.02 * zR ? 0.05 * zR : 3 * zR), zs = grid(200, 0, zm), edge = zs.map((z) => wAt(z));
    if (S.z === 0) cu = zm >= 2000 ? { d: 1000, u: 'km' } : zm < 0.5 ? { d: 0.001, u: 'mm' } : { d: 1, u: 'm' };
    const line = (f: number): Pt[] => zs.map((z, i) => [z / cu.d, f * edge[i]] as Pt), top = 1.15 * kx * edge[200];
    A.set({ xd: [0, zm / cu.d], yd: [-top, top], xl: `distance from the waist, ${cu.u}`, yl: 'radius, mm', areas: [{ pts: line(kx), cls: 'fillb' }, { pts: line(-kx), cls: 'fillb' }], series: [...(S.m ? [{ pts: line(1), cls: 'sm dash' }, { pts: line(-1), cls: 'sm dash' }] : []), { pts: line(kx), cls: 's1' }, { pts: line(-kx), cls: 's1' }], vlines: zR < zm ? [{ x: zR / cu.d, cls: 'cross', label: 'Rayleigh length' }] : [], dots: [{ x: S.z / cu.d, y: kx * W, cls: 'dotr' }, { x: S.z / cu.d, y: -kx * W, cls: 'dotr' }] });
    const ext = W * (kx + 1.25), xs = grid(400, -ext, ext);
    B.set({ xd: [-ext, ext], yd: [0, 0.85], xl: 'distance from the axis, mm', series: [...(S.m ? [{ pts: xs.map((x) => [x, LB.lineProfile(0, x, W) * W] as Pt), cls: 'sm dash' }] : []), { pts: xs.map((x) => [x, LB.lineProfile(S.m, x, W) * W] as Pt), cls: 's1' }], yticks: [0, 0.4, 0.8] });
    const pk = LB.peakIntensity(S.m, S.n, W / 1000, S.P), th = lam / (Math.PI * w0), fo = LB.refocus(w0, S.z, S.f / 1000, lam), pass = LB.throughHole(S.m, S.n, S.a / 2, W), fast = (Math.min(W * k, S.a / 2) / S.f) > 0.35, wide = th * k > 0.35, both = S.m !== S.n;
    // the focus: none if the beam still spreads behind the lens; if the lens cuts off part of the beam, the spot follows from its edge (worked out for the fundamental only)
    const clips = pass < 0.985, real = fo.dist > 0, cut = clips && real && S.m === 0 && S.n === 0 ? LB.clippedFocus(W / 1000, S.a / 2000, fo.dist, lam, S.P) : null, known = real && (!clips || cut);
    const why = real ? 'the lens cuts off part of this mode' : 'none: the beam still spreads behind this lens', two = (f: number, u: (v: number) => string) => (both ? `${u(f * kx)}<small> across x, ${u(f * ky)} across y</small>` : u(f * kx));
    const cone = fast ? warn('(steep cone: the real spot is larger)') : '';
    K.readouts([
      ['Beam diameter there', `${fmtL((2 * W * kx) / 1000)}${S.m !== S.n ? `<small> across x, ${fmtL((2 * W * ky) / 1000)} across y</small>` : ''}`, true],
      ['Brightest point there', fmtI(pk), true],
      ['Through the hole or lens', `${sig(100 * pass, 3)} %${pass < 0.985 ? warn('(it clips the beam)') : ''}`],
      ['Focused by the lens to a spot of', !known ? `—${warn(why)}` : cut ? `${fmtL(cut.d)}<small> diameter, set by the edge of the lens</small>${cone}` : `${two(2 * fo.w0, fmtL)}${both ? '' : '<small> diameter</small>'}${cone}`],
    ], [
      ['Rayleigh length πw₀²/λ', fmtL(zR)],
      ['Full divergence angle far away', `${two(2000 * th, (v) => `${sig(v, 3)} mrad`)}${wide ? warn('half-angle over 20°: too steep for this theory') : ''}`],
      ['Beam quality M² across x and y', `${2 * S.m + 1} and ${2 * S.n + 1}`],
      ['Fundamental radius w there', fmtL(W / 1000)],
      ['Focus lies behind the lens by', real ? fmtL(fo.dist) : '—'],
      ['Depth of focus, ± one Rayleigh length', real && !clips ? `±${fmtL(fo.zR)}` : '—'],
      ['Brightest point in the focus', known ? fmtI(cut ? cut.peak : LB.peakIntensity(S.m, S.n, fo.w0, S.P)) : '—'],
      ['Mode name', `TEM${SUB(S.m)}${SUB(S.n)}`],
    ]);
    paint();
  }
  update();
  const ro = observeResize(cv, paint), th = onTheme(paint);
  return () => { A.destroy(); B.destroy(); ro.disconnect(); th(); };
};
