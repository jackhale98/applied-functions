/* ==========================================================================
   Kelvin functions explorer and skin-effect instrument
   Numerics: src/numerics/kelvin.ts
   ========================================================================== */
import { kelvinFns as K } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, minus, onTheme, rampAt, readColours, sig, sizeCanvas, finder } from './chart';
import { observeResize } from '../app/resize';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const ro = ([k, v, u, key]: (string | boolean)[]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`;
const fmtHz = (f: number) => (f >= 1e6 ? `${sig(f / 1e6, 3)} MHz` : f >= 1e3 ? `${sig(f / 1e3, 3)} kHz` : `${sig(f, 3)} Hz`);
const fmtLen = (m: number) => (m >= 1e-3 ? `${sig(m * 1e3, 3)} mm` : `${sig(m * 1e6, 3)} µm`);
const logLab = (v: number) => { const e = Math.round(v); return Math.abs(v - e) < 1e-9 ? `10<tspan dy="-5" font-size="10">${minus(e)}</tspan>` : ''; };

/* ---------------- Kelvin explorer ---------------- */
export const mountKelvinExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = Math.min(60, Math.max(0, P.num('kx', 4))), xmax = Math.min(20, Math.max(2, P.num('kxm', 10))), der = P.bool('kd', false);
  el.innerHTML = `<div class="cols2">
    <figure class="fig"><figcaption><span><b>ber x and bei x</b></span><span class="lg"></span></figcaption><div style="position:relative"><svg class="chart a" role="img" aria-label="Kelvin functions"></svg><div class="tip"></div></div>
      <label class="toggle"><input type="checkbox" class="dv"><span>Show derivatives ber′, bei′</span></label></figure>
    <figure class="fig"><figcaption><span><b>ber x + i bei x</b> in the complex plane</span><span class="lgd"><span>circles: size 1, 10, 100 …; radius drawn as log<sub>10</sub>(1 + size)</span></span></figcaption><svg class="chart b" role="img" aria-label="Complex-plane spiral"></svg></figure></div>
    <div class="cols2" style="margin-top:6px"><div class="ctl">${ctlHtml({ key: 'x', label: 'Evaluate at x', unit: '', min: 0, max: 60 }, 'ke')}${ctlHtml({ key: 'xm', label: 'Plot range up to', unit: '', min: 2, max: 20 }, 'ke')}</div>
    <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = finder(el);
  const A = new Chart(q('.a'), { h: 260, pick: (v) => { x = +v.toFixed(3); save(); draw(); }, hover: (v) => { const k = K.kelvin(v); return { x: v, pts: [{ y: k.ber, cls: 'dot1' }, { y: k.bei, cls: 'dot1' }], rows: [`x = ${v.toFixed(3)}`, `<i>ber</i> ${sig(k.ber, 5)}`, `<i>bei</i> ${sig(k.bei, 5)}`] }; } }, q('.a').nextElementSibling as HTMLElement);
  const B = new Chart(q('.b'), { h: 260, xf: () => '', yf: () => '' }); // ticks would be in log units: the circles give the scale
  const dv = q<HTMLInputElement>('.dv'); dv.checked = der;
  dv.addEventListener('change', () => { der = dv.checked; save(); draw(); });
  const sx = bindCtl(el, { key: 'x', label: '', unit: '', min: 0, max: 60 }, 'ke', () => x, (v) => { x = v; save(); draw(); });
  bindCtl(el, { key: 'xm', label: '', unit: '', min: 2, max: 20 }, 'ke', () => xmax, (v) => { xmax = v; save(); draw(); });
  const save = () => P.set({ kx: x, kxm: xmax, kd: der || null });
  function draw() {
    sx();
    const xs = Array.from({ length: 401 }, (_, i) => (xmax * i) / 400), ks = xs.map((v) => K.kelvin(v));
    const ser = [{ pts: xs.map((v, i) => [v, ks[i].ber] as [number, number]), cls: 's1' }, { pts: xs.map((v, i) => [v, ks[i].bei] as [number, number]), cls: 's2' }];
    if (der) ser.push({ pts: xs.map((v, i) => [v, ks[i].dber] as [number, number]), cls: 's3' }, { pts: xs.map((v, i) => [v, ks[i].dbei] as [number, number]), cls: 'sm dash' });
    let lo = 0, hi = 0; for (const s of ser) for (const [, y] of s.pts) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const kx = K.kelvin(Math.min(x, xmax));
    A.set({ xd: [0, xmax], yd: [lo * 1.08, hi * 1.08], xl: 'x', series: ser, dots: x <= xmax ? [{ x, y: kx.ber, cls: 'dotr' }, { x, y: kx.bei, cls: 'dotr' }] : [] });
    q('.lg').innerHTML = legend(([['s1', 'ber'], ['s2', 'bei']] as [string, string][]).concat(der ? [['s3', 'ber′'], ['sm dash', 'bei′']] : []));
    // Log-radius polar view so the whole spiral is visible: radius log10(1 + |w|), angle arg w.
    const lp = (k: { ber: number; bei: number }): [number, number] => { const r = Math.log10(1 + Math.hypot(k.ber, k.bei)), a = Math.atan2(k.bei, k.ber); return [r * Math.cos(a), r * Math.sin(a)]; };
    const sp = ks.map(lp), m = Math.max(...sp.map(([a, b]) => Math.max(Math.abs(a), Math.abs(b)))) * 1.1;
    const rings = Array.from({ length: 9 }, (_, i) => 10 ** i).filter((R, i) => Math.log10(1 + R) < m && (m < 4 || i % 2 === 0));
    B.set({ xd: [-m, m], yd: [-m, m], equal: true, xl: 'real →', yl: 'imaginary →', series: [...rings.map((R) => ({ pts: Array.from({ length: 121 }, (_, i) => { const t = (2 * Math.PI * i) / 120, r = Math.log10(1 + R); return [r * Math.cos(t), r * Math.sin(t)] as [number, number]; }), cls: 'sm thin' })), { pts: sp, cls: 's1' }], texts: rings.map((R) => ({ x: 0, y: Math.log10(1 + R), s: R >= 1e4 ? `10<tspan dy="-5" font-size="10">${Math.log10(R)}</tspan>` : String(R), anchor: 'middle' as const })), dots: x <= xmax ? [{ x: lp(kx)[0], y: lp(kx)[1], cls: 'dotr' }] : [] });
    const k = K.kelvin(x);
    q('.big').innerHTML = `ber(${x}) = ${sig(k.ber, digitsNow())}<br>bei(${x}) = ${sig(k.bei, digitsNow())}`;
    q('dl').innerHTML = `<dt>ber′(x)</dt><dd>${sig(k.dber, digitsNow())}</dd><dt>bei′(x)</dt><dd>${sig(k.dbei, digitsNow())}</dd><dt>Method</dt><dd>${x <= K.KELVIN_SERIES_MAX ? 'power series (DLMF 10.65.2 via 10.2.2)' : 'Hankel expansion (DLMF 10.17.3, complex)'}</dd><dt>Accuracy</dt><dd>about 10<sup>−12</sup> of |ber + i bei| (tested)</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Skin effect instrument ---------------- */
const MATS = [{ id: 'cu', n: 'Copper', s: 5.8e7 }, { id: 'al', n: 'Aluminium', s: 3.5e7 }, { id: 'brass', n: 'Brass', s: 1.5e7 }];
const SP: CtlSpec[] = [
  { key: 'd', label: 'Wire diameter', unit: 'mm', min: 0.02, max: 50, log: true },
  { key: 'f', label: 'Frequency', unit: 'Hz', min: 1, max: 1e7, log: true },
];
export const mountSkin: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { d: P.num('d', 2), f: P.num('f', 20000), mat: P.str('mat', 'cu') };
  if (!MATS.some((m) => m.id === S.mat)) S.mat = 'cu';
  el.innerHTML = `<div class="inst"><div class="figs">
      <div class="pair">
        <figure class="fig"><figcaption><span><b>Current density</b> across the wire</span></figcaption><div class="xsec"><canvas class="xs" aria-label="Wire cross-section coloured by current density"></canvas><div class="tip"></div></div><div class="scale small mute" style="display:flex;justify-content:space-between;margin-top:6px"></div></figure>
        <figure class="fig"><figcaption><span><b>|J| / |J<sub>surface</sub>|</b> centre → surface</span>${legend([['s1', 'this frequency'], ['sm dash', 'DC']])}</figcaption><div style="position:relative"><svg class="chart pr" role="img" aria-label="Current density profile"></svg><div class="tip"></div></div></figure>
      </div>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="c"><label for="sk-mat"><span>Conductor</span></label><select id="sk-mat">${MATS.map((m) => `<option value="${m.id}">${m.n}</option>`).join('')}</select></div>
      ${SP.map((s) => ctlHtml(s, 'sk')).join('')}<p class="note">Conductivities are illustrative values near 20 °C; μ = μ<sub>0</sub> (non-magnetic).</p></div></div>
    <figure class="fig" data-dock="primary" style="margin-top:22px"><figcaption><span><b>AC resistance / DC resistance</b> against frequency, this wire</span>${legend([['s1', 'exact (Kelvin functions)'], ['sm dash', 'thick-wire limit a/2δ + ¼'], ['sr', 'now']])}</figcaption><div style="position:relative"><svg class="chart rf" role="img" aria-label="Resistance ratio against frequency"></svg><div class="tip"></div></div></figure>`;
  const q = finder(el);
  const sel = q<HTMLSelectElement>('#sk-mat'); sel.value = S.mat;
  sel.addEventListener('change', () => { S.mat = sel.value; save(); update(); });
  clampTo(S, SP);
  SP.forEach((s) => bindCtl(el, s, 'sk', () => (S as unknown as Record<string, number>)[s.key], (v) => { (S as unknown as Record<string, number>)[s.key] = v; save(); update(); }));
  const save = () => P.set({ d: S.d, f: S.f, mat: S.mat });
  const sigma = () => MATS.find((m) => m.id === S.mat)!.s;
  let cur = { x: 1, a: 1e-3, delta: 1 };
  const pr = new Chart(q('.pr'), { h: 240, hover: (r) => { const c = K.currentDensity(cur.x, r); return { x: r, pts: [{ y: c.mag, cls: 'dot1' }], rows: [`r/a = ${r.toFixed(3)}`, `|J|/|J<sub>a</sub>| = ${c.mag.toFixed(4)}`, `phase lag ${(-c.phase * 180 / Math.PI).toFixed(1)}°`] }; } }, q('.pr').nextElementSibling as HTMLElement);
  const rf = new Chart(q('.rf'), {
    h: 260, ylog: true, xf: (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? fmtHz(10 ** v).replace(/\.0+ /, ' ') : ''),
    pick: (lx) => { S.f = +(10 ** lx).toPrecision(3); save(); update(); bindSync(); },
    hover: (lx) => { const f = 10 ** lx, x = K.xParam(cur.a, f, sigma()), r = K.wireImpedanceRatio(x).r; return { x: lx, pts: [{ y: r, cls: 'dot1' }], rows: [fmtHz(f), `R<sub>ac</sub>/R<sub>dc</sub> = ${sig(r, 4)}`, `δ = ${fmtLen(K.skinDepth(f, sigma()))}`] }; },
  }, q('.rf').nextElementSibling as HTMLElement);
  void logLab;
  const bindSync = () => { const n = el.querySelector('#sk-f-n') as HTMLInputElement, r = el.querySelector('#sk-f-r') as HTMLInputElement; n.value = String(S.f); r.value = String(Math.round(1000 * Math.log(S.f / 1) / Math.log(1e7))); };
  let COL = readColours();
  const xs = q<HTMLCanvasElement>('.xs');
  function drawXs() {
    const z = sizeCanvas(xs); if (!z) return;
    const { ctx: g, dpr } = z, P_ = xs.width, c = P_ / 2, R = P_ / 2 - 3 * dpr;
    const prof = Array.from({ length: 101 }, (_, i) => K.currentDensity(cur.x, i / 100).mag);
    const img = g.createImageData(P_, P_), d = img.data;
    for (let y = 0; y < P_; y++) for (let x = 0; x < P_; x++) {
      const r = Math.hypot(x + 0.5 - c, y + 0.5 - c) / R; if (r > 1) continue;
      const p = r * 100, i = Math.min(99, Math.floor(p)), v = prof[i] + (prof[i + 1] - prof[i]) * (p - i);
      const col = rampAt(COL, v), o = (y * P_ + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.lineWidth = 1.5 * dpr; g.strokeStyle = `rgb(${COL.ink.join(',')})`; g.beginPath(); g.arc(c, c, R, 0, 2 * Math.PI); g.stroke();
    if (cur.delta < cur.a) { g.setLineDash([4 * dpr, 4 * dpr]); g.strokeStyle = `rgb(${COL.mute.join(',')})`; g.beginPath(); g.arc(c, c, R * (1 - cur.delta / cur.a), 0, 2 * Math.PI); g.stroke(); g.setLineDash([]); }
  }
  xs.addEventListener('pointermove', (e) => {
    const b = xs.getBoundingClientRect(), r = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) / (b.width / 2 - 3), tip = xs.nextElementSibling as HTMLElement;
    if (r > 1) return tip.classList.remove('on');
    const c = K.currentDensity(cur.x, r);
    tip.innerHTML = `r = ${fmtLen(r * cur.a)}<br>|J|/|J<sub>a</sub>| = ${c.mag.toFixed(3)}`; tip.style.left = `${e.clientX - b.left}px`; tip.style.top = `${e.clientY - b.top}px`; tip.classList.add('on');
  });
  xs.addEventListener('pointerleave', () => (xs.nextElementSibling as HTMLElement).classList.remove('on'));
  const roX = observeResize(xs, drawXs);
  const off = onTheme(() => { COL = readColours(); drawXs(); });

  function update() {
    const s = sigma(), a = S.d / 2000, x = K.xParam(a, S.f, s), delta = K.skinDepth(S.f, s), z = K.wireImpedanceRatio(x);
    cur = { x, a, delta };
    const Rdc = 1 / (s * Math.PI * a * a), x5 = K.xForRatio(1.05), dMax = (2 * x5) / Math.sqrt(2 * Math.PI * S.f * K.MU0 * s);
    q('.key4').innerHTML = [
      ['Skin depth δ', fmtLen(delta), '', true],
      ['R<sub>ac</sub> / R<sub>dc</sub>', sig(z.r, 3), '', true],
      ['AC resistance', sig(Rdc * z.r * 1e3, 3), 'mΩ/m'],
      ['Largest diameter for ≤ 5 % extra loss', fmtLen(dMax), ''],
    ].map(ro).join('');
    q('.rest').innerHTML = [
      ['DC resistance', sig(Rdc * 1e3, 3), 'mΩ/m'],
      ['x = √2 a/δ', sig(x, 3), ''],
      ['Internal reactance / R<sub>dc</sub>', sig(z.xl, 3), ''],
      ['Diameter / skin depth', sig((2 * a) / delta, 3), ''],
    ].map(ro).join('');
    const rr = Array.from({ length: 121 }, (_, i) => i / 120);
    pr.set({ xd: [0, 1], yd: [0, 1.08], xl: 'r / a', series: [{ pts: [[0, 1], [1, 1]], cls: 'sm dash' }, { pts: rr.map((r) => [r, K.currentDensity(x, r).mag] as [number, number]), cls: 's1' }] });
    const lf = Array.from({ length: 241 }, (_, i) => (7 * i) / 240);
    const ratio = lf.map((l) => K.wireImpedanceRatio(K.xParam(a, 10 ** l, s)).r);
    const top = 10 ** Math.ceil(Math.log10(Math.max(...ratio) * 1.2));
    rf.set({ xd: [0, 7], yd: [0.9, Math.max(10, top)], xl: 'frequency', yl: 'R<tspan dy="3" font-size="10">ac</tspan><tspan dy="-3">/R</tspan><tspan dy="3" font-size="10">dc</tspan>', series: [
      { pts: lf.map((l) => [l, a / (2 * K.skinDepth(10 ** l, s)) + 0.25] as [number, number]).filter(([, y]) => y > 1), cls: 'sm dash' },
      { pts: lf.map((l, i) => [l, ratio[i]] as [number, number]), cls: 's1' }],
      vlines: [{ x: Math.log10(S.f), cls: 'sr' }], dots: [{ x: Math.log10(S.f), y: z.r, cls: 'dotr' }] });
    q('.scale').innerHTML = `<span>low</span><span style="flex:1;margin:6px 10px;height:8px;border-radius:2px;background:linear-gradient(90deg,var(--h0),var(--h1),var(--h2),var(--h3),var(--h4))"></span><span>surface value</span>`;
    drawXs();
  }
  update();
  return () => { roX.disconnect(); off(); pr.destroy(); rf.destroy(); };
};
