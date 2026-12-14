/* ==========================================================================
   Hyperbolic-function explorer: sinh, cosh and tanh, and a log-scale view of
   what happens to cosh x − sinh x in floating point compared with e^{−x}.
   Numerics: src/numerics/hyperbolic.ts (the functions are Math.sinh etc.)
   ========================================================================== */
import { hypFns as H } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const XS: CtlSpec = { key: 'x', label: 'x', unit: '', min: -40, max: 40, step: 0.001 };
export const mountHyperbolicExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = Math.min(XS.max, Math.max(XS.min, P.num('hx', 1)));
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>sinh, cosh and tanh</b> · tap to evaluate</span>${legend([['s1', 'sinh'], ['s2', 'cosh'], ['sr', 'tanh'], ['sm dash', '½eˣ']])}</figcaption><div style="position:relative"><svg class="chart lin" role="img" aria-label="sinh, cosh and tanh against x"></svg><div class="tip"></div></div></figure>
      <figure class="fig"><figcaption><span><b>cosh x − sinh x on a log scale</b> · the exact value is e<sup>−x</sup></span>${legend([['s1', 'e<sup>−x</sup>'], ['sr dash', 'cosh x − sinh x, computed']])}</figcaption><div style="position:relative"><svg class="chart lg" role="img" aria-label="Computed cosh minus sinh compared with e to the minus x"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="cols2" style="margin-top:12px"><div class="ctl">${ctlHtml(XS, 'hy')}
      <div class="quick" role="group" aria-label="Examples">${[1e-6, 0.5, 2, 10, 20, 30].map((v) => `<button type="button" data-x="${v}">${v}</button>`).join('')}</div>
      <p class="note">Red dots on the right-hand plot sit exactly on zero and drop off the log scale: cosh x and sinh x round to the same number.</p></div>
      <div class="evalbox" style="margin-top:0">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const setX = (v: number) => { x = Math.min(XS.max, Math.max(XS.min, +v.toPrecision(6))); P.set({ hx: x }); sync(); draw(); };
  const sync = bindCtl(el, XS, 'hy', () => x, (v) => { x = v; P.set({ hx: x }); draw(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) setX(+b.dataset.x!); });
  const lin = new Chart(q('.lin'), { h: 260, pick: setX, hover: (v) => ({ x: v, pts: [{ y: Math.sinh(v), cls: 'dot1' }, { y: Math.cosh(v), cls: 'dot1' }, { y: Math.tanh(v), cls: 'dot1' }], rows: [`x = ${v.toFixed(3)}`, `<i>sinh</i> ${sig(Math.sinh(v), 5)}`, `<i>cosh</i> ${sig(Math.cosh(v), 5)}`, `<i>tanh</i> ${sig(Math.tanh(v), 5)}`] }) }, q('.lin').nextElementSibling as HTMLElement);
  const lg = new Chart(q('.lg'), { h: 260, ylog: true, pick: (v) => setX(Math.max(0, v)), hover: (v) => (v >= 0 ? { x: v, pts: [{ y: Math.exp(-v), cls: 'dot1' }], rows: [`x = ${v.toFixed(2)}`, `<i>e<sup>−x</sup></i> ${sig(Math.exp(-v), 4)}`, `<i>computed</i> ${sig(H.coshMinusSinhNaive(v), 4)}`] } : null) }, q('.lg').nextElementSibling as HTMLElement);
  const xl = Array.from({ length: 301 }, (_, i) => -3 + (6 * i) / 300), xg = Array.from({ length: 161 }, (_, i) => (40 * i) / 160);
  const xd = Array.from({ length: 81 }, (_, i) => (40 * i) / 80);
  function draw() {
    const inLin = x >= -3 && x <= 3;
    lin.set({ xd: [-3, 3], yd: [-4, 6], xl: 'x', series: [{ pts: [[-3, 0], [3, 0]], cls: 'sm thin' }, { pts: xl.filter((v) => v > 0.4).map((v) => [v, Math.exp(v) / 2] as [number, number]), cls: 'sm dash' },
      { pts: xl.map((v) => [v, Math.sinh(v)] as [number, number]), cls: 's1' }, { pts: xl.map((v) => [v, Math.cosh(v)] as [number, number]), cls: 's2' }, { pts: xl.map((v) => [v, Math.tanh(v)] as [number, number]), cls: 'sr' }],
      dots: inLin ? [{ x, y: Math.sinh(x), cls: 'dotr' }, { x, y: Math.cosh(x), cls: 'dotr' }, { x, y: Math.tanh(x), cls: 'dotr' }] : [], vlines: inLin ? [{ x, cls: 'cross' }] : [] });
    lg.set({ xd: [0, 40], yd: [1e-18, 2], xl: 'x', series: [{ pts: xg.map((v) => [v, Math.exp(-v)] as [number, number]), cls: 's1' }],
      dots: xd.filter((v) => H.coshMinusSinhNaive(v) > 0).map((v) => ({ x: v, y: H.coshMinusSinhNaive(v), cls: 'dotr', r: 3 })), vlines: x >= 0 && x <= 40 ? [{ x, cls: 'cross' }] : [] });
    const d = digitsNow(), s = Math.sinh(x), c = Math.cosh(x), t = Math.tanh(x), naive = H.coshMinusSinhNaive(x), ex = Math.exp(-x);
    q('.big').innerHTML = `sinh(${x}) = ${sig(s, d)}<br>cosh(${x}) = ${sig(c, d)}<br>tanh(${x}) = ${sig(t, d)}`;
    const relErr = (a: number, b: number) => (b === 0 ? '—' : a === b ? 'exact' : sig(Math.abs(a / b - 1), 2));
    q('dl').innerHTML = `<dt>sech x</dt><dd>${sig(H.sech(x), d)}</dd>`
      + `<dt>csch x, coth x</dt><dd>${x === 0 ? '∞, ∞' : `${sig(1 / s, d)}, ${sig(1 / t, d)}`}</dd>`
      + `<dt>e<sup>−x</sup> = cosh x − sinh x (DLMF 4.28.3)</dt><dd>${sig(ex, d)}</dd>`
      + `<dt>cosh x − sinh x computed directly</dt><dd>${sig(naive, d)} <small>(relative error ${relErr(naive, ex)})</small></dd>`
      + `<dt>cosh² x − sinh² x computed directly</dt><dd>${sig(H.pythagorasNaive(x), d)} <small>(exactly 1 in theory)</small></dd>`
      + `<dt>(eˣ − e<sup>−x</sup>)/2 for sinh</dt><dd><small>relative error</small> ${relErr(H.sinhNaive(x), s)}</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); lin.destroy(); lg.destroy(); };
};
