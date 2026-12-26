/* ==========================================================================
   Theta function explorer, and the laser flash measurement of diffusivity
   Numerics: src/numerics/theta.ts, src/numerics/laserFlash.ts
   ========================================================================== */
import { thetaFns as T, flashFns as LF } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, fTime, legend, minus, sig, timeUnit } from './chart';
import { getDigits } from './digits';
import { appKit, explorerKit, warn } from './kit';

type Pt = [number, number];
const grid = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/* ---------------- Explorer ---------------- */
export const mountThetaExplorer: MountFn = (el, _p, ctx) => {
  const K = explorerKit(el, ctx, {
    prefix: 'th', init: { j: 3, q: 0.3, z: 0.5 },
    selects: [{ key: 'j', label: 'Function', options: [['1', 'θ₁(z, q)'], ['2', 'θ₂(z, q)'], ['3', 'θ₃(z, q)'], ['4', 'θ₄(z, q)']] }],
    specs: [{ key: 'q', label: 'Nome q', unit: '', min: 0, max: 0.98, step: 0.005 }, { key: 'z', label: 'Evaluate at z', unit: '', min: 0, max: 6.28, step: 0.01 }],
    a: { cls: 'ta', title: '<b>θ<sub>j</sub>(z, q)</b> over one full turn', aria: 'The four theta functions against z', lg: [['s1', 'chosen'], ['sm thin', 'the other three']] },
    b: { cls: 'tb', title: '<b>Terms needed</b> for θ<sub>3</sub>(0, q) to 16 digits, by either sum', aria: 'Number of terms needed against the nome', lg: [['s1', 'cosine series in q'], ['s2', 'sum of Gaussians'], ['cross', 'where this page changes over'], ['dotr', 'sum in use']] },
  }, () => draw());
  const { S, q } = K;
  type J = 1 | 2 | 3 | 4;
  const f = (j: J, z: number) => (S.q > 0 ? T.thetaQ(j, z, S.q) : j < 3 ? 0 : 1);
  const A = new Chart(q('.ta'), { h: 260, pick: (v) => K.set({ z: +v.toFixed(3) }), hover: (v) => { const y = f(S.j as J, v); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`z = ${v.toFixed(3)}`, `θ<sub>${S.j}</sub> ${sig(y, 5)}`] }; } }, K.tip('ta'));
  const B = new Chart(q('.tb'), { h: 260, hover: (v) => { const s = T.sOfNome(Math.max(v, 1e-6)); return { x: v, rows: [`q = ${v.toFixed(3)}`, `cosines: ${T.thetaSeries(3, 0, s).terms} terms`, `Gaussians: ${T.thetaImages(0, s, false).terms} terms`] }; } }, K.tip('tb'));
  const qs = grid(196, 0.001, 0.98), nq = qs.map((v) => [v, T.thetaSeries(3, 0, T.sOfNome(v)).terms] as Pt), ni = qs.map((v) => [v, T.thetaImages(0, T.sOfNome(v), false).terms] as Pt);
  function draw() {
    const j = S.j as J, xs = grid(400, 0, 2 * Math.PI), all = ([1, 2, 3, 4] as J[]).map((k) => xs.map((x) => [x, f(k, x)] as Pt));
    const ys = all.flat().map((p) => p[1]), hi = Math.max(...ys), lo = Math.min(...ys);
    A.set({ xd: [0, 2 * Math.PI], yd: [lo - 0.14 * (hi - lo), hi + 0.14 * (hi - lo)], xl: 'z', texts: [{ x: 1.5 * Math.PI, y: f(1, 1.5 * Math.PI) - 0.1 * (hi - lo), s: 'θ₁', anchor: 'middle' }, { x: Math.PI, y: f(2, Math.PI) - 0.1 * (hi - lo), s: 'θ₂', anchor: 'middle' }, { x: Math.PI, y: f(3, Math.PI) + 0.04 * (hi - lo), s: 'θ₃', anchor: 'middle' }, { x: 0.5 * Math.PI, y: f(4, 0.5 * Math.PI) + 0.04 * (hi - lo), s: 'θ₄', anchor: 'middle' }], series: [...all.filter((_, k) => k !== j - 1).map((pts) => ({ pts, cls: 'sm thin' })), { pts: all[j - 1], cls: 's1' }], dots: [{ x: S.z, y: f(j, S.z), cls: 'dotr' }] });
    const s = S.q > 0 ? T.sOfNome(S.q) : Infinity, a = S.q > 0 ? T.thetaSeries(3, 0, s).terms : 1, b = S.q > 0 ? T.thetaImages(0, s, false).terms : Infinity;
    const images = S.q > 0 && T.thetaInfo(j, S.z, s).method === 'images';
    B.set({ xd: [0, 1], yd: [0, 50], xl: 'nome q', yl: 'terms', series: [{ pts: nq, cls: 's1' }, { pts: ni, cls: 's2' }], vlines: [{ x: Math.exp(-Math.PI), cls: 'cross', label: 'q = 0.0432' }], dots: S.q > 0 ? [{ x: S.q, y: images ? b : a, cls: 'dotr' }] : [] });
    const d = getDigits(), i = S.q > 0 ? T.thetaInfo(j, S.z, s) : { value: f(j, S.z), terms: 1, method: 'series in q' as const };
    K.value(`θ<sub>${j}</sub>(${minus(S.z)}, ${S.q}) = ${sig(i.value, d)}`, [
      ['At z = 0', `θ₂ ${sig(f(2, 0), d)}, θ₃ ${sig(f(3, 0), d)}, θ₄ ${sig(f(4, 0), d)}`],
      ['Elliptic modulus k = θ₂²/θ₃²', S.q > 0 ? sig((f(2, 0) / f(3, 0)) ** 2, d) : '0'],
      ['Sum used here', i.method === 'images' ? `Gaussians, ${i.terms} terms (Jacobi’s identity, DLMF 20.7.32)` : `the cosine series, ${i.terms} terms`],
      ['Accuracy', 'about 10<sup>−12</sup> (checked for q ≤ 0.984)'],
    ]);
  }
  draw();
  return () => { K.undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Laser flash ---------------- */
type FS = { a: number; L: number; rc: number; h: number; tp: number; Q: number; tn: number };
const steel: FS = { a: 3.95, L: 2, rc: 3.77, h: 10, tp: 0.5, Q: 20, tn: 1 };
export const mountLaserFlash: MountFn = (el, _p, ctx) => {
  const K = appKit<FS>(el, ctx, {
    prefix: 'lf', init: steel,
    presets: {
      steel: { label: 'Stainless steel, 2 mm, at 20 °C: the easy case', v: {} },
      hot: { label: 'The same steel at 1000 °C: it radiates while it warms', v: { a: 5.8, rc: 4.8, h: 420 } },
      copper: { label: 'Copper, 3 mm, 2 ms pulse: the flash is too long', v: { a: 117, rc: 3.44, L: 3, tp: 2 } },
      graphite: { label: 'Graphite, 3 mm', v: { a: 73, rc: 1.23, L: 3, tp: 0.3 } },
      polymer: { label: 'Acrylic, 2 mm: slow, so it loses heat', v: { a: 0.11, rc: 1.73, L: 2, Q: 5 } },
    },
    specs: [
      { key: 'a', label: 'True diffusivity α', unit: 'mm²/s', min: 0.05, max: 1000, log: true },
      { key: 'L', label: 'Thickness L', unit: 'mm', min: 0.1, max: 20, log: true },
      { key: 'tp', label: 'Pulse length', unit: 'ms', min: 0.01, max: 20, log: true, zero: true },
      { key: 'h', label: 'Surface heat loss h, each face', unit: 'W/(m²·K)', min: 1, max: 5000, log: true, zero: true },
      { key: 'rc', label: 'Heat capacity ρc', unit: 'MJ/(m³·K)', min: 0.05, max: 6 },
      { key: 'Q', label: 'Energy absorbed', unit: 'kJ/m²', min: 0.1, max: 200, log: true },
      { key: 'tn', label: 'Time shown, in half-rise times', unit: '× t½', min: 0.05, max: 6, log: true },
    ],
    figs: [
      `<figure class="fig" data-dock="primary"><figcaption><span><b>Rear face</b> · what the detector records</span>${legend([['s1', 'this test'], ['sm dash', 'instant flash, no losses'], ['dotr', 'time shown']])}</figcaption><div style="position:relative"><svg class="chart rf" role="img" aria-label="Temperature rise of the rear face against time"></svg><div class="tip"></div></div></figure>`,
      `<figure class="fig" style="margin-top:16px"><figcaption><span><b>Through the thickness</b> · the heat of the flash spreading out</span>${legend([['s1', 'time shown'], ['sm thin', '¼, ½, 1, 2, 4 × t½']])}</figcaption><div style="position:relative"><svg class="chart pr" role="img" aria-label="Temperature rise through the thickness"></svg><div class="tip"></div></div><p class="small mute" style="margin:6px 0 0">Drawn for an instant flash without losses. The area under every curve is the same: it is the energy of the flash.</p></figure>`,
    ].join(''),
    note: 'One-dimensional: the laser spot covers the whole face, and the front face absorbs the energy in a layer much thinner than the disc. Both faces lose heat with the same h, and the properties do not change over the few kelvin of the rise.',
  }, () => update());
  const { S, q } = K;
  let st: { test: LF.FlashTest; unit: number; dT: number; u: { d: number; u: string } };
  const A = new Chart(q('.rf'), { h: 270, hover: (v) => { const Fo = (v * st.u.d) / st.unit, y = st.test.rise(Fo) * st.dT; return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`t = ${sig(v, 3)} ${st.u.u}`, `rise ${sig(y, 3)} K`] }; } }, K.tip('rf'));
  const B = new Chart(q('.pr'), { h: 240, hover: (v) => { const Fo = S.tn * st.test.fo50, y = LF.flashProfile(v / S.L, Fo) * st.dT; return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`${sig(v, 3)} mm from the front`, `rise ${sig(y, 3)} K`] }; } }, K.tip('pr'));
  function update() {
    const L = S.L / 1000, a = S.a * 1e-6, unit = (L * L) / a, k = a * S.rc * 1e6, Bi = (S.h * L) / k, tau = S.tp / 1000 / unit;
    const dT = (S.Q * 1000) / (S.rc * 1e6 * L), test = LF.flashTest(Bi, tau);
    const span = Math.max(0.9, 1.6 * tau, 5 * test.fo50), ms = span * unit < 1 ? { d: 1e-3, u: 'ms' } : timeUnit(span * unit);
    st = { test, unit, dT, u: ms };
    const x = (Fo: number) => (Fo * unit) / ms.d, fos = grid(300, 0, span), meas = fos.map((Fo) => [x(Fo), test.rise(Fo) * dT] as Pt), ideal = fos.map((Fo) => [x(Fo), LF.flashRear(Fo) * dT] as Pt);
    const shown = S.tn * test.fo50;
    A.set({ xd: [0, x(span)], yd: [0, dT * 1.12], xl: `time from the start of the flash, ${ms.u}`, yl: 'rise, K', series: [{ pts: ideal, cls: 'sm dash' }, { pts: meas, cls: 's1' }], areas: tau > 0.002 * span ? [{ pts: [[0, dT * 1.12], [x(tau), dT * 1.12]], cls: 'fillr' }] : [], vlines: [{ x: x(test.fo50), cls: 'cross', label: `half-rise ${fTime(test.fo50 * unit)}` }], dots: shown <= span ? [{ x: x(shown), y: test.rise(shown) * dT, cls: 'dotr' }] : [] });
    const xs = grid(160, 0, 1), prof = (Fo: number) => xs.map((u) => [u * S.L, LF.flashProfile(u, Fo) * dT] as Pt), top = Math.min(6, Math.max(1.4, 1.1 * LF.flashProfile(0, shown)));
    B.set({ xd: [0, S.L], yd: [0, top * dT], xl: 'distance from the flashed face, mm', yl: 'rise, K', series: [...[0.25, 0.5, 1, 2, 4].map((m) => ({ pts: prof(m * test.fo50), cls: 'sm thin' })), { pts: prof(shown), cls: 's1' }] });
    const err = (r: number) => { const e = 100 * (r - 1), s = `${e >= 0 ? '+' : '−'}${sig(Math.abs(e), 2)} %`; return Math.abs(e) < 0.05 ? '<small> (exact here)</small>' : Math.abs(e) > 2 ? warn(`(${s})`) : `<small> (${s})</small>`; };
    const ratio = tau / test.fo50, long = ratio > 0.5, no = `—${warn('the pulse is over half of t½: too long to correct for')}`;
    K.readouts([
      ['Time to half the rise, t½', fTime(test.fo50 * unit), true],
      ['α from Parker’s formula, 0.1388 L²/t½', `${sig(S.a * test.parker, 3)} mm²/s${err(test.parker)}`, true],
      ['α corrected for pulse and losses', long ? no : `${sig(S.a * test.corrected, 3)} mm²/s${err(test.corrected)}`],
      ['Final rise without losses, Q/(ρcL)', `${sig(dT, 3)} K${dT > 10 ? warn('(large: α itself drifts with temperature)') : ''}`],
    ], [
      ['Pulse length ÷ t½', `${sig(100 * ratio, 3)} %${ratio > 0.02 ? warn('(above 2 %: correct for it)') : ''}`],
      ['Thickness that would make it 2 %', S.tp > 0 ? `${sig(Math.sqrt((50 * S.tp * 1e-3 * a) / LF.FO_HALF) * 1000, 3)} mm` : '—'],
      ['Conductivity k = αρc', `${sig(k, 3)} W/(m·K)`],
      ['Biot number hL/k', sig(Bi, 3)],
      ['Peak ÷ rise without losses', `${sig(100 * test.peak, 3)} %`],
      ['t₇₅/t₂₅, counted from mid-pulse', long ? '—' : `${sig((test.fo75 - tau / 2) / (test.fo25 - tau / 2), 4)}<small> (2.270 for an instant flash without losses)</small>`],
      ['α, time counted from the middle of the pulse', long ? '—' : `${sig(S.a * test.centred, 3)} mm²/s${err(test.centred)}`],
      ['Rear face: nome e<sup>−π²αt/L²</sup> at t½', sig(Math.exp(-(Math.PI ** 2) * test.fo50), 3)],
    ]);
  }
  update();
  return () => { A.destroy(); B.destroy(); };
};
