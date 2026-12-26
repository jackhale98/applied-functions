/* ==========================================================================
   Plane-elasticity widgets:
     • Kirsch: a plate with a hole, coloured by stress, with the hoop stress
       round the edge and the stress along the ligament;
     • Lamé: a thick cylinder under pressure, or a hub pressed on a shaft,
       drawn in section and coloured by hoop stress.
   Numerics: src/numerics/elasticity.ts
   ========================================================================== */
import { elasticityFns as EL } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, sig, sizeCanvas, finder } from './chart';
import { observeResize } from '../app/resize';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
/** Diverging ramp: compression blue, zero pale, tension red. v in [−1, 1]. */
function ramp(v: number): [number, number, number] {
  const t = Math.max(-1, Math.min(1, v));
  const lo: [number, number, number] = [33, 102, 172], mid: [number, number, number] = [247, 247, 247], hi: [number, number, number] = [178, 24, 43];
  const [a, b, f] = t < 0 ? [mid, lo, -t] : [mid, hi, t];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
const DEG = Math.PI / 180;

/* ====================================================================== */
/* Kirsch                                                                  */
/* ====================================================================== */
const KS: Record<string, CtlSpec> = {
  sx: { key: 'sx', label: 'Remote stress σₓ (horizontal)', unit: 'MPa', min: -300, max: 300, step: 1 },
  sy: { key: 'sy', label: 'Remote stress σᵧ (vertical)', unit: 'MPa', min: -300, max: 300, step: 1 },
  dw: { key: 'dw', label: 'Hole diameter ÷ plate width (for the finite-width factor)', unit: '', min: 0, max: 0.6, step: 0.01 },
};
type KSt = { sx: number; sy: number; dw: number; show: string };
const KP: Record<string, KSt & { label: string }> = {
  bolt: { label: 'Bolt hole in a bracket pulled sideways: uniaxial tension, K<sub>t</sub> = 3', sx: 100, sy: 0, dw: 0.2, show: 'max' },
  vessel: { label: 'Nozzle hole in a pressure-vessel shell: hoop stress twice the axial', sx: 50, sy: 100, dw: 0, show: 'max' },
  equi: { label: 'Equal tension both ways (a hole in a pressurised sphere): K<sub>t</sub> = 2', sx: 100, sy: 100, dw: 0, show: 'max' },
  shear: { label: 'Pure shear (a hole in a twisted tube): ±σ, peaks 4σ', sx: 100, sy: -100, dw: 0, show: 'max' },
};
export const mountKirsch: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = KP.bolt;
  const S: KSt = { sx: P.num('sx', d0.sx), sy: P.num('sy', d0.sy), dw: P.num('dw', d0.dw), show: P.str('show', d0.show) === 'vm' ? 'vm' : 'max' };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The plate</b> · <span class="what"></span>, red tension, blue compression; arrows show the remote load</span></figcaption><canvas class="kmap" style="width:100%;max-width:520px;aspect-ratio:1;display:block" aria-label="Stress around a hole in a plate"></canvas></figure>
      <dl class="readouts key4" style="margin-top:14px"></dl>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Round the edge of the hole</b> · hoop stress against angle from σₓ</span>${legend([['s1', 'σ<sub>θθ</sub> at r = a'], ['sm dash', 'remote σₓ and σᵧ']])}</figcaption><div style="position:relative"><svg class="chart kedge" role="img" aria-label="Hoop stress at the edge of the hole against angle"></svg><div class="tip"></div></div></figure>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Along the ligament</b> · <span class="ligw"></span></span><span class="liglg"></span></figcaption><div style="position:relative"><svg class="chart klig" role="img" aria-label="Stress along the ligament beside the hole"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(KP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${Object.values(KS).map((s) => ctlHtml(s, 'kh')).join('')}
      <div class="c"><label for="kh-show"><span>Colour by</span></label><select id="kh-show"><option value="max">largest principal stress</option><option value="vm">von Mises stress</option></select></div>
      <p class="note">Linear elastic, plane stress, a small hole far from other features (Kirsch). The finite-width factor is Heywood's fit, for uniaxial tension.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const shSel = q<HTMLSelectElement>('#kh-show'); shSel.value = S.show;
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(KS));
  const syncs = Object.values(KS).map((sp) => bindCtl(el, sp, 'kh', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  shSel.addEventListener('change', () => { S.show = shSel.value; save(); update(); });
  const setAll = (o: KSt) => { Object.assign(S, o); syncs.forEach((f) => f()); shSel.value = S.show; save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = KP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const ce = new Chart(q('.kedge'), { h: 200, hover: (t) => { const v = EL.kirsch(S.sx, S.sy, 1, 1, t * DEG).tt; return { x: t, pts: [{ y: v, cls: 'dot1' }], rows: [`θ = ${sig(t, 3)}°`, `σ<sub>θθ</sub> ${sig(v, 4)} MPa`] }; } }, q('.kedge').nextElementSibling as HTMLElement);
  const cl = new Chart(q('.klig'), { h: 190 }, q('.klig').nextElementSibling as HTMLElement);
  const cv = q<HTMLCanvasElement>('.kmap');
  const field = (x: number, y: number) => {
    const r = Math.hypot(x, y), th = Math.atan2(y, x), c = EL.toCartesian(EL.kirsch(S.sx, S.sy, 1, r, th), th);
    const m = (c.xx + c.yy) / 2, R = Math.hypot((c.xx - c.yy) / 2, c.xy);
    return S.show === 'vm' ? Math.sqrt(c.xx * c.xx - c.xx * c.yy + c.yy * c.yy + 3 * c.xy * c.xy) : Math.abs(m + R) >= Math.abs(m - R) ? m + R : m - R;
  };
  function drawMap() {
    const z = sizeCanvas(cv); if (!z) return;
    const { ctx: g, dpr } = z, W = cv.width, H = cv.height, span = 4.2; // ±4.2 hole radii
    const scale = Math.max(1e-9, Math.abs(EL.edgePeak(S.sx, S.sy).max), Math.abs(EL.edgePeak(S.sx, S.sy).min));
    const img = g.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = -span + (2 * span * (i + 0.5)) / W, y = span - (2 * span * (j + 0.5)) / H, k = 4 * (j * W + i);
      if (x * x + y * y < 1) { img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = 0; continue; }
      const [r, gg, b] = ramp(field(x, y) / scale);
      img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = W / dpr, h = H / dpr, px = w / (2 * span);
    g.strokeStyle = '#222'; g.lineWidth = 1.5; g.beginPath(); g.arc(w / 2, h / 2, px, 0, 2 * Math.PI); g.stroke();
    // load arrows on the edges, length by stress
    const arrow = (x0: number, y0: number, dx: number, dy: number) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + dx, y0 + dy); g.stroke(); const a = Math.atan2(dy, dx); g.beginPath(); g.moveTo(x0 + dx, y0 + dy); g.lineTo(x0 + dx - 7 * Math.cos(a - 0.5), y0 + dy - 7 * Math.sin(a - 0.5)); g.lineTo(x0 + dx - 7 * Math.cos(a + 0.5), y0 + dy - 7 * Math.sin(a + 0.5)); g.closePath(); g.fill(); };
    g.fillStyle = g.strokeStyle = '#222'; g.lineWidth = 2;
    const L = (s: number) => (26 * s) / Math.max(Math.abs(S.sx), Math.abs(S.sy), 1e-9);
    for (const f of [0.3, 0.5, 0.7]) {
      if (Math.abs(S.sx) > 1e-9) { const l = L(S.sx); arrow(l > 0 ? w - 30 : w - 4, h * f, l > 0 ? l : l, 0); arrow(l > 0 ? 30 : 4, h * f, -l, 0); }
      if (Math.abs(S.sy) > 1e-9) { const l = L(S.sy); arrow(w * f, l > 0 ? 30 : 4, 0, -l); arrow(w * f, l > 0 ? h - 30 : h - 4, 0, l); }
    }
  }
  function update() {
    q('.what').textContent = S.show === 'vm' ? 'coloured by von Mises stress' : 'coloured by the largest principal stress';
    const ths = Array.from({ length: 361 }, (_, i) => i);
    const edge = ths.map((t) => [t, EL.kirsch(S.sx, S.sy, 1, 1, t * DEG).tt] as [number, number]);
    const pk = EL.edgePeak(S.sx, S.sy), lim = Math.max(Math.abs(pk.max), Math.abs(pk.min), Math.abs(S.sx), Math.abs(S.sy), 1) * 1.15;
    ce.set({ xd: [0, 360], yd: [-lim, lim], xl: 'angle θ from σₓ (°)', yl: 'MPa', series: [{ pts: [[0, S.sx], [360, S.sx]], cls: 'sm dash' }, { pts: [[0, S.sy], [360, S.sy]], cls: 'sm dash' }, { pts: edge, cls: 's1' }] });
    const rs = Array.from({ length: 200 }, (_, i) => 1 + (4 * i) / 199);
    // the net section through the larger of the two edge peaks: across σₓ (along y) or across σᵧ (along x)
    const alongX = Math.abs(3 * S.sy - S.sx) > Math.abs(3 * S.sx - S.sy) + 1e-9, sR = alongX ? S.sy : S.sx, th = alongX ? 0 : Math.PI / 2, nm = alongX ? 'σᵧ' : 'σₓ';
    q('.ligw').innerHTML = `stress across the section through the hole (perpendicular to ${nm})`; q('.liglg').innerHTML = legend([['s1', `${nm} along ${alongX ? 'x' : 'y'}`], ['sm dash', `remote ${nm}`]]);
    const lig = rs.map((r) => { const c = EL.toCartesian(EL.kirsch(S.sx, S.sy, 1, r, th), th); return [r, alongX ? c.yy : c.xx] as [number, number]; });
    const ly = Math.max(...lig.map((p) => Math.abs(p[1])), Math.abs(sR), 1) * 1.15;
    cl.set({ xd: [1, 5], yd: [Math.min(0, ...lig.map((p) => p[1])) * 1.15, ly], xl: 'distance from the centre ÷ hole radius', yl: `${nm} (MPa)`, series: [{ pts: [[1, sR], [5, sR]], cls: 'sm dash' }, { pts: lig, cls: 's1' }] });
    const ref = Math.max(Math.abs(S.sx), Math.abs(S.sy));
    // the peak is the extreme of larger size, tension or compression; the other extreme lies a quarter turn away
    const comp = Math.abs(pk.min) > Math.abs(pk.max), big = comp ? pk.min : pk.max, small = comp ? pk.max : pk.min, thBig = comp ? Math.PI / 2 - pk.thMax : pk.thMax, uniform = Math.abs(pk.max - pk.min) < 1e-9 * Math.max(1, ref);
    const hw = EL.heywood(S.dw);
    q('.key4').innerHTML = roHtml([
      ['Peak stress at the hole edge', `${sig(big, 4)}<small> MPa ${uniform ? 'all the way round' : `at ${sig(thBig / DEG, 3)}° from σₓ`}</small>`, true],
      ['K<sub>t</sub> (peak ÷ largest remote stress)', ref > 0 ? `${sig(Math.max(Math.abs(pk.max), Math.abs(pk.min)) / ref, 4)}` : '—', true],
      ['Other extreme on the edge', uniform ? 'none: the stress is uniform' : `${sig(small, 4)} MPa at ${sig(90 - thBig / DEG, 3)}°`],
      ['K<sub>t</sub> with finite width, d/W = ' + sig(S.dw, 2), S.dw === 0 ? 'infinite plate' : S.sy === 0 ? `${sig(hw.gross, 4)}<small>on the gross stress, ${sig(hw.net, 4)} on the net section</small>` : '— <small>(the fit is only for tension along x alone)</small>'],
    ]);
    drawMap();
  }
  const ro = observeResize(cv, drawMap);
  update();
  return () => { ce.destroy(); cl.destroy(); ro.disconnect(); };
};

/* ====================================================================== */
/* Lamé: thick cylinder and press fit                                      */
/* ====================================================================== */
const LS: Record<string, CtlSpec> = {
  a: { key: 'a', label: 'Bore diameter', unit: 'mm', min: 0.5, max: 400, step: 0.5 },
  b: { key: 'b', label: 'Outside diameter', unit: 'mm', min: 1, max: 800, step: 0.5 },
  p: { key: 'p', label: 'Internal pressure', unit: 'MPa', min: 0, max: 1000, step: 0.5 },
  ri: { key: 'ri', label: 'Shaft bore diameter (0 = solid)', unit: 'mm', min: 0, max: 300, step: 0.5 },
  R: { key: 'R', label: 'Shaft (fit) diameter', unit: 'mm', min: 2, max: 400, step: 0.5 },
  ro: { key: 'ro', label: 'Hub outside diameter', unit: 'mm', min: 3, max: 800, step: 0.5 },
  di: { key: 'di', label: 'Diametral interference', unit: 'µm', min: 0, max: 300, step: 1 },
  L: { key: 'L', label: 'Fit length', unit: 'mm', min: 1, max: 400, step: 1 },
};
type LSt = { mode: string; a: number; b: number; p: number; ri: number; R: number; ro: number; di: number; L: number; mu: number };
const LP: Record<string, LSt & { label: string }> = {
  hyd: { label: 'Hydraulic cylinder: 50 mm bore, 70 mm outside, 21 MPa', mode: 'cyl', a: 50, b: 70, p: 21, ri: 0, R: 40, ro: 80, di: 30, L: 40, mu: 0.15 },
  gun: { label: 'High-pressure tube: 20 mm bore, 60 mm outside, 400 MPa', mode: 'cyl', a: 20, b: 60, p: 400, ri: 0, R: 40, ro: 80, di: 30, L: 40, mu: 0.15 },
  gear: { label: 'Gear hub pressed on a 40 mm steel shaft: 80 mm hub, 30 µm interference', mode: 'fit', a: 50, b: 70, p: 21, ri: 0, R: 40, ro: 80, di: 30, L: 40, mu: 0.15 },
  hollow: { label: 'Same hub on a hollow shaft (20 mm bore)', mode: 'fit', a: 50, b: 70, p: 21, ri: 20, R: 40, ro: 80, di: 30, L: 40, mu: 0.15 },
};
export const mountLame: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = LP.gear;
  const S: LSt = { mode: P.str('mode', d0.mode) === 'cyl' ? 'cyl' : 'fit', a: P.num('a', d0.a), b: P.num('b', d0.b), p: P.num('p', d0.p), ri: P.num('ri', d0.ri), R: P.num('R', d0.R), ro: P.num('ro', d0.ro), di: P.num('di', d0.di), L: P.num('L', d0.L), mu: P.num('mu', d0.mu) };
  const E = 207e3, NU = 0.3; // MPa
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The section</b> · coloured by hoop (circumferential) stress, red tension, blue compression</span></figcaption><canvas class="lmap" style="width:100%;max-width:420px;aspect-ratio:1;display:block" aria-label="Cross-section coloured by hoop stress"></canvas></figure>
      <p class="warn lmw" hidden></p>
      <dl class="readouts key4" style="margin-top:14px"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Through the wall</b></span><span class="lmlg"></span></figcaption><div style="position:relative"><svg class="chart lch" role="img" aria-label="Hoop and radial stress through the wall"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(LP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="lm-mode"><span>Case</span></label><select id="lm-mode"><option value="cyl">Thick cylinder under internal pressure</option><option value="fit">Hub pressed onto a shaft</option></select></div>
      <div class="m-cyl">${['a', 'b', 'p'].map((k) => ctlHtml(LS[k], 'lm')).join('')}</div>
      <div class="m-fit">${['R', 'ro', 'ri', 'di', 'L'].map((k) => ctlHtml(LS[k], 'lm')).join('')}</div>
      <p class="note">Steel throughout (E = 207 GPa, ν = 0.3), elastic, open ends (no axial stress), friction coefficient 0.15 for the torque estimate.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const mSel = q<HTMLSelectElement>('#lm-mode'); mSel.value = S.mode;
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(LS));
  const syncs = Object.values(LS).map((sp) => bindCtl(el, sp, 'lm', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  mSel.addEventListener('change', () => { S.mode = mSel.value; save(); update(); });
  const setAll = (o: LSt) => { Object.assign(S, o); syncs.forEach((f) => f()); mSel.value = S.mode; save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = LP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const ch = new Chart(q('.lch'), { h: 220 }, q('.lch').nextElementSibling as HTMLElement);
  const cv = q<HTMLCanvasElement>('.lmap');
  let rings: { r0: number; r1: number; st: (r: number) => number }[] = [], rMax = 1, scale = 1;
  function drawMap() {
    const z = sizeCanvas(cv); if (!z) return;
    const { ctx: g, dpr } = z, W = cv.width, H = cv.height;
    const img = g.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = ((i + 0.5) / W - 0.5) * 2.2 * rMax, y = ((j + 0.5) / H - 0.5) * 2.2 * rMax, r = Math.hypot(x, y), k = 4 * (j * W + i);
      const ring = rings.find((R) => r >= R.r0 && r <= R.r1);
      if (!ring) { img.data[k + 3] = 0; continue; }
      const [rr, gg, bb] = ramp(ring.st(Math.max(r, 1e-9)) / scale);
      img.data[k] = rr; img.data[k + 1] = gg; img.data[k + 2] = bb; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = W / dpr, px = w / (2.2 * rMax);
    g.strokeStyle = '#222'; g.lineWidth = 1.2;
    for (const R of rings) for (const rr of [R.r0, R.r1]) if (rr > 0) { g.beginPath(); g.arc(w / 2, w / 2, rr * px, 0, 2 * Math.PI); g.stroke(); }
  }
  function update() {
    (q('.m-cyl') as HTMLElement).hidden = S.mode !== 'cyl';
    (q('.m-fit') as HTMLElement).hidden = S.mode === 'cyl';
    q('.lmlg').innerHTML = legend([['s1', 'hoop σ<sub>θ</sub>'], ['sr', 'radial σ<sub>r</sub>'], ...(S.mode === 'cyl' ? [['sm dash', 'thin-wall estimate pr/t']] : [])] as [string, string][]);
    const bad = S.mode === 'cyl' ? (S.b <= S.a ? 'The outside diameter must be larger than the bore.' : '')
      : S.ro <= S.R ? 'The hub must be larger than the shaft it is pressed on.' : S.ri >= S.R ? 'The shaft’s bore must be smaller than the shaft.' : '';
    q('.lmw').hidden = !bad; q('.lmw').textContent = bad;
    if (bad) {
      rings = []; drawMap(); ch.set({ xd: [0, 1], yd: [0, 1], xl: 'radius', series: [] });
      q('.key4').innerHTML = ''; q('.rest').innerHTML = '';
      return;
    }
    if (S.mode === 'cyl') {
      const a = S.a / 2, b = S.b / 2, L = EL.lame(a, b, S.p, 0), t = b - a;
      const rs = Array.from({ length: 200 }, (_, i) => a + ((b - a) * i) / 199);
      ch.set({ xd: [a, b], yd: [Math.min(-S.p, 0) * 1.1, Math.max(L.st(a), 1) * 1.15], xl: 'radius (mm)', yl: 'MPa', series: [{ pts: [[a, (S.p * a) / t], [b, (S.p * a) / t]], cls: 'sm dash' }, { pts: rs.map((r) => [r, L.sr(r)] as [number, number]), cls: 'sr' }, { pts: rs.map((r) => [r, L.st(r)] as [number, number]), cls: 's1' }] });
      rings = [{ r0: a, r1: b, st: L.st }]; rMax = b; scale = Math.max(Math.abs(L.st(a)), 1e-9);
      q('.key4').innerHTML = roHtml([
        ['Peak hoop stress (at the bore)', `${sig(L.st(a), 4)}<small> MPa</small>`, true],
        ['Thin-wall estimate p·r/t', `${sig((S.p * a) / t, 4)}<small> MPa (${S.p > 0 ? `${sig((100 * (L.st(a) - (S.p * a) / t)) / L.st(a), 3)} % low` : 'no pressure'})</small>`, true],
        ['Hoop stress at the outside', `${sig(L.st(b), 4)} MPa`],
        ['Bore grows by', `${sig(2 * EL.lameU(L, a, E, NU) * 1000, 3)} µm in diameter`],
      ]);
      q('.rest').innerHTML = roHtml([['Wall ratio b/a', sig(b / a, 4)], ['Largest shear stress (Tresca), at the bore', `${sig((L.st(a) - L.sr(a)) / 2, 4)} MPa`]]);
    } else {
      const R = S.R / 2, ro = S.ro / 2, ri = S.ri / 2, d = (S.di / 2) * 1e-3;
      const f = EL.pressFit(R, ro, ri, d, E, NU, E, NU, S.L, S.mu);
      const rsS = Array.from({ length: 100 }, (_, i) => Math.max(ri, 1e-6) + ((R - Math.max(ri, 1e-6)) * i) / 99), rsH = Array.from({ length: 100 }, (_, i) => R + ((ro - R) * i) / 99);
      const bore = ri > 0 ? f.shaft.st(ri) : f.shaft.st(R); // a hollow shaft is squeezed hardest at its own bore
      const lim = Math.max(Math.abs(f.hub.st(R)), Math.abs(f.shaft.st(R)), Math.abs(bore), f.p, 1) * 1.15;
      ch.set({ xd: [Math.max(ri, 0), ro], yd: [-lim, lim], xl: 'radius (mm)', yl: 'MPa', series: [{ pts: rsS.map((r) => [r, f.shaft.st(r)] as [number, number]), cls: 's1' }, { pts: rsH.map((r) => [r, f.hub.st(r)] as [number, number]), cls: 's1' }, { pts: rsS.map((r) => [r, f.shaft.sr(r)] as [number, number]), cls: 'sr' }, { pts: rsH.map((r) => [r, f.hub.sr(r)] as [number, number]), cls: 'sr' }], vlines: [{ x: R, cls: 'cross', label: 'fit' }] });
      rings = [{ r0: ri, r1: R, st: f.shaft.st }, { r0: R, r1: ro, st: f.hub.st }]; rMax = ro; scale = lim / 1.15;
      q('.key4').innerHTML = roHtml([
        ['Contact pressure', `${sig(f.p, 4)}<small> MPa</small>`, true],
        ['Torque it can carry (μ = 0.15)', `${sig(f.torque / 1000, 4)}<small> N·m</small>`, true],
        ['Hoop stress at the hub bore', `${sig(f.hubBore, 4)} MPa (tension)`],
        ['Hoop stress at the shaft surface', `${sig(f.shaftSurface, 4)} MPa`],
        ...(ri > 0 ? [['Hoop stress at the shaft’s bore', `${sig(bore, 4)} MPa`]] : []),
      ]);
      q('.rest').innerHTML = roHtml([['Radial interference', `${sig(d * 1000, 3)} µm`], ['Hub bore equivalent stress: Tresca σ<sub>θ</sub> − σ<sub>r</sub> / von Mises', `${sig(f.hubBore + f.p, 4)} / ${sig(Math.sqrt(f.hubBore ** 2 + f.p ** 2 + f.hubBore * f.p), 4)} MPa`], ['Axial force to press it on (same μ)', `${sig((2 * Math.PI * S.mu * f.p * R * S.L) / 1000, 4)} kN`]]);
    }
    drawMap();
  }
  const ro2 = observeResize(cv, drawMap);
  update();
  return () => { ch.destroy(); ro2.disconnect(); };
};
