/* ==========================================================================
   Struve functions explorer, and the baffled piston (loudspeaker, sonar)
   Numerics: src/numerics/struve.ts
   ========================================================================== */
import { struveFns as SV, besselYFns as BY } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, minus, sig, sizeCanvas } from './chart';
import { observeResize } from '../app/resize';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--ink)', size = 14) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="var(--sans)">${s}</text>`;
const DEG = Math.PI / 180;

/* ---------------- Explorer ---------------- */
const EX: Record<string, CtlSpec> = {
  nu: { key: 'nu', label: 'Order ν', unit: '', min: 0, max: 10, step: 0.05 },
  x: { key: 'x', label: 'Evaluate at x', unit: '', min: 0, max: 500 },
  xm: { key: 'xm', label: 'Plot range up to', unit: '', min: 2, max: 60 },
};
export const mountStruveExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { nu: P.num('snu', 1), x: P.num('sx', 5), xm: P.num('sxm', 30) };
  el.innerHTML = `<div class="cols2">
    <figure class="fig"><figcaption><span><b>H<sub>ν</sub>(x)</b> beside Y<sub>ν</sub>(x)</span><span class="lg"></span></figcaption><div style="position:relative"><svg class="chart a" role="img" aria-label="Struve function H and Bessel Y"></svg><div class="tip"></div></div></figure>
    <figure class="fig"><figcaption><span><b>L<sub>ν</sub>(x)</b>, the modified Struve function (log scale)</span>${legend([['s1', 'L<sub>ν</sub>'], ['sm dash', 'eˣ/√(2πx)']])}</figcaption><div style="position:relative"><svg class="chart b" role="img" aria-label="Modified Struve function L"></svg><div class="tip"></div></div></figure></div>
    <div class="cols2" style="margin-top:6px"><div class="ctl">${Object.values(EX).map((s) => ctlHtml(s, 'sv')).join('')}</div>
    <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const A = new Chart(q('.a'), { h: 260, pick: (v) => { S.x = +v.toFixed(3); syncs.forEach((f) => f()); save(); draw(); }, hover: (v) => { const h = SV.struveH(S.nu, v); return { x: v, pts: [{ y: h, cls: 'dot1' }], rows: [`x = ${v.toFixed(3)}`, `H<sub>ν</sub> ${sig(h, 5)}`] }; } }, q('.a').nextElementSibling as HTMLElement);
  const B = new Chart(q('.b'), { h: 260, ylog: true, yf: (v) => { const e = Math.round(v); return Math.abs(v - e) < 1e-9 ? `10<tspan dy="-5" font-size="10">${minus(e)}</tspan>` : ''; } }, q('.b').nextElementSibling as HTMLElement);
  const save = () => P.set({ snu: S.nu, sx: S.x, sxm: S.xm });
  const syncs = Object.values(EX).map((sp) => bindCtl(el, sp, 'sv', () => (S as Record<string, number>)[sp.key], (v) => { (S as Record<string, number>)[sp.key] = v; save(); draw(); }));
  function draw() {
    const n = 400, xs = Array.from({ length: n + 1 }, (_, i) => (S.xm * i) / n);
    const H = xs.map((x) => SV.struveH(S.nu, x));
    const Y = xs.map((x) => (x > 0 ? BY.besselJY(S.nu, x).Y : NaN));
    const hi = Math.max(1, ...H.map(Math.abs)) * 1.1, lo = -Math.max(0.6, ...H.map((v) => -v)) * 1.1;
    const ys = xs.map((x, i) => [x, Y[i]] as [number, number]).filter(([, y]) => Number.isFinite(y) && y > lo * 1.5);
    A.set({ xd: [0, S.xm], yd: [lo, hi], xl: 'x', series: [{ pts: ys, cls: 'sm dash' }, { pts: xs.map((x, i) => [x, H[i]] as [number, number]), cls: 's1' }], dots: S.x <= S.xm ? [{ x: S.x, y: SV.struveH(S.nu, S.x), cls: 'dotr' }] : [] });
    q('.lg').innerHTML = legend([['s1', 'H<sub>ν</sub>'], ['sm dash', 'Y<sub>ν</sub> (Bessel, second kind)']]);
    const xl = xs.slice(1), L = xl.map((x) => SV.struveL(S.nu, x));
    const ymin = Math.max(1e-12, Math.min(...L.filter((v) => v > 0))), ymax = Math.max(...L) * 3;
    B.set({ xd: [0, S.xm], yd: [ymin, ymax], xl: 'x', series: [{ pts: xl.map((x) => [x, Math.exp(x) / Math.sqrt(2 * Math.PI * x)] as [number, number]).filter(([, y]) => y >= ymin), cls: 'sm dash' }, { pts: xl.map((x, i) => [x, L[i]] as [number, number]), cls: 's1' }], dots: S.x > 0 && S.x <= S.xm ? [{ x: S.x, y: SV.struveL(S.nu, S.x), cls: 'dotr' }] : [] });
    const d = digitsNow(), info = SV.struveHInfo(S.nu, S.x);
    const nn = +S.nu.toFixed(3);
    q('.big').innerHTML = `H<sub>${nn}</sub>(${S.x}) = ${sig(info.value, d)}<br>L<sub>${nn}</sub>(${S.x}) = ${sig(SV.struveL(S.nu, S.x), d)}`;
    const K = S.x > 0 ? SV.struveKfn(S.nu, S.x) : NaN;
    q('dl').innerHTML = `<dt>K<sub>ν</sub>(x) = H<sub>ν</sub> − Y<sub>ν</sub></dt><dd>${sig(K, d)}</dd><dt>Method for H<sub>ν</sub></dt><dd>${info.method === 'series' ? `power series (DLMF 11.2.1), largest term ${sig(info.loss, 2)}× the sum` : info.method === 'Y + K' ? 'Y<sub>ν</sub> + K<sub>ν</sub> (DLMF 11.2.5), K<sub>ν</sub> by quadrature of 11.5.2' : info.method}</dd><dt>Accuracy</dt><dd>about 10<sup>−12</sup> of max(|H<sub>ν</sub>|, |Y<sub>ν</sub>|) for x ≤ 500 (checked, 0 ≤ ν ≤ 10); beyond that, for ν &lt; 1, it degrades to about 10<sup>−10</sup></dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Baffled piston ---------------- */
const MEDIA: Record<string, { n: string; rho: number; c: number; ref: number }> = {
  air: { n: 'Air, 20 °C (ρ = 1.204 kg/m³, c = 343.2 m/s)', rho: 1.204, c: 343.2, ref: 20e-6 },
  water: { n: 'Fresh water, 20 °C (ρ = 998 kg/m³, c = 1482 m/s)', rho: 998, c: 1482, ref: 1e-6 },
};
const PS: Record<string, CtlSpec> = {
  a: { key: 'a', label: 'Piston radius a', unit: 'mm', min: 1, max: 500, log: true },
  f: { key: 'f', label: 'Frequency', unit: 'Hz', min: 10, max: 500000, log: true },
  xi: { key: 'xi', label: 'Displacement amplitude (peak)', unit: 'µm', min: 0.001, max: 20000, log: true },
};
type PSt = { a: number; f: number; xi: number; med: string };
const PPRE: Record<string, PSt & { label: string }> = {
  woofer: { label: '6.5-inch woofer at 100 Hz, ±1 mm: radiates like a point', a: 65, f: 100, xi: 1000, med: 'air' },
  woofer3k: { label: 'The same woofer at 3 kHz: it beams', a: 65, f: 3000, xi: 10, med: 'air' },
  tweeter: { label: '25 mm dome tweeter at 10 kHz', a: 12.5, f: 10000, xi: 10, med: 'air' },
  parking: { label: 'Car parking sensor, 40 kHz, 14 mm face', a: 7, f: 40000, xi: 1, med: 'air' },
  sonar: { label: 'Sonar transducer, 50 kHz, 100 mm face, in water', a: 50, f: 50000, xi: 0.1, med: 'water' },
};
const fmtHz = (f: number) => (f >= 1e3 ? `${sig(f / 1e3, 3)} kHz` : `${sig(f, 3)} Hz`);
const fmtW = (w: number) => (w >= 1 ? `${sig(w, 3)} W` : w >= 1e-3 ? `${sig(w * 1e3, 3)} mW` : `${sig(w * 1e6, 3)} µW`);
const fmtM = (m: number) => (m >= 1 ? `${sig(m, 3)} m` : `${sig(m * 1000, 3)} mm`);
const fmtKg = (m: number) => (m >= 1 ? `${sig(m, 3)} kg` : m >= 1e-3 ? `${sig(m * 1e3, 3)} g` : `${sig(m * 1e6, 3)} mg`);

export const mountPiston: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PPRE.woofer;
  const S: PSt = { a: P.num('a', d0.a), f: P.num('f', d0.f), xi: P.num('xi', d0.xi), med: P.str('med', d0.med) in MEDIA ? P.str('med', d0.med) : 'air' };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The sound field</b> · a piston in a wall (baffle), pressure crests in red and troughs in blue, faded by the beam pattern; slowed down</span></figcaption><div style="position:relative"><canvas class="pf" style="width:100%;max-width:480px;display:block;margin:auto;border-radius:6px" aria-label="Pressure waves in front of the piston"></canvas></div><p class="small mute pfn" style="margin:6px 0 0"></p></figure>
      <figure class="fig" style="margin-top:14px"><figcaption><span><b>Beam pattern</b> · level against angle, far field</span>${legend([['s1', 'this frequency'], ['sm dash', '−6 dB']])}</figcaption><div class="polar"></div></figure>
      <dl class="readouts key4" style="margin-top:14px"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Radiation impedance</b> ÷ ρcπa², against ka</span>${legend([['s1', 'resistance R₁ = 1 − 2J₁(2ka)/2ka'], ['s2', 'reactance X₁ = 2H₁(2ka)/2ka'], ['sm dash', 'low-ka limits (ka)²/2, 8ka/3π'], ['dotr', 'now']])}</figcaption><div style="position:relative"><svg class="chart pz" role="img" aria-label="Radiation resistance and reactance against ka"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PPRE).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="pi-med"><span>Medium</span></label><select id="pi-med">${Object.entries(MEDIA).map(([k, m]) => `<option value="${k}">${m.n}</option>`).join('')}</select></div>
      ${Object.values(PS).map((s) => ctlHtml(s, 'pi')).join('')}
      <p class="note">A rigid, flat piston in an infinite rigid wall, radiating into the half-space in front. A cone or dome, a finite cabinet and cone break-up all change the result at high frequency.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const mSel = q<HTMLSelectElement>('#pi-med'); mSel.value = S.med;
  const save = () => P.set({ ...S });
  const syncs = Object.values(PS).map((sp) => bindCtl(el, sp, 'pi', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  mSel.addEventListener('change', () => { S.med = mSel.value; save(); update(); });
  const setAll = (o: PSt) => { Object.assign(S, o); syncs.forEach((f) => f()); mSel.value = S.med; save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PPRE[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const lk = (v: number) => Math.log10(v);
  const cz = new Chart(q('.pz'), { h: 230, xf: (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? sig(10 ** v, 2) : ''), hover: (v) => { const ka = 10 ** v, z = SV.pistonImpedance(ka); return { x: v, pts: [{ y: z.R1, cls: 'dot1' }, { y: z.X1, cls: 'dot1' }], rows: [`ka = ${sig(ka, 3)}`, `R₁ ${sig(z.R1, 4)}`, `X₁ ${sig(z.X1, 4)}`] }; } }, q('.pz').nextElementSibling as HTMLElement);

  /* ---- field picture: far-field pattern D(θ) cos(ωt − kr), on a coarse grid ---- */
  const cv = q<HTMLCanvasElement>('.pf'), off = document.createElement('canvas');
  let grid: { amp: Float32Array; kr: Float32Array; nx: number; ny: number; ext: number; lam: number } | null = null;
  let raf = 0, t0 = performance.now();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function buildGrid() {
    const m = MEDIA[S.med], a = S.a / 1000, lam = m.c / S.f, k = (2 * Math.PI) / lam, ka = k * a;
    // show the piston and a few wavelengths: at least 2.5 radii and 2.5 wavelengths, at most 24 wavelengths
    const ext = Math.min(Math.max(2.5 * a, 2.5 * lam), 24 * lam);
    const nx = 160, ny = 152, amp = new Float32Array(nx * ny), kr = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) / nx) * ext, y = ((j + 0.5) / ny - 0.5) * 0.95 * ext, r = Math.hypot(x, y), th = Math.atan2(y, x);
      const D = SV.pistonDirectivity(ka * Math.sin(th));
      amp[j * nx + i] = D / Math.sqrt(Math.max(r, Math.max(a, lam / 4)) / ext + 0.15); kr[j * nx + i] = k * r;
    }
    grid = { amp, kr, nx, ny, ext, lam };
    q('.pfn').textContent = `Width shown: ${fmtM(ext)}; wavelength ${fmtM(lam)}. Far-field pattern drawn everywhere (the true near field, closer than about ${fmtM(Math.max(Math.PI * a * a / lam, 3 * a))}, is more complicated).`;
  }
  function paint(now: number) {
    if (!grid) return;
    const dims = sizeCanvas(cv, Math.round(cv.clientWidth * 0.94 * 0.95));
    if (!dims) return;
    const { nx, ny, amp, kr, ext } = grid;
    off.width = nx; off.height = ny;
    const c2 = off.getContext('2d')!, img = c2.createImageData(nx, ny), wt = reduce ? 0 : ((now - t0) / 1000) * 2 * Math.PI * 0.6;
    let mx = 0; for (let i = 0; i < amp.length; i++) mx = Math.max(mx, amp[i]);
    for (let p = 0; p < nx * ny; p++) {
      const v = Math.max(-1, Math.min(1, (amp[p] / mx) * Math.cos(wt - kr[p]) * 1.3));
      const [lo, mid, hi] = [[33, 102, 172], [247, 247, 247], [178, 24, 43]];
      const [A, B, f] = v < 0 ? [mid, lo, -v] : [mid, hi, v];
      img.data[4 * p] = A[0] + (B[0] - A[0]) * f; img.data[4 * p + 1] = A[1] + (B[1] - A[1]) * f; img.data[4 * p + 2] = A[2] + (B[2] - A[2]) * f; img.data[4 * p + 3] = 255;
    }
    c2.putImageData(img, 0, 0);
    const ctx2 = cv.getContext('2d')!, W = cv.width, H = cv.height, wall = 0.06 * W;
    ctx2.imageSmoothingEnabled = true;
    ctx2.drawImage(off, wall, 0, W - wall, H);
    // baffle and piston (moving, exaggerated)
    ctx2.fillStyle = '#8a8f98'; ctx2.fillRect(0, 0, wall, H);
    const a = S.a / 1000, ph = Math.min(H / 2 - 2, (a / (0.95 * ext)) * H), sw = Math.sin(wt) * wall * 0.25;
    ctx2.fillStyle = '#2f5f8f'; ctx2.fillRect(wall * 0.55 + sw, H / 2 - ph, wall * 0.45, 2 * ph);
  }
  const loop = (now: number) => { paint(now); raf = requestAnimationFrame(loop); };

  function polar(ka: number) {
    const R = 130, W = R + 64, H = 2 * R + 40, cx = 18, cy = R + 20, floor = -30;
    const rad = (db: number) => (R * (Math.max(db, floor) - floor)) / -floor;
    let g = '';
    for (const db of [0, -10, -20]) { const r = rad(db); g += `<path d="M${cx},${cy - r} A${r},${r} 0 0 1 ${cx},${cy + r}" fill="none" stroke="var(--rule)"/>` + txt(cx + r * Math.cos(-78 * DEG) + 3, cy + r * Math.sin(-78 * DEG) + 12, `${db === 0 ? '0' : minus(db)} dB`, 'start', 'var(--mute)', 11); }
    for (const t of [-90, -60, -30, 0, 30, 60, 90]) g += `<line x1="${cx}" y1="${cy}" x2="${cx + R * Math.cos(t * DEG)}" y2="${cy + R * Math.sin(t * DEG)}" stroke="var(--rule)"/>` + txt(cx + (R + 14) * Math.cos(t * DEG), cy + (R + 14) * Math.sin(t * DEG) + 4, `${Math.abs(t)}°`, 'middle', 'var(--mute)', 11);
    const r6 = rad(-6);
    g += `<path d="M${cx},${cy - r6} A${r6},${r6} 0 0 1 ${cx},${cy + r6}" fill="none" class="sm dash" stroke="var(--mute)" stroke-dasharray="4 4"/>`;
    const pts: string[] = [];
    for (let i = 0; i <= 360; i++) {
      const th = (-90 + (180 * i) / 360) * DEG, D = Math.abs(SV.pistonDirectivity(ka * Math.sin(th))), r = rad(20 * Math.log10(Math.max(D, 1e-6)));
      pts.push(`${(cx + r * Math.cos(th)).toFixed(1)},${(cy + r * Math.sin(th)).toFixed(1)}`);
    }
    g += `<polyline points="${pts.join(' ')}" fill="var(--blue)" fill-opacity="0.15" stroke="var(--blue)" stroke-width="2.5"/>`;
    g += `<line x1="${cx}" x2="${cx}" y1="${cy - R}" y2="${cy + R}" stroke="var(--ink)" stroke-width="3"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;max-width:300px;margin:auto" role="img" aria-label="Polar beam pattern">${g}</svg>`;
  }

  function update() {
    const m = MEDIA[S.med], o = SV.piston(S.a / 1000, S.f, S.xi * 1e-6, m.rho, m.c);
    q('.polar').innerHTML = polar(o.ka);
    // impedance chart over ka from 0.01 to 100 (log axis)
    const ks = Array.from({ length: 300 }, (_, i) => -2 + (4 * i) / 299), z = ks.map((v) => SV.pistonImpedance(10 ** v));
    const lim = (f: (ka: number) => number) => ks.filter((v) => 10 ** v < 1.2).map((v) => [v, f(10 ** v)] as [number, number]).filter(([, y]) => y <= 1.3);
    const now = Math.max(-2, Math.min(2, lk(o.ka)));
    cz.set({ xd: [-2, 2], yd: [0, 1.25], xl: 'ka (piston circumference ÷ wavelength)', series: [{ pts: lim((ka) => (ka * ka) / 2), cls: 'sm dash' }, { pts: lim((ka) => (8 * ka) / (3 * Math.PI)), cls: 'sm dash' }, { pts: ks.map((v, i) => [v, z[i].R1] as [number, number]), cls: 's1' }, { pts: ks.map((v, i) => [v, z[i].X1] as [number, number]), cls: 's2' }], dots: o.ka >= 0.01 && o.ka <= 100 ? [{ x: now, y: o.R1, cls: 'dotr', r: 5 }, { x: now, y: o.X1, cls: 'dotr', r: 5 }] : [] });
    const h6 = SV.beamHalfAngle(o.ka, 0.5), level = 20 * Math.log10(o.pAxis1m / Math.SQRT2 / m.ref);
    q('.key4').innerHTML = roHtml([
      ['ka = 2πa/λ', `${sig(o.ka, 3)}<small> ${o.ka < 0.5 ? '(small: radiates like a point source)' : o.ka > 2.2 ? '(large: beams forward)' : '(in between)'}</small>`, true],
      [S.med === 'water' ? 'Source level (on axis, referred to 1 m)' : 'Sound pressure level on axis (far field, referred to 1 m)', `${sig(level, 3)} dB<small> re ${S.med === 'water' ? '1 µPa' : '20 µPa'}</small>`, true],
      ['Beam width to −6 dB', h6 === null ? 'fills the half-space<small> (no −6 dB point)</small>' : `±${sig(h6 / DEG, 3)}°`],
      ['Sound power radiated', `${fmtW(o.power)}<small> (R₁ = ${sig(o.R1, 3)} of the large-piston value)</small>`],
    ]);
    q('.rest').innerHTML = roHtml([
      ['Wavelength', fmtM(m.c / S.f)],
      ['Radiation resistance ρcπa²R₁', `${sig(o.Rrad, 4)} N·s/m`],
      ['Radiation mass ρcπa²X₁/ω (one side)', `${fmtKg(o.mrad)}<small>${o.ka < 0.5 ? ` (low-frequency value 8ρa³/3 = ${fmtKg((8 * m.rho * (S.a / 1000) ** 3) / 3)})` : ''}</small>`],
      ['H₁(2ka)', sig(SV.struveH(1, 2 * o.ka), 6)],
      ['Directivity index 10 log₁₀((ka)²/R₁)', `${sig(10 * Math.log10(o.Q), 3)} dB<small> (3 dB is the half-space alone)</small>`],
      ['Cone velocity amplitude', `${sig(2 * Math.PI * S.f * S.xi * 1e-6, 3)} m/s`],
      ['Far field starts beyond about max(πa²/λ, 3a)', fmtM(Math.max(o.rayleigh, 3 * S.a / 1000))],
      ['Frequency', fmtHz(S.f)],
    ]);
    buildGrid(); if (reduce) paint(performance.now());
  }
  update();
  if (!reduce) raf = requestAnimationFrame(loop);
  const ro = observeResize(cv, () => paint(performance.now()));
  return () => { cancelAnimationFrame(raf); cz.destroy(); ro.disconnect(); };
};
