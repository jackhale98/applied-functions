/* ==========================================================================
   Root race: five methods on the same equation, from the same bracket and
   start, with their error histories side by side.
   Numerics: src/numerics/roots.ts (and beam.ts, biot.ts for the equations).
   ========================================================================== */
import { beamFns as Bm, rootFns as Rt } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, minus, sig, finder } from './chart';

interface Eq { label: string; f: (x: number) => number; df: (x: number) => number; a: number; b: number; x0: number; xr: [number, number]; note: string; tex: string }
const PI = Math.PI;
const EQS: Record<string, Eq> = {
  cant: { label: 'Cantilever, first mode', tex: 'sech λ + cos λ = 0', f: (x) => Bm.freqEq(x), df: (x) => -Math.tanh(x) / Math.cosh(x) - Math.sin(x), a: 0, b: PI, x0: 1, xr: [-2.5, 9], note: 'The scaled cantilever equation. Try starting Newton at 0.2 or 3.' },
  raw14: { label: 'Cantilever, 14th mode (raw form)', tex: '1 + cos λ cosh λ = 0', f: (x) => Bm.freqEqRaw(x), df: (x) => -Math.sin(x) * Math.cosh(x) + Math.cos(x) * Math.sinh(x), a: 13 * PI, b: 14 * PI, x0: 42.4, xr: [13 * PI, 14 * PI], note: 'Near the root cosh λ ≈ 10¹⁸, so the computed values are rounding noise in the thousands: |f| says nothing about how close you are. The sign still changes in the right place, so the root itself comes out right here. Past λ ≈ 710 cosh overflows and this form fails outright.' },
  scaled14: { label: 'Cantilever, 14th mode (scaled)', tex: 'sech λ + cos λ = 0', f: (x) => Bm.freqEq(x), df: (x) => -Math.tanh(x) / Math.cosh(x) - Math.sin(x), a: 13 * PI, b: 14 * PI, x0: 42.4, xr: [13 * PI, 14 * PI], note: 'The same root after dividing by cosh λ: the values near the root are now tiny, as they should be, and stay finite for any mode.' },
  wall: { label: 'Convective wall, Bi = 1', tex: 'λ sin λ − cos λ = 0', f: (x) => x * Math.sin(x) - Math.cos(x), df: (x) => 2 * Math.sin(x) + x * Math.cos(x), a: 0, b: PI / 2, x0: 1.4, xr: [0, PI], note: 'λ tan λ = Bi written without the pole of tan λ.' },
  convex: { label: 'Convex: x¹⁰ = ½', tex: 'x¹⁰ − ½ = 0', f: (x) => x ** 10 - 0.5, df: (x) => 10 * x ** 9, a: 0, b: 1.5, x0: 1.2, xr: [0, 1.5], note: 'Plain regula falsi keeps one end fixed here and crawls; the Illinois fix halves that end’s value and recovers.' },
};
const NAME: Record<Rt.Method, string> = { bisection: 'Bisection', newton: 'Newton', secant: 'Secant', illinois: 'Illinois', safeguarded: 'Safeguarded Newton' };
const CLS: Record<Rt.Method, string> = { bisection: 'sm', newton: 's1', secant: 's2', illinois: 's3', safeguarded: 'sr' };

export const mountRootRace: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let key = P.str('eq', 'cant'); if (!EQS[key]) key = 'cant';
  let x0 = P.num('x0', EQS[key].x0), show: Rt.Method = (P.str('show', 'newton') as Rt.Method);
  if (!NAME[show]) show = 'newton';
  x0 = Math.min(EQS[key].xr[1], Math.max(EQS[key].xr[0], x0));
  const X0: CtlSpec = { key: 'x0', label: 'Start for Newton and secant', unit: '', min: EQS[key].xr[0], max: EQS[key].xr[1], step: 0.01 };
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>Error against step</b> |x<sub>k</sub> − root|</span>${legend(Rt.METHODS.map((m) => [CLS[m], NAME[m]] as [string, string]))}</figcaption><div style="position:relative"><svg class="chart cv" role="img" aria-label="Error against iteration for each method"></svg><div class="tip"></div></div></figure>
      <figure class="fig"><figcaption><span><b>f(x)</b> and the steps of</span> <select class="show" aria-label="Method whose steps are shown">${Rt.METHODS.map((m) => `<option value="${m}">${NAME[m]}</option>`).join('')}</select></figcaption><div style="position:relative"><svg class="chart fx" role="img" aria-label="The function with the chosen method's steps"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="cols2" style="margin-top:12px"><div class="ctl">
      <div class="c"><label for="rr-eq"><span>Equation</span></label><select id="rr-eq">${Object.entries(EQS).map(([k, e]) => `<option value="${k}">${e.label}</option>`).join('')}</select></div>
      <div class="x0wrap">${ctlHtml(X0, 'rr')}</div>
      </div>
      <p class="note eqnote" style="margin-top:0"></p></div>
    <div class="scroll" style="margin-top:8px"><table class="wtable res"></table></div>`;
  const q = finder(el);
  const eqSel = q<HTMLSelectElement>('#rr-eq'), showSel = q<HTMLSelectElement>('.show');
  eqSel.value = key; showSel.value = show;
  const save = () => P.set({ eq: key, x0, show });
  let syncX = bindCtl(el, X0, 'rr', () => x0, (v) => { x0 = v; save(); draw(); });
  const rebuildX = () => { // the start range follows the equation
    X0.min = EQS[key].xr[0]; X0.max = EQS[key].xr[1];
    q('.x0wrap').innerHTML = ctlHtml(X0, 'rr');
    syncX = bindCtl(el, X0, 'rr', () => x0, (v) => { x0 = v; save(); draw(); });
  };
  eqSel.addEventListener('change', () => { key = eqSel.value; x0 = EQS[key].x0; rebuildX(); syncX(); save(); draw(); });
  showSel.addEventListener('change', () => { show = showSel.value as Rt.Method; save(); draw(); });
  const cv = new Chart(q('.cv'), { h: 260, ylog: true });
  const fx = new Chart(q('.fx'), { h: 260 });
  function draw() {
    const e = EQS[key], prob = { f: e.f, df: e.df, a: e.a, b: e.b, x0 };
    const res = Rt.METHODS.map((m) => Rt.solve(m, prob, 1e-14, 80)); // the tolerance the page's step counts quote
    // reference root: the scaled form's root for the raw 14th mode, else the safeguarded result from the bracket
    const root = key === 'raw14' ? Rt.solve('safeguarded', { ...prob, f: EQS.scaled14.f, df: EQS.scaled14.df }).x : Rt.solve('safeguarded', { ...prob, x0: 0.5 * (e.a + e.b) }).x;
    const maxK = Math.min(60, Math.max(...res.map((r) => r.steps.length)));
    cv.set({ xd: [0, maxK], yd: [1e-16, 1e2], xl: 'step k',
      series: res.map((r) => ({ pts: r.steps.slice(0, maxK + 1).map((s, k) => [k, Math.max(1e-16, Math.min(1e2, Math.abs(s.x - root)))] as [number, number]), cls: CLS[r.method] })) });
    // function plot and the chosen method's iterates
    const [x1, x2] = e.xr, xs = Array.from({ length: 801 }, (_, i) => x1 + ((x2 - x1) * i) / 800), ys = xs.map(e.f);
    const fin = ys.filter((v) => Number.isFinite(v)), span = Math.max(...fin.map(Math.abs)) || 1, lim = Math.min(span, 5 * (Math.abs(e.f(e.a)) + Math.abs(e.f(e.b)) + 1e-300));
    const r = res.find((t) => t.method === show)!;
    fx.set({ xd: [x1, x2], yd: [-1.1 * lim, 1.1 * lim], xl: 'x', series: [{ pts: [[x1, 0], [x2, 0]], cls: 'sm thin' }, { pts: xs.map((x, i) => [x, Math.abs(ys[i]) > 3 * lim ? NaN : ys[i]] as [number, number]), cls: 's1' }],
      dots: r.steps.filter((s) => s.x >= x1 && s.x <= x2).slice(0, 30).map((s) => ({ x: s.x, y: Math.max(-1.05 * lim, Math.min(1.05 * lim, s.fx)), cls: 'dotr', r: 3 })),
      vlines: Number.isFinite(root) && root >= x1 && root <= x2 ? [{ x: root, cls: 'cross', label: 'root' }] : [] });
    q('.res').innerHTML = `<thead><tr><th>Method</th><th>Steps</th><th>Evaluations of f or f′</th><th>Result</th><th>Error</th></tr></thead><tbody>${res.map((t) => `<tr><td style="text-align:left;white-space:nowrap">${NAME[t.method]}</td><td>${t.steps.length}</td><td>${t.evals}</td><td>${Number.isFinite(t.x) ? minus(t.x.toPrecision(13)) : '—'}</td><td>${!Number.isFinite(t.x) ? (t.note ?? '') : !t.converged ? (t.note ?? 'not converged') : Math.abs(t.x - root) > 1e-6 * Math.max(1, Math.abs(root)) ? `a different root (off by ${sig(Math.abs(t.x - root), 2)})` : Math.abs(t.x - root) < 2e-15 * Math.max(1, Math.abs(root)) ? 'exact to rounding' : sig(Math.abs(t.x - root), 2)}</td></tr>`).join('')}</tbody>`;
    q('.eqnote').innerHTML = `<b>${e.tex}</b>, bracket [${sig(e.a, 4)}, ${sig(e.b, 4)}]. ${e.note}`;
  }
  draw();
  return () => { cv.destroy(); fx.destroy(); };
};
