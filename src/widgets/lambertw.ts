/* ==========================================================================
   Function explorers: Lambert W (both real branches, Wright's ω) and the
   exponential integral E₁ (with the scaled form and Ein).
   Numerics: src/numerics/lambertw.ts, src/numerics/expint.ts
   ========================================================================== */
import { expintFns as E, lambertFns as L } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const EINV = 1 / Math.E;
/** Slider position (0…1000) ↔ x: the offset e x + 1 runs logarithmically from 10⁻³⁰ to 10³⁰⁰, so one slider reaches the branch point and huge x. */
const sliderToT = (p: number) => 10 ** (-30 + (330 * p) / 1000);
const xToSlider = (x: number) => Math.round(((Math.log10(Math.max(1e-30, L.branchOffset(x))) + 30) / 330) * 1000);
/** Below this offset x = (t − 1)/e can no longer hold t in double precision (x's spacing near −1/e is 5.6 × 10⁻¹⁷), so the explorer keeps t itself and evaluates from it. */
const T_DIRECT = 1e-3;

export const mountLambertExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = P.num('lx', 1);
  if (!(x >= -EINV)) x = 1;
  /** The offset e x + 1 when the slider set it (kept exactly); null when x was typed or picked. */
  let tSet: number | null = null;
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>The two real branches</b> · w eʷ = x · tap to evaluate</span>${legend([['s1', 'W₀ (principal)'], ['sr', 'W₋₁'], ['dotm', 'branch point (−1/e, −1)']])}</figcaption><div style="position:relative"><svg class="chart lw" role="img" aria-label="The two real branches of the Lambert W function"></svg><div class="tip"></div></div></figure>
      <div><div class="ctl">
        <div class="c"><label for="lw-x-n"><span>x</span><span class="num"><input type="number" id="lw-x-n" step="any" inputmode="decimal" min="-0.36787944117144233"></span></label><input type="range" id="lw-x-r" min="0" max="1000" step="1" aria-label="x, from the branch point −1/e to 10³⁰⁰"></div>
        <p class="note">The slider sets the distance from the branch point, t = e x + 1, from 10⁻³⁰ to 10³⁰⁰. Close to the branch point it passes t straight to the evaluation, because x itself can't resolve t below about 10⁻¹⁶. Type any x ≥ −1/e in the box.</p>
        <div class="quick" role="group" aria-label="Examples">${[['−1/e + 10⁻¹²', -EINV + 1e-12], ['−0.2', -0.2], ['1 (Ω)', 1], ['e', Math.E], ['10¹⁰⁰', 1e100]].map(([l, v]) => `<button type="button" data-x="${v}">x = ${l}</button>`).join('')}</div></div>
        <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>
    </div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const num = q<HTMLInputElement>('#lw-x-n'), rng = q<HTMLInputElement>('#lw-x-r');
  const sync = () => { num.value = String(x); rng.value = String(xToSlider(x)); };
  const set = (v: number, t: number | null = null) => { if (!(v >= -EINV - 1e-17) || !Number.isFinite(v)) return; x = Math.max(v, -EINV); tSet = t; P.set({ lx: x }); draw(); };
  rng.addEventListener('input', () => { const t = sliderToT(+rng.value); set((t - 1) / Math.E, t < T_DIRECT ? t : null); num.value = String(+x.toPrecision(15)); });
  num.addEventListener('change', () => { set(parseFloat(num.value)); sync(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; set(+b.dataset.x!); sync(); });
  const lw = new Chart(q('.lw'), {
    h: 270,
    pick: (v) => { set(+Math.max(-EINV, v).toPrecision(6)); sync(); },
    hover: (v) => { if (v < -EINV) return null; const w0 = L.lambertW0(v), wm = v < 0 ? L.lambertWm1(v) : NaN; return { x: v, pts: [{ y: w0, cls: 'dot1' }, ...(v < 0 ? [{ y: Math.max(-4.2, wm), cls: 'dotr' }] : [])], rows: [`x = ${sig(v, 4)}`, `<i>W₀</i> ${sig(w0, 5)}`, ...(v < 0 ? [`<i>W₋₁</i> ${sig(wm, 5)}`] : [])] }; },
  }, q('.lw').nextElementSibling as HTMLElement);
  function draw() {
    const xs0 = Array.from({ length: 300 }, (_, i) => -EINV + (6 + EINV) * (i / 299) ** 2), xsm = Array.from({ length: 200 }, (_, i) => -EINV * (1 - (i / 199) ** 3)); // dense near the branch point
    lw.set({
      xd: [-0.5, 6], yd: [-4.2, 2], xl: 'x',
      series: [{ pts: xs0.map((v) => [v, L.lambertW0(v)] as [number, number]), cls: 's1' }, { pts: xsm.filter((v) => v < 0).map((v) => [v, Math.max(-4.4, L.lambertWm1(v))] as [number, number]), cls: 'sr' }],
      vlines: x <= 6 ? [{ x, cls: 'cross' }] : [], dots: [{ x: -EINV, y: -1, cls: 'dotm' }],
    });
    const d = digitsNow(), t = tSet ?? Math.max(0, L.branchOffset(x)), direct = tSet !== null;
    const w0 = direct ? L.lambertWFromOffset(t, 0) : L.lambertW0(x), wm = x < 0 ? (direct ? L.lambertWFromOffset(t, -1) : L.lambertWm1(x)) : NaN;
    const xs = direct ? `−1/e + ${sig(t / Math.E, 3)}` : sig(x, 8);
    q('.big').innerHTML = `W₀(${xs}) = ${sig(w0, d)}${x < 0 ? `<br>W₋₁(${xs}) = ${sig(wm, d)}` : ''}`;
    const m0 = t < 1e-3 ? 'branch series' : x > 1e3 ? 'Newton, log form' : 'Halley';
    const mm = t < 1e-3 ? 'branch series' : t < 0.5 ? 'Halley' : 'Newton, log form';
    const sens = (w: number) => sig(Math.abs(1 / (1 + w)), 3);
    q('dl').innerHTML = `<dt>t = e x + 1</dt><dd>${sig(t, 6)}${direct ? ' (given)' : ''}</dd>`
      + (direct ? `<dt>W + 1</dt><dd>W₀ ${sig(L.lambertWp1FromOffset(t, 0), 6)}; W₋₁ ${sig(L.lambertWp1FromOffset(t, -1), 6)}</dd>` : '')
      + `<dt>Method</dt><dd>${x < 0 && m0 !== mm ? `W₀ ${m0}; W₋₁ ${mm}` : m0}</dd>`
      + (direct ? '' : `<dt>|w eʷ − x|/|x|</dt><dd>${sig(L.residual(x, w0), 2)}</dd>`)
      + `<dt>Sensitivity 1/|1 + W|</dt><dd>${x < 0 ? `W₀ ${sens(w0)}; W₋₁ ${sens(wm)}` : sens(w0)}</dd>`
      + `<dt>Accuracy</dt><dd>few ulp × sensitivity</dd>`;
  }
  sync(); draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); lw.destroy(); };
};

const XS: CtlSpec = { key: 'x', label: 'x', unit: '', min: 1e-300, max: 1e5, log: true };

export const mountExpintExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = Math.min(XS.max, Math.max(XS.min, P.num('ex', 0.5)));
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>E₁(x)</b> and the scaled eˣE₁(x) · log scales · tap to evaluate</span>${legend([['s1', 'E₁(x)'], ['s2', 'eˣ E₁(x)'], ['sm dash', 'limits: −γ − ln x (E₁, small x), 1/x (eˣE₁, large x)']])}</figcaption><div style="position:relative"><svg class="chart ex" role="img" aria-label="The exponential integral on logarithmic scales"></svg><div class="tip"></div></div></figure>
      <div><div class="ctl">${ctlHtml(XS, 'e1')}
        <div class="quick" role="group" aria-label="Examples">${[1e-10, 0.01, 1, 10, 750].map((v) => `<button type="button" data-x="${v}">x = ${v}</button>`).join('')}</div></div>
        <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>
    </div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const save = () => P.set({ ex: x });
  const syncX = bindCtl(el, XS, 'e1', () => x, (v) => { x = v; save(); draw(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; x = +b.dataset.x!; syncX(); save(); draw(); });
  const lx = (v: number) => Math.log10(v);
  const ex = new Chart(q('.ex'), {
    h: 270, ylog: true,
    xf: (v) => (Math.abs(v - Math.round(v)) > 1e-9 ? '' : `10<tspan dy="-5" font-size="10">${Math.round(v)}</tspan>`),
    pick: (v) => { x = 10 ** v; syncX(); save(); draw(); },
    hover: (v) => { const xx = 10 ** v, r = E.e1Info(xx); return { x: v, pts: [{ y: r.value, cls: 'dot1' }, { y: r.scaled, cls: 'dot1' }], rows: [`x = ${sig(xx, 3)}`, `<i>E₁</i> ${sig(r.value, 4)}`, `<i>eˣE₁</i> ${sig(r.scaled, 4)}`] }; },
  }, q('.ex').nextElementSibling as HTMLElement);
  function draw() {
    const vs = Array.from({ length: 241 }, (_, i) => -3 + (5 * i) / 240), xs = vs.map((v) => 10 ** v);
    ex.set({
      xd: [-3, 2], yd: [1e-6, 10], xl: 'x (log scale)',
      series: [
        { pts: vs.filter((v) => v < -0.6).map((v) => [v, -E.EULER_GAMMA - Math.log(10 ** v)] as [number, number]), cls: 'sm dash' },
        { pts: vs.filter((v) => v > 0.6).map((v) => [v, 1 / 10 ** v] as [number, number]), cls: 'sm dash' },
        { pts: vs.map((v, i) => [v, E.e1(xs[i])] as [number, number]), cls: 's1' },
        { pts: vs.map((v, i) => [v, E.e1Scaled(xs[i])] as [number, number]), cls: 's2' },
      ],
      vlines: x >= 1e-3 && x <= 100 ? [{ x: lx(x), cls: 'cross' }] : [],
    });
    const d = digitsNow(), r = E.e1Info(x);
    q('.big').innerHTML = `E₁(${sig(x, 6)}) = ${r.value === 0 ? '0 <small>(below 10⁻³⁰⁸: see eˣE₁)</small>' : sig(r.value, d)}`;
    const lo = 0.5 * Math.log1p(2 / x), hi = Math.log1p(1 / x);
    q('dl').innerHTML = `<dt>eˣ E₁(x)</dt><dd>${sig(r.scaled, d)}</dd>`
      + `<dt>Ein(x)</dt><dd>${sig(E.ein(x), d)}</dd>`
      + `<dt>Method</dt><dd>${r.method.replace('continued fraction', 'cont. fraction')}</dd>`
      + `<dt>Bounds 6.8.1</dt><dd>${sig(lo, 3)} < ${sig(r.scaled, 3)} < ${sig(hi, 3)}</dd>`
      + `<dt>Accuracy</dt><dd>${x > 702 && r.value > 0 ? 'eˣE₁ 3 × 10<sup>−15</sup>; E₁ subnormal, fewer digits' : '3 × 10<sup>−15</sup> (tested)'}</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); ex.destroy(); };
};
