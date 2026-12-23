/* ==========================================================================
   Legendre widgets:
     • explorer: P_n on [−1, 1], its zeros and Gauss weights, and the zonal
       harmonic P_n(cos θ) painted on a sphere;
     • Gauss race: Gauss–Legendre against the trapezium and Simpson rules on
       integrands of different smoothness, error against number of samples;
     • Sun-synchronous orbits: J₂ node drift, the inclination that keeps an
       orbit plane facing the Sun, and a year of the plane seen from above.
   Numerics: src/numerics/legendre.ts, src/numerics/orbit.ts
   ========================================================================== */
import { legendreFns as LG, orbitFns as OR } from '../numerics';
import type { MountFn } from '../app/params';
import { observeResize } from '../app/resize';
import { Chart, bindCtl, clampTo, css, ctlHtml, type CtlSpec, legend, onTheme, readColours, minus, sig, sizeCanvas, finder } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const DEG = Math.PI / 180;
const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/* ====================================================================== */
/* Explorer                                                                */
/* ====================================================================== */
const LS: Record<string, CtlSpec> = {
  n: { key: 'n', label: 'Degree n', unit: '', min: 0, max: 40, step: 1 },
  x: { key: 'x', label: 'x = cos θ', unit: '', min: -1, max: 1, step: 0.001 },
};

/** A sphere seen from the side, coloured by P_n(cos θ) (θ from the north pole): red positive, blue negative. */
function paintSphere(cv: HTMLCanvasElement, n: number) {
  const z = sizeCanvas(cv, Math.min(cv.clientWidth, 260)); if (!z) return;
  const Cs = readColours(), { ctx, dpr } = z, W = cv.width, H = cv.height, R = Math.min(W, H) / 2 - 6 * dpr, cx = W / 2, cy = H / 2;
  const img = ctx.createImageData(W, H), tilt = 20 * DEG; // the pole tipped towards the viewer, so the bands read as rings
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const u = (px - cx) / R, v = (cy - py) / R, r2 = u * u + v * v, o = 4 * (py * W + px);
    if (r2 > 1) continue;
    const w = Math.sqrt(1 - r2), zc = v * Math.cos(tilt) + w * Math.sin(tilt); // the point's height along the polar axis = cos θ
    const P = LG.legendreP(n, Math.max(-1, Math.min(1, zc))), shade = 0.55 + 0.45 * w;
    const c = P >= 0 ? mix(Cs.bg, Cs.red, Math.min(1, P)) : mix(Cs.bg, Cs.blue, Math.min(1, -P));
    img.data.set([c[0] * shade, c[1] * shade, c[2] * shade, 255], o);
  }
  ctx.clearRect(0, 0, W, H); ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = css(Cs.ink); ctx.lineWidth = dpr; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
  // the polar axis
  ctx.setLineDash([4 * dpr, 4 * dpr]); ctx.beginPath(); ctx.moveTo(cx, cy - R * Math.cos(tilt) - 14 * dpr); ctx.lineTo(cx, cy + R * Math.cos(tilt) + 14 * dpr); ctx.stroke(); ctx.setLineDash([]);
}

export const mountLegendreExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { n: Math.round(P.num('n', 4)), x: P.num('x', 0.5) };
  el.innerHTML = `<div class="cols2">
      <div>
      <figure class="fig" data-dock="primary"><figcaption><span><b>P<sub>n</sub>(x)</b> on [−1, 1] · tap to evaluate</span>${legend([['s1', 'P<sub>n</sub>'], ['sm', 'up to five lower degrees'], ['dotm', 'zeros = Gauss nodes']])}</figcaption><div style="position:relative"><svg class="chart lgx" role="img" aria-label="Legendre polynomials on [−1, 1]"></svg><div class="tip"></div></div></figure>
      <figure class="fig" style="margin-top:14px"><figcaption><span><b>On a sphere</b> · P<sub>n</sub>(cos θ): red above zero, blue below</span></figcaption><canvas class="sph" role="img" aria-label="A sphere coloured by the zonal harmonic of degree n" style="width:100%;max-width:260px;display:block;margin:0 auto"></canvas></figure>
      </div>
      <div><div class="ctl">${ctlHtml(LS.n, 'lg')}${ctlHtml(LS.x, 'lg')}
        <div class="quick" role="group" aria-label="Examples">${[[2, 0.5], [5, 0.9], [10, 0.99], [40, 0.3]].map(([n, x]) => `<button type="button" data-n="${n}" data-x="${x}">P<sub>${n}</sub>(${x})</button>`).join('')}</div></div>
        <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>
    </div>`;
  const q = finder(el);
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(LS));
  const syncs = Object.values(LS).map((sp) => bindCtl(el, sp, 'lg', () => (S as Record<string, number>)[sp.key], (v) => { (S as Record<string, number>)[sp.key] = sp.key === 'n' ? Math.round(v) : v; save(); draw(); }));
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; S.n = +b.dataset.n!; S.x = +b.dataset.x!; syncs.forEach((f) => f()); save(); draw(); });
  const ch = new Chart(q('.lgx'), {
    h: 260,
    pick: (v) => { S.x = Math.max(-1, Math.min(1, +v.toFixed(3))); syncs.forEach((f) => f()); save(); draw(); },
    hover: (v) => { if (v < -1 || v > 1) return null; const p = LG.legendreP(S.n, v); return { x: v, pts: [{ y: p, cls: 'dot1' }], rows: [`x = ${sig(v, 4)}`, `<i>P</i><sub>${S.n}</sub> ${sig(p, 5)}`] }; },
  }, q('.lgx').nextElementSibling as HTMLElement);
  let lastN = -1;
  function draw() {
    const xs = Array.from({ length: 601 }, (_, i) => -1 + (2 * i) / 600);
    const g = S.n > 0 ? LG.gaussLegendre(S.n) : null;
    ch.set({
      xd: [-1, 1], yd: [-1.05, 1.05], xl: 'x',
      series: [
        ...Array.from({ length: Math.min(S.n, 5) }, (_, k) => ({ pts: xs.map((x) => [x, LG.legendreP(S.n - 1 - k, x)] as [number, number]), cls: 'sm' })).reverse(),
        { pts: xs.map((x) => [x, LG.legendreP(S.n, x)] as [number, number]), cls: 's1' },
      ],
      dots: g ? Array.from(g.x).map((x) => ({ x, y: 0, cls: 'dotm', r: S.n > 20 ? 2 : 3 })) : [],
      vlines: [{ x: S.x, cls: 'cross' }],
    });
    const d = digitsNow(), [p, dp] = LG.legendrePD(S.n, S.x);
    q('.big').innerHTML = `P<sub>${S.n}</sub>(${sig(S.x, 6)}) = ${sig(p, d)}`;
    const nodes = g ? Array.from(g.x).filter((x) => x >= 0) : [], ws = g ? Array.from(g.w).slice(g.x.length - nodes.length) : [];
    q('dl').innerHTML = `<dt>P<sub>${S.n}</sub>′(x)</dt><dd>${sig(dp, d)}</dd>`
      + `<dt>θ = arccos x</dt><dd>${sig(Math.acos(S.x) / DEG, 5)}°</dd>`
      + (g ? `<dt>Zeros ≥ 0 (Gauss nodes)</dt><dd>${nodes.slice(0, 5).map((v) => sig(v, 8)).join(', ')}${nodes.length > 5 ? ' …' : ''}</dd>`
        + `<dt>Their weights</dt><dd>${ws.slice(0, 5).map((v) => sig(v, 8)).join(', ')}${ws.length > 5 ? ' …' : ''}</dd>` : '')
      + `<dt>∫P<sub>n</sub>² dx = 2/(2n+1)</dt><dd>${sig(2 / (2 * S.n + 1), 6)}</dd>`;
    if (S.n !== lastN) { paintSphere(q<HTMLCanvasElement>('.sph'), S.n); lastN = S.n; }
  }
  draw();
  const repaint = () => paintSphere(q<HTMLCanvasElement>('.sph'), S.n);
  const ro = observeResize(q('.sph'), repaint), off = onTheme(repaint);
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); ro.disconnect(); off(); ch.destroy(); };
};

/* ====================================================================== */
/* Gauss race                                                              */
/* ====================================================================== */
interface Integrand { label: string; f: (x: number) => number; exact: number; note: string }
const INTS: Record<string, Integrand> = {
  smooth: { label: 'eˣ cos 4x (smooth)', f: (x) => Math.exp(x) * Math.cos(4 * x), exact: ((Math.exp(1) * (Math.cos(4) + 4 * Math.sin(4))) - (Math.exp(-1) * (Math.cos(-4) + 4 * Math.sin(-4)))) / 17, note: 'Analytic everywhere: Gauss gains digits faster and faster.' },
  runge: { label: '1/(1 + 25x²) (Runge)', f: (x) => 1 / (1 + 25 * x * x), exact: 0.4 * Math.atan(5), note: 'Smooth on the line but with poles at ±i/5: Gauss still converges geometrically, about 1.22<sup>−2n</sup>.' },
  peak: { label: 'exp(−100x²) (a narrow peak)', f: (x) => Math.exp(-100 * x * x), exact: Math.sqrt(Math.PI) / 10 * erfApprox(10), note: 'Smooth but narrow: every method needs enough points to see the peak first.' },
  kink: { label: '|x| (a kink)', f: Math.abs, exact: 1, note: 'A kink in the middle: Gauss falls to about n⁻². The trapezium rule with an odd number of points puts a point on the kink and is exact: the lesson is to split at kinks.' },
  circle: { label: '√(1 − x²) (vertical ends)', f: (x) => Math.sqrt(Math.max(0, 1 - x * x)), exact: Math.PI / 2, note: 'Infinite slope at both ends: all three converge only algebraically, Gauss as n⁻³.' },
};
function erfApprox(x: number) { // erf for the exact value of the Gaussian integral; erf(10) = 1 to 44 digits
  return x > 6 ? 1 : NaN;
}
type GSt = { fn: string; n: number };
const GN: CtlSpec = { key: 'n', label: 'Number of function evaluations', unit: '', min: 2, max: 60, step: 1 };

export const mountGaussRace: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S: GSt = { fn: P.str('fn', 'smooth'), n: Math.min(60, Math.max(2, Math.round(P.num('n', 7)))) };
  if (!INTS[S.fn]) S.fn = 'smooth';
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig" data-dock="primary"><figcaption><span><b>Error against number of samples</b> · relative, log scale</span>${legend([['s1', 'Gauss–Legendre'], ['sr', 'Simpson'], ['sm', 'trapezium'], ['dotr', 'this n']])}</figcaption><div style="position:relative"><svg class="chart gr" role="img" aria-label="Integration error against number of function evaluations"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Where each rule samples</b> the integrand</span>${legend([['dot1', 'Gauss nodes (bigger: larger weight)'], ['dotm', 'equally spaced (trapezium, Simpson)']])}</figcaption><div style="position:relative"><svg class="chart gn" role="img" aria-label="The integrand with the sample points of each rule"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="c"><label for="gr-fn"><span>Integrand on [−1, 1]</span></label><select id="gr-fn">${Object.entries(INTS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></div>
      ${ctlHtml(GN, 'gr')}
      <p class="note gr-note"></p></div></div>`;
  const q = finder(el);
  const sel = q<HTMLSelectElement>('#gr-fn'); sel.value = S.fn;
  const save = () => P.set({ ...S });
  bindCtl(el, GN, 'gr', () => S.n, (v) => { S.n = Math.round(v); save(); update(); });
  sel.addEventListener('change', () => { S.fn = sel.value; save(); update(); });
  const lt = (v: number) => (Math.abs(v - Math.round(v)) > 1e-9 ? '' : `10<tspan dy="-5" font-size="10">${minus(Math.round(v))}</tspan>`);
  const err = (it: Integrand, kind: 'g' | 's' | 't', n: number) => {
    if (kind === 's' && n < 3) return NaN; // Simpson needs at least three points
    const v = kind === 'g' ? LG.gaussIntegrate(it.f, -1, 1, n) : kind === 's' ? LG.simpson(it.f, -1, 1, n % 2 ? n - 1 : n - 2) : LG.trapezoid(it.f, -1, 1, n - 1);
    return Math.max(1e-17, Math.abs(v / it.exact - 1));
  };
  const gr = new Chart(q('.gr'), { h: 250, yf: lt, hover: (v) => { const n = Math.round(v); if (n < 2 || n > 60) return null; const it = INTS[S.fn]; return { x: n, pts: [{ y: Math.log10(err(it, 'g', n)), cls: 'dot1' }], rows: [`${n} evaluations`, `Gauss ${sig(err(it, 'g', n), 2)}`, `Simpson ${n < 3 ? '—' : sig(err(it, 's', n), 2)}`, `trapezium ${sig(err(it, 't', n), 2)}`] }; } }, q('.gr').nextElementSibling as HTMLElement);
  const gn = new Chart(q('.gn'), { h: 200 }, q('.gn').nextElementSibling as HTMLElement);
  function update() {
    const it = INTS[S.fn], ns = Array.from({ length: 59 }, (_, i) => i + 2);
    const line = (k: 'g' | 's' | 't') => ns.filter((n) => k !== 's' || n >= 3).map((n) => [n, Math.log10(err(it, k, n))] as [number, number]);
    gr.set({ xd: [2, 60], yd: [-16.5, 0.5], xl: 'function evaluations', yl: 'relative error', series: [{ pts: line('t'), cls: 'sm' }, { pts: line('s'), cls: 'sr' }, { pts: line('g'), cls: 's1' }], dots: [{ x: S.n, y: Math.log10(err(it, 'g', S.n)), cls: 'dotr' }] });
    const xs = Array.from({ length: 401 }, (_, i) => -1 + i / 200), ys = xs.map(it.f), lo = Math.min(0, ...ys), hi = Math.max(...ys);
    const g = LG.gaussLegendre(S.n), wmax = Math.max(...g.w);
    gn.set({ xd: [-1, 1], yd: [lo - 0.15 * (hi - lo), hi + 0.1 * (hi - lo)], xl: 'x', series: [{ pts: xs.map((x, i) => [x, ys[i]] as [number, number]), cls: 's1' }],
      dots: [...Array.from(g.x).map((x, i) => ({ x, y: it.f(x), cls: 'dot1', r: 2 + 4 * Math.sqrt(g.w[i] / wmax) })), ...Array.from({ length: S.n }, (_, i) => { const x = -1 + (2 * i) / (S.n - 1); return { x, y: lo - 0.08 * (hi - lo), cls: 'dotm', r: 2.5 }; })] });
    const fmt = (v: number) => (v <= 1e-16 ? '< 10<sup>−16</sup>' : sig(v, 2));
    q('.key4').innerHTML = roHtml([
      [`Gauss–Legendre, ${S.n} nodes`, fmt(err(it, 'g', S.n)), true],
      [`Simpson, ${S.n % 2 ? S.n : S.n - 1} points`, S.n < 3 ? '— (needs 3 points)' : fmt(err(it, 's', S.n)), true],
      [`Trapezium, ${S.n} points`, fmt(err(it, 't', S.n))],
      ['Gauss is exact for polynomials up to degree', String(2 * S.n - 1)],
    ]);
    q('.gr-note').innerHTML = it.note;
  }
  update();
  return () => { gr.destroy(); gn.destroy(); };
};

/* ====================================================================== */
/* Sun-synchronous orbits                                                  */
/* ====================================================================== */
const OS: Record<string, CtlSpec> = {
  h: { key: 'h', label: 'Altitude', unit: 'km', min: 200, max: 6000, log: true },
  i: { key: 'i', label: 'Inclination i', unit: '°', min: 0, max: 180, step: 0.01 },
};
type OSt = { h: number; i: number };
const OP: Record<string, OSt & { label: string }> = {
  landsat: { label: 'Landsat 8: 705 km, 98.2°', h: 705, i: 98.2 },
  sentinel: { label: 'Sentinel-2A mean elements: 786 km, 98.56°', h: 786, i: 98.56 },
  iss: { label: 'ISS: about 420 km, 51.64°', h: 420, i: 51.64 },
  polar: { label: 'Exactly polar, 705 km, 90°', h: 705, i: 90 },
};

/** A year seen from above the ecliptic: Earth at 8 positions round the Sun, each with the orbit plane's edge drawn as a line through it. */
function yearScene(nodeDeg: (dayOfYear: number) => number, phase: number): string {
  const W = 640, H = 380, cx = 320, cy = 195, Rorb = 125;
  let g = `<circle cx="${cx}" cy="${cy}" r="${Rorb}" fill="none" stroke="var(--rule)" stroke-dasharray="3 5"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="18" fill="#f2b705"/><text x="${cx}" y="${cy + 38}" text-anchor="middle" fill="var(--mute)" font-size="15" font-family="var(--sans)">Sun</text>`;
  const t0 = phase * 365.2422;
  for (let k = 0; k < 8; k++) {
    const day = (k * 365.2422) / 8 + t0, ang = (2 * Math.PI * day) / 365.2422, ex = cx + Rorb * Math.cos(ang), ey = cy - Rorb * Math.sin(ang);
    // a near-polar orbit seen from above the pole is almost a line: the line of nodes, at angle Ω
    const om = nodeDeg(day) * DEG, L = 30, dx = Math.cos(om) * L, dy = -Math.sin(om) * L;
    g += `<line x1="${ex - dx}" y1="${ey - dy}" x2="${ex + dx}" y2="${ey + dy}" stroke="${k === 0 ? 'var(--red)' : 'var(--blue)'}" stroke-width="3" stroke-linecap="round"/>`;
    g += `<line x1="${ex}" y1="${ey}" x2="${ex + (cx - ex) * 0.22}" y2="${ey + (cy - ey) * 0.22}" stroke="#f2b705" stroke-width="1.5" stroke-dasharray="2 3"/>`;
    g += `<circle cx="${ex}" cy="${ey}" r="9" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.3"/>`;
  }
  g += `<text x="10" y="22" fill="var(--mute)" font-size="16" font-family="var(--sans)">From above the North Pole: the orbit plane (line) at 8 points of the year</text>`;
  g += `<text x="10" y="${H - 12}" fill="var(--mute)" font-size="16" font-family="var(--sans)">red: now · dotted: towards the Sun · the angle stays fixed only for 360° a year</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Earth at eight points of its year, each with the satellite's orbit plane drawn edge-on" style="display:block">${g}</svg>`;
}

export const mountSunSync: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = OP.landsat;
  const S: OSt = { h: P.num('h', d0.h), i: P.num('i', d0.i) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>A year of the orbit plane</b> · its angle to the Sun</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Local time at the descending node</b> over a year</span>${legend([['s1', 'this orbit'], ['sm dash', 'Sun-synchronous (constant)']])}</figcaption><div style="position:relative"><svg class="chart ltan" role="img" aria-label="Local solar time of the descending node across a year"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(OP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${ctlHtml(OS.h, 'ss')}${ctlHtml(OS.i, 'ss')}
      <button type="button" class="ghost mk">Make it Sun-synchronous</button>
      <p class="note">Circular orbit, Earth's J₂ only (first order, secular rates). Real missions also trim for drag, the Sun and Moon, and higher harmonics.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(OS));
  const syncs = Object.values(OS).map((sp) => bindCtl(el, sp, 'ss', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const setAll = (o: OSt) => { Object.assign(S, o); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = OP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  q('.mk').addEventListener('click', () => { const i = OR.sunSyncInclination(OR.RE + S.h); if (Number.isFinite(i)) setAll({ ...S, i: +(i / DEG).toFixed(2) }); });
  const ch = new Chart(q('.ltan'), { h: 230, yf: (v) => `${String(v).padStart(2, '0')}:00` }, q('.ltan').nextElementSibling as HTMLElement);
  let raf = 0, years = 0, last = 0; // years: time shown so far. It runs on past one year and through changes of the controls, so the picture never jumps
  function update() {
    const a = OR.RE + S.h, inc = S.i * DEG, rate0 = OR.nodalRate(a, 0, inc) * OR.DAY / DEG, rate = Math.abs(rate0) < 1e-9 ? 0 : rate0, // cos 90° is 6e-17 in floating point
      sun = OR.SUN_RATE * OR.DAY / DEG, iss = OR.sunSyncInclination(a);
    const drift = rate - sun; // degrees per day of the node relative to the Sun; 15° = 1 hour of local time
    const ltan = (day: number) => 10.5 + (drift * day) / 15; // descending node, starting at 10:30
    const days = Array.from({ length: 366 }, (_, k) => k);
    (q('.mk') as HTMLButtonElement).disabled = !Number.isFinite(iss);
    const raw = days.map((d) => [d, ltan(d)] as [number, number]), ylo = Math.min(...raw.map(([, y]) => y)), yhi = Math.max(...raw.map(([, y]) => y));
    const fits = ylo > 0 && yhi < 24 && yhi - ylo < 8;
    if (fits) { // hardly drifts: a close-up
      const y0 = Math.floor(Math.min(ylo, 10.5) - 1), y1 = Math.ceil(Math.max(yhi, 10.5) + 1);
      ch.set({ xd: [0, 365], yd: [y0, y1], yticks: Array.from({ length: Math.floor((y1 - y0) / (y1 - y0 > 6 ? 2 : 1)) + 1 }, (_, k) => y0 + k * (y1 - y0 > 6 ? 2 : 1)), xl: 'day of the year', yl: 'local time of the node', series: [{ pts: [[0, 10.5], [365, 10.5]], cls: 'sm dash' }, { pts: raw, cls: 's1' }] });
    } else { // drifts round the clock: one line per trip through the 24 hours
      const runs = new Map<number, [number, number][]>();
      for (let k = 0; k <= 365 * 24; k++) { const d = k / 24, y = ltan(d), trip = Math.floor(y / 24); if (!runs.has(trip)) runs.set(trip, []); runs.get(trip)!.push([d, y - 24 * trip]); }
      ch.set({ xd: [0, 365], yd: [0, 24], yticks: [0, 6, 12, 18, 24], xl: 'day of the year', yl: 'local time of the node', series: [{ pts: [[0, 10.5], [365, 10.5]], cls: 'sm dash' }, ...[...runs.values()].map((pts) => ({ pts, cls: 's1' }))] });
    }
    cancelAnimationFrame(raf);
    // day 0: Earth at angle 0, so the Sun is in direction 180°; a descending node at 10:30 local time lies 22.5° (1.5 h) from the Sun direction (the line of nodes is drawn whole)
    const node = (day: number) => 180 - 22.5 + rate * day;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = (t: number) => {
      years += Math.min(100, Math.max(0, t - last)) / 12000; last = t; // 12 s a year; a pause in a hidden tab does not count
      q('.scene').innerHTML = yearScene(node, reduce ? 0 : years); if (!reduce && el.isConnected) raf = requestAnimationFrame(frame);
    };
    if (reduce) frame(0); else raf = requestAnimationFrame(frame);
    q('.key4').innerHTML = roHtml([
      ['Node drift dΩ/dt', `${sig(rate, 4)}<small>°/day</small>`, true],
      ['Sun-synchronous inclination at this altitude', Number.isFinite(iss) ? `${sig(iss / DEG, 5)}°` : '— (too high: J₂ is too weak)', true],
      ['Node drift relative to the Sun', `${Math.abs(drift) < 0.01 ? minus(drift.toFixed(4)) : sig(drift, 3)} °/day: ${Math.abs((drift * 365.2422) / 15) < 0.1 ? minus(((drift * 365.2422) / 15 * 60).toFixed(1)) + ' min' : sig((drift * 365.2422) / 15, 3) + ' h'} of local time a year`],
      ['Period', `${sig(OR.period(a) / 60, 4)} min`],
    ]);
    q('.rest').innerHTML = roHtml([
      ['Perigee drift dω/dt (for a slightly elliptic orbit)', `${sig(OR.apsidalRate(a, 0, inc) * OR.DAY / DEG, 4)} °/day`],
      ['Sun’s apparent motion', `${sig(sun, 6)} °/day (360° per tropical year)`],
      ['Critical inclination (perigee frozen)', `${sig(OR.CRITICAL_INCLINATION / DEG, 6)}° and ${sig(180 - OR.CRITICAL_INCLINATION / DEG, 6)}°`],
      ['Highest Sun-synchronous circular orbit', `${sig(OR.sunSyncMaxA() - OR.RE, 4)} km (needs i = 180°)`],
    ]);
  }
  update();
  return () => { cancelAnimationFrame(raf); ch.destroy(); };
};

/* keep tree-shaking honest for the helper colour mixer */
void mix;
