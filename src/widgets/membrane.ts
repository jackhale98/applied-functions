/* ==========================================================================
   Circular membrane explorer: the shape of each mode (colour = displacement,
   nodal lines where it is zero) and the frequencies for a given radius,
   tension and areal density.
   Numerics: src/numerics/membrane.ts
   ========================================================================== */
import { membraneFns as M } from '../numerics';
import type { MountFn } from '../app/params';
import { bindCtl, Chart, ctlHtml, type CtlSpec, css, onTheme, readColours, sig } from './chart';

const SPEC: Record<string, CtlSpec> = {
  a: { key: 'a', label: 'Radius a', unit: 'mm', min: 1, max: 1000, log: true },
  T: { key: 'T', label: 'Tension T', unit: 'N/m', min: 1, max: 1e5, log: true },
  s: { key: 's', label: 'Areal density σ', unit: 'kg/m²', min: 0.001, max: 10, log: true },
};
const PRESETS: Record<string, { label: string; a: number; T: number; s: number }> = {
  drum: { label: 'Drumhead (illustrative)', a: 180, T: 2000, s: 0.25 },
  small: { label: 'Small diaphragm (illustrative)', a: 10, T: 50, s: 0.02 },
};
const LIST = M.modes(12);

export const mountMembrane: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.drum;
  const S = { a: P.num('a', d0.a), T: P.num('T', d0.T), s: P.num('s', d0.s) };
  let sel = Math.min(LIST.length - 1, Math.max(0, Math.round(P.num('mode', 1))));
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig" data-dock="primary"><figcaption><span><b>Mode shape</b> <span class="mhz"></span> · blue up, red down, white lines are nodes</span></figcaption><canvas class="mem" role="img" aria-label="Displacement of the chosen membrane mode" style="width:min(100%,380px);display:block;margin:0 auto"></canvas></figure>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Where the modes sit in frequency</b> (fixed axis, so the radius, tension and density move them)</span><span class="lgd">${([['dotr', 'chosen mode'], ['dotm', 'other modes']] as const).map(([c, t]) => `<span><svg width="14" height="12" aria-hidden="true"><circle class="${c}" cx="7" cy="6" r="4.5"/></svg> ${t}</span>`).join('')}</span></figcaption><div style="position:relative"><svg class="chart spec" role="img" aria-label="Frequencies of the first twelve modes on a logarithmic axis"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl>
      <div class="scroll" style="margin-top:12px"><table class="wtable modes"><thead><tr><th>Mode (n, m)</th><th>Nodal diameters, circles</th><th>j<sub>n,m</sub></th><th>f ÷ f<sub>01</sub></th><th>Frequency</th></tr></thead><tbody></tbody></table></div>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${Object.values(SPEC).map((s) => ctlHtml(s, 'mb2')).join('')}
      <p class="note">Tap a row of the table to see that mode. A real drum is also loaded by the air around it, which lowers and spreads these frequencies.</p></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'mb2', () => (S as Record<string, number>)[sp.key], (v) => { (S as Record<string, number>)[sp.key] = v; P.set({ ...S, mode: sel }); update(); }));
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; Object.assign(S, p); syncs.forEach((f) => f()); P.set({ ...S, mode: sel }); update(); });
  q('tbody').addEventListener('click', (e) => { const tr = (e.target as HTMLElement).closest<HTMLElement>('tr[data-i]'); if (!tr) return; sel = +tr.dataset.i!; P.set({ ...S, mode: sel }); update(); });
  const cv = q<HTMLCanvasElement>('.mem');
  const f01 = () => M.frequency(LIST[0].j, S.a / 1000, S.T, S.s);
  const fmt = (f: number) => (f >= 1000 ? `${sig(f / 1000, 4)} kHz` : `${sig(f, 4)} Hz`);
  const nearest = (lx: number) => { let b = 0; LIST.forEach((m, i) => { if (Math.abs(Math.log10(f01() * m.ratio) - lx) < Math.abs(Math.log10(f01() * LIST[b].ratio) - lx)) b = i; }); return b; };
  const spec = new Chart(q('.spec'), {
    h: 210, ml: 46, mr: 30,
    xf: (v) => { const e = Math.round(v); return Math.abs(v - e) > 1e-9 ? '' : e >= 6 ? `${10 ** (e - 6)} MHz` : e >= 3 ? `${10 ** (e - 3)} kHz` : e >= 0 ? `${10 ** e} Hz` : `${10 ** e} Hz`; },
    yf: (v) => (Number.isInteger(v) ? String(v) : ''),
    hover: (lx) => { const i = nearest(lx), m = LIST[i], f = f01() * m.ratio; return { x: Math.log10(f), pts: [{ y: m.n, cls: 'dot1' }], rows: [`mode (${m.n}, ${m.m})`, fmt(f)] }; },
    pick: (lx) => { const i = nearest(lx); if (i !== sel) { sel = i; P.set({ ...S, mode: sel }); update(); } },
  }, q('.spec').nextElementSibling as HTMLElement);
  let C = readColours();
  function paint() {
    const w = cv.clientWidth || 300, dpr = Math.min(2, window.devicePixelRatio || 1), N = Math.round(w * dpr);
    cv.width = N; cv.height = N; cv.style.height = `${w}px`;
    const g = cv.getContext('2d')!, img = g.createImageData(N, N), md = LIST[sel];
    let mx = 0; const vals = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (2 * (i + 0.5)) / N - 1, y = 1 - (2 * (j + 0.5)) / N, r = Math.hypot(x, y); const v = r > 1 ? NaN : M.shape(md, r, Math.atan2(y, x)); vals[j * N + i] = v; if (Math.abs(v) > mx) mx = Math.abs(v); }
    for (let p = 0; p < N * N; p++) {
      const v = vals[p] / (mx || 1), o = p * 4;
      if (Number.isNaN(v)) { img.data[o + 3] = 0; continue; }
      const c = v >= 0 ? C.blue : C.red, f = Math.min(1, Math.abs(v)), near = Math.abs(v) < 0.025;
      for (let k = 0; k < 3; k++) img.data[o + k] = near ? 255 : Math.round(C.bg[k] + (c[k] - C.bg[k]) * f);
      img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = css(C.ink); g.lineWidth = 2 * dpr; g.beginPath(); g.arc(N / 2, N / 2, N / 2 - dpr, 0, 2 * Math.PI); g.stroke();
  }
  function update() {
    const F = f01(), md = LIST[sel], c = Math.sqrt(S.T / S.s);
    q('.mhz').textContent = `(${md.n}, ${md.m}) at ${fmt(F * md.ratio)}`;
    // Fixed axis from 10 Hz to 100 kHz (widened only if a mode falls outside), so changing a, T or σ visibly slides every mode.
    const lo = Math.log10(F), hi = Math.log10(F * LIST[LIST.length - 1].ratio), nMax = Math.max(...LIST.map((m) => m.n));
    spec.set({
      xd: [Math.min(1, Math.floor(lo)), Math.max(5, Math.ceil(hi))], yd: [-0.6, nMax + 0.6], xl: 'Frequency (log scale)', yl: 'Nodal diameters n',
      series: [], vlines: [{ x: Math.log10(F * md.ratio), cls: 'sm dash', label: fmt(F * md.ratio) }],
      dots: LIST.map((m, i) => ({ x: Math.log10(F * m.ratio), y: m.n, cls: i === sel ? 'dotr' : 'dotm', r: i === sel ? 6 : 4.5 })).sort((a, b) => (a.cls === 'dotr' ? 1 : 0) - (b.cls === 'dotr' ? 1 : 0)),
    });
    q('tbody').innerHTML = LIST.map((m, i) => `<tr data-i="${i}" style="cursor:pointer${i === sel ? ';background:var(--panel);font-weight:600' : ''}"><td>(${m.n}, ${m.m})</td><td>${m.n}, ${m.m - 1}</td><td>${m.j.toFixed(4)}</td><td>${m.ratio.toFixed(3)}</td><td>${fmt(F * m.ratio)}</td></tr>`).join('');
    q('.key4').innerHTML = [
      ['Fundamental (0, 1)', fmt(F), true],
      [`This mode (${md.n}, ${md.m})`, fmt(F * md.ratio)],
      ['Ratio to the fundamental', sig(md.ratio, 4)],
      ['Wave speed c = √(T/σ)', `${sig(c, 3)}<small>m/s</small>`],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    paint();
  }
  update();
  const off = onTheme(() => { C = readColours(); paint(); });
  const ro = new ResizeObserver(() => requestAnimationFrame(paint)); ro.observe(cv);
  return () => { off(); ro.disconnect(); spec.destroy(); };
};
