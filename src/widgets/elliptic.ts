/* ==========================================================================
   Elliptic-integral widgets: explorer (with AGM convergence), current-loop /
   Helmholtz field map with a draggable sensor, and the large-amplitude pendulum.
   Numerics: src/numerics/elliptic.ts
   ========================================================================== */
import { ellip, jacobiFns as jac } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, css, ctlHtml, type CtlSpec, legend, onTheme, rampAt, readColours, sig, sizeCanvas, finder, minus } from './chart';
import { observeResize } from '../app/resize';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const ro = ([k, v, u, key]: (string | boolean)[]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`;
const fmtB = (T: number) => { const a = Math.abs(T); return a >= 1 ? `${sig(T, 3)} T` : a >= 1e-3 ? `${sig(T * 1e3, 3)} mT` : `${sig(T * 1e6, 3)} µT`; };
const DEG = Math.PI / 180;

/* ---------------- Explorer ---------------- */
export const mountEllipticExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let k = Math.min(0.999999, Math.max(0, P.num('ek', 0.8)));
  const spec: CtlSpec = { key: 'k', label: 'Modulus k', unit: '', min: 0, max: 0.999999 };
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>K(k) and E(k)</b></span>${legend([['s1', 'K, first kind'], ['s2', 'E, second kind']])}</figcaption><div style="position:relative"><svg class="chart a" role="img" aria-label="K and E against k"></svg><div class="tip"></div></div></figure>
      <div class="ctl">${ctlHtml(spec, 'el')}<div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div></div>
    <figure class="fig" style="margin-top:16px"><figcaption><span><b>Arithmetic–geometric mean</b> a and g close in: correct digits per step</span></figcaption><div class="agm"></div></figure>`;
  const q = finder(el);
  const A = new Chart(q('.a'), {
    h: 260, pick: (x) => { k = Math.min(0.999999, +x.toFixed(4)); P.set({ ek: k }); sync(); draw(); },
    hover: (x) => { const r = ellip.ellipticKE(x); return { x, pts: [{ y: r.K, cls: 'dot1' }, { y: r.E, cls: 'dot1' }], rows: [`k = ${x.toFixed(4)}`, `<i>K</i> ${r.K.toFixed(6)}`, `<i>E</i> ${r.E.toFixed(6)}`] }; },
  }, q('.a').nextElementSibling as HTMLElement);
  const sync = bindCtl(el, spec, 'el', () => k, (v) => { k = v; P.set({ ek: k }); draw(); });
  const ks = Array.from({ length: 400 }, (_, i) => 0.999 * (1 - (1 - i / 399) ** 2));
  const KE = ks.map((x) => ellip.ellipticKE(x));
  function draw() {
    const r = ellip.ellipticKE(k);
    A.set({ xd: [0, 1], yd: [0.8, 4.6], xl: 'k', series: [{ pts: ks.map((x, i) => [x, KE[i].K] as [number, number]), cls: 's1' }, { pts: ks.map((x, i) => [x, KE[i].E] as [number, number]), cls: 's2' }, { pts: [[0, Math.PI / 2], [1, Math.PI / 2]], cls: 'sm dash thin' }],
      dots: [...(r.K <= 4.6 ? [{ x: k, y: r.K, cls: 'dotr' }] : []), { x: k, y: r.E, cls: 'dotr' }], texts: r.K > 4.6 ? [{ x: k - 0.02, y: 4.3, s: `K = ${sig(r.K, 4)}, off the top`, anchor: 'end' as const }] : [], vlines: [{ x: k, cls: 'cross' }] });
    q('.big').innerHTML = `K(${k}) = ${sig(r.K, digitsNow())}<br>E(${k}) = ${sig(r.E, digitsNow())}`;
    q('dl').innerHTML = `<dt>Parameter m = k²</dt><dd>${sig(k * k, digitsNow())}</dd><dt>Method</dt><dd>AGM, DLMF 19.8.5–19.8.6 · ${r.steps.length - 1} steps</dd><dt>Accuracy</dt><dd>about 10<sup>−14</sup> relative (tested)</dd>`;
    q('.agm').innerHTML = `<div class="scroll"><table class="wtable"><thead><tr><th>n</th><th>a<sub>n</sub></th><th>g<sub>n</sub></th><th style="text-align:left;width:40%">agreeing digits</th></tr></thead><tbody>${r.steps.map((s) => {
      const gap = Math.abs(s.a - s.g) / s.a, d = gap === 0 ? 16 : Math.min(16, Math.max(0, -Math.log10(gap))); // digits in which this row's a and g agree
      return `<tr><td>${s.n}</td><td>${s.a.toFixed(15)}</td><td>${s.g.toFixed(15)}</td><td style="text-align:left"><span style="display:inline-block;height:10px;border-radius:2px;background:var(--blue);width:${(d / 16) * 78}%"></span> ${d >= 15.9 ? 'full' : d.toFixed(1)}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); A.destroy(); };
};

/* ---------------- Coil field ---------------- */
const CSPEC: CtlSpec[] = [
  { key: 'a', label: 'Coil radius a', unit: 'mm', min: 1, max: 300, log: true },
  { key: 'I', label: 'Current I', unit: 'A', min: 0.01, max: 100, log: true },
  { key: 'N', label: 'Turns per coil', unit: '', min: 1, max: 2000, log: true },
  { key: 's', label: 'Coil spacing / radius', unit: '', min: 0.2, max: 3, step: 0.01 },
];
export const mountCoilField: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { a: P.num('a', 30), I: P.num('I', 1), N: P.num('N', 100), s: P.num('s', 1), cfg: P.str('cfg', 'pair'), sr: P.num('sr', 12), sz: P.num('sz', 5) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <div class="pair">
        <figure class="fig"><figcaption><span><b>Field map</b> · drag the sensor</span></figcaption><div style="position:relative"><canvas class="map" style="width:100%;aspect-ratio:1;display:block;touch-action:none;cursor:crosshair" aria-label="Magnetic field magnitude and direction around the coils"></canvas><div class="tip"></div></div>
          <div class="small mute" style="display:flex;justify-content:space-between;gap:8px;margin-top:4px"><span>weak</span><span style="flex:1;margin:6px 8px;height:8px;border-radius:2px;background:linear-gradient(90deg,var(--h0),var(--h1),var(--h2),var(--h3),var(--h4))"></span><span>strong (log scale)</span></div></figure>
        <figure class="fig" data-dock="primary"><figcaption><span><b>B<sub>z</sub> along the axis</b></span>${legend([['s1', 'on the axis'], ['s1 dash', 'at the sensor radius'], ['sr', 'sensor']])}</figcaption><div style="position:relative"><svg class="chart axis-bz" role="img" aria-label="Axial field along the axis"></svg><div class="tip"></div></div></figure>
      </div>
      <p class="note wirenote" hidden>The sensor is on the wire. The coils are treated as infinitely thin, so there is no field value there: move it off the wire.</p><dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="c"><label for="cf-cfg"><span>Arrangement</span></label><select id="cf-cfg"><option value="single">Single coil</option><option value="pair">Pair of coils</option></select></div>
      ${CSPEC.map((s) => ctlHtml(s, 'cf')).join('')}
      <p class="note">Spacing = radius is the Helmholtz pair. Thin coils: each is treated as N turns at one radius and one plane.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const cfg = q<HTMLSelectElement>('#cf-cfg'); cfg.value = S.cfg === 'single' ? 'single' : 'pair';
  const save = () => P.set({ ...S });
  clampTo(S, CSPEC); S.N = Math.round(S.N); if (S.cfg !== 'single') S.cfg = 'pair';
  const syncs = CSPEC.map((sp) => bindCtl(el, sp, 'cf', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = sp.key === 'N' ? Math.round(v) : v; save(); recompute(); }));
  cfg.addEventListener('change', () => { S.cfg = cfg.value; save(); recompute(); });
  q('.reset').addEventListener('click', () => { Object.assign(S, { a: 30, I: 1, N: 100, s: 1, cfg: 'pair', sr: 12, sz: 5 }); cfg.value = S.cfg; syncs.forEach((f) => f()); save(); recompute(); });
  const zs = () => (S.cfg === 'pair' ? [-S.s * S.a / 2000, S.s * S.a / 2000] : [0]);
  const field = (rho: number, z: number) => ellip.coilField(S.a / 1000, S.I * S.N, zs(), rho, z);
  let half = 0, base: HTMLCanvasElement | null = null, COL = readColours();
  const map = q<HTMLCanvasElement>('.map');
  const axis = new Chart(q('.axis-bz'), {
    h: 250, pick: (z) => { S.sz = +z.toFixed(2); save(); drawMap(); update(); },
    hover: (z) => { const b = field(0, z / 1000).Bz; return { x: z, pts: [{ y: b * 1e3, cls: 'dot1' }], rows: [`z = ${z.toFixed(1)} mm`, `B<sub>z</sub> = ${fmtB(b)}`] }; },
  }, q('.axis-bz').nextElementSibling as HTMLElement);

  function recompute() {
    const a = S.a / 1000;
    half = Math.max(2.2 * a, (S.cfg === 'pair' ? (S.s * a) / 2 : 0) + 1.3 * a);
    const edge = half * 980; S.sr = Math.max(-edge, Math.min(edge, S.sr)); S.sz = Math.max(-edge, Math.min(edge, S.sz)); // keep the sensor on the map (mm)
    const z = sizeCanvas(map); if (!z) return;
    const n = 180, img = new ImageData(n, n), B0 = Math.hypot(...Object.values(field(0, 0)));
    const lo = Math.log10(B0 / 40), hi = Math.log10(B0 * 4);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const rho = ((i + 0.5) / n) * 2 * half - half, zz = half - ((j + 0.5) / n) * 2 * half;
      const f = field(rho, zz), mg = Math.hypot(f.Bz, f.Br), m = Number.isFinite(mg) ? Math.log10(mg + 1e-30) : hi, col = rampAt(COL, (m - lo) / (hi - lo)), o = (j * n + i) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
    base = document.createElement('canvas'); base.width = n; base.height = n; base.getContext('2d')!.putImageData(img, 0, 0);
    drawMap(); update();
  }
  const toPx = (rho: number, zz: number, w: number) => [((rho + half) / (2 * half)) * w, ((half - zz) / (2 * half)) * w];
  function drawMap() {
    const z = sizeCanvas(map); if (!z || !base) return;
    const { ctx: g, dpr } = z, w = map.width / dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(base, 0, 0, map.width, map.height); g.scale(dpr, dpr);
    // direction arrows
    g.strokeStyle = css(COL.ink); g.globalAlpha = 0.55; g.lineWidth = 1;
    const m = 13;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const rho = ((i + 0.5) / m) * 2 * half - half, zz = half - ((j + 0.5) / m) * 2 * half, f = field(rho, zz), mag = Math.hypot(f.Bz, f.Br);
      if (!(mag > 0)) continue;
      const [x, y] = toPx(rho, zz, w), L = w / m * 0.36, dx = (f.Br / mag) * L, dy = -(f.Bz / mag) * L;
      g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x + dx, y + dy); g.stroke();
      const ang = Math.atan2(dy, dx); g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx - 4 * Math.cos(ang - 0.5), y + dy - 4 * Math.sin(ang - 0.5)); g.lineTo(x + dx - 4 * Math.cos(ang + 0.5), y + dy - 4 * Math.sin(ang + 0.5)); g.closePath(); g.fillStyle = css(COL.ink); g.fill();
    }
    g.globalAlpha = 1;
    // coil cross-sections, for I > 0 (B_z > 0 at the centre): current into the page on the right (⊗), out of it on the left (⊙)
    for (const z0 of zs()) for (const sgn of [1, -1]) {
      const [x, y] = toPx(sgn * (S.a / 1000), z0, w);
      g.fillStyle = css(COL.bg); g.strokeStyle = css(COL.ink); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6, 0, 2 * Math.PI); g.fill(); g.stroke();
      g.fillStyle = css(COL.ink);
      if (sgn < 0) { g.beginPath(); g.arc(x, y, 1.8, 0, 2 * Math.PI); g.fill(); } else { g.beginPath(); g.moveTo(x - 3.5, y - 3.5); g.lineTo(x + 3.5, y + 3.5); g.moveTo(x + 3.5, y - 3.5); g.lineTo(x - 3.5, y + 3.5); g.stroke(); }
    }
    // axis and sensor
    g.setLineDash([3, 4]); g.strokeStyle = css(COL.mute); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, w); g.stroke(); g.setLineDash([]);
    const [sx, sy] = toPx(S.sr / 1000, S.sz / 1000, w);
    g.fillStyle = css(COL.red); g.strokeStyle = css(COL.bg); g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 7, 0, 2 * Math.PI); g.fill(); g.stroke();
    g.fillStyle = css(COL.ink); g.font = '12px "IBM Plex Sans", sans-serif'; g.textAlign = sx > w * 0.7 ? 'right' : 'left'; g.fillStyle = css(COL.bg); g.globalAlpha = 0.8; const lbl = 'sensor', tw = g.measureText(lbl).width, lx = sx > w * 0.7 ? sx - 12 - tw : sx + 12, ly = sy < 24 ? sy + 22 : sy - 12; g.fillRect(lx - 3, ly - 11, tw + 6, 15); g.globalAlpha = 1; g.fillStyle = css(COL.ink); g.textAlign = 'left'; g.fillText(lbl, lx, ly);
  }
  let drag = false;
  const fromEvent = (e: PointerEvent) => { const b = map.getBoundingClientRect(); return { rho: (((e.clientX - b.left) / b.width) * 2 * half - half) * 1000, z: (half - ((e.clientY - b.top) / b.height) * 2 * half) * 1000 }; };
  map.addEventListener('pointerdown', (e) => { drag = true; try { map.setPointerCapture(e.pointerId); } catch { /* */ } move(e); });
  map.addEventListener('pointermove', (e) => { if (drag) move(e); });
  map.addEventListener('pointerup', () => { drag = false; save(); });
  function move(e: PointerEvent) { const p = fromEvent(e); S.sr = +p.rho.toFixed(2); S.sz = +p.z.toFixed(2); drawMap(); update(); }
  const roM = observeResize(map, () => { if (base) drawMap(); else recompute(); });
  const off = onTheme(() => { COL = readColours(); recompute(); });

  function update() {
    const a = S.a / 1000, f = field(S.sr / 1000, S.sz / 1000), c = field(0, 0), mag = Math.hypot(f.Bz, f.Br);
    const zNear = zs().reduce((b, z0) => (Math.abs(z0 - S.sz / 1000) < Math.abs(b - S.sz / 1000) ? z0 : b), zs()[0]);
    const k2 = Math.abs(S.sr) > 0 ? (4 * a * Math.abs(S.sr / 1000)) / ((a + Math.abs(S.sr / 1000)) ** 2 + (S.sz / 1000 - zNear) ** 2) : 0;
    // The coils are drawn as thin loops: next to one the field grows as 1/distance, and on it there is no value to give.
    const gap = Math.hypot(Math.abs(S.sr) - S.a, S.sz - zNear * 1000), onWire = !(gap > 0.005 * S.a) || !Number.isFinite(mag);
    q('.wirenote').hidden = !onWire;
    const val = (b: number) => (onWire ? '—' : fmtB(b));
    q('.key4').innerHTML = [
      ['|B| at sensor', val(mag), '', true],
      ['B<sub>z</sub> at sensor', val(f.Bz), ''],
      ['B<sub>ρ</sub> at sensor', val(f.Br), ''],
      ['B<sub>z</sub> compared with the centre', onWire ? '—' : sig(((f.Bz - c.Bz) / c.Bz) * 100, 2), onWire ? '' : '%', true],
    ].map(ro).join('');
    q('.rest').innerHTML = [
      ['Field at the centre', fmtB(c.Bz), ''],
      ['Sensor position (ρ, z)', minus(`${S.sr.toFixed(1)}, ${S.sz.toFixed(1)}`), 'mm'],
      ['Modulus k at sensor (nearest coil)', sig(Math.sqrt(k2), 3), ''],
      ['Ampere-turns per coil', sig(S.N * S.I, 3), 'A'],
    ].map(ro).join('');
    const H = half * 1000, zz = Array.from({ length: 301 }, (_, i) => -H + (2 * H * i) / 300);
    const ax = zz.map((z) => [z, field(0, z / 1000).Bz * 1e3] as [number, number]);
    const at = zz.map((z) => [z, field(S.sr / 1000, z / 1000).Bz * 1e3] as [number, number]);
    let hi = 0, lo = 0, top = 0; for (const [, y] of ax) top = Math.max(top, Math.abs(y));
    for (const [, y] of ax.concat(at)) if (Number.isFinite(y)) { hi = Math.max(hi, Math.min(y, 4 * top)); lo = Math.min(lo, Math.max(y, -4 * top)); } // the spike beside a wire runs off the plot instead of flattening the rest
    axis.set({ xd: [-H, H], yd: [lo * 1.1, hi * 1.1], xl: 'z along the axis (mm)', yl: 'B<tspan dy="3" font-size="10">z</tspan><tspan dy="-3"> (mT)</tspan>', series: [{ pts: at, cls: 's1 dash' }, { pts: ax, cls: 's1' }], vlines: [{ x: S.sz, cls: 'sr' }], dots: onWire ? [] : [{ x: S.sz, y: f.Bz * 1e3, cls: 'dotr' }] });
    (el.querySelector('label[for="cf-s-n"]')!.closest('.c') as HTMLElement).hidden = S.cfg !== 'pair';
  }
  recompute();
  return () => { roM.disconnect(); off(); axis.destroy(); };
};

/* ---------------- Pendulum ---------------- */
const PSPEC: CtlSpec[] = [
  { key: 'th', label: 'Release angle θ<sub>0</sub>', unit: '°', min: 1, max: 179, step: 1 },
  { key: 'L', label: 'Length L', unit: 'm', min: 0.05, max: 20, log: true },
  { key: 'g', label: 'Gravity g', unit: 'm/s²', min: 1, max: 25, step: 0.01 },
];
export const mountPendulum: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { th: P.num('th', 120), L: P.num('L', 1), g: P.num('g', 9.81) };
  let t = 0, raf = 0, last = 0, T = 1, T0 = 1;
  el.innerHTML = `<div class="inst"><div class="figs">
      <div class="pair">
        <figure class="fig"><figcaption><span><b>The pendulum</b></span>${legend([['s1', 'exact'], ['sm dash', 'small-angle formula']])}</figcaption><canvas class="pen" style="width:100%;aspect-ratio:1.1;display:block" aria-label="Animated pendulum with a ghost following the small-angle formula"></canvas></figure>
        <figure class="fig" data-dock="primary"><figcaption><span><b>Angle against time</b></span>${legend([['s1', 'exact'], ['sm dash', 'small-angle formula']])}</figcaption><div style="position:relative"><svg class="chart th" role="img" aria-label="Angle against time"></svg><div class="tip"></div></div></figure>
      </div>
      <div class="timebar"><button class="play" type="button" aria-label="Play"></button><span class="small">Time</span><span class="tval"></span></div>
      <dl class="readouts key4"></dl>
    </div>
    <div class="ctl">${PSPEC.map((s) => ctlHtml(s, 'pd')).join('')}<div class="quick" role="group" aria-label="Gravity presets">${[['Earth', 9.81], ['Moon', 1.62], ['Mars', 3.71]].map(([n, v]) => `<button type="button" data-g="${v}">${n}</button>`).join('')}</div></div></div>
    <figure class="fig" style="margin-top:20px"><figcaption><span><b>Period / small-angle period</b> against release angle</span></figcaption><div style="position:relative"><svg class="chart rt" role="img" aria-label="Period ratio against amplitude"></svg><div class="tip"></div></div></figure>`;
  const q = finder(el);
  const save = () => P.set({ ...S });
  clampTo(S, PSPEC);
  PSPEC.forEach((sp) => bindCtl(el, sp, 'pd', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; S.g = +b.dataset.g!; (el.querySelector('#pd-g-n') as HTMLInputElement).value = String(S.g); (el.querySelector('#pd-g-r') as HTMLInputElement).value = String(S.g); save(); update(); });
  const thC = new Chart(q('.th'), { h: 240 });
  const rt = new Chart(q('.rt'), { h: 230, hover: (d) => { const r = ellip.pendulumPeriod(d * DEG, 1, 1) / ellip.smallAnglePeriod(1, 1); return { x: d, pts: [{ y: r, cls: 'dot1' }], rows: [`θ<sub>0</sub> = ${d.toFixed(0)}°`, `T/T<sub>0</sub> = ${r.toFixed(4)}`, `small-angle error ${((1 - 1 / r) * 100).toFixed(2)} %`] }; } }, q('.rt').nextElementSibling as HTMLElement);
  let COL = readColours();
  const pen = q<HTMLCanvasElement>('.pen');
  // exact motion from rest (DLMF 22.19.2): sin(θ/2) = k sn(ω₀t + K, k), k = sin(θ₀/2)
  const angleAt = (tt: number) => jac.pendulumAngle(S.th * DEG, Math.sqrt(S.g / S.L), tt);
  function drawPen() {
    const z = sizeCanvas(pen, pen.clientWidth / 1.1); if (!z) return;
    const { ctx: g, dpr } = z, w = pen.width / dpr, h = pen.height / dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pen.width, pen.height); g.scale(dpr, dpr);
    const px = w / 2, py = h * 0.46, R = Math.min(w, h) * 0.4;
    const bob = (a: number, ghost: boolean) => {
      const x = px + R * Math.sin(a), y = py + R * Math.cos(a);
      g.globalAlpha = ghost ? 0.45 : 1; g.setLineDash(ghost ? [4, 4] : []); g.strokeStyle = ghost ? css(COL.mute) : css(COL.ink); g.lineWidth = ghost ? 1.2 : 2;
      g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
      g.fillStyle = ghost ? css(COL.mute) : css(COL.blue); g.beginPath(); g.arc(x, y, ghost ? 9 : 12, 0, 2 * Math.PI); g.fill(); g.globalAlpha = 1;
    };
    g.strokeStyle = css(COL.rule); g.lineWidth = 1; g.beginPath(); g.arc(px, py, R, 0, 2 * Math.PI); g.stroke();
    bob(S.th * DEG * Math.cos((2 * Math.PI * t) / T0), true);
    bob(angleAt(t), false);
    g.fillStyle = css(COL.ink); g.beginPath(); g.arc(px, py, 3.5, 0, 2 * Math.PI); g.fill();
    q('.tval').textContent = `${t.toFixed(2)} s`;
  }
  const playBtn = q<HTMLButtonElement>('.play');
  const icon = (on: boolean) => { playBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${on ? '<path d="M5 3h3v12H5zM10 3h3v12h-3z" fill="currentColor"/>' : '<path d="M5 3l10 6-10 6z" fill="currentColor"/>'}</svg>`; playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play'); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; icon(false); };
  playBtn.addEventListener('click', () => {
    if (raf) return stop();
    last = performance.now(); icon(true);
    const step = (now: number) => { t += (now - last) / 1000; last = now; drawPen(); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  });
  icon(false);
  const roP = observeResize(pen, drawPen);
  const off = onTheme(() => { COL = readColours(); drawPen(); });
  const degs = Array.from({ length: 179 }, (_, i) => i + 1);
  const ratio = degs.map((d) => ellip.pendulumPeriod(d * DEG, 1, 1) / ellip.smallAnglePeriod(1, 1));
  function update() {
    T = ellip.pendulumPeriod(S.th * DEG, S.L, S.g); T0 = ellip.smallAnglePeriod(S.L, S.g);
    const tt = Array.from({ length: 1201 }, (_, i) => (4 * T * i) / 1200);
    thC.set({ xd: [0, 4 * T], yd: [-S.th * 1.1, S.th * 1.1], xl: 'time (s)', yl: 'angle (°)', series: [{ pts: tt.map((x) => [x, S.th * Math.cos((2 * Math.PI * x) / T0)] as [number, number]), cls: 'sm dash' }, { pts: tt.map((x) => [x, angleAt(x) / DEG] as [number, number]), cls: 's1' }] });
    rt.set({ xd: [0, 180], yd: [1, Math.min(4, Math.max(...ratio) * 1.02)], xl: 'release angle θ₀ (°)', yl: 'T / T₀', series: [{ pts: degs.map((d, i) => [d, ratio[i]] as [number, number]), cls: 's1' }], dots: [{ x: S.th, y: T / T0, cls: 'dotr' }], vlines: [{ x: S.th, cls: 'cross' }] });
    const lag = (4 * T - 4 * T0) / T0 * 360;
    q('.key4').innerHTML = [
      ['Period (exact)', `${sig(T, 3)} s`, '', true],
      ['Small-angle formula', `${sig(T0, 3)} s`, ''],
      ['Error of the formula', sig((1 - T0 / T) * 100, 3), '%', true],
      ['Phase lag after 4 periods', `${lag.toFixed(0)}° (${(lag / 360).toFixed(2)} cycles)`, ''],
      ['Fastest swing, at the bottom', `${sig(2 * Math.sqrt(S.g / S.L) * Math.sin((S.th * DEG) / 2), 3)} rad/s (small-angle formula ${sig(Math.sqrt(S.g / S.L) * S.th * DEG, 3)})`, ''],
    ].map(ro).join('');
    drawPen();
  }
  update();
  return () => { stop(); roP.disconnect(); off(); thC.destroy(); rt.destroy(); };
};
