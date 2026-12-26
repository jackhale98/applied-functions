/* ==========================================================================
   Hertz contact widget: two curved bodies pressed together. Contact
   ellipse (or strip), pressure, approach, and the stresses below the
   surface, with sections through the contact drawn to scale.
   Numerics: src/numerics/hertz.ts
   ========================================================================== */
import { hertzFns as HZ } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, sig, finder } from './chart';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--ink)', size = 14) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="var(--sans)">${s}</text>`;

const MAT: Record<string, { label: string; E: number; nu: number }> = {
  steel: { label: 'Bearing steel (208 GPa, ν 0.30)', E: 208e9, nu: 0.3 },
  si3n4: { label: 'Silicon nitride ceramic (310 GPa, ν 0.26)', E: 310e9, nu: 0.26 },
  ti: { label: 'Titanium alloy Ti-6Al-4V (114 GPa, ν 0.34)', E: 114e9, nu: 0.34 },
  al: { label: 'Aluminium alloy (70 GPa, ν 0.33)', E: 70e9, nu: 0.33 },
  glass: { label: 'Soda-lime glass (70 GPa, ν 0.22)', E: 70e9, nu: 0.22 },
};
type Shape = 'convex' | 'flat' | 'concave';
const RS = (key: string, label: string): CtlSpec => ({ key, label, unit: 'mm', min: 0.1, max: 10000, log: true });
const CS: Record<string, CtlSpec> = {
  r1x: RS('r1x', 'Radius along the rolling direction'), r1y: RS('r1y', 'Radius across it'),
  r2x: RS('r2x', 'Radius along the rolling direction'), r2y: RS('r2y', 'Radius across it'),
  P: { key: 'P', label: 'Load', unit: 'N', min: 0.1, max: 1e6, log: true },
  w: { key: 'w', label: 'Load per unit length', unit: 'N/mm', min: 0.1, max: 1e5, log: true },
};
type St = { kind: 'point' | 'line'; s1x: Shape; s1y: Shape; s2x: Shape; s2y: Shape; r1x: number; r1y: number; r2x: number; r2y: number; m1: string; m2: string; P: number; w: number };
const PRESETS: Record<string, St & { label: string }> = {
  bearing: { label: 'Ball bearing 6205: 7.94 mm ball on the inner race (groove 52 % of the ball diameter), 2.8 kN on the most loaded ball', kind: 'point', s1x: 'convex', s1y: 'convex', s2x: 'convex', s2y: 'concave', r1x: 3.969, r1y: 3.969, r2x: 15.28, r2y: 4.128, m1: 'steel', m2: 'steel', P: 2800, w: 100 },
  rail: { label: 'Wheel on rail: 920 mm wheel, rail head crowned to 300 mm, 110 kN wheel load', kind: 'point', s1x: 'convex', s1y: 'flat', s2x: 'flat', s2y: 'convex', r1x: 460, r1y: 1000, r2x: 1000, r2y: 300, m1: 'steel', m2: 'steel', P: 110000, w: 100 },
  ball: { label: 'Steel ball, 10 mm diameter, pressed on a flat plate with 1 kN', kind: 'point', s1x: 'convex', s1y: 'convex', s2x: 'flat', s2y: 'flat', r1x: 5, r1y: 5, r2x: 1000, r2y: 1000, m1: 'steel', m2: 'steel', P: 1000, w: 100 },
  gear: { label: 'Spur gear teeth at the pitch point (line contact): radii of curvature 10.26 and 20.52 mm, 118 N per mm of face width', kind: 'line', s1x: 'convex', s1y: 'convex', s2x: 'convex', s2y: 'convex', r1x: 10.26, r1y: 10.26, r2x: 20.52, r2y: 20.52, m1: 'steel', m2: 'steel', P: 1000, w: 118.2 },
};
const SIGN: Record<Shape, number> = { convex: 1, flat: 0, concave: -1 };

export const mountHertz: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.bearing;
  const shp = (k: string, d: Shape): Shape => { const v = P.str(k, d); return v === 'flat' || v === 'concave' || v === 'convex' ? v : d; };
  const S: St = { kind: P.str('kind', d0.kind) === 'line' ? 'line' : 'point', s1x: shp('s1x', d0.s1x), s1y: shp('s1y', d0.s1y), s2x: shp('s2x', d0.s2x), s2y: shp('s2y', d0.s2y), r1x: P.num('r1x', d0.r1x), r1y: P.num('r1y', d0.r1y), r2x: P.num('r2x', d0.r2x), r2y: P.num('r2y', d0.r2y), m1: MAT[P.str('m1', d0.m1)] ? P.str('m1', d0.m1) : 'steel', m2: MAT[P.str('m2', d0.m2)] ? P.str('m2', d0.m2) : 'steel', P: P.num('P', d0.P), w: P.num('w', d0.w) };
  const shapeSel = (id: string, lineMode = false) => `<select id="hz-${id}" aria-label="Surface shape" class="shp">${(lineMode ? ['convex', 'flat', 'concave'] : ['convex', 'flat', 'concave']).map((v) => `<option value="${v}">${v}</option>`).join('')}</select>`;
  const matSel = (id: string) => `<select id="hz-${id}">${Object.entries(MAT).map(([k, m]) => `<option value="${k}">${m.label}</option>`).join('')}</select>`;
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The contact, to scale</b> · sections through the two bodies and the footprint seen from above, shaded by pressure</span></figcaption><div class="scene"></div></figure>
      <dl class="readouts key4" style="margin-top:14px"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Stresses below the centre</b> of the contact</span>${legend([['s1', 'largest shear (Tresca)'], ['sr', 'von Mises'], ['sm', 'σ<sub>z</sub> (compressive)'], ['s2', 'σ<sub>x</sub>'], ['sm dash', 'σ<sub>y</sub>']])}</figcaption><div style="position:relative"><svg class="chart hzs" role="img" aria-label="Stress against depth below the centre of the contact"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="hz-kind"><span>Contact</span></label><select id="hz-kind"><option value="point">Point contact (ball, wheel)</option><option value="line">Line contact (gear teeth, rollers)</option></select></div>
      <fieldset class="hzb"><legend>Body 1</legend>
        <div class="pt"><div class="row2">${shapeSel('s1x')}${ctlHtml(CS.r1x, 'hz')}</div><div class="row2">${shapeSel('s1y')}${ctlHtml(CS.r1y, 'hz')}</div></div>
        <div class="ln"><div class="row2">${ctlHtml({ ...CS.r1x, label: 'Radius' }, 'hzl')}</div></div>
        <div class="c"><label for="hz-m1"><span>Material</span></label>${matSel('m1')}</div></fieldset>
      <fieldset class="hzb"><legend>Body 2</legend>
        <div class="pt"><div class="row2">${shapeSel('s2x')}${ctlHtml(CS.r2x, 'hz')}</div><div class="row2">${shapeSel('s2y')}${ctlHtml(CS.r2y, 'hz')}</div></div>
        <div class="ln"><div class="row2"><select id="hz-s2l" aria-label="Surface shape">${['convex', 'flat', 'concave'].map((v) => `<option value="${v}">${v}</option>`).join('')}</select>${ctlHtml({ ...CS.r2x, label: 'Radius' }, 'hzl')}</div></div>
        <div class="c"><label for="hz-m2"><span>Material</span></label>${matSel('m2')}</div></fieldset>
      <div class="pt">${ctlHtml(CS.P, 'hz')}</div><div class="ln">${ctlHtml(CS.w, 'hz')}</div>
      <p class="note">Elastic, frictionless, smooth surfaces; the contact small compared with the radii and the bodies (Hertz's assumptions). Concave radii must be larger than the convex ones that fit into them.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const sel = (id: string) => q<HTMLSelectElement>(`#hz-${id}`);
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(CS));
  const syncs = [
    ...['r1x', 'r1y', 'r2x', 'r2y', 'P', 'w'].map((k) => bindCtl(el, CS[k], 'hz', () => (S as unknown as Record<string, number>)[k], (v) => { (S as unknown as Record<string, number>)[k] = v; save(); update(); })),
    bindCtl(el, { ...CS.r1x, label: 'Radius' }, 'hzl', () => S.r1x, (v) => { S.r1x = v; save(); update(); }),
    bindCtl(el, { ...CS.r2x, label: 'Radius' }, 'hzl', () => S.r2x, (v) => { S.r2x = v; save(); update(); }),
  ];
  const selSync = () => { sel('kind').value = S.kind; (['s1x', 's1y', 's2x', 's2y'] as const).forEach((k) => (sel(k).value = S[k])); sel('s2l').value = S.s2x; sel('m1').value = S.m1; sel('m2').value = S.m2; };
  (['s1x', 's1y', 's2x', 's2y'] as const).forEach((k) => sel(k).addEventListener('change', () => { S[k] = sel(k).value as Shape; save(); update(); }));
  sel('s2l').addEventListener('change', () => { S.s2x = sel('s2l').value as Shape; save(); update(); });
  sel('kind').addEventListener('change', () => { S.kind = sel('kind').value as St['kind']; syncs.forEach((f) => f()); selSync(); save(); update(); });
  sel('m1').addEventListener('change', () => { S.m1 = sel('m1').value; save(); update(); });
  sel('m2').addEventListener('change', () => { S.m2 = sel('m2').value; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); syncs.forEach((f) => f()); selSync(); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  selSync();
  const ch = new Chart(q('.hzs'), { h: 240 }, q('.hzs').nextElementSibling as HTMLElement);

  const radius = (s: Shape, r: number) => (s === 'flat' ? Infinity : SIGN[s] * r * 1e-3);
  function update() {
    el.querySelectorAll<HTMLElement>('.pt').forEach((e) => (e.hidden = S.kind !== 'point'));
    el.querySelectorAll<HTMLElement>('.ln').forEach((e) => (e.hidden = S.kind !== 'line'));
    (['r1x', 'r1y', 'r2x', 'r2y'] as const).forEach((k) => { const s = S[('s' + k.slice(1)) as 's1x']; (q(`#hz-${k}-n`).closest('.c') as HTMLElement).style.visibility = s === 'flat' ? 'hidden' : ''; });
    (q('#hzl-r2x-n').closest('.c') as HTMLElement).style.visibility = S.s2x === 'flat' ? 'hidden' : '';
    const M1 = MAT[S.m1], M2 = MAT[S.m2];
    if (S.kind === 'line') return updateLine(M1, M2);
    const b1 = { Rx: radius(S.s1x, S.r1x), Ry: radius(S.s1y, S.r1y), E: M1.E, nu: M1.nu }, b2 = { Rx: radius(S.s2x, S.r2x), Ry: radius(S.s2y, S.r2y), E: M2.E, nu: M2.nu };
    const kx = (R: number) => (Number.isFinite(R) ? 1 / R : 0);
    const Ax = 0.5 * (kx(b1.Rx) + kx(b2.Rx)), Ay = 0.5 * (kx(b1.Ry) + kx(b2.Ry));
    if (!(Ax > 0 && Ay > 0)) return invalid(Ax <= 0 && Ay <= 0 ? 'The surfaces do not close on each other in either direction: no single point of contact.' : `The surfaces do not close on each other ${Ax <= 0 ? 'along' : 'across'} the rolling direction (a concave radius is smaller than the convex one inside it, or both are flat). Use line contact for parallel cylinders.`);
    const c = HZ.pointContact(b1, b2, S.P);
    const circ = Math.abs(c.kp - 1) < 1e-9;
    // the long axis a lies along the direction with the smaller curvature sum
    const longX = Ax <= Ay, ax = longX ? c.a : c.b, ay = longX ? c.b : c.a;
    const { st, mx, where } = worse(M1, M2, (nu) => (z) => (circ ? HZ.axisStressCircle(c.a, c.p0, nu, z) : HZ.axisStressEllipse(c.a, c.b, c.p0, nu, z, 64)), c.b);
    const small = Math.min(...[b1.Rx, b1.Ry, b2.Rx, b2.Ry].map(Math.abs)), big = c.a > 0.5 * small; // Hertz needs a contact small beside every radius; rolling bearings run up to nearly half the ball radius along the groove
    stressChart(st, c.b * 3, c.p0, mx);
    q('.scene').innerHTML = scene(b1, b2, ax, ay, c.delta, false);
    // the ISO 76 figure applies to a steel ball in a steel raceway groove (other than self-aligning bearings)
    const both = S.m1 === 'steel' && S.m2 === 'steel' && S.s1x === 'convex' && S.s1y === 'convex' && Math.abs(S.r1x - S.r1y) < 1e-9 * S.r1x && (S.s2x === 'concave' || S.s2y === 'concave');
    q('.key4').innerHTML = roHtml([
      ['Peak contact pressure p₀', `${sig(c.p0 / 1e6, 4)}<small> MPa</small>`, true],
      ['Contact ellipse', `${sig(2 * c.a * 1e3, 3)} × ${sig(2 * c.b * 1e3, 3)}<small> mm${circ ? '' : `, long axis ${longX ? 'along' : 'across'} the rolling direction`}</small>${big ? `<small style="color:var(--red)"> Too large for Hertz's theory: it needs a contact much smaller than the radii (here ${sig(small * 1e3, 3)} mm)</small>` : ''}`, true],
      ['Largest shear stress', `${sig(mx.tau / 1e6, 3)}<small> MPa at ${sig(mx.zTau * 1e3, 3)} mm deep${where}</small>`],
      [both ? 'Against ISO 76 static rating stress for ball bearings (4200 MPa)' : 'Area of contact', both ? `${sig((100 * c.p0) / 4.2e9, 3)} %` : `${sig(c.area * 1e6, 3)} mm²`],
    ]);
    q('.rest').innerHTML = roHtml([
      ['Mean pressure P/(πab)', `${sig(c.pm / 1e6, 4)} MPa (⅔ of p₀)`],
      ['Ellipse aspect b/a', `${sig(c.kp, 4)}${circ ? ' (circle)' : ''}`],
      ['Approach of the two bodies δ', `${sig(c.delta * 1e6, 3)} µm`],
      ['Largest von Mises stress', `${sig(mx.vm / 1e6, 3)} MPa at ${sig(mx.zVm * 1e3, 3)} mm deep (${sig(mx.vm / c.p0, 3)} p₀)`],
      ['Contact modulus E*', `${sig(c.Estar / 1e9, 4)} GPa`],
      ['Curvature sums A, B', `${sig(c.A, 4)}, ${sig(c.B, 4)} 1/m`],
      ['Area of contact', `${sig(c.area * 1e6, 3)} mm²`],
    ]);
  }
  /** The two bodies feel the same pressure, but the stresses below it depend on Poisson's ratio: show the body with the larger shear. */
  function worse(M1: { nu: number }, M2: { nu: number }, stOf: (nu: number) => (z: number) => HZ.AxisStress, b: number) {
    const [A, B] = [M1, M2].map((m) => { const st = stOf(m.nu); return { st, mx: HZ.maxBelow(st, b) }; });
    if (M1.nu === M2.nu) return { ...A, where: '' };
    return A.mx.tau >= B.mx.tau ? { ...A, where: ', in body 1' } : { ...B, where: ', in body 2' };
  }
  function updateLine(M1: { E: number; nu: number }, M2: { E: number; nu: number }) {
    const R1 = S.r1x * 1e-3, R2 = radius(S.s2x, S.r2x);
    const k = 1 / R1 + (Number.isFinite(R2) ? 1 / R2 : 0);
    if (!(k > 0)) return invalid('The cylinders do not close on each other: a concave radius must be larger than the convex cylinder inside it.');
    const c = HZ.lineContact(R1, R2, M1.E, M1.nu, M2.E, M2.nu, S.w * 1e3);
    const { st, mx, where } = worse(M1, M2, (nu) => (z) => HZ.axisStressLine(c.b, c.p0, nu, z), c.b), small = Math.min(R1, Math.abs(R2)), big = c.b > 0.5 * small;
    stressChart(st, c.b * 3, c.p0, mx);
    q('.scene').innerHTML = scene({ Rx: Infinity, Ry: R1 }, { Rx: Infinity, Ry: R2 }, NaN, c.b, NaN, true);
    q('.key4').innerHTML = roHtml([
      ['Peak contact pressure p₀', `${sig(c.p0 / 1e6, 4)}<small> MPa</small>`, true],
      ['Contact band width 2b', `${sig(2 * c.b * 1e3, 3)}<small> mm</small>${big ? `<small style="color:var(--red)"> Too large for Hertz's theory: it needs a contact much smaller than the radii (here ${sig(small * 1e3, 3)} mm)</small>` : ''}`, true],
      ['Largest shear stress', `${sig(mx.tau / 1e6, 3)}<small> MPa at ${sig(mx.zTau * 1e3, 3)} mm deep${where}</small>`],
      ['Largest von Mises stress', `${sig(mx.vm / 1e6, 3)}<small> MPa (${sig(mx.vm / c.p0, 3)} p₀)</small>`],
    ]);
    q('.rest').innerHTML = roHtml([
      ['Relative radius R', `${sig(c.R * 1e3, 4)} mm`],
      ['Contact modulus E*', `${sig(c.Estar / 1e9, 4)} GPa`],
      ['Mean pressure', `${sig((Math.PI / 4) * c.p0 / 1e6, 4)} MPa (π/4 of p₀)`],
      ['Approach', 'not defined for a line contact on its own: it depends on the size of the bodies'],
    ]);
  }
  function invalid(msg: string) {
    q('.scene').innerHTML = `<p class="note" style="color:var(--red)">${msg}</p>`;
    q('.key4').innerHTML = roHtml([['Peak contact pressure p₀', '—', true], ['Contact size', '—', true]]);
    q('.rest').innerHTML = '';
    ch.set({ xd: [0, 1], yd: [0, 1], xl: 'depth', series: [] });
  }
  function stressChart(st: (z: number) => HZ.AxisStress, zMax: number, p0: number, mx: { zTau: number; tau: number; zVm: number; vm: number }) {
    const zs = Array.from({ length: 61 }, (_, i) => (zMax * i) / 60), v = zs.map(st), mm = (z: number) => z * 1e3, MPa = (s: number) => s / 1e6;
    const line = (f: (s: HZ.AxisStress) => number): [number, number][] => zs.map((z, i) => [mm(z), MPa(f(v[i]))]);
    ch.set({ xd: [0, mm(zMax)], yd: [0, MPa(p0) * 1.05], xl: 'depth below the surface (mm)', yl: 'stress (MPa)', series: [{ pts: line((s) => -s.sx), cls: 's2' }, { pts: line((s) => -s.sy), cls: 'sm dash' }, { pts: line((s) => -s.sz), cls: 'sm' }, { pts: line((s) => s.vm), cls: 'sr' }, { pts: line((s) => s.tau), cls: 's1' }], dots: [{ x: mm(mx.zTau), y: MPa(mx.tau), cls: 'dot1', r: 4.5 }, { x: mm(mx.zVm), y: MPa(mx.vm), cls: 'dotr', r: 4 }] });
  }
  /** Sections x–z and y–z near the contact, at true scale, and the footprint in plan. */
  function scene(b1: { Rx: number; Ry: number }, b2: { Rx: number; Ry: number }, ax: number, ay: number, delta: number, line: boolean): string {
    const W = 640, H = 230, pw = 196, gap = 26, cy = 118;
    const half = 4 * Math.max(line ? ay : Math.max(ax, ay), 1e-9); // each panel spans ±4 × the larger semi-axis
    const sc = (pw / 2) / half;
    const surf = (R: number, up: boolean, cx: number) => {
      // profile z = R − √(R² − x²) (convex), drawn from the contact plane; concave negative R bends the other way.
      // Returns the polygon points for the fill and a path for the outline that stops where a convex body leaves the panel.
      const pts: string[] = []; let d = '', pen = false;
      for (let i = 0; i <= 120; i++) {
        const x = -half + (2 * half * i) / 120;
        let z: number, edge = false;
        if (!Number.isFinite(R)) z = 0;
        else { const r = Math.abs(R); if (Math.abs(x) < r) z = Math.sign(R) * (r - Math.sqrt(r * r - x * x)); else if (R > 0) { z = half; edge = true; } else z = -r; } // a convex body ends at its equator; a groove has shoulders
        z = Math.min(Math.max(z, -half), half);
        const P = `${(cx + x * sc).toFixed(1)},${(cy + (up ? -1 : 1) * z * sc).toFixed(1)}`;
        pts.push(P);
        if (edge || z >= half) pen = false; else { d += (pen ? ' L' : ' M') + P; pen = true; }
      }
      return { fill: pts.join(' '), line: d };
    };
    const panel = (x0: number, R1: number, R2: number, semi: number, title: string) => {
      const cx = x0 + pw / 2;
      let g = `<clipPath id="hzc${Math.round(x0)}"><rect x="${x0}" y="${cy - 100}" width="${pw}" height="200"/></clipPath><g clip-path="url(#hzc${Math.round(x0)})">`;
      // body 1 above (fill above its profile), body 2 below
      const body = (R: number, up: boolean, col: string) => {
        // a convex section is a whole circle (a ball, a wheel, a roller); flat and concave surfaces fill to the panel edge
        if (Number.isFinite(R) && R > 0) return `<circle cx="${cx}" cy="${cy + (up ? -1 : 1) * R * sc}" r="${R * sc}" fill="${col}" fill-opacity="0.16" stroke="${col}" stroke-width="1.6"/>`;
        const sf = surf(R, up, cx), yE = up ? cy - 110 : cy + 110;
        return `<polygon points="${x0},${yE} ${sf.fill} ${x0 + pw},${yE}" fill="${col}" fill-opacity="0.16"/><path d="${sf.line}" fill="none" stroke="${col}" stroke-width="1.6"/>`;
      };
      g += body(R1, true, 'var(--blue)') + body(R2, false, 'var(--mute)');
      if (Number.isFinite(semi)) g += `<line x1="${cx - semi * sc}" x2="${cx + semi * sc}" y1="${cy}" y2="${cy}" stroke="var(--red)" stroke-width="4"/>`;
      g += '</g>' + `<rect x="${x0}" y="${cy - 100}" width="${pw}" height="200" fill="none" stroke="var(--rule)"/>` + txt(cx, cy - 106, title, 'middle', 'var(--mute)', 13);
      return g;
    };
    let g = '';
    if (line) {
      g += panel(0, b1.Ry, b2.Ry, ay, 'across the cylinders');
      g += panel(pw + gap, Infinity, Infinity, NaN, 'along them (straight)');
    } else {
      g += panel(0, b1.Rx, b2.Rx, ax, 'along the rolling direction');
      g += panel(pw + gap, b1.Ry, b2.Ry, ay, 'across it');
    }
    // footprint in plan, pressure-shaded
    const x0 = 2 * (pw + gap), cx = x0 + pw / 2;
    g += `<defs><radialGradient id="hzg"><stop offset="0" stop-color="var(--red)" stop-opacity="0.95"/><stop offset="0.6" stop-color="var(--red)" stop-opacity="0.75"/><stop offset="0.9" stop-color="var(--red)" stop-opacity="0.4"/><stop offset="1" stop-color="var(--red)" stop-opacity="0.12"/></radialGradient><linearGradient id="hzl" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--red)" stop-opacity="0.12"/><stop offset="0.5" stop-color="var(--red)" stop-opacity="0.95"/><stop offset="1" stop-color="var(--red)" stop-opacity="0.12"/></linearGradient></defs>`;
    g += `<rect x="${x0}" y="${cy - 100}" width="${pw}" height="200" fill="none" stroke="var(--rule)"/>` + txt(cx, cy - 106, 'footprint from above', 'middle', 'var(--mute)', 13);
    if (line) g += `<rect x="${x0 + 4}" y="${cy - ay * sc}" width="${pw - 8}" height="${2 * ay * sc}" fill="url(#hzl)"/>`;
    else g += `<ellipse cx="${cx}" cy="${cy}" rx="${ax * sc}" ry="${ay * sc}" fill="url(#hzg)" stroke="var(--red)" stroke-width="1"/>`;
    // scale bar: a round length near a quarter of the panel
    const target = half / 2, p10 = 10 ** Math.floor(Math.log10(target)), bar = [1, 2, 5, 10].map((m) => m * p10).filter((v) => v <= target).pop() ?? p10;
    const bl = bar * sc, by = cy + 88;
    g += `<line x1="${x0 + 10}" x2="${x0 + 10 + bl}" y1="${by}" y2="${by}" stroke="var(--ink)" stroke-width="2"/>` + txt(x0 + 14 + bl, by + 4, bar >= 1e-3 ? `${sig(bar * 1e3, 2)} mm` : `${sig(bar * 1e6, 2)} µm`, 'start', 'var(--ink)', 12);
    g += txt(0, H - 4, line ? 'rolling element above (blue), the other body below (grey), contact width in red' : `body 1 above (blue), body 2 below (grey), contact in red${Number.isFinite(delta) ? ` · the bodies approach by ${sig(delta * 1e6, 3)} µm` : ''}`, 'start', 'var(--mute)', 12);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Sections through the contact and its footprint" style="display:block">${g}</svg>`;
  }
  update();
  return () => { ch.destroy(); };
};
