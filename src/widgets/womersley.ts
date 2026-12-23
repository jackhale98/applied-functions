/* Pulsatile (Womersley) pipe flow, with the skin-effect twin drawn from the electrical module. */
import { kelvinFns, womersley as W } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, minus, sig, finder } from './chart';
import { pipeScene } from './scenes';

const FLUIDS: Record<string, { label: string; nu: number; rho: number }> = {
  water: { label: 'Water, 20 °C', nu: 1.0e-6, rho: 998 },
  blood: { label: 'Blood (typical, illustrative)', nu: 3.3e-6, rho: 1060 },
  oil: { label: 'Hydraulic oil ISO VG 46, 40 °C', nu: 46e-6, rho: 870 },
  air: { label: 'Air, 20 °C', nu: 1.5e-5, rho: 1.2 },
};
const SPEC: CtlSpec[] = [
  { key: 'R', label: 'Pipe radius R', unit: 'mm', min: 0.1, max: 100, log: true },
  { key: 'f', label: 'Frequency f', unit: 'Hz', min: 0.01, max: 1000, log: true },
  { key: 'A', label: 'Pressure-gradient amplitude', unit: 'Pa/m', min: 1, max: 1e6, log: true },
];
const ro = ([k, v, u, key]: (string | boolean)[]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`;
const fmtV = (v: number) => { const a = Math.abs(v); return a >= 1 ? [sig(v, 3), 'm/s'] : a >= 1e-3 ? [sig(v * 1e3, 3), 'mm/s'] : [sig(v * 1e6, 3), 'µm/s']; };
const SIGMA_CU = 5.8e7;

export const mountPulsatile: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { R: P.num('R', 10), f: P.num('f', 1.2), A: P.num('A', 1000), fl: P.str('fl', 'blood') };
  if (!FLUIDS[S.fl]) S.fl = 'blood';
  let wt = Math.PI / 2, raf = 0, last = 0;
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The pipe</b> · cut along its axis; arrows are the velocity now (press play below)</span></figcaption><div class="pipe"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Velocity across the pipe</b></span>${legend([['s1', 'now'], ['sm thin', 'other moments in the cycle'], ['sm dash', 'quasi-steady parabola']])}</figcaption><div style="position:relative"><svg class="chart pr" role="img" aria-label="Velocity profile across the pipe"></svg><div class="tip"></div></div></figure>
      <p class="qnote small mute" style="margin:4px 0 0"></p><div class="timebar"><button class="play" type="button" aria-label="Play"></button><span class="small">Phase of the pressure gradient</span><span class="tval"></span></div>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="c"><label for="pf-fl"><span>Fluid</span></label><select id="pf-fl">${Object.entries(FLUIDS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></div>
      ${SPEC.map((s) => ctlHtml(s, 'pf')).join('')}
      <div class="quick" role="group" aria-label="Examples"><button type="button" data-ex="aorta">Aorta</button><button type="button" data-ex="line">Hydraulic line, pump ripple</button><button type="button" data-ex="slow">Slow pulsing, small tube</button></div>
      <p class="note">Rigid pipe, laminar, fully developed. Fluid properties are typical values for illustration.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>
    <div class="pair" style="margin-top:20px">
      <figure class="fig"><figcaption><span><b>The twin</b> · fluid and wire, computed by separate code</span>${legend([['s1', 'pipe: |u<sub>plug</sub> − u| / |u<sub>plug</sub>|'], ['sr dash', 'wire at x = α: |J| / |J<sub>surface</sub>|']])}</figcaption><div style="position:relative"><svg class="chart tw" role="img" aria-label="Velocity deficit of the pipe flow and current density of the twin wire"></svg><div class="tip"></div></div></figure>
      <figure class="fig"><figcaption><span><b>Flow amplitude and lag</b> against α</span>${legend([['s1', 'flow / quasi-steady flow'], ['s2', 'lag ÷ 90°']])}</figcaption><div style="position:relative"><svg class="chart fa" role="img" aria-label="Flow amplitude ratio and phase lag against Womersley number"></svg><div class="tip"></div></div></figure>
    </div>`;
  const q = finder(el);
  const fl = q<HTMLSelectElement>('#pf-fl'); fl.value = S.fl;
  const save = () => P.set({ ...S });
  clampTo(S, SPEC);
  const syncs = SPEC.map((sp) => bindCtl(el, sp, 'pf', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  fl.addEventListener('change', () => { S.fl = fl.value; save(); update(); });
  const EX: Record<string, Partial<typeof S>> = { aorta: { fl: 'blood', R: 12.5, f: 1.2, A: 1000 }, line: { fl: 'oil', R: 5, f: 300, A: 1e5 }, slow: { fl: 'water', R: 0.5, f: 0.2, A: 100 } };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; Object.assign(S, EX[b.dataset.ex!]); fl.value = S.fl; syncs.forEach((f) => f()); save(); update(); });

  const D0 = { R: 10, f: 1.2, A: 1000, fl: 'blood' };
  q('.reset').addEventListener('click', () => { Object.assign(S, D0); fl.value = S.fl; syncs.forEach((f) => f()); save(); update(); });

  const alpha = () => W.womersleyNumber(S.R / 1000, S.f, FLUIDS[S.fl].nu);
  const plug = () => S.A / (2 * Math.PI * S.f * FLUIDS[S.fl].rho); // A/(ωρ)
  const pr = new Chart(q('.pr'), { h: 260, hover: (x) => { const v = W.velocityAt(alpha(), Math.abs(x), wt) * plug(); const [n, u] = fmtV(v); return { x, pts: [{ y: v / scaleV, cls: 'dot1' }], rows: [`r/R = ${minus(x.toFixed(2))}`, `u = ${minus(n)} ${u}`] }; } }, q('.pr').nextElementSibling as HTMLElement);
  const tw = new Chart(q('.tw'), { h: 230, hover: (s) => { const p = W.profile(alpha(), s), j = kelvinFns.currentDensity(alpha(), s); return { x: s, pts: [{ y: Math.hypot(1 + p.im, p.re), cls: 'dot1' }], rows: [`r/R = ${s.toFixed(2)}`, `pipe ${Math.hypot(1 + p.im, p.re).toFixed(5)}`, `wire ${j.mag.toFixed(5)}`] }; } }, q('.tw').nextElementSibling as HTMLElement);
  const fa = new Chart(q('.fa'), { h: 230, hover: (a) => { const r = W.flowVsPoiseuille(a); return { x: a, pts: [{ y: r.ratio, cls: 'dot1' }, { y: r.lag / (Math.PI / 2), cls: 'dot1' }], rows: [`α = ${a.toFixed(2)}`, `flow ${(r.ratio * 100).toFixed(1)} % of quasi-steady`, `lag ${(r.lag * 180 / Math.PI).toFixed(1)}°`] }; } }, q('.fa').nextElementSibling as HTMLElement);
  let scaleV = 1, unit = 'm/s';

  function drawProfile() {
    const a = alpha(), ss = Array.from({ length: 161 }, (_, i) => -1 + i / 80);
    const ghosts = Array.from({ length: 8 }, (_, k) => ({ pts: ss.map((s) => [s, W.velocityAt(a, Math.abs(s), (k * Math.PI) / 4) * plug() / scaleV] as [number, number]), cls: 'sm thin' }));
    const now = ss.map((s) => [s, W.velocityAt(a, Math.abs(s), wt) * plug() / scaleV] as [number, number]);
    const qs = ss.map((s) => [s, (a * a * (1 - s * s)) / 4 * plug() / scaleV] as [number, number]);
    let m = 0; for (const g of ghosts) for (const [, y] of g.pts) m = Math.max(m, Math.abs(y));
    const qpk = (a * a) / 4 * plug() / scaleV, showQ = qpk <= 2.5 * m; // off-scale at high α: reported as a readout instead
    const top = Math.max(m, showQ ? qpk : 0) * 1.12;
    pr.set({ xd: [-1, 1], yd: [-top, top], xl: 'position across the pipe, r/R', yl: `velocity (${unit})`, series: [...ghosts, ...(showQ ? [{ pts: qs, cls: 'sm dash' }] : []), { pts: now, cls: 's1' }] });
    q('.qnote').textContent = showQ ? '' : `Quasi-steady parabola off scale: its peak would be ${sig(qpk / m, 2)}× the largest velocity shown.`;
    q('.tval').textContent = `${Math.round(((wt * 180) / Math.PI) % 360)}°`;
    { // arrows scaled by the largest speed anywhere in the cycle, so they grow and shrink as the cycle goes round
      let um = 0; for (let k = 0; k < 16; k++) for (let i = 0; i <= 20; i++) um = Math.max(um, Math.abs(W.velocityAt(a, i / 20, (k * Math.PI) / 8)));
      q('.pipe').innerHTML = pipeScene((s) => W.velocityAt(a, Math.abs(s), wt) / (um || 1), ((wt * 180) / Math.PI) % 360, `α = ${sig(a, 3)}`);
    }
  }
  function update() {
    const a = alpha(), nu = FLUIDS[S.fl].nu, f = W.flowVsPoiseuille(a), pv = plug();
    const centre = Math.hypot(W.profile(a, 0).re, W.profile(a, 0).im) * pv;
    const [, u] = fmtV(centre); unit = u; scaleV = u === 'm/s' ? 1 : u === 'mm/s' ? 1e-3 : 1e-6;
    drawProfile();
    const ss = Array.from({ length: 101 }, (_, i) => i / 100);
    tw.set({ xd: [0, 1], yd: [0, 1.05], xl: 'r/R from the axis to the wall', series: [
      { pts: ss.map((s) => { const p = W.profile(a, s); return [s, Math.hypot(1 + p.im, p.re)] as [number, number]; }), cls: 's1' },
      { pts: ss.map((s) => [s, kelvinFns.currentDensity(a, s).mag] as [number, number]), cls: 'sr dash' }] });
    const amax = Math.max(15, a * 1.25), as = Array.from({ length: 200 }, (_, i) => 0.02 + (amax * i) / 199);
    const fr = as.map((x) => W.flowVsPoiseuille(x));
    fa.set({ xd: [0, amax], yd: [0, 1.05], xl: 'Womersley number α', series: [{ pts: as.map((x, i) => [x, fr[i].ratio] as [number, number]), cls: 's1' }, { pts: as.map((x, i) => [x, fr[i].lag / (Math.PI / 2)] as [number, number]), cls: 's2' }], vlines: [{ x: Math.min(a, amax), cls: 'cross' }], dots: [{ x: Math.min(a, amax), y: f.ratio, cls: 'dotr' }] });
    const [cv, cu] = fmtV(centre), delta = W.stokesLayer(S.f, nu);
    q('.key4').innerHTML = [
      ['Womersley number α', sig(a, 3), '', true],
      ['Flow vs quasi-steady', sig(f.ratio * 100, 3), '%', true],
      ['Flow lags pressure by', sig(f.lag * 180 / Math.PI, 3), '°'],
      ['Centreline amplitude', cv, cu],
    ].map(ro).join('');
    const wire = a / Math.sqrt(2 * Math.PI * S.f * kelvinFns.MU0 * SIGMA_CU);
    q('.rest').innerHTML = [
      ['Stokes layer √(2ν/ω)', delta >= 1e-3 ? sig(delta * 1e3, 3) : sig(delta * 1e6, 3), delta >= 1e-3 ? 'mm' : 'µm'],
      ['Frictionless plug amplitude A/(ωρ)', ...fmtV(pv)],
      ['Twin: copper wire radius at the same f', wire >= 1 ? sig(wire, 3) : sig(wire * 1e3, 3), wire >= 1 ? 'm' : 'mm'],
      ['Kinematic viscosity ν', sig(nu * 1e6, 3), 'mm²/s'],
    ].map(ro).join('');
  }
  const playBtn = q<HTMLButtonElement>('.play');
  const icon = (on: boolean) => { playBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${on ? '<path d="M5 3h3v12H5zM10 3h3v12h-3z" fill="currentColor"/>' : '<path d="M5 3l10 6-10 6z" fill="currentColor"/>'}</svg>`; playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play'); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; icon(false); };
  playBtn.addEventListener('click', () => {
    if (raf) return stop();
    last = performance.now(); icon(true);
    const step = (now: number) => { wt += ((now - last) / 1000) * (2 * Math.PI / 2.5); last = now; drawProfile(); raf = requestAnimationFrame(step); }; // one cycle per 2.5 s, whatever f is
    raf = requestAnimationFrame(step);
  });
  icon(false);
  update();
  return () => { stop(); pr.destroy(); tw.destroy(); fa.destroy(); };
};
