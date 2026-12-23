/* ==========================================================================
   Jeffcott rotor widget: a disc on a flexible shaft, its whirl against speed,
   and the rotor drawn whirling (side view and end view, slowed down).
   Numerics: src/numerics/rotor.ts
   ========================================================================== */
import { rotorFns as RT } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, sig, finder } from './chart';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--ink)', size = 14) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="var(--sans)">${s}</text>`;

const CS: Record<string, CtlSpec> = {
  d: { key: 'd', label: 'Shaft diameter', unit: 'mm', min: 5, max: 300, log: true },
  L: { key: 'L', label: 'Bearing span', unit: 'm', min: 0.1, max: 6, log: true },
  m: { key: 'm', label: 'Disc (impeller, wheel) mass', unit: 'kg', min: 0.1, max: 5000, log: true },
  n: { key: 'n', label: 'Running speed', unit: 'rpm', min: 10, max: 100000, log: true },
  z: { key: 'z', label: 'Damping ratio ζ', unit: '', min: 0.002, max: 0.5, log: true },
};
type St = { d: number; L: number; m: number; n: number; z: number; G: number };
const PRE: Record<string, St & { label: string }> = {
  fan: { label: 'Fan: 60 kg impeller on a 50 mm shaft, 1.2 m span, at 1480 rpm', d: 50, L: 1.2, m: 60, n: 1480, z: 0.02, G: 6.3 },
  stiff: { label: 'Same fan with a 60 mm shaft', d: 60, L: 1.2, m: 60, n: 1480, z: 0.02, G: 6.3 },
  super: { label: 'Same fan run at 3000 rpm, well above critical', d: 50, L: 1.2, m: 60, n: 3000, z: 0.02, G: 6.3 },
};

export const mountJeffcott: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRE.fan;
  const S: St = { d: P.num('d', d0.d), L: P.num('L', d0.L), m: P.num('m', d0.m), n: P.num('n', d0.n), z: P.num('z', d0.z), G: P.num('G', d0.G) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The rotor</b> · side view and end view, whirl exaggerated, slowed down; the red dot is the heavy spot, + the bearing axis</span></figcaption><div class="scene"></div></figure>
      <dl class="readouts key4" style="margin-top:14px"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Whirl</b> against running speed</span>${legend([['s1', 'whirl radius ÷ eccentricity'], ['sr', 'phase of the deflection behind the heavy spot']])}</figcaption><div style="position:relative"><svg class="chart jfa" role="img" aria-label="Whirl amplitude against speed"></svg><div class="tip"></div></div><div style="position:relative;margin-top:6px"><svg class="chart jfp" role="img" aria-label="Phase against speed"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRE).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${Object.values(CS).map((s) => ctlHtml(s, 'jf')).join('')}
      <div class="c"><label for="jf-G"><span>Balance quality (ISO 21940-11)</span></label><select id="jf-G"><option value="2.5">G 2.5 (turbines, machine-tool drives)</option><option value="6.3">G 6.3 (fans, pumps, general machinery)</option><option value="16">G 16 (agricultural, crushers)</option></select></div>
      <p class="note">Steel shaft (E = 207 GPa, 7850 kg/m³) on rigid simple supports, disc at mid-span, no gyroscopic effects. The shaft's own mass enters by Dunkerley's rule.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  if (![2.5, 6.3, 16].includes(S.G)) S.G = d0.G;
  const gSel = q<HTMLSelectElement>('#jf-G'); gSel.value = String(S.G);
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(CS));
  const syncs = Object.values(CS).map((sp) => bindCtl(el, sp, 'jf', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  gSel.addEventListener('change', () => { S.G = +gSel.value; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); syncs.forEach((f) => f()); gSel.value = String(S.G); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRE[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const ca = new Chart(q('.jfa'), { h: 210 }, q('.jfa').nextElementSibling as HTMLElement);
  const cp = new Chart(q('.jfp'), { h: 150 }, q('.jfp').nextElementSibling as HTMLElement);
  let raf = 0, t0 = performance.now(), amp = 1, ph = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function scene(rot: number) {
    const W = 600, H = 200, x0 = 30, x1 = 330, cy = 100, R = 28;
    const defl = Math.min(40, 4 + 10 * Math.log2(1 + amp)) * -Math.sin(rot - ph); // up in the end view is up here (SVG y points down). Side-view: vertical component of the whirl (exaggerated)
    let g = '';
    g += `<rect x="${x0 - 14}" y="${cy - 14}" width="16" height="28" fill="var(--mute)"/><rect x="${x1 - 2}" y="${cy - 14}" width="16" height="28" fill="var(--mute)"/>`;
    g += `<path d="M${x0},${cy} Q${(x0 + x1) / 2},${cy + 2 * defl} ${x1},${cy}" fill="none" stroke="var(--ink)" stroke-width="4"/>`;
    g += `<rect x="${(x0 + x1) / 2 - 8}" y="${cy + defl - 60}" width="16" height="120" rx="3" fill="var(--blue)" fill-opacity="0.5" stroke="var(--blue)"/>`;
    g += `<line x1="${x0}" x2="${x1}" y1="${cy}" y2="${cy}" stroke="var(--mute)" stroke-dasharray="4 4"/>` + txt(x0, H - 6, 'side view', 'start', 'var(--mute)', 13);
    // end view: whirl orbit, disc centre, heavy spot leading by φ
    const ex = 470, ey = 100, orb = Math.min(60, 8 + 20 * Math.log2(1 + amp)), cx = ex + orb * Math.cos(rot - ph), cyy = ey - orb * Math.sin(rot - ph);
    g += `<circle cx="${ex}" cy="${ey}" r="${orb}" fill="none" stroke="var(--mute)" stroke-dasharray="3 4"/>`;
    g += `<circle cx="${cx}" cy="${cyy}" r="${R}" fill="var(--blue)" fill-opacity="0.25" stroke="var(--blue)" stroke-width="2"/>`;
    g += `<circle cx="${cx + 0.75 * R * Math.cos(rot)}" cy="${cyy - 0.75 * R * Math.sin(rot)}" r="6" fill="var(--red)"/>`;
    g += `<path d="M${ex - 7},${ey} H${ex + 7} M${ex},${ey - 7} V${ey + 7}" stroke="var(--ink)" stroke-width="2"/>` + txt(ex, H - 6, 'end view', 'middle', 'var(--mute)', 13);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block" role="img" aria-label="A rotor whirling on its shaft">${g}</svg>`;
  }
  const loop = (now: number) => { q('.scene').innerHTML = scene(((now - t0) / 1000) * 2 * Math.PI * 0.4); raf = requestAnimationFrame(loop); };
  function update() {
    const rot = { L: S.L, d: S.d / 1000, E: 207e9, rho: 7850, m: S.m, zeta: S.z };
    const wc = RT.dunkerley(rot), W = (S.n * 2 * Math.PI) / 60, ratio = W / wc, wh = RT.whirl(ratio, S.z), e = RT.isoEccentricity(S.G, W);
    amp = wh.amp; ph = wh.phase;
    const rs = Array.from({ length: 600 }, (_, i) => 0.05 + (3 * i) / 599), nc = RT.rpm(wc);
    const top = Math.min(1 / (2 * S.z) * 1.1, 60);
    ca.set({ xd: [0.05 * nc, 3.05 * nc], yd: [0, Math.max(3, top)], xl: 'speed (rpm)', yl: 'r / e', series: [{ pts: [[0.05 * nc, 1], [3.05 * nc, 1]], cls: 'sm dash' }, { pts: rs.map((r) => [r * nc, RT.whirl(r, S.z).amp] as [number, number]), cls: 's1' }], vlines: [{ x: nc, cls: 'cross', label: 'critical' }, { x: S.n, cls: 'cross', label: Math.abs(S.n - nc) > 0.3 * nc ? 'running' : undefined }], dots: [{ x: Math.min(S.n, 3.05 * nc), y: Math.min(top, wh.amp), cls: 'dotr', r: 5 }] });
    cp.set({ xd: [0.05 * nc, 3.05 * nc], yd: [0, 180], xl: 'speed (rpm)', yl: 'phase (°)', series: [{ pts: rs.map((r) => [r * nc, (180 / Math.PI) * RT.whirl(r, S.z).phase] as [number, number]), cls: 'sr' }], vlines: [{ x: nc, cls: 'cross' }, { x: S.n, cls: 'cross' }] });
    const k = RT.shaftK(rot);
    q('.key4').innerHTML = roHtml([
      ['First critical speed', `${sig(nc, 4)}<small> rpm</small>`, true],
      ['Running at', `${sig(100 * ratio, 3)}<small> % of critical: whirl ${sig(wh.amp, 3)}× the eccentricity</small>`, true],
      [`Whirl at G ${S.G} balance`, `${sig(wh.amp * e * 1e6, 3)} µm <small>(eccentricity ${sig(e * 1e6, 3)} µm)</small>`],
      ['Force on the bearings (both)', `${sig(RT.bearingForce(ratio, S.z) * k * e, 3)} N <small>(disc weight ${sig(S.m * 9.81, 3)} N)</small>`],
    ]);
    q('.rest').innerHTML = roHtml([
      ['Disc on a massless shaft', `${sig(RT.rpm(RT.discOmega(rot)), 4)} rpm`],
      ['Shaft alone (first mode)', `${sig(RT.rpm(RT.shaftOmega(rot)), 4)} rpm`],
      ['Shaft stiffness 48EI/L³', `${sig(k / 1e6, 4)} N/µm`],
      ['Static sag under the disc', `${sig(((S.m * 9.81) / k) * 1e6, 3)} µm`],
      ['Phase of the deflection behind the heavy spot', `${sig((180 / Math.PI) * wh.phase, 3)}°`],
    ]);
    if (reduce) q('.scene').innerHTML = scene(0.6);
  }
  update();
  if (!reduce) raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); ca.destroy(); cp.destroy(); };
};
