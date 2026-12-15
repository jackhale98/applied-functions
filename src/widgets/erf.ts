/* ==========================================================================
   Error-function widgets: explorer (erf, erfc, the Gaussian, the tail on a
   log scale) and the semi-infinite heating instrument.
   Numerics: src/numerics/erf.ts
   ========================================================================== */
import { erfFns as E } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, fT, fTime, legend, onTheme, readColours, sig } from './chart';
import { thickScene } from './scenes';
import { MATERIALS } from './materials';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const ro = ([k, v, u, key]: (string | boolean)[]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`;
const fmtLen = (m: number) => { const a = Math.abs(m); return a < 1e-3 ? `${sig(m * 1e6, 3)} µm` : a < 1 ? `${sig(m * 1000, 3)} mm` : `${sig(m, 3)} m`; };

/* ---------------- Explorer ---------------- */
const XS: CtlSpec = { key: 'x', label: 'x', unit: '', min: -3, max: 6, step: 0.001 };
export const mountErfExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = Math.min(XS.max, Math.max(XS.min, P.num('ex', 1)));
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>erf and erfc</b> · shaded: the Gaussian area that makes erf(x) · tap to evaluate</span>${legend([['s1', 'erf'], ['s2', 'erfc'], ['sm', '(2/√π)e<sup>−t²</sup>']])}</figcaption><div style="position:relative"><svg class="chart lin" role="img" aria-label="erf and erfc against x"></svg><div class="tip"></div></div></figure>
      <figure class="fig"><figcaption><span><b>erfc on a log scale</b> · the tail falls like e<sup>−x²</sup></span>${legend([['s2', 'erfc'], ['sm dash', 'e<sup>−x²</sup>/(x√π)']])}</figcaption><div style="position:relative"><svg class="chart lg" role="img" aria-label="erfc on a logarithmic scale with its leading asymptotic term"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="cols2" style="margin-top:12px"><div class="ctl">${ctlHtml(XS, 'ef')}
      <div class="quick" role="group" aria-label="Examples">${[0.5, 1, 2, 3, 5].map((v) => `<button type="button" data-x="${v}">${v}</button>`).join('')}</div>
      <p class="note">erf(x) is the chance that a normally distributed value lies within x√2 standard deviations of its mean.</p></div>
      <div class="evalbox" style="margin-top:0">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const setX = (v: number) => { x = Math.min(XS.max, Math.max(XS.min, +v.toFixed(4))); P.set({ ex: x }); sync(); draw(); };
  const sync = bindCtl(el, XS, 'ef', () => x, (v) => { x = v; P.set({ ex: x }); draw(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) setX(+b.dataset.x!); });
  const hov = (v: number) => { const r = E.erfAll(v); return { x: v, pts: [{ y: r.erf, cls: 'dot1' }, { y: r.erfc, cls: 'dot1' }], rows: [`x = ${v.toFixed(3)}`, `<i>erf</i> ${r.erf.toFixed(6)}`, `<i>erfc</i> ${sig(r.erfc, 6)}`] }; };
  const lin = new Chart(q('.lin'), { h: 260, pick: setX, hover: hov }, q('.lin').nextElementSibling as HTMLElement);
  const lg = new Chart(q('.lg'), { h: 260, ylog: true, pick: (v) => setX(Math.max(0, v)), hover: (v) => (v > 0 ? { x: v, pts: [{ y: E.erfc(v), cls: 'dot1' }], rows: [`x = ${v.toFixed(3)}`, `<i>erfc</i> ${sig(E.erfc(v), 4)}`] } : null) }, q('.lg').nextElementSibling as HTMLElement);
  const xl = Array.from({ length: 401 }, (_, i) => -3 + (6 * i) / 400), xg = Array.from({ length: 301 }, (_, i) => (6 * i) / 300);
  const gauss = (t: number) => (2 / Math.sqrt(Math.PI)) * Math.exp(-t * t);
  function draw() {
    const r = E.erfAll(x), xc = Math.max(-3, Math.min(3, x));
    const shade = Array.from({ length: 81 }, (_, i) => { const t = (xc * i) / 80; return [t, gauss(t)] as [number, number]; });
    if (xc < 0) shade.reverse();
    lin.set({ xd: [-3, 3], yd: [-1.1, 2.1], xl: 'x', areas: [{ pts: shade, cls: 'fillb' }],
      series: [{ pts: xl.map((v) => [v, gauss(v)] as [number, number]), cls: 'sm thin' }, { pts: xl.map((v) => [v, E.erf(v)] as [number, number]), cls: 's1' }, { pts: xl.map((v) => [v, E.erfc(v)] as [number, number]), cls: 's2' }],
      dots: x >= -3 && x <= 3 ? [{ x, y: r.erf, cls: 'dotr' }, { x, y: r.erfc, cls: 'dotr' }] : [], vlines: x >= -3 && x <= 3 ? [{ x, cls: 'cross' }] : [] });
    lg.set({ xd: [0, 6], yd: [1e-16, 2], xl: 'x', series: [{ pts: xg.filter((v) => v >= 0.4).map((v) => [v, Math.exp(-v * v) / (v * Math.sqrt(Math.PI))] as [number, number]), cls: 'sm dash' }, { pts: xg.map((v) => [v, E.erfc(v)] as [number, number]), cls: 's2' }],
      dots: x >= 0 ? [{ x, y: r.erfc, cls: 'dotr' }] : [], vlines: x >= 0 ? [{ x, cls: 'cross' }] : [] });
    q('.big').innerHTML = `erf(${x}) = ${sig(r.erf, digitsNow())}<br>erfc(${x}) = ${sig(r.erfc, digitsNow())}`;
    q('dl').innerHTML = `<dt>e<sup>x²</sup> erfc x</dt><dd>${sig(r.erfcx, digitsNow())}</dd>`
      + `<dt>ierfc x = ∫<sub>x</sub><sup>∞</sup> erfc</dt><dd>${sig(E.ierfc(x), digitsNow())}</dd>`
      + `<dt>Within ${sig(Math.SQRT2 * Math.abs(x), 3)} σ of the mean</dt><dd>${sig(100 * Math.abs(r.erf), 6)} %</dd>`
      + `<dt>Method</dt><dd>${r.method === 'power series' ? 'power series, DLMF 7.6.2' : 'continued fraction, DLMF 7.9.2'} · ${r.terms} terms</dd>`
      + `<dt>Accuracy</dt><dd>erfc to 2 × 10<sup>−15</sup> relative (tested)</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); lin.destroy(); lg.destroy(); };
};

/* ---------------- Semi-infinite heating instrument ---------------- */
type BC = E.SurfaceBC;
const SPEC: Record<string, CtlSpec> = {
  Ti: { key: 'Ti', label: 'Initial temperature T<sub>i</sub>', unit: '°C', min: -50, max: 1200, step: 1 },
  Ts: { key: 'Ts', label: 'Surface temperature T<sub>s</sub>', unit: '°C', min: -50, max: 1200, step: 1 },
  q0: { key: 'q0', label: 'Heat flux into the surface q<sub>0</sub>', unit: 'kW/m²', min: 0.1, max: 1e5, log: true },
  h: { key: 'h', label: 'Heat transfer coefficient h', unit: 'W/(m² K)', min: 1, max: 1e5, log: true },
  Tf: { key: 'Tf', label: 'Fluid temperature T<sub>f</sub>', unit: '°C', min: -50, max: 1500, step: 1 },
  t: { key: 't', label: 'Time t', unit: 's', min: 1e-3, max: 1e6, log: true },
  xp: { key: 'xp', label: 'Probe depth', unit: 'mm', min: 0.01, max: 1000, log: true },
};
const SHOW: Record<BC, string[]> = { temperature: ['Ts'], flux: ['q0'], convection: ['h', 'Tf'] };
const PRESETS: Record<string, { label: string; bc: BC; mat: string; Ti: number; Ts: number; q0: number; h: number; Tf: number; t: number; xp: number }> = {
  quench: { label: 'Quench steel in water', bc: 'convection', mat: 'steel', Ti: 850, Ts: 60, q0: 1000, h: 5000, Tf: 60, t: 2, xp: 5 }, // a real quench is limited by h; boiling is not modelled
  flux: { label: 'Heat-flux burst on steel', bc: 'flux', mat: 'steel', Ti: 20, Ts: 300, q0: 5000, h: 5000, Tf: 300, t: 0.05, xp: 0.5 },
  fire: { label: 'Concrete wall in a fire', bc: 'convection', mat: 'conc', Ti: 20, Ts: 800, q0: 50, h: 25, Tf: 800, t: 3600, xp: 50 },
};
export const mountSemiInfinite: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.quench;
  const S = { bc: (P.str('bc', d0.bc) as BC), mat: P.str('mat', d0.mat), Ti: P.num('Ti', d0.Ti), Ts: P.num('Ts', d0.Ts), q0: P.num('q0', d0.q0), h: P.num('h', d0.h), Tf: P.num('Tf', d0.Tf), t: P.num('t', d0.t), xp: P.num('xp', d0.xp) };
  if (!SHOW[S.bc]) S.bc = 'temperature';
  if (!MATERIALS.some((m) => m.id === S.mat)) S.mat = 'steel';
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The body below the surface</b> · at time t, coloured by temperature</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Temperature against depth</b></span>${legend([['s1', 't'], ['sm', 't/4'], ['sm dash', '4t']])}</figcaption><div style="position:relative"><svg class="chart prof" role="img" aria-label="Temperature against depth"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Temperature against time</b></span>${legend([['s1', 'surface'], ['s2', 'probe depth']])}</figcaption><div style="position:relative"><svg class="chart hist" role="img" aria-label="Surface and probe temperature against time"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="si-bc"><span>At the surface</span></label><select id="si-bc"><option value="temperature">Temperature held</option><option value="flux">Heat flux applied</option><option value="convection">Hot or cold fluid (h)</option></select></div>
      <div class="c"><label for="si-mat"><span>Material</span></label><select id="si-mat">${MATERIALS.map((m) => `<option value="${m.id}">${m.name}</option>`).join('')}</select></div>
      ${Object.values(SPEC).map((s) => `<div data-k="${s.key}">${ctlHtml(s, 'si')}</div>`).join('')}
      <p class="note">The body is treated as infinitely thick. The “thick enough” readout says when that holds for a real wall.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const bcSel = q<HTMLSelectElement>('#si-bc'), matSel = q<HTMLSelectElement>('#si-mat');
  const save = () => P.set({ ...S });
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'si', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const showBC = () => { for (const k of ['Ts', 'q0', 'h', 'Tf']) q(`[data-k="${k}"]`).hidden = !SHOW[S.bc].includes(k); bcSel.value = S.bc; matSel.value = S.mat; };
  bcSel.addEventListener('change', () => { S.bc = bcSel.value as BC; showBC(); save(); update(); });
  matSel.addEventListener('change', () => { S.mat = matSel.value; save(); update(); });
  const setAll = (o: Partial<typeof S>) => { Object.assign(S, o); showBC(); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = PRESETS.quench; setAll(p); });

  const body = (): E.Body => { const m = MATERIALS.find((mm) => mm.id === S.mat)!; return { k: m.k, rho: m.rho, cp: m.cp, Ti: S.Ti }; };
  const surf = (): E.Surface => ({ bc: S.bc, Ts: S.Ts, q0: S.q0 * 1000, h: S.h, Tf: S.Tf });
  let dMax = 1, tAx = { d: 1, u: 's' };
  const prof = new Chart(q('.prof'), { h: 270, hover: (xmm) => {
    if (xmm < 0) return null;
    const b = body(), s = surf(), T = E.temperatureSI(b, s, xmm / 1000, S.t);
    return { x: xmm, pts: [{ y: T, cls: 'dot1' }], rows: [`depth ${sig(xmm, 3)} mm`, `<i>at t</i> ${fT(T)} °C`, `<i>at t/4</i> ${fT(E.temperatureSI(b, s, xmm / 1000, S.t / 4))} °C`, `<i>at 4t</i> ${fT(E.temperatureSI(b, s, xmm / 1000, 4 * S.t))} °C`] };
  } }, q('.prof').nextElementSibling as HTMLElement);
  const hist = new Chart(q('.hist'), { h: 230, hover: (tt) => {
    if (tt <= 0) return null;
    const b = body(), s = surf(), ts = tt * tAx.d;
    return { x: tt, rows: [`t = ${fTime(ts)}`, `<i>surface</i> ${fT(E.temperatureSI(b, s, 0, ts))} °C`, `<i>probe</i> ${fT(E.temperatureSI(b, s, S.xp / 1000, ts))} °C`] };
  } }, q('.hist').nextElementSibling as HTMLElement);

  let COL = readColours();
  function update() {
    const b = body(), s = surf(), a = E.alphaOf(b), t = S.t;
    const delta = E.penetrationDepth(b, s, t), delta4 = E.penetrationDepth(b, s, 4 * t);
    dMax = Math.max(1.15 * delta4, 1.1 * S.xp / 1000) * 1000; // mm
    q('.scene').innerHTML = thickScene({ C: COL, bc: S.bc, T: (d) => E.temperatureSI(b, s, d, t), depthMax: Math.max(1.15 * delta, 1.1 * S.xp / 1000), Ti: S.Ti, Tdrive: S.bc === 'temperature' ? S.Ts : S.bc === 'convection' ? S.Tf : E.temperatureSI(b, s, 0, t), q0: S.q0 * 1000, probe: S.xp / 1000, delta, t: fTime(t) });
    const xs = Array.from({ length: 241 }, (_, i) => (dMax * i) / 240);
    const curve = (tt: number) => xs.map((xm) => [xm, E.temperatureSI(b, s, xm / 1000, tt)] as [number, number]);
    const c1 = curve(t), c4 = curve(t / 4), c16 = curve(4 * t);
    const Tsurf = E.temperatureSI(b, s, 0, t), ys = [S.Ti, ...c1.map((p) => p[1]), ...c4.map((p) => p[1]), ...c16.map((p) => p[1])];
    let lo = Math.min(...ys), hi = Math.max(...ys); if (hi - lo < 1) { lo -= 0.5; hi += 0.5; }
    const pad = 0.06 * (hi - lo);
    prof.set({ xd: [0, dMax], yd: [lo - pad, hi + pad], xl: 'depth below the surface (mm)', yl: 'temperature (°C)',
      series: [{ pts: c16, cls: 'sm dash' }, { pts: c4, cls: 'sm' }, { pts: c1, cls: 's1' }],
      vlines: [{ x: delta * 1000, cls: 'cross', label: '1 %' }, { x: S.xp, cls: 'cross', label: 'probe' }],
      dots: [{ x: S.xp, y: E.temperatureSI(b, s, S.xp / 1000, t), cls: 'dotr' }] });
    // history from 0 to 3t
    const tmax = 3 * t; tAx = tmax < 1 ? { d: 1e-3, u: 'ms' } : tmax < 180 ? { d: 1, u: 's' } : tmax < 3 * 3600 ? { d: 60, u: 'min' } : { d: 3600, u: 'h' };
    const ts = Array.from({ length: 241 }, (_, i) => (tmax * (i + 0.001)) / 240);
    const hs = ts.map((tt) => [tt / tAx.d, E.temperatureSI(b, s, 0, tt)] as [number, number]), hp = ts.map((tt) => [tt / tAx.d, E.temperatureSI(b, s, S.xp / 1000, tt)] as [number, number]);
    const yv = [S.Ti, ...hs.map((p) => p[1]), ...hp.map((p) => p[1])];
    let l2 = Math.min(...yv), h2 = Math.max(...yv); if (h2 - l2 < 1) { l2 -= 0.5; h2 += 0.5; }
    const p2 = 0.06 * (h2 - l2);
    hist.set({ xd: [0, tmax / tAx.d], yd: [l2 - p2, h2 + p2], xl: `time (${tAx.u})`, yl: 'temperature (°C)', series: [{ pts: hs, cls: 's1' }, { pts: hp, cls: 's2' }], vlines: [{ x: t / tAx.d, cls: 'cross', label: 't' }] });
    const qs = E.surfaceFlux(b, s, t), Q = E.heatIn(b, s, t), Lthick = Math.sqrt((a * t) / E.FO_THICK);
    q('.key4').innerHTML = [
      ['Surface temperature', fT(Tsurf), '°C'],
      ['Heat flux into the surface', sig(qs / 1000, 3), 'kW/m²', true],
      ['Heat has reached (1 % depth)', fmtLen(delta), '', true],
      ['Temperature at the probe', fT(E.temperatureSI(b, s, S.xp / 1000, t)), '°C'],
    ].map(ro).join('');
    q('.rest').innerHTML = [
      ['Thick enough if thicker than', fmtLen(Lthick), ''],
      ['Heat taken in per area', sig(Q / 1000, 3), 'kJ/m²'],
      ['Thermal diffusivity α', sig(a * 1e6, 3), 'mm²/s'],
      ['Effusivity √(kρc<sub>p</sub>)', sig(E.effusivity(b), 3), 'W s<sup>½</sup>/(m² K)'],
      ['√(αt)', fmtLen(Math.sqrt(a * t)), ''],
      ...(S.bc === 'convection' ? [['β = h√(αt)/k', sig((S.h * Math.sqrt(a * t)) / b.k, 3), '']] : []),
    ].map(ro).join('');
  }
  showBC(); update();
  const offTheme = onTheme(() => { COL = readColours(); update(); });
  return () => { offTheme(); prof.destroy(); hist.destroy(); };
};
