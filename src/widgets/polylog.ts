/* ==========================================================================
   Zeta function and polylogarithm explorer, and thermal radiation in a band
   Numerics: src/numerics/polylog.ts, src/numerics/radiation.ts
   ========================================================================== */
import { polylogFns as PL, radiationFns as RD } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, legend, minus, sig, fT } from './chart';
import { getDigits } from './digits';
import { appKit, explorerKit, warn } from './kit';

type Pt = [number, number];
const grid = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/* ---------------- Explorer ---------------- */
export const mountPolylogExplorer: MountFn = (el, _p, ctx) => {
  const K = explorerKit(el, ctx, {
    prefix: 'pl', init: { s: 2, z: 0.5 },
    specs: [{ key: 's', label: 'Order s, in steps of ½', unit: '', min: 0.5, max: 8, step: 0.5 }, { key: 'z', label: 'Evaluate at z', unit: '', min: -10, max: 1, step: 0.01 }],
    a: { cls: 'pa', title: '<b>Li<sub>s</sub>(z)</b>, the polylogarithm', aria: 'Polylogarithms of several orders against z', lg: [['s1', 'chosen s'], ['sm thin', 's = 1, 2, 4']] },
    b: { cls: 'pb', title: '<b>ζ(s)</b>, equal to Li<sub>s</sub>(1) for s > 1', aria: 'Riemann zeta function on the real axis', lg: [['s1', 'ζ(s)'], ['sm dash', 'its limit, 1'], ['cross', 'pole at 1'], ['dotr', 'chosen s']] },
  }, () => draw());
  const { S, q } = K;
  const order = () => Math.round(S.s * 2) / 2;
  const A = new Chart(q('.pa'), { h: 260, pick: (v) => K.set({ z: +v.toFixed(2) }), hover: (v) => { const y = PL.polylog(order(), v); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`z = ${v.toFixed(2)}`, `Li ${sig(y, 5)}`] }; } }, K.tip('pa'));
  const B = new Chart(q('.pb'), { h: 260, hover: (v) => { const y = PL.zeta(v); return { x: v, pts: Math.abs(y) < 5 ? [{ y, cls: 'dot1' }] : [], rows: [`s = ${v.toFixed(2)}`, `ζ ${sig(y, 5)}`] }; } }, K.tip('pb'));
  const zs = [...grid(120, -10, 0), ...grid(60, 0, 0.9), ...grid(80, 0.9, 1)];
  const ref = [1, 2, 4].map((s) => zs.map((z) => [z, PL.polylog(s, z)] as Pt));
  const zet = [grid(200, -8, 0.9), grid(200, 1.1, 8)].map((r) => r.map((s) => [s, PL.zeta(s)] as Pt));
  function draw() {
    const s = order(), pts = zs.map((z) => [z, PL.polylog(s, z)] as Pt);
    A.set({ xd: [-10, 1], yd: [-5, 3], xl: 'z', series: [...ref.map((r) => ({ pts: r, cls: 'sm thin' })), { pts, cls: 's1' }], dots: [{ x: S.z, y: PL.polylog(s, S.z), cls: 'dotr' }] });
    B.set({ xd: [-8, 8], yd: [-3, 5], xl: 's', series: [{ pts: [[-8, 1], [8, 1]], cls: 'sm dash' }, ...zet.map((r) => ({ pts: r, cls: 's1' }))], vlines: [{ x: 1, cls: 'cross' }], dots: [{ x: s, y: PL.zeta(s), cls: 'dotr' }] });
    const d = getDigits(), v = PL.polylog(s, S.z), rows: [string, string][] = [
      [`ζ(${s})`, `${s === 1 ? 'infinite (pole)' : sig(PL.zeta(s), d)}${({ 2: ' = π²/6', 4: ' = π⁴/90', 6: ' = π⁶/945', 8: ' = π⁸/9450' } as Record<number, string>)[s] ?? ''}`],
      [`Alternating sum η(${s}) = −Li(−1)`, sig(PL.etaFn(s), d)],
    ];
    if (S.z < 0) rows.push([`Fermi–Dirac integral F<sub>${minus(s - 1)}</sub>(ln ${sig(-S.z, 4)})`, `${sig(-v, d)} (DLMF 25.12.16)`]);
    rows.push(['Accuracy', 'about 10<sup>−14</sup> (checked for z from −10⁶ to 1)']);
    K.value(`Li<sub>${s}</sub>(${minus(S.z)}) = ${Number.isFinite(v) ? sig(v, d) : '∞'}`, rows);
  }
  draw();
  return () => { K.undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Thermal radiation in a band ---------------- */
type RS = { T: number; l1: number; l2: number; e: number; es: number; Ta: number };
const cam: RS = { T: 303, l1: 8, l2: 14, e: 0.95, es: 0.95, Ta: 293 };
const BANDS: [string, number, number][] = [['8–14 µm', 8, 14], ['3–5 µm', 3, 5], ['visible', 0.38, 0.78]];
export const mountRadiationBands: MountFn = (el, _p, ctx) => {
  const K = appKit<RS>(el, ctx, {
    prefix: 'rb', init: cam,
    presets: {
      lwir: { label: 'Thermal camera, 8–14 µm, skin or wall at 303 K', v: {} },
      shiny: { label: 'The same camera on bare metal at 353 K, still set to 0.95', v: { T: 353, e: 0.2 } },
      mwir: { label: 'Cooled camera, 3–5 µm, engine at 673 K', v: { T: 673, l1: 3, l2: 5, e: 0.8, es: 0.8 } },
      steel: { label: 'Pyrometer at 0.9 µm on steel at 1473 K, emissivity guessed', v: { T: 1473, l1: 0.85, l2: 0.95, e: 0.7, es: 0.9 } },
      bulb: { label: 'Filament lamp at 2700 K: how much is light?', v: { T: 2700, l1: 0.38, l2: 0.78, e: 1, es: 1 } },
      sun: { label: 'Sunlight, 5772 K, visible part', v: { T: 5772, l1: 0.38, l2: 0.78, e: 1, es: 1 } },
    },
    specs: [
      { key: 'T', label: 'Surface temperature', unit: 'K', min: 200, max: 6000, log: true },
      { key: 'l1', label: 'Band from', unit: 'µm', min: 0.2, max: 50, log: true },
      { key: 'l2', label: 'Band to', unit: 'µm', min: 0.2, max: 100, log: true },
      { key: 'e', label: 'True emissivity', unit: '', min: 0.02, max: 1, step: 0.01 },
      { key: 'es', label: 'Emissivity set on the instrument', unit: '', min: 0.02, max: 1, step: 0.01 },
      { key: 'Ta', label: 'Surroundings', unit: 'K', min: 200, max: 1500, log: true },
    ],
    figs: [
      `<figure class="fig" data-dock="primary"><figcaption><span><b>Planck’s law</b> at this temperature · the shaded area is what the band collects</span>${legend([['s1', 'black body'], ['dotr', 'peak (Wien)']])}</figcaption><div style="position:relative"><svg class="chart sp" role="img" aria-label="Spectrum of black-body radiation with the band shaded"></svg><div class="tip"></div></div></figure>`,
      `<figure class="fig" style="margin-top:16px"><figcaption><span><b>Share of all emission inside the band</b>, against temperature</span>${legend([['s1', 'this band'], ['sm thin', 'common bands'], ['dotr', 'now']])}</figcaption><div style="position:relative"><svg class="chart fr" role="img" aria-label="Fraction of emission inside the band against temperature"></svg><div class="tip"></div></div></figure>`,
      `<figure class="fig" style="margin-top:16px"><figcaption><span><b>Error of the reading</b> with these emissivities, if the instrument worked at another wavelength</span>${legend([['s1', 'reading − true'], ['dotr', 'this band']])}</figcaption><div style="position:relative"><svg class="chart er" role="img" aria-label="Temperature error against wavelength"></svg><div class="tip"></div></div></figure>`,
    ].join(''),
    note: 'A grey, opaque, diffuse surface in large surroundings of one temperature; clear air between; a detector that responds equally across its band and to nothing outside it. Real detectors and real metals are not that flat: use their curves for calibration work.',
  }, () => update());
  const { S, q } = K;
  const um = 1e-6;
  const lam = () => (S.l1 < S.l2 ? [S.l1, S.l2] : S.l1 > S.l2 ? [S.l2, S.l1] : [S.l1, S.l1 * 1.001]);
  const C = (T: number) => `${fT(T - 273.15)} °C`;
  const A = new Chart(q('.sp'), { h: 270, hover: (v) => { const y = v > 0 ? RD.planck(v * um, S.T) * um : 0; return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`${sig(v, 3)} µm`, `${sig(y, 3)} W/m² per µm`, `${sig(100 * RD.bandBelow(v * um, S.T), 3)} % lies below`] }; } }, K.tip('sp'));
  const lt = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 ? sig(10 ** v, 1) : '');
  const B = new Chart(q('.fr'), { h: 230, xf: (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(10 ** Math.round(v)) : ''), hover: (v) => { const [a, b] = lam(), y = 100 * RD.bandFraction(a * um, b * um, 10 ** v); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`${sig(10 ** v, 3)} K (${C(10 ** v)})`, `${sig(y, 3)} % in this band`] }; } }, K.tip('fr'));
  const E = new Chart(q('.er'), { h: 230, xf: lt, hover: (v) => { const y = errAt(10 ** v); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`${sig(10 ** v, 3)} µm`, `error ${sig(y, 3)} K`] }; } }, K.tip('er'));
  /** Error of an instrument with the same relative band width centred (geometrically) on λ µm. */
  const errAt = (l: number) => { const [a, b] = lam(), w = Math.sqrt(b / a); return RD.bandReading((l / w) * um, l * w * um, S.T, S.e, S.es, S.Ta) - S.T; };
  function update() {
    const [a, b] = lam(), M = RD.SIGMA * S.T ** 4, F = RD.bandFraction(a * um, b * um, S.T), pk = (RD.WIEN_B / S.T) / um, xm = Math.max(6 * pk, b * 1.15 <= 20 * pk ? b * 1.15 : 0);
    const sp = (l: number) => (l > 0 ? RD.planck(l * um, S.T) * um : 0), top = sp(pk);
    A.set({ xd: [0, xm], yd: [0, top * 1.08], xl: 'wavelength, µm', yl: 'W/m² per µm', series: [{ pts: grid(400, 0, xm).map((l) => [l, sp(l)] as Pt), cls: 's1' }], areas: [{ pts: grid(120, a, Math.min(b, xm)).map((l) => [l, sp(l)] as Pt), cls: 'fillb' }], vlines: [{ x: a, cls: 'cross' }, { x: b, cls: 'cross' }], dots: [{ x: pk, y: top, cls: 'dotr' }] });
    const Ts = grid(240, 2, 4), fr = (l: number, u: number) => Ts.map((v) => [v, 100 * RD.bandFraction(l * um, u * um, 10 ** v)] as Pt);
    B.set({ xd: [2, 4], yd: [0, 60], xl: 'temperature, K (log scale)', yl: '%', series: [...BANDS.map(([, l, u]) => ({ pts: fr(l, u), cls: 'sm thin' })), { pts: fr(a, b), cls: 's1' }], texts: [{ x: 2.42, y: 41, s: BANDS[0][0], anchor: 'end' }, { x: 2.98, y: 38.5, s: BANDS[1][0], anchor: 'middle' }, { x: 3.84, y: 52, s: BANDS[2][0], anchor: 'middle' }], dots: [{ x: Math.log10(S.T), y: 100 * F, cls: 'dotr', r: 5 }] });
    const ls = grid(160, Math.log10(0.5), Math.log10(20)), es = ls.map((v) => [v, errAt(10 ** v)] as Pt).filter((p) => Number.isFinite(p[1])), ev = es.map((p) => p[1]), lo = Math.min(0, ...ev), hi = Math.max(0, ...ev), pad = 0.1 * (hi - lo || 1);
    const now = RD.bandReading(a * um, b * um, S.T, S.e, S.es, S.Ta), mid = Math.log10(Math.sqrt(a * b));
    E.set({ xd: [Math.log10(0.5), Math.log10(20)], yd: [Math.min(-1, lo - pad), Math.max(1, hi + pad)], xl: 'wavelength of the instrument, µm (log scale)', yl: 'K', texts: es.length ? [] : [{ x: 0.5, y: 0.4, s: 'no temperature fits at any wavelength', anchor: 'middle' }], series: [{ pts: es, cls: 's1' }], dots: Number.isFinite(now) && mid >= Math.log10(0.5) && mid <= Math.log10(20) ? [{ x: mid, y: now - S.T, cls: 'dotr', r: 5 }] : [] });
    const de = now - S.T;
    K.readouts([
      ['Share of the emission in the band', `${sig(100 * F, 3)} %`, true],
      ['Emitted in the band, εFσT⁴', `${sig(S.e * F * M, 3)} W/m²`, true],
      ['The instrument reads', Number.isFinite(now) ? `${C(now)}<small> (true ${C(S.T)})</small>${Math.abs(de) > 0.02 * S.T ? warn(`${de > 0 ? '+' : '−'}${sig(Math.abs(de), 3)} K`) : ''}` : `—${warn('no temperature fits this signal and setting')}`],
      ['Peak wavelength, 2898 µm·K ÷ T', `${sig(pk, 3)} µm`],
    ], [
      ['Emitted at all wavelengths, εσT⁴', `${sig(S.e * M, 3)} W/m²`],
      ['Net loss to the surroundings, εσ(T⁴ − T<sub>s</sub>⁴)', `${sig(S.e * RD.SIGMA * (S.T ** 4 - S.Ta ** 4), 3)} W/m²`],
      ['Signal change per kelvin', `${sig(100 * RD.bandContrast(a * um, b * um, S.T), 3)} %/K`],
      ['Reflected share of what is received', `${sig((100 * (1 - S.e) * RD.bandExitance(a * um, b * um, S.Ta)) / (S.e * F * M + (1 - S.e) * RD.bandExitance(a * um, b * um, S.Ta)), 3)} %`],
      ['λT at the band limits', `${sig(a * S.T, 4)} and ${sig(b * S.T, 4)} µm·K`],
      ['Shares below each limit', `${sig(100 * RD.bandBelow(a * um, S.T), 3)} % and ${sig(100 * RD.bandBelow(b * um, S.T), 3)} %`],
    ]);
  }
  update();
  return () => { A.destroy(); B.destroy(); E.destroy(); };
};
