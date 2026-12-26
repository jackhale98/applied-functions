/* ==========================================================================
   Visual explainers: one idea per figure, minimal text. Each is self-contained
   (dimensionless where possible) so it reads on its own.
   ========================================================================== */
import { besselJZeros, besselJ, conduction as C } from '../numerics';
import { diffuseStep, total } from '../numerics/diffusion';
import type { MountFn } from '../app/params';
import { Chart, legend, minus, sig } from './chart';
import { NR, RHO, profile, refN } from './conduction';

type G = C.Geometry;
const geom = (p: Record<string, string>): G => (['slab', 'cylinder', 'sphere'].includes(p.geometry) ? p.geometry : 'slab') as G;
const pts = (xs: ArrayLike<number>, ys: ArrayLike<number>) => Array.from(xs, (x, i) => [x, ys[i]] as [number, number]);
const small = { h: 150, ml: 36, mr: 8 };

/** Fo slider on a square-root scale, with play. Calls onFo(Fo). */
function foBar(host: HTMLElement, id: string, max: number, init: number, onFo: (Fo: number) => void) {
  host.insertAdjacentHTML('beforeend', `<div class="timebar"><button class="play" type="button" aria-label="Play"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M5 3l10 6-10 6z" fill="currentColor"/></svg></button>
    <label for="${id}" class="small">Fourier number</label><input type="range" id="${id}" min="0" max="1000" step="1"><span class="tval"></span></div>`);
  const bar = host.lastElementChild as HTMLElement, r = bar.querySelector('input') as HTMLInputElement, out = bar.querySelector('.tval') as HTMLElement, btn = bar.querySelector('button') as HTMLButtonElement;
  let Fo = init, raf = 0, last = 0;
  const set = (v: number) => { Fo = v; r.value = String(Math.round(1000 * Math.sqrt(Fo / max))); out.textContent = `Fo = ${+Fo.toPrecision(2)}`; onFo(Fo); };
  const icon = (on: boolean) => { btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${on ? '<path d="M5 3h3v12H5zM10 3h3v12h-3z" fill="currentColor"/>' : '<path d="M5 3l10 6-10 6z" fill="currentColor"/>'}</svg>`; btn.setAttribute('aria-label', on ? 'Pause' : 'Play'); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; icon(false); };
  r.addEventListener('input', () => { stop(); set(max * (+r.value / 1000) ** 2); });
  btn.addEventListener('click', () => {
    if (raf) return stop();
    if (Fo >= max * 0.999) Fo = 0;
    last = performance.now(); icon(true);
    const step = (now: number) => { const p = Math.sqrt(Fo / max) + (now - last) / 8000; last = now; if (p >= 1) { set(max); return stop(); } set(max * p * p); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  });
  set(init);
  return stop;
}

/* ---- 1. Modes: each shape, its size now, and how they add up ---- */
export const mountModeStack: MountFn = (el, props) => {
  const g = geom(props), { lam, c } = C.modes(g);
  const sym = g === 'slab' ? 'x/L' : 'r/R';
  el.innerHTML = `<div class="ms4">${[0, 1, 2, 3].map((n) => `<figure class="fig"><figcaption><span><b>n = ${n + 1}</b> fades ${n ? `${((lam[n] / lam[0]) ** 2).toFixed(1)}×` : '1×'} as fast</span></figcaption><svg class="chart m${n}" role="img" aria-label="Mode ${n + 1}"></svg></figure>`).join('')}</div>
    <figure class="fig" style="margin-top:10px"><figcaption><span><b>Sum of modes</b> = temperature</span>${legend([['s1', 'first 4 modes'], ['sk dash thin', 'all modes'], ['sm dash', 'start']])}</figcaption><svg class="chart sum" role="img" aria-label="Sum of the modes"></svg></figure>`;
  const charts = [0, 1, 2, 3].map((n) => new Chart(el.querySelector(`.m${n}`) as SVGSVGElement, small));
  const sum = new Chart(el.querySelector('.sum') as SVGSVGElement, { h: 220 });
  const xs = Array.from({ length: 121 }, (_, i) => i / 120), A = Math.max(...[0, 1, 2, 3].map((n) => Math.abs(c[n]))) * 1.08;
  const full = [0, 1, 2, 3].map((n) => xs.map((x) => c[n] * C.shape(g, lam[n] * x)));
  const stop = foBar(el, `ms-${g}`, 0.5, 0.02, (Fo) => {
    const e = [0, 1, 2, 3].map((n) => Math.exp(-(lam[n] ** 2) * Fo));
    charts.forEach((ch, n) => ch.set({ xd: [0, 1], yd: [-A, A], series: [{ pts: pts(xs, full[n]), cls: 'sm dash thin' }, { pts: pts(xs, full[n].map((v) => v * e[n])), cls: ['s1', 's2', 's3', 's3'][n] }] }));
    const four = xs.map((_, i) => full.reduce((s, f, n) => s + f[i] * e[n], 0));
    const conv = profile(g, Fo, refN(g, Fo));
    sum.set({ xd: [0, 1], yd: [-0.25, 1.25], xl: `position ${sym} · centre → surface`, yl: 'θ', series: [{ pts: [[0, 1], [1, 1]], cls: 'sm dash' }, { pts: pts(RHO, conv), cls: 'sk dash thin' }, { pts: pts(xs, four), cls: 's1' }] });
  });
  return () => { stop(); charts.forEach((c) => c.destroy()); sum.destroy(); };
};

/* ---- 2. Fourier number: different materials, one curve ---- */
const MATS = [{ n: 'copper', a: 400 / (8930 * 385) }, { n: 'steel', a: 45 / (7850 * 475) }, { n: 'concrete', a: 1.4 / (2300 * 880) }];
export const mountFoCollapse: MountFn = (el, props) => {
  const g = geom(props), L = 0.025;
  el.innerHTML = `<div class="cols2"><figure class="fig"><figcaption><span><b>Against time</b> · ${g === 'slab' ? 'half-thickness' : 'radius'} 25 mm</span>${legend([['s1', 'copper'], ['s2', 'steel'], ['s3', 'concrete']])}</figcaption><svg class="chart a" role="img" aria-label="Centre temperature against time for three materials"></svg></figure>
    <figure class="fig"><figcaption><span><b>Against Fo = αt/L²</b></span><span class="lgd">all three on one curve</span></figcaption><svg class="chart b" role="img" aria-label="Centre temperature against Fourier number"></svg></figure></div>`;
  const ta = Array.from({ length: 241 }, (_, i) => -2 + (7 * i) / 240); // log10 seconds
  const th = (Fo: number) => (Fo < 1e-6 ? 1 : C.theta(g, 0, Fo, C.termsForTolerance(g, Fo, 1e-9)));
  const a = new Chart(el.querySelector('.a') as SVGSVGElement, {
    h: 240, xf: (v) => (v >= 3 ? `10${minus(v).replace(/\d+/, (d) => ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶'][+d] ?? d)}` : `${+(10 ** v).toPrecision(2)}`),
    hover: (x) => ({ x, rows: [`t = ${sig(10 ** x, 2)} s`, ...MATS.map((m) => `<i>${m.n}</i> θ = ${th((m.a * 10 ** x) / (L * L)).toFixed(3)}`)] }),
  }, null);
  a.set({ xd: [-2, 5], yd: [0, 1.05], xl: 'time t (s), log scale', yl: 'centre θ', series: MATS.map((m, k) => ({ pts: ta.map((x) => [x, th((m.a * 10 ** x) / (L * L))] as [number, number]), cls: ['s1', 's2', 's3'][k] })) });
  const Fos = Array.from({ length: 201 }, (_, i) => 0.6 * (i / 200) ** 1.5);
  const b = new Chart(el.querySelector('.b') as SVGSVGElement, { h: 240 });
  b.set({ xd: [0, 0.6], yd: [0, 1.05], xl: 'Fo', yl: 'centre θ', series: [{ pts: Fos.map((f) => [f, th(f)] as [number, number]), cls: 'sk' }] });
  return () => { a.destroy(); b.destroy(); };
};

/* ---- 3. Truncation: same N, three moments ---- */
export const mountTruncation: MountFn = (el, props, ctx) => {
  const g = geom(props), FOS = [0, 0.002, 0.02];
  el.innerHTML = `<div class="c" style="max-width:420px"><label for="tr-${g}"><span>Terms N</span><span class="num"><b class="nv"></b></span></label><input type="range" id="tr-${g}" min="1" max="40" step="1" aria-label="Number of terms"></div>
    <div class="ms3">${FOS.map((f, i) => `<figure class="fig"><figcaption><span><b>Fo = ${f}</b> <span class="e${i}"></span></span></figcaption><svg class="chart t${i}" role="img" aria-label="Partial sum at Fo ${f}"></svg></figure>`).join('')}</div>
    <p class="note">${legend([['s1', 'N terms'], ['sk dash thin', 'exact']])}</p>`;
  const charts = FOS.map((_, i) => new Chart(el.querySelector(`.t${i}`) as SVGSVGElement, { h: 170, ml: 36, mr: 8 }));
  const r = el.querySelector('input') as HTMLInputElement;
  const exact = FOS.map((f) => profile(g, f, C.NMAX));
  const draw = () => {
    const N = Math.min(40, Math.max(1, Math.round(ctx.params.num('trN', 5))));
    r.value = String(N); (el.querySelector('.nv') as HTMLElement).textContent = String(N);
    FOS.forEach((f, i) => {
      const p = f === 0 ? partialAtZero(g, N) : profile(g, f, N);
      let top = 1.3, bot = -0.3; for (const v of p) { if (Number.isFinite(v)) { top = Math.max(top, v + 0.1); bot = Math.min(bot, v - 0.1); } } // partial sums at Fo = 0 reach 2 at the centre
      let mx = 0; for (let j = 0; j < NR - 1; j++) mx = Math.max(mx, Math.abs(p[j] - exact[i][j]));
      if (f === 0) mx = Math.max(mx, 1); // every term is zero at the surface, where the start is 1: no N removes that error, though the grid stops just short of it
      (el.querySelector(`.e${i}`) as HTMLElement).innerHTML = `max error ${mx < 1e-14 ? '< 10<sup>−14</sup>' : sig(mx, 2)}`;
      charts[i].set({ xd: [0, 1], yd: [bot, top], series: [{ pts: pts(RHO, exact[i]), cls: 'sk dash thin' }, { pts: pts(RHO, p), cls: 's1' }] });
    });
  };
  r.addEventListener('input', () => { ctx.params.set({ trN: +r.value }); draw(); });
  draw();
  return () => charts.forEach((c) => c.destroy());
};
/** Partial sum at Fo = 0 (profile() returns the exact initial state there). */
function partialAtZero(g: G, N: number): Float64Array {
  const { lam, c } = C.modes(g), out = new Float64Array(NR);
  for (let n = 0; n < N; n++) for (let j = 0; j < NR; j++) out[j] += c[n] * C.shape(g, lam[n] * RHO[j]);
  return out;
}

/* ---- 4. Mode gallery: geometry decides the eigenfunctions ---- */
export const mountModeGallery: MountFn = (el) => {
  const j1 = besselJZeros(1, 3), j0 = C.modes('cylinder').lam;
  const rows = [
    { t: 'Plane wall', f: 'cos(λx)', lam: [0, 1, 2].map((n) => (n + 0.5) * Math.PI), X: (l: number, x: number) => Math.cos(l * x) },
    { t: 'Cylinder', f: 'J₀(λr)', lam: [j0[0], j0[1], j0[2]], X: (l: number, x: number) => besselJ(0, l * x) },
    { t: 'Sphere', f: 'sin(λr)/(λr)', lam: [1, 2, 3].map((n) => n * Math.PI), X: (l: number, x: number) => (x === 0 ? 1 : Math.sin(l * x) / (l * x)) },
    { t: 'Drum, one nodal line', f: 'J₁(λr), scaled to peak at 1', lam: j1, X: (l: number, x: number) => besselJ(1, l * x) / 0.582 },
  ];
  el.innerHTML = `<div class="ms4">${rows.map((r, i) => `<figure class="fig"><figcaption><span><b>${r.t}</b><br>${r.f} · λ = ${r.lam.map((l) => l.toFixed(2)).join(', ')}</span></figcaption><svg class="chart g${i}" role="img" aria-label="${r.t} modes"></svg></figure>`).join('')}</div>
    <p class="note">${legend([['s1', 'mode 1'], ['s2', 'mode 2'], ['s3', 'mode 3']])}</p>`;
  const xs = Array.from({ length: 121 }, (_, i) => i / 120);
  const charts = rows.map((r, i) => {
    const ch = new Chart(el.querySelector(`.g${i}`) as SVGSVGElement, small);
    ch.set({ xd: [0, 1], yd: [-1.1, 1.1], series: r.lam.map((l, k) => ({ pts: xs.map((x) => [x, r.X(l, x)] as [number, number]), cls: ['s1', 's2', 's3'][k] })) });
    return ch;
  });
  return () => charts.forEach((c) => c.destroy());
};

/* ---- 5. Diffusion: curvature drives change ---- */
const SHAPES: Record<string, (x: number) => number> = {
  'hot spot': (x) => Math.exp(-(((x - 0.35) / 0.04) ** 2)),
  step: (x) => (x < 0.5 ? 1 : 0),
  ripples: (x) => 0.5 + 0.35 * Math.sin(14 * Math.PI * x) * Math.exp(-3 * x) + 0.15 * Math.cos(2 * Math.PI * x),
};
export const mountDiffusion: MountFn = (el) => {
  const n = 201, r = 0.45, xs = Float64Array.from({ length: n }, (_, i) => i / (n - 1));
  let shape = 'hot spot', u0 = Float64Array.from(xs, SHAPES[shape]), u = new Float64Array(u0), steps = 0, raf = 0;
  el.innerHTML = `<div class="quick" role="group" aria-label="Starting temperature">${Object.keys(SHAPES).map((k) => `<button type="button" data-s="${k}">${k}</button>`).join('')}
    <button type="button" class="play" aria-label="Play" style="margin-left:auto"></button><button type="button" class="ghost rs">Restart</button></div>
    <figure class="fig"><figcaption><span><b>Temperature along a bar</b> with insulated ends</span>${legend([['s1', 'now'], ['sm dash', 'start']])}</figcaption><svg class="chart" role="img" aria-label="Diffusing temperature"></svg></figure>
    <dl class="readouts"><div class="ro"><dt>Highest temperature</dt><dd class="pk"></dd></div><div class="ro"><dt>Total heat (conserved)</dt><dd class="tot"></dd></div><div class="ro"><dt>Time steps</dt><dd class="st"></dd></div></dl>`;
  const ch = new Chart(el.querySelector('svg.chart') as SVGSVGElement, { h: 240 });
  const btn = el.querySelector('.play') as HTMLButtonElement;
  const icon = (on: boolean) => { btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${on ? '<path d="M5 3h3v12H5zM10 3h3v12h-3z" fill="currentColor"/>' : '<path d="M5 3l10 6-10 6z" fill="currentColor"/>'}</svg>`; };
  const draw = () => {
    ch.set({ xd: [0, 1], yd: [-0.05, 1.1], xl: 'position', yl: 'T', series: [{ pts: pts(xs, u0), cls: 'sm dash' }, { pts: pts(xs, u), cls: 's1' }] });
    (el.querySelector('.pk') as HTMLElement).textContent = sig(Math.max(...u), 3);
    (el.querySelector('.tot') as HTMLElement).textContent = `${((total(u) / total(u0)) * 100).toFixed(2)} %`;
    (el.querySelector('.st') as HTMLElement).textContent = String(steps);
    el.querySelectorAll<HTMLButtonElement>('[data-s]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === shape)));
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; icon(false); };
  const run = () => { let k = Math.max(1, Math.round(steps / 25)); for (let i = 0; i < k; i++) u = diffuseStep(u, r) as Float64Array<ArrayBuffer>; steps += k; draw(); if (steps < 40000) raf = requestAnimationFrame(run); else stop(); };
  btn.addEventListener('click', () => { if (raf) return stop(); icon(true); raf = requestAnimationFrame(run); });
  el.querySelector('.rs')!.addEventListener('click', () => { stop(); u = new Float64Array(u0); steps = 0; draw(); });
  el.querySelectorAll<HTMLButtonElement>('[data-s]').forEach((b) => b.addEventListener('click', () => { stop(); shape = b.dataset.s!; u0 = Float64Array.from(xs, SHAPES[shape]); u = new Float64Array(u0); steps = 0; draw(); }));
  icon(false); draw();
  return () => { stop(); ch.destroy(); };
};
