/* ==========================================================================
   Spherical Bessel explorer: j_n(x) (and y_n), with a plot of |j_n(x)| against
   the order n that shows the upward recurrence failing once n passes x.
   Numerics: src/numerics/spherical.ts
   ========================================================================== */
import { sphFns as B } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig, finder } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const NS: CtlSpec = { key: 'n', label: 'Order n', unit: '', min: 0, max: 40, step: 1 };
const XS: CtlSpec = { key: 'x', label: 'Evaluate at x', unit: '', min: 0, max: 60, step: 0.001 };
const XMAX = 30, NPLOT = 40;
const METHOD_NOTE: Record<B.JMethod, string> = {
  'closed form': 'elementary form, DLMF 10.49.3',
  'power series': 'power series, DLMF 10.53.1',
  'upward recurrence': 'upward recurrence, DLMF 10.51.1 (stable: n < x)',
  'downward (Miller)': 'downward recurrence from a high start, scaled by DLMF 10.60.12',
};

/** How far the naive upward recurrence is from the true value, in words. */
function upwardNote(naive: number, value: number, n: number, x: number): string {
  if (value === 0) return naive === 0 ? 'agrees' : 'gives a non-zero value where the true one underflows';
  const ratio = naive / value, err = Math.abs(ratio - 1), sign = ratio < 0 ? ', wrong sign' : '';
  if (err < 1e-12) return n < x ? 'agrees (n is below x)' : 'agrees here, though n is not below x';
  if (Math.abs(ratio) >= 10 || ratio < 0) return `off by a factor of ${sig(Math.abs(ratio), 2)}${sign}`;
  return `off by ${sig(100 * err, 2)} %`;
}

export const mountSphBesselExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let n = Math.round(Math.min(NS.max, Math.max(0, P.num('sn', 2)))), x = Math.min(XS.max, Math.max(0, P.num('sx', 5))), showY = P.str('sy', '') === '1';
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>j<sub>n</sub>(x)</b> · tap to evaluate</span><span class="lg"></span></figcaption><div style="position:relative"><svg class="chart a" role="img" aria-label="Spherical Bessel function against x"></svg><div class="tip"></div></div>
        <label class="toggle"><input type="checkbox" class="sy"><span>Show y<sub>n</sub>, the second solution</span></label></figure>
      <figure class="fig"><figcaption><span><b>|j<sub>n</sub>(x)| against the order n</b> at this x</span>${legend([['s1', 'correct'], ['sr dash', 'upward recurrence']])}</figcaption><div style="position:relative"><svg class="chart b" role="img" aria-label="Size of j_n at fixed x against order n, correct and by upward recurrence"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="cols2" style="margin-top:12px"><div class="ctl">${ctlHtml(NS, 'sb')}
      <div class="quick" role="group" aria-label="Common orders">${[0, 1, 2, 5, 10, 20].map((v) => `<button type="button" data-n="${v}">${v}</button>`).join('')}</div>
      ${ctlHtml(XS, 'sb')}
      <p class="note">j<sub>0</sub> = sin x / x is the shape of every radially symmetric mode in a cooling sphere; with the surface held at a fixed temperature its zeros nπ set the decay rates.</p></div>
      <div class="evalbox" style="margin-top:0">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = finder(el);
  const save = () => P.set({ sn: n, sx: x, sy: showY ? 1 : null });
  const syncN = bindCtl(el, NS, 'sb', () => n, (v) => { n = Math.round(v); save(); draw(); });
  const syncX = bindCtl(el, XS, 'sb', () => x, (v) => { x = v; save(); draw(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { n = +b.dataset.n!; syncN(); save(); draw(); } });
  const sy = q<HTMLInputElement>('.sy'); sy.checked = showY;
  sy.addEventListener('change', () => { showY = sy.checked; save(); draw(); });
  const A = new Chart(q('.a'), {
    h: 260, pick: (v) => { x = Math.max(0, +v.toFixed(3)); syncX(); save(); draw(); },
    hover: (v) => { const j = B.sphJ(n, v); return { x: v, pts: [{ y: j, cls: 'dot1' }], rows: [`x = ${v.toFixed(3)}`, `<i>j<sub>${n}</sub></i> ${sig(j, 6)}`, ...(showY && v > 0 ? [`<i>y<sub>${n}</sub></i> ${sig(B.sphY(n, v), 6)}`] : [])] }; },
  }, q('.a').nextElementSibling as HTMLElement);
  const Bc = new Chart(q('.b'), {
    h: 260, ylog: true,
    hover: (v) => {
      const k = Math.round(v); if (k < 0 || k > NPLOT || x <= 0) return null;
      return { x: k, rows: [`n = ${k}`, `<i>correct</i> ${sig(Math.abs(B.sphJ(k, x)), 4)}`, `<i>upward</i> ${sig(Math.abs(B.sphJUpwardNaive(k, x)), 4)}`] };
    },
  }, q('.b').nextElementSibling as HTMLElement);
  const xs = Array.from({ length: 601 }, (_, i) => (XMAX * i) / 600);
  function draw() {
    const jx = xs.map((v) => [v, B.sphJ(n, v)] as [number, number]);
    const ser = [{ pts: jx, cls: 's1' }];
    if (showY) ser.push({ pts: xs.filter((v) => v > 0).map((v) => [v, B.sphY(n, v)] as [number, number]), cls: 's2' });
    const m = Math.max(1e-300, ...jx.map((p) => Math.abs(p[1]))); // scale to the function shown: j_n is small at high order
    A.set({ xd: [0, XMAX], yd: showY ? [-1.6 * m, 1.1 * m] : [1.1 * Math.min(-0.05 * m, ...jx.map((p) => p[1])), 1.1 * m], xl: 'x', series: [{ pts: [[0, 0], [XMAX, 0]], cls: 'sm thin' }, ...ser],
      dots: x <= XMAX ? [{ x, y: B.sphJ(n, x), cls: 'dotr' }] : [], vlines: x <= XMAX ? [{ x, cls: 'cross' }] : [] });
    q('.lg').innerHTML = legend(([['s1', `j<sub>${n}</sub>`]] as [string, string][]).concat(showY ? [['s2', `y<sub>${n}</sub>`]] : []));
    // |j_k(x)| against k: correct and naive upward
    if (x > 0) {
      const ks = Array.from({ length: NPLOT + 1 }, (_, k) => k);
      const good = ks.map((k) => [k, Math.abs(B.sphJ(k, x))] as [number, number]), bad = ks.map((k) => [k, Math.abs(B.sphJUpwardNaive(k, x))] as [number, number]);
      const pos = [...good, ...bad].map((p) => p[1]).filter((v) => v > 0 && Number.isFinite(v));
      const lo = Math.max(1e-60, Math.min(...pos) / 3), hi = Math.min(1e40, Math.max(1, ...pos) * 3);
      Bc.set({ xd: [0, NPLOT], yd: [lo, hi], xl: 'order n', series: [{ pts: bad.map(([k, v]) => [k, Math.min(v, hi)] as [number, number]), cls: 'sr dash' }, { pts: good, cls: 's1' }],
        vlines: x <= NPLOT ? [{ x, cls: 'cross', label: 'n = x' }] : [], dots: [{ x: n, y: Math.max(lo, Math.abs(B.sphJ(n, x))), cls: 'dotr' }] });
    } else Bc.set({ xd: [0, NPLOT], yd: [1e-3, 10], xl: 'order n (choose x > 0)', series: [] });
    const D = digitsNow(), r = B.sphJInfo(n, x);
    q('.big').innerHTML = `j<sub>${n}</sub>(${x}) = ${sig(r.value, D)}<br>y<sub>${n}</sub>(${x}) = ${x > 0 ? sig(B.sphY(n, x), D) : '−∞'}`;
    const naive = x > 0 ? B.sphJUpwardNaive(n, x) : NaN;
    const zeros = B.sphJZeros(n, 3);
    q('dl').innerHTML = `<dt>j<sub>n</sub>′(x)</dt><dd>${sig(B.sphJPrime(n, x), D)}</dd>`
      + `<dt>Method</dt><dd>${METHOD_NOTE[r.method]}${r.method === 'downward (Miller)' ? ` · starts at n = ${r.terms}` : r.method === 'power series' ? ` · ${r.terms} terms` : ''}</dd>`
      + `<dt>Upward recurrence</dt><dd>${x > 0 && n >= 2 ? upwardNote(naive, r.value, n, x) : '—'}</dd>`
      + `<dt>First zeros of j<sub>${n}</sub></dt><dd>${zeros.map((z) => sig(z, Math.min(D, 10))).join(', ')}</dd>`
      + `<dt>Accuracy</dt><dd>about 10<sup>−14</sup> relative at the tested points; near a zero, 10<sup>−14</sup> absolute</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); A.destroy(); Bc.destroy(); };
};
