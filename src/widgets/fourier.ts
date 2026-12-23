/* Square-wave partial sums: convergence, Gibbs overshoot (DLMF §6.16). */
import { GIBBS_LIMIT, squareWavePartial, squareWavePeak } from '../numerics/series';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, legend, minus, sig } from './chart';

export const mount: MountFn = (el, _props, ctx) => {
  const P = ctx.params;
  const S = { n: Math.min(100, Math.max(1, Math.round(P.num('fn', 5)))), zoom: P.bool('fz', false) };
  const spec = { key: 'n', label: 'Number of terms n', unit: '', min: 1, max: 100, step: 1 };
  el.innerHTML = `<div class="cols2"><figure class="fig"><figcaption><span><b>Partial sum</b> (4/π) Σ sin((2k+1)x)/(2k+1)</span>${legend([['s1', 'n terms'], ['sm dash', 'square wave']])}</figcaption>
      <div style="position:relative"><svg class="chart" role="img" aria-label="Square wave partial sum"></svg><div class="tip"></div></div>
      <label class="toggle"><input type="checkbox" class="zoom"><span>Zoom in on the jump at x = 0</span></label></figure>
    <div class="ctl">${ctlHtml(spec, 'fs')}<dl class="readouts"></dl><p class="note">The peak height tends to (2/π)Si(π) ≈ ${GIBBS_LIMIT.toFixed(4)} as n grows: the overshoot narrows but does not shrink.</p></div></div>`;
  const svg = el.querySelector('svg.chart') as SVGSVGElement;
  const chart = new Chart(svg, {
    hover: (x) => { const v = squareWavePartial(x, S.n); return { x, pts: [{ y: v, cls: 'dot1' }], rows: [`x = ${x.toFixed(4)}`, `S<sub>n</sub> = ${minus(v.toFixed(5))}`] }; },
  }, svg.nextElementSibling as HTMLElement);
  const zoom = el.querySelector('.zoom') as HTMLInputElement;
  zoom.checked = S.zoom;
  zoom.addEventListener('change', () => { S.zoom = zoom.checked; P.set({ fz: S.zoom || null }); draw(); });
  bindCtl(el, spec, 'fs', () => S.n, (v) => { S.n = v; P.set({ fn: v }); draw(); });
  function draw() {
    const [a, b] = S.zoom ? [-0.6, 0.6] : [-Math.PI, Math.PI];
    const xs = Array.from({ length: 1201 }, (_, i) => a + ((b - a) * i) / 1200);
    const pk = squareWavePeak(S.n);
    chart.set({
      xd: [a, b], yd: [-1.35, 1.35], xl: 'x', yl: 'S<tspan dy="4" font-size="10">n</tspan><tspan dy="-4">(x)</tspan>',
      series: [{ pts: [[a, -1], [0, -1], [0, 1], [b, 1]], cls: 'sm dash' }, { pts: xs.map((x) => [x, squareWavePartial(x, S.n)]), cls: 's1' }],
      dots: [{ x: pk.x, y: pk.value, cls: 'dotr' }],
      vlines: [],
    });
    (el.querySelector('.readouts') as HTMLElement).innerHTML = [
      ['Peak value', sig(pk.value, 4), ''],
      ['Overshoot, % of the jump', sig(((pk.value - 1) / 2) * 100, 3), '%'],
      ['Peak position x', sig(pk.x, 3), ''],
      ['π/(2n)', sig(Math.PI / (2 * S.n), 3), ''],
    ].map(([k, v, u]) => `<div class="ro"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`).join('');
  }
  draw();
  return () => chart.destroy();
};
