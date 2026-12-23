/* ==========================================================================
   Gamma-function explorer and Weibull life instrument.
   Numerics: src/numerics/gammafn.ts
   ========================================================================== */
import { gammaFns as G } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, minus, sig, finder } from './chart';
import { batchScene } from './scenes';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

/* ---------------- Γ explorer ---------------- */
const XS: CtlSpec = { key: 'x', label: 'x', unit: '', min: -4.9, max: 200, step: 0.01 };
export const mountGammaExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = Math.min(XS.max, Math.max(XS.min, P.num('gx', 4.5)));
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>Γ(x)</b> · poles at 0, −1, −2, … · tap to evaluate</span>${legend([['s1', 'Γ(x)'], ['dotr', '(n − 1)!']])}</figcaption><div style="position:relative"><svg class="chart lin" role="img" aria-label="The gamma function with its poles"></svg><div class="tip"></div></div></figure>
      <figure class="fig"><figcaption><span><b>ln Γ(x)</b> and Stirling's leading terms</span>${legend([['s1', 'ln Γ(x)'], ['sm dash', '(x − ½) ln x − x + ½ ln 2π']])}</figcaption><div style="position:relative"><svg class="chart lg" role="img" aria-label="Log gamma and Stirling's approximation"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="cols2" style="margin-top:12px"><div class="ctl">${ctlHtml(XS, 'gm')}
      <div class="quick" role="group" aria-label="Examples">${[0.5, 5, 10.5, 171, 171.7, -0.5].map((v) => `<button type="button" data-x="${v}">${minus(v)}</button>`).join('')}</div>
      <p class="note">Γ(n + 1) = n!. Past x ≈ 171.6 Γ is larger than the largest double; ln Γ is not.</p></div>
      <div class="evalbox" style="margin-top:0">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = finder(el);
  const setX = (v: number) => { x = Math.min(XS.max, Math.max(XS.min, +v.toFixed(3))); P.set({ gx: x }); sync(); draw(); };
  const sync = bindCtl(el, XS, 'gm', () => x, (v) => { x = v; P.set({ gx: x }); draw(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) setX(+b.dataset.x!); });
  const lin = new Chart(q('.lin'), { h: 260, pick: setX, hover: (v) => ({ x: v, rows: [`x = ${v.toFixed(3)}`, `<i>Γ</i> ${sig(G.gamma(v), 5)}`] }) }, q('.lin').nextElementSibling as HTMLElement);
  const lg = new Chart(q('.lg'), { h: 260, pick: (v) => setX(Math.max(0.05, v)) }, q('.lg').nextElementSibling as HTMLElement);
  // Γ between the poles, one series per interval so the lines do not join across a pole
  const pieces: [number, number][][] = [];
  for (let k = -5; k < 0; k++) {
    const a = Math.max(-4.95, k + 0.004), b = k + 1 - 0.004, pts: [number, number][] = [];
    for (let i = 0; i <= 200; i++) { const t = a + ((b - a) * i) / 200, g = G.gamma(t); if (Math.abs(g) < 12) pts.push([t, g]); }
    pieces.push(pts);
  }
  const pos: [number, number][] = []; for (let i = 0; i <= 400; i++) { const t = 0.004 + (5 * i) / 400, g = G.gamma(t); if (g < 12) pos.push([t, g]); }
  const xs = Array.from({ length: 200 }, (_, i) => 0.5 + (199.5 * i) / 199);
  function draw() {
    const inR = x >= -4.9 && x <= 5;
    lin.set({ xd: [-4.9, 5], yd: [-10, 10], xl: 'x', series: [{ pts: [[-4.9, 0], [5, 0]], cls: 'sm thin' }, ...pieces.map((pts) => ({ pts, cls: 's1' })), { pts: pos, cls: 's1' }],
      dots: [1, 2, 3, 4, 5].map((n) => ({ x: n, y: G.gamma(n), cls: 'dotr' })), vlines: inR ? [{ x, cls: 'cross' }] : [] });
    lg.set({ xd: [0, 200], yd: [-5, 900], xl: 'x', series: [{ pts: xs.map((t) => [t, (t - 0.5) * Math.log(t) - t + 0.5 * Math.log(2 * Math.PI)] as [number, number]), cls: 'sm dash' }, { pts: xs.map((t) => [t, G.lgamma(t)] as [number, number]), cls: 's1' }],
      vlines: x > 0 ? [{ x, cls: 'cross' }] : [] });
    const d = digitsNow(), g = G.gamma(x), lg0 = G.lgamma(x), lgv = Math.abs(lg0) < 1e-14 ? 0 : lg0, pole = x <= 0 && Number.isInteger(x);
    q('.big').innerHTML = pole ? `Γ(${minus(x)}) is a pole` : `Γ(${minus(x)}) = ${Number.isFinite(g) ? sig(g, d) : 'overflow'}<br>ln |Γ(${minus(x)})| = ${sig(lgv, d)}`;
    const n = x - 1;
    q('dl').innerHTML = (Number.isInteger(x) && x >= 1 ? `<dt>${n}!</dt><dd>${Number.isFinite(g) ? sig(g, d) : `10<sup>${sig(lgv / Math.LN10, 6)}</sup>`}</dd>` : '')
      + (x > 0 ? `<dt>Γ(x) as a power of ten</dt><dd>10<sup>${sig(lgv / Math.LN10, 6)}</sup></dd>` : '')
      + `<dt>Reflection check Γ(x)Γ(1 − x)·sin πx / π</dt><dd>${Number.isInteger(x) ? '— (0 × ∞ at a whole number)' : sig((G.gamma(x) * G.gamma(1 - x) * Math.sin(Math.PI * x)) / Math.PI, 16)}</dd>`
      + `<dt>Method</dt><dd>Lanczos (g = 7, 9 terms)${x < 0.5 ? ' with the reflection formula, DLMF 5.5.3' : ''}</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); lin.destroy(); lg.destroy(); };
};

/* ---------------- Weibull life ---------------- */
const WS: Record<string, CtlSpec> = {
  b: { key: 'b', label: 'Shape β (Weibull slope)', unit: '', min: 0.3, max: 10, step: 0.05 },
  eta: { key: 'eta', label: 'Scale η (63.2 % have failed)', unit: 'h', min: 1, max: 1e6, log: true },
  t: { key: 't', label: 'Mission time', unit: 'h', min: 1, max: 1e6, log: true },
};
const WP: Record<string, { label: string; b: number; eta: number; t: number }> = {
  wear: { label: 'Fatigue wear-out, β = 1.5', b: 1.5, eta: 20000, t: 5000 },
  random: { label: 'Random failures, β = 1', b: 1, eta: 20000, t: 5000 },
  infant: { label: 'Early failures, β = 0.7', b: 0.7, eta: 20000, t: 5000 },
  steep: { label: 'Strong wear-out, β = 3.5', b: 3.5, eta: 20000, t: 5000 },
};
const fh = (h: number) => (h >= 8760 * 2 ? `${sig(h, 3)}<small>h (${sig(h / 8760, 2)} years)</small>` : `${sig(h, 3)}<small>h</small>`);
export const mountWeibull: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = WP.wear;
  const S = { b: P.num('b', d0.b), eta: P.num('eta', d0.eta), t: P.num('t', d0.t) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>A batch of 100 units</b> · at the mission time</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Survival R(t)</b>: the fraction still working</span>${legend([['s1', 'R(t)'], ['sm dash', 'exponential with the same mean']])}</figcaption><div style="position:relative"><svg class="chart sv" role="img" aria-label="Survival curve"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Hazard rate h(t)</b>: failures per hour among survivors</span></figcaption><div style="position:relative"><svg class="chart hz" role="img" aria-label="Hazard rate"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(WP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${Object.values(WS).map((s) => ctlHtml(s, 'wb')).join('')}
      <p class="note">β &lt; 1: failures fall off with age; β = 1: constant rate (exponential); β &gt; 1: wear-out.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  clampTo(S, Object.values(WS));
  const syncs = Object.values(WS).map((sp) => bindCtl(el, sp, 'wb', () => (S as Record<string, number>)[sp.key], (v) => { (S as Record<string, number>)[sp.key] = v; P.set({ ...S }); update(); }));
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = WP[b.dataset.p!]; Object.assign(S, p); syncs.forEach((f) => f()); P.set({ ...S }); update(); });
  q('.reset').addEventListener('click', () => { Object.assign(S, { b: d0.b, eta: d0.eta, t: d0.t }); syncs.forEach((f) => f()); P.set({ ...S }); update(); });
  const sv = new Chart(q('.sv'), { h: 240, hover: (t) => (t >= 0 ? { x: t, rows: [`t = ${sig(t, 3)} h`, `<i>R</i> ${sig(G.weibullSurvival(t, S.b, S.eta), 4)}`] } : null) }, q('.sv').nextElementSibling as HTMLElement);
  const hz = new Chart(q('.hz'), { h: 200 }, q('.hz').nextElementSibling as HTMLElement);
  function update() {
    q('.scene').innerHTML = batchScene(1 - Math.exp(-((S.t / S.eta) ** S.b)), `${sig(S.t, 3)} h`);
    const w = G.weibull(S.b, S.eta), T = Math.max(3 * S.eta, 1.5 * S.t), ts = Array.from({ length: 241 }, (_, i) => (T * i) / 240);
    sv.set({ xd: [0, T], yd: [0, 1.02], xl: 'time (h)', yl: 'R(t)', series: [{ pts: ts.map((t) => [t, Math.exp(-t / w.mean)] as [number, number]), cls: 'sm dash' }, { pts: ts.map((t) => [t, G.weibullSurvival(t, S.b, S.eta)] as [number, number]), cls: 's1' }],
      dots: [{ x: S.t, y: G.weibullSurvival(S.t, S.b, S.eta), cls: 'dotr' }], vlines: [{ x: w.b10, cls: 'cross' }] });
    const hs = ts.slice(1).map((t) => [t, G.weibullHazard(t, S.b, S.eta) * 1e6] as [number, number]), hmax = Math.min(Math.max(...hs.map((p) => p[1])), 50 * G.weibullHazard(S.eta, S.b, S.eta) * 1e6);
    hz.set({ xd: [0, T], yd: [0, hmax * 1.05 || 1], xl: 'time (h)', yl: 'per 10⁶ h', series: [{ pts: hs.filter((p) => p[1] <= hmax * 1.05), cls: 's1' }] });
    const R = G.weibullSurvival(S.t, S.b, S.eta);
    q('.key4').innerHTML = [
      ['Mean life ηΓ(1 + 1/β)', fh(w.mean), true],
      ['B10: 10 % have failed', fh(w.b10)],
      ['Still working at the mission time', `${sig(100 * R, 4)}<small>%</small>`],
      ['Mean ÷ B10', sig(w.mean / w.b10, 3)],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['Median life (50 %)', fh(w.median)], ['B1: 1 % have failed', fh(w.b1)], ['Most likely failure time (mode)', S.b > 1 ? fh(w.mode) : '0 (falls from the start)'],
      ['Standard deviation', fh(w.sd)], ['Coefficient of variation', sig(w.cv, 4)], ['Γ(1 + 1/β)', sig(w.mean / S.eta, 6)],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  update();
  return () => { sv.destroy(); hz.destroy(); };
};
