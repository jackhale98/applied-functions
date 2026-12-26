/* ==========================================================================
   Mathieu functions explorer, and parametric resonance (shaken pendulum,
   quadrupole mass filter). Numerics: src/numerics/mathieu.ts
   ========================================================================== */
import { mathieuFns as M } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, sig, finder } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--ink)', size = 14) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="var(--sans)">${s}</text>`;
type P2 = [number, number];

/** Unstable regions of the (q, a) chart as polygons, and the characteristic curves, for 0 ≤ q ≤ qmax. */
function chartData(qmax: number, amin: number, amax: number, nmax: number) {
  const n = 90, qs = Array.from({ length: n + 1 }, (_, i) => (qmax * i) / n);
  const A = Array.from({ length: nmax + 1 }, (_, k) => qs.map((q) => [q, M.mathieuA(k, q)] as P2));
  const B = Array.from({ length: nmax + 1 }, (_, k) => (k === 0 ? [] : qs.map((q) => [q, M.mathieuB(k, q)] as P2)));
  const clip = (p: P2[]) => p.map(([q, a]) => [q, Math.max(amin - 1, Math.min(amax + 1, a))] as P2);
  const areas = [{ pts: [...clip(A[0]), [qmax, amin - 1], [0, amin - 1]] as P2[], cls: 'fillr' }];
  for (let k = 1; k <= nmax; k++) areas.push({ pts: [...clip(B[k]), ...clip(A[k]).reverse()], cls: 'fillr' });
  const lines = [...A.map((p) => ({ pts: p, cls: 's1' })), ...B.slice(1).map((p) => ({ pts: p, cls: 's2' }))];
  return { areas, lines };
}

/* ---------------- Explorer ---------------- */
const EX: Record<string, CtlSpec> = {
  q: { key: 'q', label: 'q', unit: '', min: 0, max: 40, step: 0.01 },
  a: { key: 'a', label: 'a (for the stability test)', unit: '', min: -20, max: 60, step: 0.01 },
  n: { key: 'n', label: 'Order n', unit: '', min: 0, max: 8, step: 1 },
};
export const mountMathieuExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { q: P.num('mq', 5), a: P.num('ma', 3), n: P.num('mn', 2), kind: P.str('mk', 'ce') === 'se' ? 'se' : 'ce' };
  el.innerHTML = `<div class="cols2">
    <figure class="fig"><figcaption><span><b>Stability chart</b> · red: unbounded solutions</span>${legend([['s1', 'a<sub>n</sub>(q)'], ['s2', 'b<sub>n</sub>(q)'], ['dotr', '(q, a)']])}</figcaption><div style="position:relative"><svg class="chart a" role="img" aria-label="Mathieu stability chart"></svg><div class="tip"></div></div></figure>
    <figure class="fig"><figcaption><span><b class="fnl"></b> on 0 ≤ z ≤ 2π</span>${legend([['s1', 'this q'], ['sm dash', 'q = 0']])}</figcaption><div style="position:relative"><svg class="chart b" role="img" aria-label="Mathieu function"></svg><div class="tip"></div></div>
      <div class="c" style="margin-top:6px"><label for="me-k"><span>Function</span></label><select id="me-k"><option value="ce">ceₙ (even)</option><option value="se">seₙ (odd)</option></select></div></figure></div>
    <div class="cols2" style="margin-top:6px"><div class="ctl">${Object.values(EX).map((s) => ctlHtml(s, 'me')).join('')}</div>
    <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = finder(el);
  const A = new Chart(q('.a'), { h: 280, hover: (x) => ({ x, pts: [], rows: [`q = ${sig(x, 3)}`, `a₀ ${sig(M.mathieuA(0, x), 4)}`, `b₁ ${sig(M.mathieuB(1, x), 4)}`, `a₁ ${sig(M.mathieuA(1, x), 4)}`] }) }, q('.a').nextElementSibling as HTMLElement);
  const B = new Chart(q('.b'), { h: 280 }, q('.b').nextElementSibling as HTMLElement);
  const kSel = q<HTMLSelectElement>('#me-k'); kSel.value = S.kind;
  const save = () => P.set({ mq: S.q, ma: S.a, mn: S.n, mk: S.kind });
  clampTo(S, Object.values(EX));
  const syncs = Object.values(EX).map((sp) => bindCtl(el, sp, 'me', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = sp.key === 'n' ? Math.round(v) : v; save(); draw(); }));
  kSel.addEventListener('change', () => { S.kind = kSel.value; if (S.kind === 'se' && S.n < 1) S.n = 1; syncs.forEach((f) => f()); save(); draw(); });
  function draw() {
    if (S.kind === 'se' && S.n < 1) S.n = 1;
    const qmax = Math.max(10, S.q * 1.25), amax = Math.max(40, S.a + 5), amin = Math.min(-12, M.mathieuA(0, qmax) - 1, S.a - 3);
    const cd = chartData(qmax, amin, amax, 8);
    A.set({ xd: [0, qmax], yd: [amin, amax], xl: 'q', yl: 'a', areas: cd.areas, series: cd.lines, dots: [{ x: S.q, y: S.a, cls: 'dotr', r: 5 }] });
    const f = M.mathieuFunction(S.kind as 'ce' | 'se', S.n, S.q), zs = Array.from({ length: 361 }, (_, i) => (2 * Math.PI * i) / 360);
    const f0 = (z: number) => (S.kind === 'ce' ? (S.n === 0 ? Math.SQRT1_2 : Math.cos(S.n * z)) : Math.sin(S.n * z));
    const ys = zs.map((z) => M.evalMathieu(f, z)), top = Math.max(1.1, ...ys.map(Math.abs)) * 1.08;
    B.set({ xd: [0, 2 * Math.PI], yd: [-top, top], xl: 'z', series: [{ pts: zs.map((z) => [z, f0(z)] as P2), cls: 'sm dash' }, { pts: zs.map((z, i) => [z, ys[i]] as P2), cls: 's1' }] });
    q('.fnl').innerHTML = `${S.kind}<sub>${S.n}</sub>(z, ${sig(S.q, 4)})`;
    const d = digitsNow(), fl = M.floquet(S.a, S.q);
    q('.big').innerHTML = `${S.kind === 'ce' ? 'a' : 'b'}<sub>${S.n}</sub>(${sig(S.q, 6)}) = ${sig(f.value, d)}`;
    q('dl').innerHTML = `<dt>${S.kind}<sub>${S.n}</sub>(0) / ${S.kind}<sub>${S.n}</sub>(π/2)</dt><dd>${sig(M.evalMathieu(f, 0), d)} / ${sig(M.evalMathieu(f, Math.PI / 2), d)}</dd>`
      + `<dt>At (q, a) = (${sig(S.q, 4)}, ${sig(S.a, 4)})</dt><dd>cos πν = ${sig(fl.trace, d)}: ${fl.stable ? `<b>stable</b>, ν = ${sig(fl.nu, d)}` : `<b>unstable</b>, solutions grow like e<sup>${sig(fl.mu, 4)} z</sup>`}</dd>`
      + `<dt>Method</dt><dd>eigenvalues of the Fourier-series matrix (DLMF §28.4) by Sturm bisection; cos πν = w<sub>I</sub>(π) (DLMF 28.2.16) by integration</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Parametric resonance instrument ---------------- */
const G = 9.80665;
const PS: Record<string, CtlSpec> = {
  L: { key: 'L', label: 'Pendulum length L', unit: 'm', min: 0.02, max: 5, log: true },
  A: { key: 'A', label: 'Pivot amplitude (up and down)', unit: 'mm', min: 0.1, max: 200, log: true },
  f: { key: 'f', label: 'Pivot frequency', unit: 'Hz', min: 0.1, max: 300, log: true },
  z: { key: 'z', label: 'Damping ratio ζ (of the hanging pendulum)', unit: '', min: 0, max: 0.3, step: 0.001 },
};
const TS: Record<string, CtlSpec> = {
  m: { key: 'm', label: 'Ion mass (charge +1)', unit: 'u', min: 2, max: 1000, log: true },
  U: { key: 'U', label: 'DC voltage U', unit: 'V', min: 0, max: 200, step: 0.01 },
  V: { key: 'V', label: 'RF amplitude V', unit: 'V', min: 1, max: 1000, log: true },
};
type St = { mode: string; L: number; A: number; f: number; z: number; inv: number; m: number; U: number; V: number };
const F0 = (L: number) => Math.sqrt(G / L) / (2 * Math.PI);
const PRE: Record<string, Partial<St> & { label: string }> = {
  kapitza: { label: 'Upside down, pivot shaken ±10 mm at 50 Hz: it stays up', mode: 'pend', L: 0.2, A: 10, f: 50, z: 0.02, inv: 1 },
  weak: { label: 'Same, only ±5 mm: it falls', mode: 'pend', L: 0.2, A: 5, f: 50, z: 0.02, inv: 1 },
  pump: { label: 'Hanging, pumped ±10 mm at twice its frequency: it swings up', mode: 'pend', L: 0.25, A: 10, f: 2 * F0(0.25), z: 0.01, inv: 0 },
  damped: { label: 'Same with ζ = 0.05: damping wins', mode: 'pend', L: 0.25, A: 10, f: 2 * F0(0.25), z: 0.05, inv: 0 },
  same: { label: 'Pumped at its own frequency: almost nothing', mode: 'pend', L: 0.25, A: 10, f: F0(0.25), z: 0.01, inv: 0 },
  m100: { label: 'Mass filter set for m/z 100: it passes', mode: 'trap', m: 100, U: 19.25, V: 115.3 },
  m99: { label: 'm/z 99 at the same voltages: hits the x rods', mode: 'trap', m: 99, U: 19.25, V: 115.3 },
  m101: { label: 'm/z 101: hits the y rods', mode: 'trap', m: 101, U: 19.25, V: 115.3 },
  rfonly: { label: 'RF only (U = 0): m/z 78 and up pass', mode: 'trap', m: 100, U: 0, V: 115.3 },
};
const R0 = 4e-3, FRF = 1e6, X0 = 0.02; // the ion starts 0.02 r₀ = 80 µm off axis

export const mountParametric: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S: St = { mode: P.str('mode', 'pend') === 'trap' ? 'trap' : 'pend', L: P.num('L', 0.2), A: P.num('A', 10), f: P.num('f', 50), z: P.num('z', 0.02), inv: P.num('inv', 1), m: P.num('m', 100), U: P.num('U', 19.25), V: P.num('V', 115.3) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span class="cap"></span></figcaption><div class="scene"></div></figure>
      <dl class="readouts key4" style="margin-top:14px"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span class="tcap"></span><span class="tlg"></span></figcaption><div style="position:relative"><svg class="chart pt" role="img" aria-label="Response against time"></svg><div class="tip"></div></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Where it sits on the Mathieu stability chart</b> · <span class="ccap"></span></span><span class="clg"></span></figcaption><div style="position:relative"><svg class="chart pc" role="img" aria-label="Stability chart with the operating point"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRE).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="pr-mode"><span>System</span></label><select id="pr-mode"><option value="pend">Pendulum on a shaken pivot</option><option value="trap">Ion in a quadrupole mass filter</option></select></div>
      <div class="pendc"><div class="c"><label for="pr-inv"><span>Orientation</span></label><select id="pr-inv"><option value="0">Hanging down</option><option value="1">Upside down</option></select></div>${Object.values(PS).map((s) => ctlHtml(s, 'pr')).join('')}
        <p class="note">A point mass on a light rigid rod; the pivot moves straight up and down. The drawing and the time plot integrate the full (non-linear) pendulum equation; the chart and the verdict use the linear Mathieu equation.</p></div>
      <div class="trapc">${Object.values(TS).map((s) => ctlHtml(s, 'pr')).join('')}
        <p class="note">Ideal hyperbolic field, r₀ = 4 mm, RF at 1 MHz. The ion starts 80 µm off axis in x and y, at rest, at the start of an RF cycle; it is lost if it reaches r₀.</p></div>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const mSel = q<HTMLSelectElement>('#pr-mode'), iSel = q<HTMLSelectElement>('#pr-inv');
  const save = () => P.set({ ...S });
  clampTo(S, [...Object.values(PS), ...Object.values(TS)]);
  const syncs = [...Object.values(PS), ...Object.values(TS)].map((sp) => bindCtl(el, sp, 'pr', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const syncSel = () => { mSel.value = S.mode; iSel.value = String(S.inv); q('.pendc').style.display = S.mode === 'pend' ? '' : 'none'; q('.trapc').style.display = S.mode === 'trap' ? '' : 'none'; };
  mSel.addEventListener('change', () => { S.mode = mSel.value; syncSel(); save(); update(); });
  iSel.addEventListener('change', () => { S.inv = +iSel.value; save(); update(); });
  const setAll = (o: Partial<St>) => { Object.assign(S, o); syncs.forEach((f) => f()); syncSel(); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRE[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = PRE.kapitza; setAll(p); });
  const ct = new Chart(q('.pt'), { h: 200 }, q('.pt').nextElementSibling as HTMLElement);
  const cc = new Chart(q('.pc'), { h: 240 }, q('.pc').nextElementSibling as HTMLElement);
  syncSel();

  // simulation results replayed by the animation
  let sim: { t: Float64Array; th: Float64Array; y?: Float64Array; T: number } = { t: new Float64Array(1), th: new Float64Array(1), T: 1 };
  let raf = 0, t0 = performance.now();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function simPendulum(): typeof sim {
    const w = 2 * Math.PI * S.f, w0 = Math.sqrt(G / S.L), A = S.A / 1000, c = 2 * S.z * w0;
    const T = Math.min(40, Math.max(12, 25 / F0(S.L))), dt = Math.min(1 / (60 * S.f), 0.004);
    const n = Math.ceil(T / dt), keep = Math.max(1, Math.floor(n / 4000));
    const ts: number[] = [], ths: number[] = [];
    // θ from straight down; ψ = θ, upright is θ = π. θ'' = −c θ' − (g − Aω² cos ωt)/L · sin θ
    let th = S.inv ? Math.PI - 0.05 : 0.05, om = 0, t = 0;
    const acc = (tt: number, x: number, v: number) => -c * v - ((G - A * w * w * Math.cos(w * tt)) / S.L) * Math.sin(x);
    for (let i = 0; i < n; i++) {
      if (i % keep === 0) { ts.push(t); ths.push(th); }
      const k1x = om, k1v = acc(t, th, om), k2x = om + 0.5 * dt * k1v, k2v = acc(t + dt / 2, th + 0.5 * dt * k1x, om + 0.5 * dt * k1v);
      const k3x = om + 0.5 * dt * k2v, k3v = acc(t + dt / 2, th + 0.5 * dt * k2x, om + 0.5 * dt * k2v), k4x = om + dt * k3v, k4v = acc(t + dt, th + dt * k3x, om + dt * k3v);
      th += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x); om += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v); t += dt;
    }
    return { t: Float64Array.from(ts), th: Float64Array.from(ths), T };
  }
  function simTrap(a: number, qq: number): typeof sim {
    // ξ = Ωt/2: x'' + (a − 2q cos 2ξ) x = 0, y'' − (a − 2q cos 2ξ) y = 0; 60 RF cycles (ξ up to 60π)
    const cyc = 60, n = cyc * 80, h = (cyc * Math.PI) / n, ts: number[] = [], xs: number[] = [], ys: number[] = [];
    let x = X0, vx = 0, y = X0, vy = 0, xi = 0, lost = false;
    const k = (z: number) => a - 2 * qq * Math.cos(2 * z);
    for (let i = 0; i <= n && !lost; i++) {
      ts.push(xi / Math.PI); xs.push(x); ys.push(y);
      if (Math.abs(x) > 1 || Math.abs(y) > 1) { lost = true; break; }
      const st = (z: number, s: number[]) => [s[1], -k(z) * s[0], s[3], k(z) * s[2]];
      const s0 = [x, vx, y, vy], k1 = st(xi, s0), k2 = st(xi + h / 2, s0.map((v, j) => v + (h / 2) * k1[j])), k3 = st(xi + h / 2, s0.map((v, j) => v + (h / 2) * k2[j])), k4 = st(xi + h, s0.map((v, j) => v + h * k3[j]));
      [x, vx, y, vy] = s0.map((v, j) => v + (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])); xi += h;
    }
    return { t: Float64Array.from(ts), th: Float64Array.from(xs), y: Float64Array.from(ys), T: ts[ts.length - 1] };
  }

  function scene(now: number) {
    const W = 560, H = 300;
    if (S.mode === 'pend') {
      const span = sim.t[sim.t.length - 1], tt = reduce ? span : ((now - t0) / 1000) % (span + 1.5);
      const i = Math.min(sim.t.length - 1, Math.max(0, Math.round((Math.min(tt, span) / span) * (sim.t.length - 1))));
      const th = sim.th[i], tReal = sim.t[i], w = 2 * Math.PI * S.f;
      const len = 110, cx = 280, cy0 = 160, pivY = cy0 + (S.A / 1000 / S.L) * len * -Math.cos(w * tReal) ;
      const bx = cx + len * Math.sin(th), by = pivY + len * Math.cos(th);
      const sw = (S.A / 1000 / S.L) * len;
      let g = `<rect x="${cx - 64}" y="${(cy0 - sw - 7).toFixed(1)}" width="128" height="${(2 * sw + 14).toFixed(1)}" rx="4" fill="var(--mute)" fill-opacity="0.15"/>`;
      g += `<rect x="${cx - 60}" y="${pivY - 6}" width="120" height="12" rx="3" fill="var(--mute)" fill-opacity="0.5"/>`;
      g += `<line x1="${cx}" y1="${pivY}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="14" fill="var(--blue)"/><circle cx="${cx}" cy="${pivY}" r="5" fill="var(--ink)"/>`;
      g += `<line x1="${cx}" x2="${cx}" y1="${cy0 - 130}" y2="${cy0 + 130}" stroke="var(--rule)" stroke-dasharray="4 4"/>`;
      g += txt(16, 24, `t = ${sig(tReal, 3)} s`, 'start', 'var(--mute)', 13) + txt(W - 16, 24, `pivot ±${sig(S.A, 3)} mm at ${sig(S.f, 3)} Hz (to scale)`, 'end', 'var(--mute)', 13);
      q('.scene').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;max-width:560px;margin:auto" role="img" aria-label="Pendulum on a vertically shaken pivot">${g}</svg>`;
    } else {
      const span = sim.T, tt = reduce ? span : (((now - t0) / 1000) * 6) % (span + 6);
      const i = Math.min(sim.t.length - 1, Math.max(0, Math.round((Math.min(tt, span) / span) * (sim.t.length - 1))));
      const cx = 280, cy = 190, R = 85, rr = 0.5 * R;
      let g = '';
      for (const [dx, dy, sgn] of [[1, 0, 1], [-1, 0, 1], [0, 1, -1], [0, -1, -1]] as [number, number, number][]) g += `<circle cx="${cx + dx * (R + rr)}" cy="${cy + dy * (R + rr)}" r="${rr}" fill="${sgn > 0 ? 'var(--red)' : 'var(--blue)'}" fill-opacity="0.25" stroke="${sgn > 0 ? 'var(--red)' : 'var(--blue)'}"/>`;
      g += txt(cx + R + rr, cy + 5, '+U', 'middle', 'var(--red)', 13) + txt(cx, cy - R - rr + 5, '−U', 'middle', 'var(--blue)', 13) + txt(cx + R * 0.6, cy + 18, 'x →', 'middle', 'var(--mute)', 12);
      let path = '';
      for (let k = 0; k <= i; k++) path += `${k ? 'L' : 'M'}${(cx + R * Math.max(-1.2, Math.min(1.2, sim.th[k]))).toFixed(1)},${(cy - R * Math.max(-1.2, Math.min(1.2, sim.y![k]))).toFixed(1)}`;
      g += `<path d="${path}" fill="none" stroke="var(--ink)" stroke-width="1.2" stroke-opacity="0.7"/><circle cx="${(cx + R * Math.max(-1.2, Math.min(1.2, sim.th[i]))).toFixed(1)}" cy="${(cy - R * Math.max(-1.2, Math.min(1.2, sim.y![i]))).toFixed(1)}" r="6" fill="var(--ink)"/>`;
      g += txt(16, 24, `${sig(sim.t[i], 3)} RF cycles`, 'start', 'var(--mute)', 13);
      q('.scene').innerHTML = `<svg viewBox="0 0 560 380" width="100%" style="display:block;max-width:560px;margin:auto" role="img" aria-label="Ion path between the four rods">${g}</svg>`;
    }
  }
  const loop = (now: number) => { scene(now); raf = requestAnimationFrame(loop); };

  function update() {
    t0 = performance.now();
    if (S.mode === 'pend') {
      const p = M.pendulumAQ(S.L, S.A / 1000, S.f, !!S.inv), w0 = Math.sqrt(G / S.L), c = (4 * S.z * w0) / p.w, d = M.dampedExponent(p.a, p.q, c), und = M.floquet(p.a, p.q);
      sim = simPendulum();
      q('.cap').innerHTML = `<b>The pendulum</b> · ${S.inv ? 'balanced upside down' : 'hanging'}, started 3° off ${S.inv ? 'vertical' : 'centre'}; real time`;
      q('.tcap').innerHTML = `<b>Angle from ${S.inv ? 'upright' : 'straight down'}</b>`;
      const ang = Array.from(sim.t, (t, i) => [t, ((S.inv ? sim.th[i] - Math.PI : sim.th[i]) * 180) / Math.PI] as P2);
      const widest = Math.max(...ang.map(([, v]) => Math.abs(v))), lim = Math.min(200, Math.max(10, widest)) * 1.1;
      ct.set({ xd: [0, sim.T], yd: [-lim, lim], xl: 'time (s)', yl: 'degrees', series: [{ pts: ang, cls: 's1' }] });
      q('.tlg').innerHTML = '';
      const rateS = (d.rate * p.w) / 2; // per second
      const verdict = d.stable
        ? (S.inv ? `<b>stays up</b>, swaying at ${sig((d.nu * p.w) / 2 / (2 * Math.PI), 3)} Hz` : S.z > 0 ? '<b>stable</b>: a disturbance dies away' : '<b>stable</b>: a disturbance stays bounded (with no damping it never dies away)')
        : S.inv && widest < 90 ? `<b>leaves the upright</b> (×10 every ${sig(Math.log(10) / rateS, 3)} s at first), then rocks from side to side by up to ${sig(widest, 2)}° without falling over`
        : `<b>${S.inv ? 'falls' : 'swings up'}</b>: grows ×10 every ${sig(Math.log(10) / rateS, 3)} s`;
      const k = S.inv ? M.kapitzaMinAmplitude(S.L, S.f) : null;
      q('.key4').innerHTML = roHtml([
        ['Mathieu parameters', `a = ${sig(p.a, 4)}, q = ${sig(p.q, 4)}`, true],
        ['Linear verdict', verdict, true],
        [S.inv ? 'Least pivot amplitude to stay up' : 'Natural frequency f₀', S.inv ? (Number.isFinite(k!.exact) ? `${sig(k!.exact * 1000, 4)} mm<small> (Kapitza's estimate √(2gL)/ω: ${sig(k!.estimate * 1000, 4)} mm)</small>` : 'far beyond this chart') : `${sig(F0(S.L), 4)} Hz<small> (pivot at ${sig(S.f / F0(S.L), 3)}× f₀)</small>`],
        ['Damping', `ζ = ${sig(S.z, 3)}<small> (c = ${sig(c, 3)} in Mathieu time; undamped exponent ${und.stable ? '0' : sig(und.mu, 3)})</small>`],
      ]);
      q('.rest').innerHTML = roHtml([
        ['Pivot acceleration', `${sig((S.A / 1000) * p.w * p.w / G, 3)} g`],
        [S.inv ? "Kapitza's slow-sway estimate √(A²ω²/2L² − g/L)" : 'Pumping threshold at 2f₀ (about ζL)', S.inv ? (((S.A / 1000) * p.w) ** 2 / (2 * S.L * S.L) > G / S.L ? `${sig(Math.sqrt(((S.A / 1000) * p.w) ** 2 / (2 * S.L * S.L) - G / S.L) / (2 * Math.PI), 3)} Hz` : '— (below the threshold)') : `${sig(S.z * S.L * 1000, 3)} mm`],
        ['Floquet exponent ν (stable) or growth μ (per unit z)', d.stable ? `ν = ${sig(d.nu, 4)}` : `μ − c/2 = ${sig(d.rate, 4)}`],
      ]);
      const qmax = Math.max(1.2, p.q * 1.4), amax = Math.max(6, p.a + 2), amin = Math.min(-1.5, p.a - 0.5);
      const cd = chartData(qmax, amin, amax, Math.max(4, Math.ceil(Math.sqrt(Math.max(0, amax))) + 1));
      cc.set({ xd: [0, qmax], yd: [amin, amax], xl: 'q = 2A/L', yl: 'a = ±4g/Lω²', areas: cd.areas, series: cd.lines, dots: [{ x: p.q, y: p.a, cls: 'dotr', r: 6 }] });
      q('.clg').innerHTML = legend([['dotr', 'this pendulum']]);
      q('.ccap').textContent = 'red: unstable without damping';
    } else {
      const { a, q: qq } = M.quadrupoleAQ(S.m, 1, R0, FRF, S.U, S.V), sx = M.isStable(a, qq), sy = M.isStable(-a, -qq);
      sim = simTrap(a, qq);
      q('.cap').innerHTML = '<b>Looking down the four rods</b> · the ion\'s path across the filter (scaled to r₀), 6 RF cycles per second of animation';
      q('.tcap').innerHTML = '<b>Ion position</b> ÷ r₀ against RF cycles';
      ct.set({ xd: [0, 60], yd: [-1.2, 1.2], xl: 'RF cycles', yl: 'x/r₀, y/r₀', series: [{ pts: Array.from(sim.t, (t, i) => [t, sim.th[i]] as P2), cls: 'sr' }, { pts: Array.from(sim.t, (t, i) => [t, sim.y![i]] as P2), cls: 's1' }] });
      q('.tlg').innerHTML = legend([['sr', 'x (+U rods)'], ['s1', 'y (−U rods)']]);
      const ax = M.floquet(a, qq), ay = M.floquet(-a, -qq);
      q('.key4').innerHTML = roHtml([
        ['Mathieu parameters', `a = ${sig(a, 4)}, q = ${sig(qq, 4)}`, true],
        ['Verdict', sx && sy ? '<b>passes</b> the filter' : `<b>lost</b> on the ${!sx && !sy ? 'x and y' : !sx ? 'x' : 'y'} rods`, true],
        ['x motion', sx ? 'bounded' : `grows ×${sig(Math.exp(ax.mu * Math.PI), 3)} per RF cycle`],
        ['y motion', sy ? 'bounded' : `grows ×${sig(Math.exp(ay.mu * Math.PI), 3)} per RF cycle`],
      ]);
      const ex = Math.max(...Array.from(sim.th, Math.abs)), ey = Math.max(...Array.from(sim.y!, Math.abs)), hit = ex > 1 || ey > 1;
      const ap = M.quadrupoleApex();
      q('.rest').innerHTML = roHtml([
        ['U/V and the apex ratio', `${sig(S.U / S.V, 4)} <small>(apex a/2q = ${sig(ap.a / (2 * ap.q), 4)})</small>`],
        ['Apex of the first stable region', `q = ${sig(ap.q, 4)}, a = ${sig(ap.a, 4)}`],
        ['With U = 0, lightest ion that passes', `m/z ${sig(S.m * qq / 0.908046, 4)}`],
        ['This ion (from 80 µm off axis)', hit ? `reaches the rods after ${sig(sim.t[sim.t.length - 1], 3)} RF cycles` : `widest swing ${sig(Math.max(ex, ey) / X0, 3)}× its starting offset (${sig(Math.max(ex, ey) * R0 * 1e6, 3)} µm) in 60 RF cycles`],
      ]);
      const cd = chartData(1.0, -0.5, 0.5, 1);
      const neg = cd.areas.map((ar) => ({ pts: ar.pts.map(([x, y]) => [x, -y] as P2), cls: 'fillb' }));
      cc.set({ xd: [0, 1.0], yd: [-0.4, 0.4], xl: 'q', yl: 'a', areas: [...cd.areas, ...neg], series: [{ pts: [[0, 0], [1, (2 * S.U / S.V)]], cls: 'sm dash' }, cd.lines[0], cd.lines[2]], dots: [{ x: qq, y: a, cls: 'dotr', r: 6 }] });
      q('.clg').innerHTML = legend([['dotr', 'this ion'], ['sm dash', 'operating line a/q = 2U/V']]);
      q('.ccap').textContent = 'red: x motion unstable, blue: y motion unstable; the white triangle passes';
    }
    if (reduce) scene(performance.now());
  }
  update();
  if (!reduce) raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); ct.destroy(); cc.destroy(); };
};
