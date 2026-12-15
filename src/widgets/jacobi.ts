/* ==========================================================================
   Jacobian elliptic functions explorer: sn, cn, dn against x for a modulus k,
   from sine/cosine at k = 0 to tanh/sech at k = 1.
   Numerics: src/numerics/jacobi.ts
   ========================================================================== */
import { jacobiFns as JF, ellip } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const ES: Record<string, CtlSpec> = {
  k: { key: 'k', label: 'Modulus k', unit: '', min: 0, max: 0.99999, step: 0.00001 },
  x: { key: 'x', label: 'x', unit: '', min: -20, max: 20, step: 0.001 },
};
export const mountJacobiExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { k: P.num('k', 0.9), x: P.num('x', 1) };
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>sn, cn, dn</b> over two periods · tap to evaluate</span>${legend([['s1', 'sn'], ['sr', 'cn'], ['sm', 'dn']])}</figcaption><div style="position:relative"><svg class="chart jxc" role="img" aria-label="Jacobian elliptic functions sn, cn and dn against x"></svg><div class="tip"></div></div></figure>
      <div><div class="ctl">${ctlHtml(ES.k, 'jx')}${ctlHtml(ES.x, 'jx')}
        <div class="quick" role="group" aria-label="Moduli"><button type="button" data-k="0">k = 0: sin, cos</button><button type="button" data-k="0.7">k = 0.7</button><button type="button" data-k="0.99">k = 0.99: square-ish</button><button type="button" data-k="0.99999">k → 1: tanh, sech</button></div></div>
        <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>
    </div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const save = () => P.set({ k: S.k, x: S.x });
  const syncs = Object.values(ES).map((sp) => bindCtl(el, sp, 'jx', () => (S as Record<string, number>)[sp.key], (v) => { (S as Record<string, number>)[sp.key] = v; save(); draw(); }));
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; S.k = +b.dataset.k!; syncs.forEach((f) => f()); save(); draw(); });
  const K = () => ellip.ellipticKE(S.k).K;
  const ch = new Chart(q('.jxc'), {
    h: 250,
    pick: (v) => { S.x = Math.max(-20, Math.min(20, +v.toFixed(3))); syncs.forEach((f) => f()); save(); draw(); },
    hover: (v) => { const r = JF.jacobi(v, S.k); return { x: v, pts: [{ y: r.sn, cls: 'dot1' }, { y: r.cn, cls: 'dotr' }, { y: r.dn, cls: 'dotm' }], rows: [`x = ${sig(v, 4)}`, `sn ${sig(r.sn, 4)}`, `cn ${sig(r.cn, 4)}`, `dn ${sig(r.dn, 4)}`] }; },
  }, q('.jxc').nextElementSibling as HTMLElement);
  function draw() {
    const Kk = K(), X = 8 * Kk, xs = Array.from({ length: 801 }, (_, i) => -X / 8 + ((X * 9) / 8) * (i / 800));
    const v = xs.map((x) => JF.jacobi(x, S.k, Kk));
    const vl = [1, 2, 3, 4, 5, 6, 7, 8].map((m) => m * Kk).filter((x) => x < xs[xs.length - 1]).map((x, i) => ({ x, cls: 'cross', label: i === 0 ? 'K' : i === 1 ? '2K' : i === 3 ? '4K' : '' }));
    ch.set({ xd: [xs[0], xs[xs.length - 1]], yd: [-1.1, 1.1], xl: 'x', series: [{ pts: xs.map((x, i) => [x, v[i].dn] as [number, number]), cls: 'sm' }, { pts: xs.map((x, i) => [x, v[i].cn] as [number, number]), cls: 'sr' }, { pts: xs.map((x, i) => [x, v[i].sn] as [number, number]), cls: 's1' }], vlines: [...vl, { x: S.x, cls: 'cross' }] });
    const d = digitsNow(), r = JF.jacobi(S.x, S.k, Kk);
    q('.big').innerHTML = `sn(${sig(S.x, 5)}, ${sig(S.k, 5)}) = ${sig(r.sn, d)}`;
    q('dl').innerHTML = `<dt>cn</dt><dd>${sig(r.cn, d)}</dd><dt>dn</dt><dd>${sig(r.dn, d)}</dd>`
      + `<dt>Amplitude am = φ</dt><dd>${sig(JF.amplitude(S.x, S.k), d)} rad (sn = sin φ, cn = cos φ)</dd>`
      + `<dt>Quarter period K(k)</dt><dd>${sig(Kk, d)}; sn and cn repeat every 4K = ${sig(4 * Kk, 6)}, dn every 2K</dd>`
      + `<dt>Checks</dt><dd>sn² + cn² − 1 = ${sig(r.sn ** 2 + r.cn ** 2 - 1, 2)}; k²sn² + dn² − 1 = ${sig(S.k ** 2 * r.sn ** 2 + r.dn ** 2 - 1, 2)}</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); ch.destroy(); };
};
