/* ==========================================================================
   Modified Bessel functions: explorer for I_n and K_n (log scale), and the
   scaled forms e^{−x}I_n, eˣK_n that the library actually computes.
   Numerics: src/numerics/modbessel.ts
   ========================================================================== */
import { modBesselFns as B } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig, finder } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const XS: CtlSpec = { key: 'x', label: 'x', unit: '', min: 0.001, max: 1000, log: true };
const NS: CtlSpec = { key: 'n', label: 'Order n', unit: '', min: 0, max: 20, step: 1 };
const CLS = ['s1', 's2', 's3'];

export const mountModBesselExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = Math.min(XS.max, Math.max(XS.min, P.num('mx', 1))), n = Math.round(Math.min(20, Math.max(0, P.num('mn', 0))));
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>I<sub>n</sub> grows, K<sub>n</sub> decays</b> · log scale · tap to evaluate</span>${legend([['s1', 'n = 0'], ['s2', 'n = 1'], ['s3', 'n = 2'], ['sm dash', 'I solid, K dashed']])}</figcaption><div style="position:relative"><svg class="chart lg" role="img" aria-label="I and K of orders 0, 1 and 2 on a logarithmic scale"></svg><div class="tip"></div></div></figure>
      <figure class="fig"><figcaption><span><b>Scaled: e<sup>−x</sup>I<sub>n</sub> and e<sup>x</sup>K<sub>n</sub></b> · what is computed</span>${legend([['s1', 'e<sup>−x</sup>I₀'], ['s2', 'e<sup>x</sup>K₀'], ['sm dash', '1/√(2πx) and √(π/2x)']])}</figcaption><div style="position:relative"><svg class="chart sc" role="img" aria-label="Scaled modified Bessel functions approaching their large-x forms"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="cols2" style="margin-top:12px"><div class="ctl">${ctlHtml(XS, 'mb')}${ctlHtml(NS, 'mb')}
      <div class="quick" role="group" aria-label="Examples">${[0.1, 1, 5, 30, 700].map((v) => `<button type="button" data-x="${v}">x = ${v}</button>`).join('')}</div>
      <p class="note">At x = 700, I₀ is about 1.5 × 10³⁰² and K₀ about 5 × 10⁻³⁰⁶, close to the limits of double precision; the scaled values are ordinary numbers.</p></div>
      <div class="evalbox" style="margin-top:0">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = finder(el);
  const save = () => P.set({ mx: x, mn: n });
  const syncX = bindCtl(el, XS, 'mb', () => x, (v) => { x = v; save(); draw(); });
  bindCtl(el, NS, 'mb', () => n, (v) => { n = Math.round(v); save(); draw(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; x = +b.dataset.x!; syncX(); save(); draw(); });
  const xl = Array.from({ length: 241 }, (_, i) => 0.02 + (4.98 * i) / 240), xs = Array.from({ length: 241 }, (_, i) => 0.05 * 20000 ** (i / 240));
  const lg = new Chart(q('.lg'), { h: 260, ylog: true, pick: (v) => { x = Math.max(XS.min, +v.toFixed(3)); syncX(); save(); draw(); }, hover: (v) => (v > 0 ? { x: v, rows: [`x = ${v.toFixed(3)}`, ...[0, 1, 2].map((k) => `<i>I${k}</i> ${sig(B.besselI(k, v), 4)} · <i>K${k}</i> ${sig(B.besselK(k, v), 4)}`)] } : null) }, q('.lg').nextElementSibling as HTMLElement);
  const sc = new Chart(q('.sc'), { h: 260, ylog: true }, q('.sc').nextElementSibling as HTMLElement);
  function draw() {
    const inR = x >= 0.02 && x <= 5;
    lg.set({ xd: [0, 5], yd: [1e-3, 1e3], xl: 'x', series: [0, 1, 2].flatMap((k) => [
      { pts: xl.map((v) => [v, B.besselI(k, v)] as [number, number]), cls: CLS[k] },
      { pts: xl.map((v) => [v, B.besselK(k, v)] as [number, number]), cls: `${CLS[k]} dash` }]),
      vlines: inR ? [{ x, cls: 'cross' }] : [] });
    // scaled forms on a log x axis are drawn against log10 x
    const lx = (v: number) => Math.log10(v);
    sc.set({ xd: [lx(0.05), 3], yd: [1e-2, 10], xl: 'log₁₀ x', series: [
      { pts: xs.map((v) => [lx(v), 1 / Math.sqrt(2 * Math.PI * v)] as [number, number]), cls: 'sm dash' },
      { pts: xs.map((v) => [lx(v), Math.sqrt(Math.PI / (2 * v))] as [number, number]), cls: 'sm dash' },
      { pts: xs.map((v) => [lx(v), B.besselIScaled(0, v)] as [number, number]), cls: 's1' },
      { pts: xs.map((v) => [lx(v), B.besselKScaled(0, v)] as [number, number]), cls: 's2' }],
      vlines: x >= 0.05 ? [{ x: lx(x), cls: 'cross' }] : [] });
    const d = digitsNow(), ri = B.besselIScaledInfo(n, x), rk = B.besselKScaledInfo(n, x);
    const iv = B.besselI(n, x), kv = B.besselK(n, x);
    q('.big').innerHTML = `I<sub>${n}</sub>(${x}) = ${Number.isFinite(iv) ? sig(iv, d) : 'overflow (above 1.8 × 10³⁰⁸)'}<br>K<sub>${n}</sub>(${x}) = ${!Number.isFinite(kv) ? 'overflow (above 1.8 × 10³⁰⁸)' : kv === 0 ? 'underflow (below 5 × 10⁻³²⁴)' : sig(kv, d)}`;
    q('dl').innerHTML = `<dt>e<sup>−x</sup> I<sub>${n}</sub>(x)</dt><dd>${sig(ri.value, d)}</dd>`
      + `<dt>e<sup>x</sup> K<sub>${n}</sub>(x)</dt><dd>${sig(rk.value, d)}</dd>`
      + `<dt>Method, I</dt><dd>${ri.method === 'series' ? `series, ${ri.terms} terms` : ri.method === 'Miller' ? `Miller from ${ri.terms}` : 'exact'}</dd>`
      + `<dt>Method, K</dt><dd>${rk.method === 'series' ? 'series' : `integral, ${rk.terms} pts`}${n >= 2 ? ' + recurrence' : ''}</dd>`
      + `<dt>x(I<sub>n</sub>K<sub>n+1</sub> + I<sub>n+1</sub>K<sub>n</sub>)</dt><dd>${sig(x * (ri.value * B.besselKScaled(n + 1, x) + B.besselIScaled(n + 1, x) * rk.value), 16)} <small>(= 1)</small></dd>`
      + `<dt>Accuracy</dt><dd>≈ 2 × 10<sup>−15</sup> (tested)</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); lg.destroy(); sc.destroy(); };
};
