/* Bessel J_ν widgets: explorer + evaluator, zeros table, orthogonality check. They share ν through the page parameters. */
import { besselJ, besselJInfo, besselJPrime, besselJZeros, gamma, gaussLegendre01, mcmahonZero } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, legend, minus, sig } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const NU_MAX = 10;
const clampNu = (v: number) => Math.min(NU_MAX, Math.max(0, v));

export const mountExplorer: MountFn = (el, _props, ctx) => {
  const P = ctx.params;
  const S = { nu: clampNu(P.num('nu', 0)), xmax: P.num('xmax', 30), x: P.num('x', 2.4048), zeros: P.bool('zr', true), small: P.bool('sm', false), large: P.bool('lg', true), nb: P.bool('nb', false) };
  el.innerHTML = `<div class="inst figfirst">
    <figure class="fig figs"><figcaption><span><b>J<sub>ν</sub>(x)</b> for <span class="nucap"></span> · tap the curve to evaluate</span><span class="lg"></span></figcaption>
      <div style="position:relative"><svg class="chart" role="img" aria-label="Plot of J nu of x"></svg><div class="tip"></div></div>
      <div style="display:flex;flex-wrap:wrap;gap:0 18px;margin-top:6px">
        <label class="toggle"><input type="checkbox" data-k="zeros"><span>Zeros j<sub>ν,m</sub></span></label>
        <label class="toggle"><input type="checkbox" data-k="small"><span>Small-x form (10.7.3)</span></label>
        <label class="toggle"><input type="checkbox" data-k="large"><span>Large-x form (10.7.8)</span></label>
        <label class="toggle"><input type="checkbox" data-k="nb"><span>Neighbours J<sub>ν±1</sub></span></label>
      </div></figure>
    <div class="ctl">
      <div class="c"><label for="bj-nu"><span>Order ν</span><span class="num"><input type="number" id="bj-nu" min="0" max="${NU_MAX}" step="any"></span></label><input type="range" class="nur" min="0" max="${NU_MAX}" step="0.01" aria-label="Order nu"></div>
      <div class="quick" role="group" aria-label="Common orders">${[0, 0.5, 1, 2, 2.5, 5, 10].map((v) => `<button type="button" data-nu="${v}">${v === 0.5 ? '½' : v}</button>`).join('')}</div>
      <div class="c"><label for="bj-xmax"><span>Plot range 0 ≤ x ≤</span><span class="num"><input type="number" id="bj-xmax" min="5" max="60" step="1"></span></label><input type="range" class="xmr" min="5" max="60" step="1" aria-label="Plot range"></div>
      <div class="evalbox">${digitsHtml()}<div class="c" style="padding-top:0"><label for="bj-x"><span>Evaluate at x</span><span class="num"><input type="number" id="bj-x" min="0" max="1000" step="any"></span></label></div>
        <div class="big"></div><dl></dl><p class="note rec"></p></div>
    </div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  if (window.matchMedia('(max-width: 1099px)').matches) (q('.inst') as HTMLElement).style.gridTemplateAreas = "'figs' 'ctl'";
  const tip = q<SVGSVGElement>('svg.chart').nextElementSibling as HTMLElement;
  const chart = new Chart(q('svg.chart'), {
    pick: (x) => set({ x: +x.toFixed(4) }),
    hover: (x) => {
      const v = besselJ(S.nu, x), d = besselJPrime(S.nu, x);
      return { x, pts: [{ y: v, cls: 'dot1' }], rows: [`x = ${x.toFixed(3)}`, `J<sub>ν</sub> = ${minus(v.toFixed(6))}`, `J′<sub>ν</sub> = ${Number.isFinite(d) ? minus(d.toFixed(6)) : '∞'}`] };
    },
  }, tip);
  const num = (sel: string, key: 'nu' | 'xmax' | 'x', lo: number, hi: number) => {
    const i = q<HTMLInputElement>(sel);
    i.addEventListener('input', () => { const v = parseFloat(i.value); if (v >= lo && v <= hi) set({ [key]: v }, sel); });
    i.addEventListener('change', () => { const v = parseFloat(i.value); if (Number.isFinite(v)) set({ [key]: Math.min(hi, Math.max(lo, v)) }); });
  };
  num('#bj-nu', 'nu', 0, NU_MAX); num('#bj-xmax', 'xmax', 5, 60); num('#bj-x', 'x', 0, 1000);
  q<HTMLInputElement>('.nur').addEventListener('input', (e) => set({ nu: +(e.target as HTMLInputElement).value }));
  q<HTMLInputElement>('.xmr').addEventListener('input', (e) => set({ xmax: +(e.target as HTMLInputElement).value }));
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) set({ nu: +b.dataset.nu! }); });
  el.querySelectorAll<HTMLInputElement>('[data-k]').forEach((c) => c.addEventListener('change', () => set({ [c.dataset.k!]: c.checked })));

  function set(p: Partial<typeof S>, skip?: string) {
    Object.assign(S, p);
    S.nu = clampNu(S.nu);
    P.set({ nu: S.nu, xmax: S.xmax, x: S.x, zr: S.zeros, sm: S.small, lg: S.large, nb: S.nb }, onShared);
    draw(skip);
  }
  const onShared = (keys: string[]) => { if (keys.includes('nu')) { S.nu = clampNu(P.num('nu', S.nu)); draw(); } };
  const unsub = P.subscribe(onShared);

  function draw(skip?: string) {
    const nu = S.nu;
    if (skip !== '#bj-nu') q<HTMLInputElement>('#bj-nu').value = String(nu);
    q<HTMLInputElement>('.nur').value = String(nu);
    if (skip !== '#bj-xmax') q<HTMLInputElement>('#bj-xmax').value = String(S.xmax);
    q<HTMLInputElement>('.xmr').value = String(S.xmax);
    if (skip !== '#bj-x') q<HTMLInputElement>('#bj-x').value = String(S.x);
    el.querySelectorAll<HTMLInputElement>('[data-k]').forEach((c) => { c.checked = S[c.dataset.k as 'zeros'] as boolean; });
    el.querySelectorAll<HTMLButtonElement>('.quick button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.nu! === nu)));
    q('.nucap').textContent = `ν = ${nu}`;
    const xs = Array.from({ length: 721 }, (_, i) => (i / 720) * S.xmax);
    const lim = (y: number) => (Math.abs(y) > 3 ? NaN : y);
    const series: { pts: [number, number][]; cls: string }[] = [];
    if (S.nb) {
      if (nu >= 1) series.push({ pts: xs.map((x) => [x, besselJ(nu - 1, x)]), cls: 's3' });
      series.push({ pts: xs.map((x) => [x, besselJ(nu + 1, x)]), cls: 's3' });
    }
    if (S.small) { const g = gamma(nu + 1); series.push({ pts: xs.map((x) => [x, lim((x / 2) ** nu / g)]), cls: 'sr dash' }); }
    if (S.large) series.push({ pts: xs.filter((x) => x > 0.3).map((x) => [x, lim(Math.sqrt(2 / (Math.PI * x)) * Math.cos(x - (nu * Math.PI) / 2 - Math.PI / 4))]), cls: 'sm dash' });
    series.push({ pts: xs.map((x) => [x, besselJ(nu, x)]), cls: 's1' });
    const zs = besselJZeros(nu, 200, S.xmax);
    const inRange = S.x <= S.xmax;
    chart.set({
      xd: [0, S.xmax], yd: [-0.5, 1.05], xl: 'x', yl: 'J<tspan dy="4" font-size="10">ν</tspan><tspan dy="-4">(x)</tspan>', series,
      dots: (S.zeros ? zs.map((z) => ({ x: z, y: 0, cls: 'dot1', r: 4 })) : []).concat(inRange ? [{ x: S.x, y: besselJ(nu, S.x), cls: 'dotr', r: 5 }] : []),
      vlines: inRange ? [{ x: S.x, cls: 'cross' }] : [],
    });
    q('.lg').innerHTML = legend(([['s1', 'J<sub>ν</sub>']] as [string, string][]).concat(S.small ? [['sr dash', 'small-x']] : [], S.large ? [['sm dash', 'large-x']] : [], S.nb ? [['s3', 'J<sub>ν±1</sub>']] : []));
    const info = besselJInfo(nu, S.x), d = besselJPrime(nu, S.x);
    q('.big').innerHTML = `J<sub>${nu}</sub>(${S.x}) = ${sig(info.value, digitsNow())}`;
    q('dl').innerHTML = `<dt>J′<sub>ν</sub>(x)</dt><dd>${Number.isFinite(d) ? sig(d, digitsNow()) : '∞ (0 &lt; ν &lt; 1 at x = 0)'}</dd><dt>Method</dt><dd>${info.method}</dd><dt>Detail</dt><dd>${info.detail}</dd><dt>Accuracy</dt><dd>about 10<sup>−12</sup> absolute (tested)</dd>`;
    q('.rec').innerHTML = nu >= 1 && S.x > 0
      ? `Recurrence check (10.6.1): J<sub>ν−1</sub> + J<sub>ν+1</sub> − (2ν/x)J<sub>ν</sub> = ${sig(besselJ(nu - 1, S.x) + besselJ(nu + 1, S.x) - ((2 * nu) / S.x) * besselJ(nu, S.x), 2)}`
      : 'Recurrence check needs ν ≥ 1 and x &gt; 0.';
  }
  draw();
  const undig = bindDigits(q('.evalbox'), () => draw());
  return () => { unsub(); undig(); chart.destroy(); };
};

export const mountZeros: MountFn = (el, _props, ctx) => {
  const draw = () => {
    const nu = clampNu(ctx.params.num('nu', 0)), z = besselJZeros(nu, 6);
    el.innerHTML = `<p class="note">For ν = ${nu} (change ν in the explorer above).</p><div class="scroll"><table class="wtable"><thead><tr><th>m</th><th>j<sub>ν,m</sub></th><th>McMahon</th><th>difference</th><th>gap to previous</th></tr></thead><tbody>${
      z.map((v, i) => { const mc = mcmahonZero(nu, i + 1); return `<tr><td>${i + 1}</td><td>${v.toFixed(10)}</td><td>${mc.toFixed(6)}</td><td>${sig(mc - v, 2)}</td><td>${i ? (v - z[i - 1]).toFixed(5) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`;
  };
  draw();
  return ctx.params.subscribe((k) => { if (k.includes('nu')) draw(); });
};

export const mountOrthogonality: MountFn = (el, _props, ctx) => {
  const P = ctx.params, GL = gaussLegendre01(96);
  el.innerHTML = `<div class="cols2"><div>
      <div style="display:flex;gap:16px;flex-wrap:wrap">
        <div class="c" style="flex:1 1 120px"><label for="bo-l"><span>ℓ</span><span class="num"><input type="number" id="bo-l" min="1" max="6" step="1"></span></label></div>
        <div class="c" style="flex:1 1 120px"><label for="bo-m"><span>m</span><span class="num"><input type="number" id="bo-m" min="1" max="6" step="1"></span></label></div>
      </div><p class="res" style="font-size:15px"></p></div>
    <figure class="fig"><figcaption><span><b>Integrand</b> t J<sub>ν</sub>(j<sub>ν,ℓ</sub>t) J<sub>ν</sub>(j<sub>ν,m</sub>t)</span></figcaption><svg class="chart" role="img" aria-label="Orthogonality integrand"></svg></figure></div>`;
  const li = el.querySelector('#bo-l') as HTMLInputElement, mi = el.querySelector('#bo-m') as HTMLInputElement;
  const chart = new Chart(el.querySelector('svg.chart') as SVGSVGElement, { h: 220 });
  const draw = () => {
    const nu = clampNu(P.num('nu', 0)), l = Math.min(6, Math.max(1, Math.round(P.num('ol', 1)))), m = Math.min(6, Math.max(1, Math.round(P.num('om', 2))));
    if (document.activeElement !== li) li.value = String(l);
    if (document.activeElement !== mi) mi.value = String(m);
    const z = besselJZeros(nu, 6), g = (t: number) => t * besselJ(nu, z[l - 1] * t) * besselJ(nu, z[m - 1] * t);
    let I = 0; for (let i = 0; i < GL.x.length; i++) I += GL.w[i] * g(GL.x[i]);
    const exact = l === m ? 0.5 * besselJPrime(nu, z[l - 1]) ** 2 : 0;
    (el.querySelector('.res') as HTMLElement).innerHTML = `ν = ${nu}, ℓ = ${l}, m = ${m}: 96-point Gauss–Legendre gives <b>${sig(I, 6)}</b>; the formula gives <b>${sig(exact, 6)}</b> (difference ${sig(Math.abs(I - exact), 2)}).`;
    const gv = Array.from({ length: 241 }, (_, i) => [i / 240, g(i / 240)] as [number, number]);
    let lo = 0, hi = 0; for (const [, y] of gv) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const pad = (hi - lo) * 0.08 || 0.1;
    chart.set({ xd: [0, 1], yd: [lo - pad, hi + pad], xl: 't', yl: 'integrand', areas: [{ pts: gv.map(([t, y]) => [t, Math.max(0, y)]), cls: 'fillb' }, { pts: gv.map(([t, y]) => [t, Math.min(0, y)]), cls: 'fillr' }], series: [{ pts: gv, cls: 's1' }] });
  };
  const bind = (i: HTMLInputElement, key: string) => i.addEventListener('input', () => { const v = parseInt(i.value, 10); if (v >= 1 && v <= 6) { P.set({ [key]: v }); draw(); } });
  bind(li, 'ol'); bind(mi, 'om');
  draw();
  const unsub = P.subscribe((k) => { if (k.includes('nu')) draw(); });
  return () => { unsub(); chart.destroy(); };
};
